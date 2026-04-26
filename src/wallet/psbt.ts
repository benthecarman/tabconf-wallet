import { Address, Transaction, p2wpkh, selectUTXO } from '@scure/btc-signer';
import { NETWORK } from './network';
import { addressAt, privKeyAt, pubKeyAt } from './derive';
import type { Wallet } from './derive';
import type { CachedUtxo } from './types';

export type SendResult = {
  hex: string;
  txid: string;
  feeSats: number;
  inputs: CachedUtxo[];
  hasChange: boolean;
};

function validateAddress(addr: string): void {
  Address(NETWORK).decode(addr);
}

export function decodeAddressIsValid(addr: string): boolean {
  try {
    validateAddress(addr);
    return true;
  } catch {
    return false;
  }
}

function bytesToHex(b: Uint8Array): string {
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
}

export function buildAndSign(
  w: Wallet,
  utxos: CachedUtxo[],
  destAddr: string,
  sendSats: number,
  feeSatPerVb: number,
  nextChangeIndex: number,
): SendResult {
  validateAddress(destAddr);
  const changeAddress = addressAt(w.change, nextChangeIndex);

  const psbtInputs = utxos.map((u) => {
    const node = u.change ? w.change : w.recv;
    const pubkey = pubKeyAt(node, u.index);
    const script = p2wpkh(pubkey, NETWORK).script;
    return {
      txid: u.txid,
      index: u.vout,
      witnessUtxo: { script, amount: BigInt(u.valueSats) },
      sequence: 0xfffffffd,
    };
  });

  const outputs = [{ address: destAddr, amount: BigInt(sendSats) }];

  const selected = selectUTXO(psbtInputs, outputs, 'default', {
    feePerByte: BigInt(feeSatPerVb),
    changeAddress,
    network: NETWORK,
    createTx: true,
    dust: 294n as unknown as number,
  });

  if (!selected || !selected.tx) {
    throw new Error('insufficient funds (or fee too high)');
  }

  const tx = selected.tx as Transaction;

  const usedUtxos: CachedUtxo[] = [];
  for (let i = 0; i < tx.inputsLength; i++) {
    const ti = tx.getInput(i);
    const txidHex = bytesToHex(ti.txid as Uint8Array);
    const idx = ti.index as number;
    const matched = utxos.find((u) => u.txid === txidHex && u.vout === idx);
    if (!matched) throw new Error(`could not match input ${i}`);
    usedUtxos.push(matched);
    const node = matched.change ? w.change : w.recv;
    tx.signIdx(privKeyAt(node, matched.index), i);
  }
  tx.finalize();

  return {
    hex: bytesToHex(tx.extract()),
    txid: tx.id,
    feeSats: Number(selected.fee ?? 0n),
    inputs: usedUtxos,
    hasChange: !!selected.change,
  };
}
