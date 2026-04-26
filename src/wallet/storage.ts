import type { CachedUtxo } from './types';

const KEYS = {
  mnemonic: 'wallet.v1.mnemonic',
  nextRecv: 'wallet.v1.nextRecvIndex',
  nextChange: 'wallet.v1.nextChangeIndex',
  broadcasts: 'wallet.v1.broadcasts',
  scanCache: 'wallet.v1.scanCache',
  createdAt: 'wallet.v1.createdAt',
} as const;

export type Broadcast = {
  txid: string;
  hex: string;
  broadcastAt: number;
  destAddr: string;
  sendSats: number;
  feeSats: number;
};

export type ScanCache = {
  utxos: CachedUtxo[];
  scannedAt: number;
  tipHeight: number;
};

const get = (k: string) => localStorage.getItem(k);
const set = (k: string, v: string) => localStorage.setItem(k, v);
const del = (k: string) => localStorage.removeItem(k);

export const loadMnemonic = () => get(KEYS.mnemonic);
export const saveMnemonic = (m: string) => {
  set(KEYS.mnemonic, m);
  if (!get(KEYS.createdAt)) set(KEYS.createdAt, String(Date.now()));
};

export const loadNextRecv = () => Number(get(KEYS.nextRecv) ?? 0);
export const saveNextRecv = (n: number) => set(KEYS.nextRecv, String(n));

export const loadNextChange = () => Number(get(KEYS.nextChange) ?? 0);
export const saveNextChange = (n: number) => set(KEYS.nextChange, String(n));

export const loadBroadcasts = (): Broadcast[] => {
  const v = get(KEYS.broadcasts);
  if (!v) return [];
  try { return JSON.parse(v); } catch { return []; }
};
export const saveBroadcasts = (bs: Broadcast[]) => set(KEYS.broadcasts, JSON.stringify(bs));
export const appendBroadcast = (b: Broadcast) => saveBroadcasts([b, ...loadBroadcasts()]);

export const loadScanCache = (): ScanCache | null => {
  const v = get(KEYS.scanCache);
  if (!v) return null;
  try { return JSON.parse(v); } catch { return null; }
};
export const saveScanCache = (c: ScanCache) => set(KEYS.scanCache, JSON.stringify(c));

export const wipeWallet = () => {
  for (const k of Object.values(KEYS)) del(k);
};

const TX_DB = 'wallet';
const TX_STORE = 'txCache';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(TX_DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(TX_STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function cacheTx(txid: string, data: unknown): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(TX_STORE, 'readwrite');
    tx.objectStore(TX_STORE).put(data, txid);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getCachedTx<T>(txid: string): Promise<T | undefined> {
  const db = await openDb();
  return new Promise<T | undefined>((resolve, reject) => {
    const tx = db.transaction(TX_STORE, 'readonly');
    const req = tx.objectStore(TX_STORE).get(txid);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}
