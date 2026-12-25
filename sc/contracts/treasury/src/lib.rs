//! A company treasury as a contract account (C... address): it acts only when every officer signs.
//!
//! The registry needs nothing special for it. When it asks the payout address to authorise a binding or an address
//! change, the network calls `__check_auth` here, so one stolen officer key cannot bind, move or spend anything.
//!
//! Example for the demo: the officers are fixed at deploy, with no key rotation or recovery.
#![no_std]

use soroban_sdk::{
    auth::{Context, CustomAccountInterface},
    contract, contracterror, contractimpl, contracttype,
    crypto::Hash,
    BytesN, Env, Vec,
};

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    /// Fewer than two officers, or the same officer twice.
    BadOfficers = 1,
    /// Not exactly one signature per officer.
    MissingSignature = 2,
}

#[contracttype]
enum Key {
    Officers,
}

#[contract]
pub struct Treasury;

#[contractimpl]
impl Treasury {
    /// Ed25519 public keys of the officers: at least two, all different.
    pub fn __constructor(env: Env, officers: Vec<BytesN<32>>) -> Result<(), Error> {
        let repeated = officers.iter().enumerate().any(|(i, o)| officers.first_index_of(&o) != Some(i as u32));
        if officers.len() < 2 || repeated {
            return Err(Error::BadOfficers);
        }
        env.storage().instance().set(&Key::Officers, &officers);
        Ok(())
    }

    pub fn officers(env: Env) -> Vec<BytesN<32>> {
        env.storage().instance().get(&Key::Officers).unwrap()
    }
}

#[contractimpl]
impl CustomAccountInterface for Treasury {
    /// One signature per officer, in the order given to the constructor.
    type Signature = Vec<BytesN<64>>;
    type Error = Error;

    fn __check_auth(
        env: Env,
        payload: Hash<32>,
        signatures: Vec<BytesN<64>>,
        _calls: Vec<Context>,
    ) -> Result<(), Error> {
        let officers = Self::officers(env.clone());
        if signatures.len() != officers.len() {
            return Err(Error::MissingSignature);
        }
        let payload = payload.into();
        for (officer, signature) in officers.iter().zip(signatures.iter()) {
            // Panics when the signature is wrong, which refuses the whole transaction.
            env.crypto().ed25519_verify(&officer, &payload, &signature);
        }
        Ok(())
    }
}

#[cfg(test)]
mod test;
