extern crate std;

use super::*;
use soroban_sdk::{
    testutils::{Address as _, Events, Ledger, MockAuth, MockAuthInvoke},
    token::{StellarAssetClient, TokenClient},
    Event, IntoVal,
};

// Real GLEIF LEIs (see data/gleif/). Addresses in tests are random, not the companies'.
const VENDOR: &str = "926900B3A5F7650E3741";
const VICTIM: &str = "926900DD8E2DBB318852";
const LAPSED: &str = "254900E2Z4Y5NUC2YG31";

const NOW: u64 = 1_766_000_000; // Dec 2025
const YEAR: u64 = 365 * 24 * 3600;
const DELAY: u64 = 300;

struct T {
    env: Env,
    c: RegistryClient<'static>,
    verifier: Address,
    usdc: TokenClient<'static>,
    payer: Address,
}

fn setup() -> T {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(NOW);
    let verifier = Address::generate(&env);
    let sac = env.register_stellar_asset_contract_v2(Address::generate(&env));
    let id = env.register(Registry, (verifier.clone(), sac.address(), DELAY));
    let payer = Address::generate(&env);
    StellarAssetClient::new(&env, &sac.address()).mint(&payer, &1_000);
    T { c: RegistryClient::new(&env, &id), usdc: TokenClient::new(&env, &sac.address()), env, verifier, payer }
}

fn s(env: &Env, v: &str) -> String {
    String::from_str(env, v)
}

fn rec(env: &Env, status: &str, next_renewal: u64) -> Record {
    Record {
        legal_name: s(env, "PT PERDANA LINTAS SAMUDRA"),
        registered_as: s(env, "AHU-0000000"),
        reg_status: Symbol::new(env, status),
        next_renewal,
        source_hash: BytesN::from_array(env, &[7; 32]),
    }
}

fn bind(t: &T, lei: &str) -> Address {
    let a = Address::generate(&t.env);
    assert_eq!(t.c.register(&s(&t.env, lei), &a, &rec(&t.env, "ISSUED", NOW + YEAR)), Outcome::Bound);
    a
}

#[test]
#[should_panic(expected = "Error(Contract, #1)")] // DelayTooShort
fn constructor_rejects_short_delay() {
    let env = Env::default();
    env.register(Registry, (Address::generate(&env), Address::generate(&env), MIN_CHANGE_DELAY_SECS - 1));
}

#[test]
fn lei_checksum() {
    let t = setup();
    for good in [VENDOR, VICTIM, LAPSED] {
        assert!(check_lei(&s(&t.env, good)).is_ok(), "{good}");
    }
    for bad in ["926900B3A5F7650E3742", "926900B3A5F7650E374", "926900b3a5f7650e3741", "926900B3A5F7650E374!"] {
        assert_eq!(check_lei(&s(&t.env, bad)), Err(Error::BadLei), "{bad}");
    }
    let r = t.c.try_register(
        &s(&t.env, "926900B3A5F7650E3742"),
        &Address::generate(&t.env),
        &rec(&t.env, "ISSUED", NOW + YEAR),
    );
    assert_eq!(r, Err(Ok(Error::BadLei)));
}

#[test]
fn register_and_resolve() {
    let t = setup();
    let a = bind(&t, VENDOR);
    let v = t.c.resolve(&a).unwrap();
    assert_eq!(v.lei, s(&t.env, VENDOR));
    assert_eq!(v.status, Status::Verified);
    assert_eq!(v.pending_payout, None);
    assert_eq!(t.c.get(&s(&t.env, VENDOR)).unwrap(), v);
    assert_eq!(t.c.resolve(&Address::generate(&t.env)), None);
}

#[test]
fn register_needs_verifier_signature() {
    let t = setup();
    let env = &t.env;
    let (lei, a, r) = (s(env, VENDOR), Address::generate(env), rec(env, "ISSUED", NOW + YEAR));
    // Only the payout signs: the attacker owns an address but has no verifier sign-off.
    let res =
        t.c.mock_auths(&[MockAuth {
            address: &a,
            invoke: &MockAuthInvoke {
                contract: &t.c.address,
                fn_name: "register",
                args: (lei.clone(), a.clone(), r.clone()).into_val(env),
                sub_invokes: &[],
            },
        }])
        .try_register(&lei, &a, &r);
    assert!(res.is_err());
    assert_eq!(t.c.get(&lei), None);
}

#[test]
fn register_needs_payout_signature() {
    let t = setup();
    let env = &t.env;
    let (lei, a, r) = (s(env, VENDOR), Address::generate(env), rec(env, "ISSUED", NOW + YEAR));
    let res =
        t.c.mock_auths(&[MockAuth {
            address: &t.verifier,
            invoke: &MockAuthInvoke {
                contract: &t.c.address,
                fn_name: "register",
                args: (lei.clone(), a.clone(), r.clone()).into_val(env),
                sub_invokes: &[],
            },
        }])
        .try_register(&lei, &a, &r);
    assert!(res.is_err());
}

#[test]
fn register_refuses_lapsed_records() {
    let t = setup();
    let a = Address::generate(&t.env);
    let lei = s(&t.env, LAPSED);
    assert_eq!(t.c.try_register(&lei, &a, &rec(&t.env, "LAPSED", NOW + YEAR)), Err(Ok(Error::NotIssued)));
    assert_eq!(t.c.try_register(&lei, &a, &rec(&t.env, "ISSUED", NOW)), Err(Ok(Error::Lapsed)));
}

#[test]
fn one_address_one_lei() {
    let t = setup();
    let a = bind(&t, VENDOR);
    let r = t.c.try_register(&s(&t.env, VICTIM), &a, &rec(&t.env, "ISSUED", NOW + YEAR));
    assert_eq!(r, Err(Ok(Error::AddressInUse)));
}

#[test]
fn second_claim_freezes_instead_of_overwriting() {
    let t = setup();
    let lei = s(&t.env, VICTIM);
    let real = bind(&t, VICTIM);
    let attacker = Address::generate(&t.env);
    assert_eq!(t.c.register(&lei, &attacker, &rec(&t.env, "ISSUED", NOW + YEAR)), Outcome::Frozen);

    let v = t.c.get(&lei).unwrap();
    assert_eq!(v.payout, real);
    assert_eq!(v.status, Status::Frozen);
    assert_eq!(t.c.resolve(&attacker), None);
    assert_eq!(t.c.try_pay(&t.payer, &lei, &10), Err(Ok(Error::Frozen)));
    assert_eq!(t.c.try_request_change(&lei, &attacker), Err(Ok(Error::Frozen)));
}

#[test]
fn same_owner_reregistering_refreshes_record() {
    let t = setup();
    let lei = s(&t.env, VENDOR);
    let a = bind(&t, VENDOR);
    assert_eq!(t.c.register(&lei, &a, &rec(&t.env, "ISSUED", NOW + 2 * YEAR)), Outcome::Bound);
    assert_eq!(t.c.get(&lei).unwrap().record.next_renewal, NOW + 2 * YEAR);
}

#[test]
fn pay_goes_to_bound_address() {
    let t = setup();
    let a = bind(&t, VENDOR);
    assert_eq!(t.c.pay(&t.payer, &s(&t.env, VENDOR), &250), a);
    assert_eq!(t.usdc.balance(&a), 250);
    assert_eq!(t.usdc.balance(&t.payer), 750);
    assert_eq!(t.c.try_pay(&t.payer, &s(&t.env, VENDOR), &0), Err(Ok(Error::BadAmount)));
    assert_eq!(t.c.try_pay(&t.payer, &s(&t.env, VICTIM), &1), Err(Ok(Error::NotBound)));
}

/// Payers match a payment to its invoice by this event, so its content is part of the contract's promise.
#[test]
fn pay_publishes_the_payment() {
    let t = setup();
    let lei = s(&t.env, VENDOR);
    let to = bind(&t, VENDOR);
    t.c.pay(&t.payer, &lei, &250);
    let paid = Paid { lei, from: t.payer.clone(), to, amount: 250 };
    assert_eq!(t.env.events().all().filter_by_contract(&t.c.address), [paid.to_xdr(&t.env, &t.c.address)]);
}

#[test]
fn pay_needs_the_payer_signature() {
    let t = setup();
    let lei = s(&t.env, VENDOR);
    let to = bind(&t, VENDOR);
    t.env.set_auths(&[]);
    assert!(t.c.try_pay(&t.payer, &lei, &250).is_err());
    assert_eq!(t.usdc.balance(&to), 0);
}

#[test]
fn only_the_verifier_updates_records_and_lifts_freezes() {
    let t = setup();
    let lei = s(&t.env, VENDOR);
    let owner = bind(&t, VENDOR);
    t.c.register(&lei, &Address::generate(&t.env), &rec(&t.env, "ISSUED", NOW + YEAR));
    let before = t.c.get(&lei);
    t.env.set_auths(&[]);
    assert!(t.c.try_update_record(&lei, &rec(&t.env, "ISSUED", NOW + 2 * YEAR)).is_err());
    assert!(t.c.try_unfreeze(&lei, &owner).is_err());
    assert_eq!(t.c.get(&lei), before);
}

#[test]
fn change_waits_for_delay_and_money_stays_with_old_address() {
    let t = setup();
    let lei = s(&t.env, VENDOR);
    let old = bind(&t, VENDOR);
    let new = Address::generate(&t.env);

    assert_eq!(t.c.request_change(&lei, &new), NOW + DELAY);
    assert_eq!(t.c.try_request_change(&lei, &Address::generate(&t.env)), Err(Ok(Error::ChangeAlreadyPending)));
    assert_eq!(t.c.try_finalize_change(&lei), Err(Ok(Error::DelayNotOver)));

    t.c.pay(&t.payer, &lei, &100);
    assert_eq!(t.usdc.balance(&old), 100);
    assert_eq!(t.c.get(&lei).unwrap().pending_payout, Some(new.clone()));

    t.env.ledger().set_timestamp(NOW + DELAY);
    t.c.finalize_change(&lei);
    assert_eq!(t.c.resolve(&new).unwrap().lei, lei);
    assert_eq!(t.c.resolve(&old), None);
    t.c.pay(&t.payer, &lei, &100);
    assert_eq!(t.usdc.balance(&new), 100);
}

#[test]
fn change_requires_both_signatures() {
    let t = setup();
    let lei = s(&t.env, VENDOR);
    let old = bind(&t, VENDOR);
    let new = Address::generate(&t.env);
    t.c.request_change(&lei, &new);
    let auths: std::vec::Vec<Address> = t.env.auths().into_iter().map(|(a, _)| a).collect();
    assert!(auths.contains(&old) && auths.contains(&new));
    assert!(!auths.contains(&t.verifier));
}

#[test]
fn change_target_must_be_free() {
    let t = setup();
    let lei = s(&t.env, VENDOR);
    bind(&t, VENDOR);
    let other = bind(&t, VICTIM);
    assert_eq!(t.c.try_request_change(&lei, &other), Err(Ok(Error::AddressInUse)));

    // Free at request time, taken during the delay: finalize refuses.
    let new = Address::generate(&t.env);
    t.c.request_change(&lei, &new);
    t.c.register(&s(&t.env, LAPSED), &new, &rec(&t.env, "ISSUED", NOW + YEAR));
    t.env.ledger().set_timestamp(NOW + DELAY);
    assert_eq!(t.c.try_finalize_change(&lei), Err(Ok(Error::AddressInUse)));
}

#[test]
fn cancel_by_owner_or_verifier_only() {
    let t = setup();
    let lei = s(&t.env, VENDOR);
    let old = bind(&t, VENDOR);
    let new = Address::generate(&t.env);

    t.c.request_change(&lei, &new);
    assert_eq!(t.c.try_cancel_change(&lei, &new), Err(Ok(Error::NotAllowed)));
    t.c.cancel_change(&lei, &old);
    assert_eq!(t.c.get(&lei).unwrap().pending_payout, None);
    assert_eq!(t.c.try_cancel_change(&lei, &old), Err(Ok(Error::NoPendingChange)));

    t.c.request_change(&lei, &new);
    t.c.cancel_change(&lei, &t.verifier);
    t.env.ledger().set_timestamp(NOW + DELAY);
    assert_eq!(t.c.try_finalize_change(&lei), Err(Ok(Error::NoPendingChange)));
    assert_eq!(t.c.get(&lei).unwrap().payout, old);
}

#[test]
fn lapses_when_ledger_time_passes_renewal() {
    let t = setup();
    let lei = s(&t.env, VENDOR);
    let a = bind(&t, VENDOR);
    t.env.ledger().set_timestamp(NOW + YEAR);
    assert_eq!(t.c.resolve(&a).unwrap().status, Status::Lapsed);
    assert_eq!(t.c.try_pay(&t.payer, &lei, &1), Err(Ok(Error::Lapsed)));

    // Verifier reads the renewed GLEIF record: payable again.
    t.c.update_record(&lei, &rec(&t.env, "ISSUED", NOW + 2 * YEAR));
    assert_eq!(t.c.resolve(&a).unwrap().status, Status::Verified);
}

#[test]
fn lapses_when_gleif_status_changes() {
    let t = setup();
    let lei = s(&t.env, LAPSED);
    bind(&t, LAPSED);
    t.c.update_record(&lei, &rec(&t.env, "LAPSED", NOW + YEAR));
    assert_eq!(t.c.get(&lei).unwrap().status, Status::Lapsed);
    assert_eq!(t.c.try_pay(&t.payer, &lei, &1), Err(Ok(Error::Lapsed)));
    assert_eq!(t.c.try_update_record(&s(&t.env, VICTIM), &rec(&t.env, "ISSUED", NOW + YEAR)), Err(Ok(Error::NotBound)));
}

#[test]
fn second_claim_drops_a_pending_change() {
    let t = setup();
    let lei = s(&t.env, VICTIM);
    let real = bind(&t, VICTIM);
    t.c.request_change(&lei, &Address::generate(&t.env));
    t.c.register(&lei, &Address::generate(&t.env), &rec(&t.env, "ISSUED", NOW + YEAR));
    t.env.ledger().set_timestamp(NOW + DELAY);
    assert_eq!(t.c.try_finalize_change(&lei), Err(Ok(Error::Frozen)));

    // Lifting the freeze does not bring the old request back.
    t.c.unfreeze(&lei, &real);
    assert_eq!(t.c.try_finalize_change(&lei), Err(Ok(Error::NoPendingChange)));
}

#[test]
fn unfreeze_cannot_take_another_companys_address() {
    let t = setup();
    let lei = s(&t.env, VICTIM);
    bind(&t, VICTIM);
    let other = bind(&t, VENDOR);
    t.c.register(&lei, &Address::generate(&t.env), &rec(&t.env, "ISSUED", NOW + YEAR));
    assert_eq!(t.c.try_unfreeze(&lei, &other), Err(Ok(Error::AddressInUse)));
    assert_eq!(t.c.get(&lei).unwrap().status, Status::Frozen);
}

#[test]
fn unfreeze_keeping_current_address() {
    let t = setup();
    let lei = s(&t.env, VICTIM);
    let real = bind(&t, VICTIM);
    assert_eq!(t.c.try_unfreeze(&lei, &real), Err(Ok(Error::NotFrozen)));
    t.c.register(&lei, &Address::generate(&t.env), &rec(&t.env, "ISSUED", NOW + YEAR));
    t.c.unfreeze(&lei, &real);
    assert_eq!(t.c.get(&lei).unwrap().status, Status::Verified);
    t.c.pay(&t.payer, &lei, &5);
    assert_eq!(t.usdc.balance(&real), 5);
}

#[test]
fn unfreeze_to_other_address_still_waits_and_can_be_cancelled() {
    let t = setup();
    let lei = s(&t.env, VICTIM);
    let real = bind(&t, VICTIM);
    let claimant = Address::generate(&t.env);
    t.c.register(&lei, &claimant, &rec(&t.env, "ISSUED", NOW + YEAR));

    // A verifier siding with the second claim cannot move money at once.
    t.c.unfreeze(&lei, &claimant);
    let v = t.c.get(&lei).unwrap();
    assert_eq!(v.payout, real);
    assert_eq!(v.ready_at, NOW + DELAY);
    t.c.pay(&t.payer, &lei, &5);
    assert_eq!(t.usdc.balance(&real), 5);

    // The current owner sees it and cancels.
    t.c.cancel_change(&lei, &real);
    t.env.ledger().set_timestamp(NOW + DELAY);
    assert_eq!(t.c.try_finalize_change(&lei), Err(Ok(Error::NoPendingChange)));
    assert_eq!(t.c.get(&lei).unwrap().payout, real);
}

#[test]
fn unfreeze_to_other_address_finalizes_after_delay() {
    let t = setup();
    let lei = s(&t.env, VICTIM);
    bind(&t, VICTIM);
    let claimant = Address::generate(&t.env);
    t.c.register(&lei, &claimant, &rec(&t.env, "ISSUED", NOW + YEAR));
    t.c.unfreeze(&lei, &claimant);
    t.env.ledger().set_timestamp(NOW + DELAY);
    t.c.finalize_change(&lei);
    assert_eq!(t.c.resolve(&claimant).unwrap().status, Status::Verified);
}
