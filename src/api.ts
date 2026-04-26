export const API_BASE = 'https://mutinynet.com/api';

const DEFAULT_TIMEOUT_MS = 30_000;

function timed(ms = DEFAULT_TIMEOUT_MS): { signal: AbortSignal; cancel: () => void } {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(new Error(`timeout after ${ms}ms`)), ms);
  return { signal: c.signal, cancel: () => clearTimeout(t) };
}

async function getJson<T>(path: string, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<T> {
  const t = timed(timeoutMs);
  try {
    const res = await fetch(`${API_BASE}${path}`, { signal: t.signal });
    if (!res.ok) throw new Error(`${path} → ${res.status} ${await res.text()}`);
    return (await res.json()) as T;
  } finally {
    t.cancel();
  }
}

async function getText(path: string, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<string> {
  const t = timed(timeoutMs);
  try {
    const res = await fetch(`${API_BASE}${path}`, { signal: t.signal });
    if (!res.ok) throw new Error(`${path} → ${res.status} ${await res.text()}`);
    return await res.text();
  } finally {
    t.cancel();
  }
}

export type EsploraStatus = {
  confirmed: boolean;
  block_height?: number;
  block_hash?: string;
  block_time?: number;
};

export type EsploraUtxo = {
  txid: string;
  vout: number;
  value: number;
  status: EsploraStatus;
};

export type EsploraVin = {
  txid: string;
  vout: number;
  prevout: { scriptpubkey: string; scriptpubkey_address?: string; value: number };
  sequence: number;
};

export type EsploraVout = {
  scriptpubkey: string;
  scriptpubkey_address?: string;
  value: number;
};

export type EsploraTx = {
  txid: string;
  version: number;
  locktime: number;
  vin: EsploraVin[];
  vout: EsploraVout[];
  size: number;
  weight: number;
  fee: number;
  status: EsploraStatus;
};

export type EsploraAddress = {
  address: string;
  chain_stats: { funded_txo_count: number; spent_txo_count: number; tx_count: number };
  mempool_stats: { funded_txo_count: number; spent_txo_count: number; tx_count: number };
};

export const getTipHeight = () => getText('/blocks/tip/height').then(Number);

export const getFeeEstimates = () => getJson<Record<string, number>>('/fee-estimates');

export const getAddressInfo = (addr: string) => getJson<EsploraAddress>(`/address/${addr}`);

export const getAddressUtxos = (addr: string) => getJson<EsploraUtxo[]>(`/address/${addr}/utxo`);

export const getAddressTxs = (addr: string) => getJson<EsploraTx[]>(`/address/${addr}/txs`);

export const getTx = (txid: string) => getJson<EsploraTx>(`/tx/${txid}`);

export async function broadcast(hex: string): Promise<string> {
  const t = timed();
  try {
    const res = await fetch(`${API_BASE}/tx`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: hex,
      signal: t.signal,
    });
    const text = (await res.text()).trim();
    if (!res.ok) throw new Error(`broadcast failed: ${res.status} ${text}`);
    return text;
  } finally {
    t.cancel();
  }
}
