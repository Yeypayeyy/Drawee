//! Drawee registry: binds one LEI (legal entity, from GLEIF) to one Stellar payout address.
//!
//! Rules this contract enforces:
//! - A binding needs two signatures in one transaction: the verifier (checked the GLEIF record)
//!   and the payout address itself (proves control). G... and C... addresses both work.
//! - A second claim on a bound LEI does not overwrite it: it freezes the LEI. Frozen LEIs cannot be paid.
//! - Changing the payout address waits a public delay. The old address or the verifier can cancel it.
//! - The verifier can lift a freeze, but moving the LEI to another address still waits the same delay,
//!   so even the verifier cannot redirect payments without a public, cancellable window.
//! - Verification lapses on its own once ledger time passes the record's next renewal date,
//!   or when the registration status is not ISSUED.
//! - `pay` sends USDC only to the bound, current, unfrozen address of an LEI.
#![no_std]

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, symbol_short, token, Address, BytesN, Env,
    String, Symbol,
};

/// Lowest change delay the contract accepts. Demo deploys use this; production would use 72 hours.
pub const MIN_CHANGE_DELAY_SECS: u64 = 300;

const LEI_LEN: usize = 20;
const DAY_LEDGERS: u32 = 17_280;

/// The GLEIF facts the verifier signs off on.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Record {
    pub legal_name: String,
    /// National registration number (GLEIF `registeredAs`).
    pub registered_as: String,
    /// GLEIF registration status, e.g. ISSUED, LAPSED, RETIRED.
    pub reg_status: Symbol,
    /// GLEIF `nextRenewalDate` as unix seconds.
    pub next_renewal: u64,
    /// sha256 of the GLEIF JSON the verifier read, so anyone can recheck it.
    pub source_hash: BytesN<32>,
}

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Status {
    Verified,
    /// Renewal date passed or registration not ISSUED.
    Lapsed,
    /// Claimed twice; payments refused until the verifier resolves it.
    Frozen,
}

/// What a payer sees for an address or an LEI.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct View {
    pub lei: String,
    pub payout: Address,
    pub record: Record,
    pub status: Status,
    /// Address the LEI will move to once `ready_at` passes; `None` if no change is pending.
    pub pending_payout: Option<Address>,
    /// Unix seconds; 0 when no change is pending.
    pub ready_at: u64,
}

/// Result of `register`. A second claim returns `Frozen` instead of failing, so the freeze is kept on-chain.
#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Outcome {
    Bound,
    Frozen,
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    DelayTooShort = 1,
    NotBound = 2,
    /// The payout address already belongs to another LEI.
    AddressInUse = 3,
    NotIssued = 4,
    Frozen = 5,
    Lapsed = 6,
    NoPendingChange = 7,
    ChangeAlreadyPending = 8,
    DelayNotOver = 9,
    NotAllowed = 10,
    BadAmount = 11,
    /// Not 20 characters of A-Z/0-9, or the ISO 17442 check digits are wrong.
    BadLei = 12,
    NotFrozen = 13,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
struct Binding {
    payout: Address,
    record: Record,
    frozen: bool,
    pending_payout: Option<Address>,
    ready_at: u64,
}

#[contracttype]
enum Key {
    Verifier,
    Usdc,
    Delay,
    Lei(String),
    Addr(Address),
}

#[contractevent]
pub struct Bound {
    #[topic]
    pub lei: String,
    pub payout: Address,
}

/// A second claim arrived for an LEI that was already bound to another address.
#[contractevent]
pub struct LeiFrozen {
    #[topic]
    pub lei: String,
    pub claimed_by: Address,
}

#[contractevent]
pub struct Unfrozen {
    #[topic]
    pub lei: String,
}

#[contractevent]
pub struct RecordUpdated {
    #[topic]
    pub lei: String,
    pub reg_status: Symbol,
    pub next_renewal: u64,
}

#[contractevent]
pub struct ChangeRequested {
    #[topic]
    pub lei: String,
    pub new_payout: Address,
    pub ready_at: u64,
}

#[contractevent]
pub struct ChangeFinalized {
    #[topic]
    pub lei: String,
    pub payout: Address,
}

#[contractevent]
pub struct ChangeCancelled {
    #[topic]
    pub lei: String,
    pub by: Address,
}

#[contractevent]
pub struct Paid {
    #[topic]
    pub lei: String,
    pub from: Address,
    pub to: Address,
    pub amount: i128,
    /// The `invoice` given to `pay`.
    pub invoice: Option<BytesN<32>>,
}

#[contract]
pub struct Registry;

#[contractimpl]
impl Registry {
    /// `delay_secs` must be at least `MIN_CHANGE_DELAY_SECS`.
    pub fn __constructor(env: Env, verifier: Address, usdc: Address, delay_secs: u64) -> Result<(), Error> {
        if delay_secs < MIN_CHANGE_DELAY_SECS {
            return Err(Error::DelayTooShort);
        }
        let s = env.storage().instance();
        s.set(&Key::Verifier, &verifier);
        s.set(&Key::Usdc, &usdc);
        s.set(&Key::Delay, &delay_secs);
        Ok(())
    }

    /// Verifier and `payout` both sign. Refuses records that are not ISSUED or already past renewal.
    /// Same LEI already bound to another address: the LEI is frozen and `Outcome::Frozen` is returned.
    pub fn register(env: Env, lei: String, payout: Address, record: Record) -> Result<Outcome, Error> {
        check_lei(&lei)?;
        verifier(&env).require_auth();
        payout.require_auth();
        if record.reg_status != symbol_short!("ISSUED") {
            return Err(Error::NotIssued);
        }
        if env.ledger().timestamp() >= record.next_renewal {
            return Err(Error::Lapsed);
        }

        if let Some(mut b) = load(&env, &lei) {
            if b.payout == payout {
                // Same owner registering again: just a fresh record.
                b.record = record;
                save(&env, &lei, &b);
                return Ok(if b.frozen { Outcome::Frozen } else { Outcome::Bound });
            }
            b.frozen = true;
            b.pending_payout = None;
            b.ready_at = 0;
            save(&env, &lei, &b);
            LeiFrozen { lei, claimed_by: payout }.publish(&env);
            return Ok(Outcome::Frozen);
        }

        if env.storage().persistent().has(&Key::Addr(payout.clone())) {
            return Err(Error::AddressInUse);
        }
        let b = Binding { payout: payout.clone(), record, frozen: false, pending_payout: None, ready_at: 0 };
        save(&env, &lei, &b);
        index(&env, &payout, &lei);
        Bound { lei, payout }.publish(&env);
        Ok(Outcome::Bound)
    }

    /// Verifier refreshes the GLEIF facts (renewal date, status) for a bound LEI.
    /// A LAPSED record makes the LEI unpayable right away.
    pub fn update_record(env: Env, lei: String, record: Record) -> Result<(), Error> {
        verifier(&env).require_auth();
        let mut b = load(&env, &lei).ok_or(Error::NotBound)?;
        RecordUpdated { lei: lei.clone(), reg_status: record.reg_status.clone(), next_renewal: record.next_renewal }
            .publish(&env);
        b.record = record;
        save(&env, &lei, &b);
        Ok(())
    }

    /// Current payout and `new_payout` both sign. Takes effect only after the delay. Returns `ready_at`.
    pub fn request_change(env: Env, lei: String, new_payout: Address) -> Result<u64, Error> {
        let mut b = load(&env, &lei).ok_or(Error::NotBound)?;
        if b.frozen {
            return Err(Error::Frozen);
        }
        if b.pending_payout.is_some() {
            return Err(Error::ChangeAlreadyPending);
        }
        if new_payout == b.payout {
            return Err(Error::NotAllowed);
        }
        if env.storage().persistent().has(&Key::Addr(new_payout.clone())) {
            return Err(Error::AddressInUse);
        }
        b.payout.require_auth();
        new_payout.require_auth();
        let ready_at = start_change(&env, &lei, &mut b, new_payout);
        Ok(ready_at)
    }

    /// Anyone can call once `ready_at` has passed.
    pub fn finalize_change(env: Env, lei: String) -> Result<(), Error> {
        let mut b = load(&env, &lei).ok_or(Error::NotBound)?;
        if b.frozen {
            return Err(Error::Frozen);
        }
        let new = b.pending_payout.clone().ok_or(Error::NoPendingChange)?;
        if env.ledger().timestamp() < b.ready_at {
            return Err(Error::DelayNotOver);
        }
        // Checked again: the address may have been bound elsewhere during the delay.
        if env.storage().persistent().has(&Key::Addr(new.clone())) {
            return Err(Error::AddressInUse);
        }
        env.storage().persistent().remove(&Key::Addr(b.payout.clone()));
        b.payout = new.clone();
        b.pending_payout = None;
        b.ready_at = 0;
        save(&env, &lei, &b);
        index(&env, &new, &lei);
        ChangeFinalized { lei, payout: new }.publish(&env);
        Ok(())
    }

    /// `by` must be the current payout or the verifier.
    pub fn cancel_change(env: Env, lei: String, by: Address) -> Result<(), Error> {
        by.require_auth();
        let mut b = load(&env, &lei).ok_or(Error::NotBound)?;
        if by != b.payout && by != verifier(&env) {
            return Err(Error::NotAllowed);
        }
        if b.pending_payout.is_none() {
            return Err(Error::NoPendingChange);
        }
        b.pending_payout = None;
        b.ready_at = 0;
        save(&env, &lei, &b);
        ChangeCancelled { lei, by }.publish(&env);
        Ok(())
    }

    /// Verifier lifts a freeze after checking which claim is genuine.
    /// `keep` = current payout: payments resume at once.
    /// Any other `keep` (it must sign): becomes a pending change with the normal delay, which the
    /// current payout can still cancel. Payments stay with the current payout until it is finalized.
    pub fn unfreeze(env: Env, lei: String, keep: Address) -> Result<(), Error> {
        verifier(&env).require_auth();
        let mut b = load(&env, &lei).ok_or(Error::NotBound)?;
        if !b.frozen {
            return Err(Error::NotFrozen);
        }
        b.frozen = false;
        if keep == b.payout {
            save(&env, &lei, &b);
        } else {
            if env.storage().persistent().has(&Key::Addr(keep.clone())) {
                return Err(Error::AddressInUse);
            }
            keep.require_auth();
            start_change(&env, &lei, &mut b, keep);
        }
        Unfrozen { lei }.publish(&env);
        Ok(())
    }

    /// Read-only. `None` means the address is not bound to any LEI.
    pub fn resolve(env: Env, address: Address) -> Option<View> {
        let lei: String = env.storage().persistent().get(&Key::Addr(address))?;
        Self::get(env, lei)
    }

    pub fn get(env: Env, lei: String) -> Option<View> {
        let b = load(&env, &lei)?;
        Some(View {
            status: status(&env, &b),
            lei,
            payout: b.payout,
            record: b.record,
            pending_payout: b.pending_payout,
            ready_at: b.ready_at,
        })
    }

    /// `from` pays `amount` USDC to the LEI's current payout. Refused if frozen or lapsed. Returns the payee.
    /// While a change is pending, money still goes to the current payout.
    /// `invoice` is the sha256 of the invoice number or file. It is only published in `Paid`, so the payee can match the
    /// payment: the contract does not check it, and does not stop the same invoice from being paid twice.
    pub fn pay(
        env: Env,
        from: Address,
        lei: String,
        amount: i128,
        invoice: Option<BytesN<32>>,
    ) -> Result<Address, Error> {
        if amount <= 0 {
            return Err(Error::BadAmount);
        }
        from.require_auth();
        let b = load(&env, &lei).ok_or(Error::NotBound)?;
        match status(&env, &b) {
            Status::Frozen => return Err(Error::Frozen),
            Status::Lapsed => return Err(Error::Lapsed),
            Status::Verified => {}
        }
        let usdc: Address = env.storage().instance().get(&Key::Usdc).unwrap();
        token::Client::new(&env, &usdc).transfer(&from, &b.payout, &amount);
        Paid { lei, from, to: b.payout.clone(), amount, invoice }.publish(&env);
        Ok(b.payout)
    }
}

fn verifier(env: &Env) -> Address {
    env.storage().instance().get(&Key::Verifier).unwrap()
}

fn status(env: &Env, b: &Binding) -> Status {
    if b.frozen {
        Status::Frozen
    } else if b.record.reg_status != symbol_short!("ISSUED") || env.ledger().timestamp() >= b.record.next_renewal {
        Status::Lapsed
    } else {
        Status::Verified
    }
}

fn start_change(env: &Env, lei: &String, b: &mut Binding, new_payout: Address) -> u64 {
    let delay: u64 = env.storage().instance().get(&Key::Delay).unwrap();
    let ready_at = env.ledger().timestamp() + delay;
    b.pending_payout = Some(new_payout.clone());
    b.ready_at = ready_at;
    save(env, lei, b);
    ChangeRequested { lei: lei.clone(), new_payout, ready_at }.publish(env);
    ready_at
}

fn load(env: &Env, lei: &String) -> Option<Binding> {
    env.storage().persistent().get(&Key::Lei(lei.clone()))
}

fn save(env: &Env, lei: &String, b: &Binding) {
    let key = Key::Lei(lei.clone());
    env.storage().persistent().set(&key, b);
    bump(env, &key);
}

fn index(env: &Env, payout: &Address, lei: &String) {
    let key = Key::Addr(payout.clone());
    env.storage().persistent().set(&key, lei);
    bump(env, &key);
}

// ponytail: TTL is only extended on writes. Anyone can extend it for a read-only binding with ExtendFootprintTTLOp.
fn bump(env: &Env, key: &Key) {
    let max = env.storage().max_ttl();
    env.storage().persistent().extend_ttl(key, max - DAY_LEDGERS, max);
    env.storage().instance().extend_ttl(max - DAY_LEDGERS, max);
}

/// ISO 17442: 20 chars of 0-9/A-Z whose ISO 7064 MOD 97-10 value is 1.
fn check_lei(lei: &String) -> Result<(), Error> {
    if lei.len() as usize != LEI_LEN {
        return Err(Error::BadLei);
    }
    let mut buf = [0u8; LEI_LEN];
    lei.copy_into_slice(&mut buf);
    let mut rem: u32 = 0;
    for c in buf {
        let v = match c {
            b'0'..=b'9' => (c - b'0') as u32,
            b'A'..=b'Z' => (c - b'A') as u32 + 10,
            _ => return Err(Error::BadLei),
        };
        rem = if v < 10 { (rem * 10 + v) % 97 } else { (rem * 100 + v) % 97 };
    }
    if rem == 1 {
        Ok(())
    } else {
        Err(Error::BadLei)
    }
}

#[cfg(test)]
mod test;
