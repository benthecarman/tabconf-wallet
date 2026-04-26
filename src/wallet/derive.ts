import { HDKey } from '@scure/bip32';
import { p2wpkh } from '@scure/btc-signer';
import { ACCOUNT_PATH, NETWORK, TPUB_VERSIONS } from './network';

export type Wallet = {
  master: HDKey;
  account: HDKey;
  recv: HDKey;
  change: HDKey;
  fingerprintHex: string;
  accountTpub: string;
};

export function buildWallet(seed: Uint8Array): Wallet {
  const master = HDKey.fromMasterSeed(seed, TPUB_VERSIONS);
  const account = master.derive(ACCOUNT_PATH);
  const recv = account.deriveChild(0);
  const change = account.deriveChild(1);
  const fpInt = master.fingerprint;
  const fpBuf = new Uint8Array(4);
  new DataView(fpBuf.buffer).setUint32(0, fpInt, false);
  const fingerprintHex = [...fpBuf].map((b) => b.toString(16).padStart(2, '0')).join('');
  return {
    master,
    account,
    recv,
    change,
    fingerprintHex,
    accountTpub: account.publicExtendedKey,
  };
}

export function addressAt(node: HDKey, index: number): string {
  const child = node.deriveChild(index);
  if (!child.publicKey) throw new Error('no pubkey');
  const out = p2wpkh(child.publicKey, NETWORK);
  if (!out.address) throw new Error('no address');
  return out.address;
}

export function privKeyAt(node: HDKey, index: number): Uint8Array {
  const child = node.deriveChild(index);
  if (!child.privateKey) throw new Error('no privkey');
  return child.privateKey;
}

export function pubKeyAt(node: HDKey, index: number): Uint8Array {
  const child = node.deriveChild(index);
  if (!child.publicKey) throw new Error('no pubkey');
  return child.publicKey;
}
