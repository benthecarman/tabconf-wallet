import { generateMnemonic, mnemonicToSeedSync, validateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english';
import { loadMnemonic, saveMnemonic } from './storage';

export function ensureMnemonic(): string {
  const existing = loadMnemonic();
  if (existing && validateMnemonic(existing, wordlist)) return existing;
  const m = generateMnemonic(wordlist, 256);
  saveMnemonic(m);
  return m;
}

export function importMnemonic(m: string): void {
  const cleaned = m.trim().replace(/\s+/g, ' ').toLowerCase();
  if (!validateMnemonic(cleaned, wordlist)) throw new Error('invalid mnemonic');
  saveMnemonic(cleaned);
}

export function seedFromMnemonic(m: string): Uint8Array {
  return mnemonicToSeedSync(m);
}
