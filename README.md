# TabConf Wallet

A browser-based Bitcoin wallet for **Mutinynet signet** (~30s blocks).

Each visitor gets a personal wallet stored entirely in their browser. Mnemonic, indexes, and broadcast history live in `localStorage`; tx data is cached in IndexedDB.

The wallet's only data source is the public Esplora API at `https://mutinynet.com/api`. UTXO discovery and tx history come from address-based queries (gap limit 20).

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:5173.

## Funding

Visit https://faucet.mutinynet.com/ and paste a receive address from this wallet. Refresh balance after ~30s.

## Warning

This is signet only. Coins have no value. Do **not** paste a real mnemonic.
