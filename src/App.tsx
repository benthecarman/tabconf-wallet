import { useEffect, useState } from 'react';
import { WarningBanner } from './components/WarningBanner';
import { ReceiveTab } from './components/ReceiveTab';
import { BalanceTab } from './components/BalanceTab';
import { SendTab } from './components/SendTab';
import { HistoryTab } from './components/HistoryTab';
import { InscribeTab } from './components/InscribeTab';
import { refreshUtxos, useWallet, wipe } from './wallet/store';

type Tab = 'receive' | 'balance' | 'send' | 'inscribe' | 'history';

export function App() {
  const s = useWallet();
  const [tab, setTab] = useState<Tab>('receive');
  const [showSeed, setShowSeed] = useState(false);

  useEffect(() => {
    if (!s.scannedAt) void refreshUtxos(true);
  }, [s.scannedAt]);

  return (
    <div className="app">
      <div className="brand">
        <img src="/tabconf/logo.png" alt="TabConf 7" className="brand-logo" />
        <div>
          <h1>signet <span className="accent">wallet</span></h1>
          <span className="sub">Mutinynet · 30s blocks · ₿ has no value</span>
        </div>
      </div>
      <div className="hero">
        <img src="/tabconf/group.jpg" alt="TabConf community" />
        <div className="hero-veil">
          <div className="hero-tagline">
            Built for TABConf 7 — Technical · Accessible · Bitcoin · Community · Open source · Novel · Fun
          </div>
        </div>
      </div>
      <div className="marquee">
        <div className="marquee-track">
          <span>★ TECHNICAL ★ ACCESSIBLE ★ BITCOIN ★ COMMUNITY ★ OPEN SOURCE ★ NOVEL ★ FUN ★ SIGNET SATS HAVE NO VALUE ★</span>
          <span>★ TECHNICAL ★ ACCESSIBLE ★ BITCOIN ★ COMMUNITY ★ OPEN SOURCE ★ NOVEL ★ FUN ★ SIGNET SATS HAVE NO VALUE ★</span>
        </div>
      </div>
      <WarningBanner />

      <div className="tabs">
        <button className={tab === 'receive' ? 'active' : ''} onClick={() => setTab('receive')}>Receive</button>
        <button className={tab === 'balance' ? 'active' : ''} onClick={() => setTab('balance')}>Balance</button>
        <button className={tab === 'send' ? 'active' : ''} onClick={() => setTab('send')}>Send</button>
        <button className={tab === 'inscribe' ? 'active' : ''} onClick={() => setTab('inscribe')}>Inscribe</button>
        <button className={tab === 'history' ? 'active' : ''} onClick={() => setTab('history')}>History</button>
      </div>

      {tab === 'receive' && <ReceiveTab />}
      {tab === 'balance' && <BalanceTab />}
      {tab === 'send' && <SendTab />}
      {tab === 'inscribe' && <InscribeTab />}
      {tab === 'history' && <HistoryTab />}

      <div className="panel">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div className="muted">Wallet management</div>
          <div className="row">
            <button className="secondary" onClick={() => setShowSeed((v) => !v)}>
              {showSeed ? 'Hide seed' : 'Export seed'}
            </button>
            <button
              className="secondary"
              onClick={() => {
                if (confirm('Wipe wallet from this browser? Mnemonic will be lost.')) wipe();
              }}
            >
              Wipe wallet
            </button>
          </div>
        </div>
        {showSeed && (
          <>
            <div className="muted" style={{ marginTop: 12 }}>BIP39 mnemonic — anyone with this can spend your sats:</div>
            <div className="mono" style={{ marginTop: 6 }}>{s.mnemonic}</div>
          </>
        )}
      </div>
    </div>
  );
}
