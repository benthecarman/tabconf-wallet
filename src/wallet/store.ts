import { useSyncExternalStore } from 'react';
import { addressAt, buildWallet, type Wallet } from './derive';
import { ensureMnemonic, importMnemonic, seedFromMnemonic } from './seed';
import {
  loadBroadcasts,
  loadNextChange,
  loadNextRecv,
  loadScanCache,
  saveBroadcasts,
  saveNextChange,
  saveNextRecv,
  saveScanCache,
  wipeWallet,
  appendBroadcast,
  type Broadcast,
} from './storage';
import { buildHistory, type HistoryRow } from './history';
import { scanWallet } from './scan';
import type { CachedUtxo } from './types';

export type WalletState = {
  mnemonic: string;
  wallet: Wallet;
  nextRecv: number;
  nextChange: number;
  lastUsedRecv: number;
  lastUsedChange: number;
  utxos: CachedUtxo[];
  scannedAt: number | null;
  tipHeight: number | null;
  scanning: boolean;
  scanError: string | null;
  history: HistoryRow[];
  loadingHistory: boolean;
  broadcasts: Broadcast[];
};

let state: WalletState = bootstrap();
const listeners = new Set<() => void>();

function bootstrap(): WalletState {
  const mnemonic = ensureMnemonic();
  const wallet = buildWallet(seedFromMnemonic(mnemonic));
  const cached = loadScanCache();
  return {
    mnemonic,
    wallet,
    nextRecv: loadNextRecv(),
    nextChange: loadNextChange(),
    lastUsedRecv: -1,
    lastUsedChange: -1,
    utxos: cached?.utxos ?? [],
    scannedAt: cached?.scannedAt ?? null,
    tipHeight: cached?.tipHeight ?? null,
    scanning: false,
    scanError: null,
    history: [],
    loadingHistory: false,
    broadcasts: loadBroadcasts(),
  };
}

function setState(patch: Partial<WalletState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export function subscribe(l: () => void) {
  listeners.add(l);
  return () => { listeners.delete(l); };
}

export function getState() {
  return state;
}

export function useWallet() {
  return useSyncExternalStore(subscribe, getState);
}

export function getReceiveAddress(): string {
  return addressAt(state.wallet.recv, state.nextRecv);
}

export function getReceiveAddressAt(index: number): string {
  return addressAt(state.wallet.recv, index);
}

export function nextReceiveAddress(): string {
  const next = state.nextRecv + 1;
  saveNextRecv(next);
  setState({ nextRecv: next });
  return addressAt(state.wallet.recv, next);
}

let lastScanAt = 0;

export async function refreshUtxos(force = false): Promise<void> {
  if (state.scanning) return;
  const now = Date.now();
  if (!force && now - lastScanAt < 10_000) return;
  lastScanAt = now;
  setState({ scanning: true, scanError: null });
  try {
    const { utxos, tipHeight, lastUsedRecv, lastUsedChange } = await scanWallet(state.wallet);
    const scannedAt = Date.now();
    saveScanCache({ utxos, scannedAt, tipHeight });
    const nextRecv = Math.max(state.nextRecv, lastUsedRecv + 1);
    const nextChange = Math.max(state.nextChange, lastUsedChange + 1);
    if (nextRecv !== state.nextRecv) saveNextRecv(nextRecv);
    if (nextChange !== state.nextChange) saveNextChange(nextChange);
    setState({
      utxos,
      scannedAt,
      tipHeight,
      scanning: false,
      nextRecv,
      nextChange,
      lastUsedRecv,
      lastUsedChange,
    });
    void refreshHistory();
  } catch (e) {
    setState({ scanning: false, scanError: e instanceof Error ? e.message : String(e) });
  }
}

export async function refreshHistory(): Promise<void> {
  setState({ loadingHistory: true });
  try {
    const rows = await buildHistory(state.wallet, state.lastUsedRecv, state.lastUsedChange);
    setState({ history: rows, loadingHistory: false });
  } catch {
    setState({ loadingHistory: false });
  }
}

export function recordBroadcast(b: Broadcast) {
  appendBroadcast(b);
  setState({ broadcasts: loadBroadcasts() });
}

export function totalBalanceSats(): number {
  return state.utxos.reduce((s, u) => s + u.valueSats, 0);
}

export function wipe() {
  wipeWallet();
  saveBroadcasts([]);
  state = bootstrap();
  listeners.forEach((l) => l());
}

export function importSeed(m: string) {
  importMnemonic(m);
  state = bootstrap();
  listeners.forEach((l) => l());
}
