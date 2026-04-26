// Sanity check: derive address 0 from BIP39 test vector mnemonic on signet (m/84'/1'/0'/0/0)
// and confirm the result is a valid tb1q P2WPKH address.

import { mnemonicToSeedSync } from '@scure/bip39';
import { HDKey } from '@scure/bip32';
import { Address, p2wpkh, TEST_NETWORK } from '@scure/btc-signer';

const MNEMONIC = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';

const TPUB = { private: 0x04358394, public: 0x043587cf };

const seed = mnemonicToSeedSync(MNEMONIC);
const master = HDKey.fromMasterSeed(seed, TPUB);
const account = master.derive("m/84'/1'/0'");
const recv0 = account.derive('m/0/0');

const addr0 = p2wpkh(recv0.publicKey, TEST_NETWORK).address;
console.log('master fingerprint hex:', master.fingerprint.toString(16).padStart(8, '0'));
console.log('account tpub:', account.publicExtendedKey);
console.log('address m/84\'/1\'/0\'/0/0:', addr0);

// Decode it back through Address codec to be sure it round-trips
const decoded = Address(TEST_NETWORK).decode(addr0);
console.log('decoded type:', decoded.type, '·', decoded.type === 'wpkh' ? 'OK' : 'FAIL');

if (!addr0.startsWith('tb1q')) {
  console.error('FAIL: not tb1q prefix');
  process.exit(1);
}

// Round-trip via Address codec
const reEncoded = Address(TEST_NETWORK).encode(decoded);
if (reEncoded !== addr0) {
  console.error('FAIL: re-encode mismatch', addr0, reEncoded);
  process.exit(1);
}

console.log('OK');
