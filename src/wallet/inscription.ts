import {
  OP,
  Script,
  Transaction,
  p2tr,
  p2wpkh,
  selectUTXO,
  utils,
} from '@scure/btc-signer';
import { NETWORK, DUST_SATS } from './network';
import { addressAt, privKeyAt, pubKeyAt } from './derive';
import type { Wallet } from './derive';
import type { CachedUtxo } from './types';

const ENCODER = new TextEncoder();
const ORD_TAG = ENCODER.encode('ord');
const CT_TAG = new Uint8Array([0x01]);
const BODY_TAG = new Uint8Array([0x00]);

const POSTAGE_SATS = 1000n;

export type EphemeralKey = {
  priv: Uint8Array;
  xOnlyPub: Uint8Array;
};

export function generateEphemeralKey(): EphemeralKey {
  const priv = utils.randomPrivateKeyBytes();
  const xOnlyPub = utils.pubSchnorr(priv);
  return { priv, xOnlyPub };
}

export function buildEnvelopeScript(
  xOnlyPub: Uint8Array,
  contentType: string,
  body: Uint8Array,
): Uint8Array {
  const ct = ENCODER.encode(contentType);
  const ops: (Uint8Array | keyof typeof OP)[] = [
    xOnlyPub,
    'CHECKSIG',
    'OP_0',
    'IF',
    ORD_TAG,
    CT_TAG,
    ct,
    BODY_TAG,
  ];
  for (let i = 0; i < body.length; i += 520) {
    ops.push(body.slice(i, i + 520));
  }
  ops.push('ENDIF');
  return Script.encode(ops);
}

function bytesToHex(b: Uint8Array): string {
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
}

export type CommitPlan = {
  ephemeral: EphemeralKey;
  leafScript: Uint8Array;
  commitAddress: string;
  commitScript: Uint8Array;
  tapLeafScript: NonNullable<Parameters<Transaction['addInput']>[0]['tapLeafScript']>;
  tapInternalKey: Uint8Array;
};

export function prepareCommit(contentType: string, body: Uint8Array): CommitPlan {
  const ephemeral = generateEphemeralKey();
  const leafScript = buildEnvelopeScript(ephemeral.xOnlyPub, contentType, body);
  const out = p2tr(ephemeral.xOnlyPub, { script: leafScript }, NETWORK, true);
  if (!out.address) throw new Error('failed to build commit address');
  if (!out.tapLeafScript) throw new Error('failed to build tap leaf script');
  return {
    ephemeral,
    leafScript,
    commitAddress: out.address,
    commitScript: out.script,
    tapLeafScript: out.tapLeafScript,
    tapInternalKey: out.tapInternalKey,
  };
}

function buildRevealTx(
  plan: CommitPlan,
  commitTxid: string,
  commitValueSats: bigint,
  destAddr: string,
  postageSats: bigint,
): Transaction {
  const tx = new Transaction({ allowUnknownInputs: true, allowUnknownOutputs: true });
  tx.addInput({
    txid: commitTxid,
    index: 0,
    witnessUtxo: { script: plan.commitScript, amount: commitValueSats },
    tapLeafScript: plan.tapLeafScript,
    sequence: 0xfffffffd,
  });
  tx.addOutputAddress(destAddr, postageSats, NETWORK);
  tx.signIdx(plan.ephemeral.priv, 0);
  tx.finalize();
  return tx;
}

export type InscriptionPlan = {
  contentType: string;
  bodyBytes: number;
  postageSats: number;
  feeSatPerVb: number;
  revealVsize: number;
  revealFeeSats: number;
  commitOutputSats: number;
  commitFeeSats: number;
  totalFeeSats: number;
  commitHex: string;
  commitTxid: string;
  revealHex: string;
  revealTxid: string;
  destAddr: string;
};

export function buildInscription(args: {
  wallet: Wallet;
  utxos: CachedUtxo[];
  nextChangeIndex: number;
  nextRecvIndex: number;
  contentType: string;
  body: Uint8Array;
  feeSatPerVb: number;
}): InscriptionPlan {
  const {
    wallet,
    utxos,
    nextChangeIndex,
    nextRecvIndex,
    contentType,
    body,
    feeSatPerVb,
  } = args;

  const plan = prepareCommit(contentType, body);
  const destAddr = addressAt(wallet.recv, nextRecvIndex);

  // 1. Estimate reveal vsize using a placeholder commit txid (size is identical).
  const placeholderTxid = '0'.repeat(64);
  const revealProbeValue = POSTAGE_SATS + 100_000n; // any sufficient value
  const probeTx = buildRevealTx(plan, placeholderTxid, revealProbeValue, destAddr, POSTAGE_SATS);
  const revealVsize = probeTx.vsize;
  const revealFeeSats = BigInt(Math.ceil(revealVsize * feeSatPerVb));
  const commitOutputSats = POSTAGE_SATS + revealFeeSats;

  if (commitOutputSats < DUST_SATS) {
    throw new Error('commit output below dust');
  }

  // 2. Build the commit tx from the wpkh wallet using selectUTXO.
  const psbtInputs = utxos.map((u) => {
    const node = u.change ? wallet.change : wallet.recv;
    const pubkey = pubKeyAt(node, u.index);
    const script = p2wpkh(pubkey, NETWORK).script;
    return {
      txid: u.txid,
      index: u.vout,
      witnessUtxo: { script, amount: BigInt(u.valueSats) },
      sequence: 0xfffffffd,
    };
  });

  const changeAddress = addressAt(wallet.change, nextChangeIndex);
  const commitOutputs = [{ address: plan.commitAddress, amount: commitOutputSats }];

  const selected = selectUTXO(psbtInputs, commitOutputs, 'default', {
    feePerByte: BigInt(feeSatPerVb),
    changeAddress,
    network: NETWORK,
    createTx: true,
    dust: 294n as unknown as number,
  });
  if (!selected || !selected.tx) {
    throw new Error('insufficient funds for commit');
  }
  const commitTx = selected.tx as Transaction;

  for (let i = 0; i < commitTx.inputsLength; i++) {
    const ti = commitTx.getInput(i);
    const txidHex = bytesToHex(ti.txid as Uint8Array);
    const idx = ti.index as number;
    const matched = utxos.find((u) => u.txid === txidHex && u.vout === idx);
    if (!matched) throw new Error(`could not match commit input ${i}`);
    const node = matched.change ? wallet.change : wallet.recv;
    commitTx.signIdx(privKeyAt(node, matched.index), i);
  }
  commitTx.finalize();

  // 3. Now we know commit_txid; rebuild + sign reveal tx for real.
  const commitTxid = commitTx.id;
  const realRevealTx = buildRevealTx(plan, commitTxid, commitOutputSats, destAddr, POSTAGE_SATS);

  return {
    contentType,
    bodyBytes: body.byteLength,
    postageSats: Number(POSTAGE_SATS),
    feeSatPerVb,
    revealVsize,
    revealFeeSats: Number(revealFeeSats),
    commitOutputSats: Number(commitOutputSats),
    commitFeeSats: Number(selected.fee ?? 0n),
    totalFeeSats: Number((selected.fee ?? 0n) + revealFeeSats),
    commitHex: bytesToHex(commitTx.extract()),
    commitTxid,
    revealHex: bytesToHex(realRevealTx.extract()),
    revealTxid: realRevealTx.id,
    destAddr,
  };
}
