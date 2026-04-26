import { TEST_NETWORK } from '@scure/btc-signer';

export const NETWORK = TEST_NETWORK;

export const ACCOUNT_PATH = "m/84'/1'/0'";

export const EXTERNAL = 0;
export const CHANGE = 1;

export const DUST_SATS = 294n;

export const TPUB_VERSIONS = {
  private: 0x04358394,
  public: 0x043587cf,
} as const;
