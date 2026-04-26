import { getAddressInfo, getAddressUtxos, getTipHeight } from '../api';
import { addressAt } from './derive';
import type { Wallet } from './derive';
import type { CachedUtxo } from './types';

const GAP_LIMIT = 20;
const HARD_CEILING = 200;

async function scanChain(
  node: Wallet['recv'],
  isChange: boolean,
): Promise<{ utxos: CachedUtxo[]; lastUsedIndex: number }> {
  const utxos: CachedUtxo[] = [];
  let lastUsedIndex = -1;
  let consecutiveEmpty = 0;
  let i = 0;
  while (consecutiveEmpty < GAP_LIMIT && i < HARD_CEILING) {
    const addr = addressAt(node, i);
    const info = await getAddressInfo(addr);
    const used = info.chain_stats.tx_count + info.mempool_stats.tx_count > 0;
    if (used) {
      lastUsedIndex = i;
      consecutiveEmpty = 0;
      const u = await getAddressUtxos(addr);
      for (const x of u) {
        utxos.push({
          txid: x.txid,
          vout: x.vout,
          valueSats: x.value,
          scriptHex: '',
          change: isChange,
          index: i,
          height: x.status.block_height ?? 0,
        });
      }
    } else {
      consecutiveEmpty++;
    }
    i++;
  }
  return { utxos, lastUsedIndex };
}

export async function scanWallet(w: Wallet): Promise<{
  utxos: CachedUtxo[];
  tipHeight: number;
  lastUsedRecv: number;
  lastUsedChange: number;
}> {
  const tipHeight = await getTipHeight();
  const ext = await scanChain(w.recv, false);
  const chg = await scanChain(w.change, true);
  return {
    utxos: [...ext.utxos, ...chg.utxos],
    tipHeight,
    lastUsedRecv: ext.lastUsedIndex,
    lastUsedChange: chg.lastUsedIndex,
  };
}
