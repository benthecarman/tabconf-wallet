import { getReceiveAddress, nextReceiveAddress, useWallet } from '../wallet/store';
import { Qr } from '../ui/Qr';
import { useState } from 'react';

export function ReceiveTab() {
  const s = useWallet();
  const [addr, setAddr] = useState(() => getReceiveAddress());

  return (
    <div className="panel">
      <h3 style={{ marginTop: 0 }}>Receive</h3>
      <div className="muted">
        Address index <span className="mono">{s.nextRecv}</span> on path{' '}
        <span className="mono">m/84'/1'/0'/0/{s.nextRecv}</span>
      </div>
      <Qr text={addr} />
      <div className="mono" style={{ textAlign: 'center', marginBottom: 12 }}>{addr}</div>
      <div className="row">
        <button className="secondary" onClick={() => navigator.clipboard.writeText(addr)}>
          Copy
        </button>
        <button className="secondary" onClick={() => setAddr(nextReceiveAddress())}>
          Next address
        </button>
      </div>
      <p className="muted" style={{ marginTop: 16 }}>
        Get test sats from{' '}
        <a href="https://faucet.mutinynet.com/" target="_blank" rel="noreferrer">
          faucet.mutinynet.com
        </a>
        . Mutinynet confirms in ~30s.
      </p>
    </div>
  );
}
