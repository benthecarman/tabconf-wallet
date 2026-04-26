import { getAddressTxs, getTx, type EsploraTx } from '../api';
import { addressAt } from './derive';
import type { Wallet } from './derive';
import { cacheTx, getCachedTx, loadBroadcasts } from './storage';

export type HistoryRow = {
  txid: string;
  netSats: number;
  feeSats: number;
  height?: number;
  time?: number;
  confirmed: boolean;
};

async function fetchTxCached(txid: string): Promise<EsploraTx> {
  const cached = await getCachedTx<EsploraTx>(txid);
  if (cached && cached.status?.confirmed) return cached;
  const fresh = await getTx(txid);
  await cacheTx(txid, fresh);
  return fresh;
}

function buildOurAddressSet(w: Wallet, lastRecv: number, lastChange: number): Set<string> {
  const set = new Set<string>();
  for (let i = 0; i <= Math.max(lastRecv + 5, 5); i++) set.add(addressAt(w.recv, i));
  for (let i = 0; i <= Math.max(lastChange + 5, 5); i++) set.add(addressAt(w.change, i));
  return set;
}

export async function buildHistory(
  w: Wallet,
  lastRecv: number,
  lastChange: number,
): Promise<HistoryRow[]> {
  const ours = buildOurAddressSet(w, lastRecv, lastChange);

  const seenTxids = new Set<string>();
  const all: EsploraTx[] = [];

  for (const addr of ours) {
    let txs: EsploraTx[];
    try {
      txs = await getAddressTxs(addr);
    } catch {
      continue;
    }
    for (const t of txs) {
      if (seenTxids.has(t.txid)) continue;
      seenTxids.add(t.txid);
      all.push(t);
    }
  }

  // Pick up our local broadcasts (in case the indexer hasn't surfaced them yet).
  const broadcasts = loadBroadcasts();
  for (const b of broadcasts) {
    if (seenTxids.has(b.txid)) continue;
    try {
      const t = await fetchTxCached(b.txid);
      seenTxids.add(t.txid);
      all.push(t);
    } catch {
      // not visible to indexer yet — show a synthetic pending row
      seenTxids.add(b.txid);
      all.push({
        txid: b.txid,
        version: 2,
        locktime: 0,
        vin: [],
        vout: [{ scriptpubkey: '', scriptpubkey_address: b.destAddr, value: b.sendSats }],
        size: 0,
        weight: 0,
        fee: b.feeSats,
        status: { confirmed: false },
      });
    }
  }

  const rows: HistoryRow[] = all.map((t) => {
    let inSum = 0;
    let outSum = 0;
    for (const i of t.vin) {
      if (i.prevout?.scriptpubkey_address && ours.has(i.prevout.scriptpubkey_address)) {
        inSum += i.prevout.value;
      }
    }
    for (const o of t.vout) {
      if (o.scriptpubkey_address && ours.has(o.scriptpubkey_address)) {
        outSum += o.value;
      }
    }
    return {
      txid: t.txid,
      netSats: outSum - inSum,
      feeSats: t.fee,
      height: t.status.block_height,
      time: t.status.block_time,
      confirmed: t.status.confirmed,
    };
  });

  return rows.sort((a, b) => {
    if (a.confirmed !== b.confirmed) return a.confirmed ? 1 : -1;
    return (b.time ?? 0) - (a.time ?? 0);
  });
}
