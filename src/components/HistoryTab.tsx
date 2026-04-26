import { useEffect } from 'react';
import { refreshHistory, useWallet } from '../wallet/store';

function fmtTs(secs?: number) {
  if (!secs) return '';
  return new Date(secs * 1000).toLocaleString();
}

export function HistoryTab() {
  const s = useWallet();
  useEffect(() => { void refreshHistory(); }, [s.utxos, s.broadcasts]);

  return (
    <div className="panel">
      <h3 style={{ marginTop: 0 }}>History</h3>
      {s.loadingHistory && <div className="muted">Loading…</div>}
      {s.history.length === 0 && !s.loadingHistory && <div className="muted">No history yet.</div>}
      {s.history.map((h) => {
        const incoming = h.netSats >= 0;
        const tagClass = !h.confirmed ? 'pending' : incoming ? 'in' : 'out';
        const tagLabel = !h.confirmed ? 'pending' : incoming ? 'received' : 'sent';
        const amountColor = incoming ? 'var(--good)' : 'var(--bad)';
        const sign = incoming ? '+' : '';
        return (
          <div className="hist" key={h.txid}>
            <div>
              <span className={`tag ${tagClass}`}>{tagLabel}</span>{' '}
              <span className="muted">{fmtTs(h.time)}</span>
              <div className="mono">{h.txid.slice(0, 24)}…</div>
              <div className="muted">
                {h.confirmed ? `block ${h.height}` : 'mempool'} · fee {h.feeSats} sats
              </div>
            </div>
            <div className="mono" style={{ color: amountColor }}>
              {sign}{h.netSats.toLocaleString()}
            </div>
          </div>
        );
      })}
    </div>
  );
}
