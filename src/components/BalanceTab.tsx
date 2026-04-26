import { refreshUtxos, totalBalanceSats, useWallet } from '../wallet/store';

function fmtSats(n: number) {
  return n.toLocaleString('en-US');
}

function timeAgo(ts: number | null) {
  if (!ts) return 'never';
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  return `${Math.floor(m / 60)}h ago`;
}

export function BalanceTab() {
  const s = useWallet();
  const total = totalBalanceSats();

  return (
    <div className="panel">
      <h3 style={{ marginTop: 0 }}>Balance</h3>
      <div className="balance">
        {fmtSats(total)}
        <span className="unit">sats</span>
      </div>
      <div className="muted" style={{ margin: '8px 0' }}>
        {s.utxos.length} UTXO{s.utxos.length === 1 ? '' : 's'} · last scan {timeAgo(s.scannedAt)}
        {s.tipHeight ? ` · tip ${s.tipHeight}` : ''}
      </div>
      <div className="row" style={{ marginBottom: 12 }}>
        <button className="primary" onClick={() => refreshUtxos(true)} disabled={s.scanning}>
          {s.scanning ? 'Scanning…' : 'Refresh'}
        </button>
      </div>
      {s.scanError && <div className="warn">{s.scanError}</div>}
      <div>
        {s.utxos.map((u) => (
          <div className="utxo" key={`${u.txid}:${u.vout}`}>
            <div>
              <div className="mono">{u.txid.slice(0, 16)}…:{u.vout}</div>
              <div className="muted">
                {u.change ? 'change' : 'recv'} #{u.index} · height {u.height || 'mempool'}
              </div>
            </div>
            <div className="mono">{fmtSats(u.valueSats)} sats</div>
          </div>
        ))}
        {s.utxos.length === 0 && !s.scanning && (
          <div className="muted">No UTXOs yet. Send sats to a receive address and refresh.</div>
        )}
      </div>
    </div>
  );
}
