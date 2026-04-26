export type CachedUtxo = {
  txid: string;
  vout: number;
  valueSats: number;
  scriptHex: string;
  change: boolean;
  index: number;
  height: number;
};
