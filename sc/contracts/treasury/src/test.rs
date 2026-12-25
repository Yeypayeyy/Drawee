use super::*;
use ed25519_dalek::{Signer, SigningKey};
use soroban_sdk::{vec, Address, IntoVal};

const PAYLOAD: [u8; 32] = [9; 32];

fn officer(seed: u8) -> SigningKey {
    SigningKey::from_bytes(&[seed; 32])
}

fn public(env: &Env, k: &SigningKey) -> BytesN<32> {
    BytesN::from_array(env, &k.verifying_key().to_bytes())
}

fn sign(env: &Env, k: &SigningKey) -> BytesN<64> {
    BytesN::from_array(env, &k.sign(&PAYLOAD).to_bytes())
}

fn treasury(env: &Env) -> Address {
    env.register(Treasury, (vec![env, public(env, &officer(1)), public(env, &officer(2))],))
}

fn check(env: &Env, signatures: Vec<BytesN<64>>) -> Result<(), Result<Error, soroban_sdk::InvokeError>> {
    let id = treasury(env);
    env.try_invoke_contract_check_auth::<Error>(
        &id,
        &BytesN::from_array(env, &PAYLOAD),
        signatures.into_val(env),
        &vec![env],
    )
}

#[test]
fn all_officers_sign() {
    let env = Env::default();
    assert_eq!(check(&env, vec![&env, sign(&env, &officer(1)), sign(&env, &officer(2))]), Ok(()));
}

#[test]
fn one_officer_is_not_enough() {
    let env = Env::default();
    assert_eq!(check(&env, vec![&env, sign(&env, &officer(1))]), Err(Ok(Error::MissingSignature)));
    assert_eq!(check(&env, vec![&env]), Err(Ok(Error::MissingSignature)));
}

#[test]
fn one_officer_cannot_sign_twice_or_with_a_stranger() {
    let env = Env::default();
    assert!(check(&env, vec![&env, sign(&env, &officer(1)), sign(&env, &officer(1))]).is_err());
    assert!(check(&env, vec![&env, sign(&env, &officer(1)), sign(&env, &officer(3))]).is_err());
}

#[test]
#[should_panic]
fn needs_two_officers() {
    let env = Env::default();
    env.register(Treasury, (vec![&env, public(&env, &officer(1))],));
}

#[test]
#[should_panic]
fn officers_must_differ() {
    let env = Env::default();
    env.register(Treasury, (vec![&env, public(&env, &officer(1)), public(&env, &officer(1))],));
}
