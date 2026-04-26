import { useEffect, useState } from 'react';
import { broadcast } from '../api';
import { estimateFeeSatPerVb } from '../wallet/fee';
import { buildAndSign, decodeAddressIsValid, type SendResult } from '../wallet/psbt';
import { recordBroadcast, refreshUtxos, useWallet } from '../wallet/store';

export function SendTab() {
  const s = useWallet();
  const [destAddr, setDestAddr] = useState('');
  const [sendSats, setSendSats] = useState('');
  const [feeRate, setFeeRate] = useState(1);
  const [feeSuggested, setFeeSuggested] = useState<number | null>(null);
  const [preview, setPreview] = useState<SendResult | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    estimateFeeSatPerVb().then((r) => {
      setFeeSuggested(r);
      setFeeRate(r);
    });
  }, []);

  const sendSatsNum = Number(sendSats);
  const addrOk = !destAddr || decodeAddressIsValid(destAddr);
  const canBuild =
    addrOk && destAddr && Number.isFinite(sendSatsNum) && sendSatsNum > 0 && s.utxos.length > 0;

  const onBuild = () => {
    setErr(null);
    setStatus(null);
    setPreview(null);
    try {
      const r = buildAndSign(s.wallet, s.utxos, destAddr, sendSatsNum, feeRate, s.nextChange);
      setPreview(r);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  };

  const onBroadcast = async () => {
    if (!preview) return;
    setBusy(true);
    setErr(null);
    try {
      const txid = await broadcast(preview.hex);
      recordBroadcast({
        txid,
        hex: preview.hex,
        broadcastAt: Date.now(),
        destAddr,
        sendSats: sendSatsNum,
        feeSats: preview.feeSats,
      });
      setStatus(`Broadcast: ${txid}`);
      setPreview(null);
      setDestAddr('');
      setSendSats('');
      setTimeout(() => refreshUtxos(true), 15_000);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="panel">
      <h3 style={{ marginTop: 0 }}>Send</h3>

      <label>Destination address (signet, starts with <span className="mono">tb1</span>)</label>
      <input
        type="text"
        value={destAddr}
        onChange={(e) => { setDestAddr(e.target.value.trim()); setPreview(null); }}
        placeholder="tb1q…"
      />
      {destAddr && !addrOk && <div className="muted" style={{ color: 'var(--bad)' }}>Invalid signet address</div>}

      <label>Amount (sats)</label>
      <input
        type="number"
        value={sendSats}
        onChange={(e) => { setSendSats(e.target.value); setPreview(null); }}
        placeholder="10000"
      />

      <label>
        Fee rate: <span className="mono">{feeRate} sat/vB</span>
        {feeSuggested && feeSuggested !== feeRate && (
          <span className="muted"> (node suggests {feeSuggested})</span>
        )}
      </label>
      <input
        type="range"
        min={1}
        max={50}
        value={feeRate}
        onChange={(e) => { setFeeRate(Number(e.target.value)); setPreview(null); }}
      />

      <div className="row" style={{ marginTop: 12 }}>
        <button className="secondary" onClick={onBuild} disabled={!canBuild}>Build & sign</button>
        {preview && (
          <button className="primary" onClick={onBroadcast} disabled={busy}>
            {busy ? 'Broadcasting…' : 'Broadcast'}
          </button>
        )}
      </div>

      {err && <div className="warn" style={{ marginTop: 12 }}>{err}</div>}
      {status && <div className="warn" style={{ marginTop: 12, background: '#13301a', color: '#bdf2c8', borderColor: '#1f5a30' }}>{status}</div>}

      {preview && (
        <div className="panel" style={{ marginTop: 12, background: 'var(--panel-2)' }}>
          <div className="muted">Inputs ({preview.inputs.length})</div>
          {preview.inputs.map((u) => (
            <div className="mono" key={`${u.txid}:${u.vout}`}>
              {u.txid.slice(0, 12)}…:{u.vout} — {u.valueSats.toLocaleString()} sats
            </div>
          ))}
          <div className="muted" style={{ marginTop: 8 }}>Send</div>
          <div className="mono">{sendSatsNum.toLocaleString()} sats → {destAddr}</div>
          <div className="muted" style={{ marginTop: 8 }}>Fee</div>
          <div className="mono">{preview.feeSats.toLocaleString()} sats {preview.hasChange ? '· (change output added)' : ''}</div>
          <div className="muted" style={{ marginTop: 8 }}>txid (pre-broadcast)</div>
          <div className="mono">{preview.txid}</div>
        </div>
      )}
    </div>
  );
}
