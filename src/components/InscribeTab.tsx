import { useEffect, useState } from 'react';
import { broadcast } from '../api';
import { estimateFeeSatPerVb } from '../wallet/fee';
import { buildInscription, type InscriptionPlan } from '../wallet/inscription';
import { recordBroadcast, refreshUtxos, useWallet } from '../wallet/store';

const MAX_BYTES = 100_000;

export function InscribeTab() {
  const s = useWallet();
  const [file, setFile] = useState<File | null>(null);
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [contentType, setContentType] = useState<string>('application/octet-stream');
  const [feeRate, setFeeRate] = useState(1);
  const [feeSuggested, setFeeSuggested] = useState<number | null>(null);
  const [plan, setPlan] = useState<InscriptionPlan | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    estimateFeeSatPerVb().then((r) => {
      setFeeSuggested(r);
      setFeeRate(r);
    });
  }, []);

  useEffect(() => {
    if (!file) return;
    let cancelled = false;
    file.arrayBuffer().then((buf) => {
      if (cancelled) return;
      const u8 = new Uint8Array(buf);
      setBytes(u8);
      setContentType(file.type || 'application/octet-stream');
      setPlan(null);
      if (file.type.startsWith('image/') || file.type === 'image/svg+xml') {
        setPreviewUrl(URL.createObjectURL(file));
      } else {
        setPreviewUrl(null);
      }
    });
    return () => { cancelled = true; };
  }, [file]);

  useEffect(() => {
    return () => { if (previewUrl) URL.revokeObjectURL(previewUrl); };
  }, [previewUrl]);

  const onPickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    setErr(null);
    setStatus(null);
    setPlan(null);
    if (f && f.size > MAX_BYTES) {
      setErr(`file too large (${f.size} bytes); demo cap is ${MAX_BYTES}`);
      setFile(null);
      return;
    }
    setFile(f);
  };

  const onPrepare = () => {
    setErr(null);
    setStatus(null);
    setPlan(null);
    if (!bytes) return;
    try {
      const p = buildInscription({
        wallet: s.wallet,
        utxos: s.utxos,
        nextChangeIndex: s.nextChange,
        nextRecvIndex: s.nextRecv,
        contentType,
        body: bytes,
        feeSatPerVb: feeRate,
      });
      setPlan(p);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  };

  const onInscribe = async () => {
    if (!plan) return;
    setBusy(true);
    setErr(null);
    setStatus('Broadcasting commit…');
    try {
      const commitId = await broadcast(plan.commitHex);
      recordBroadcast({
        txid: commitId,
        hex: plan.commitHex,
        broadcastAt: Date.now(),
        destAddr: '[commit]',
        sendSats: plan.commitOutputSats,
        feeSats: plan.commitFeeSats,
      });
      setStatus(`Commit ${commitId.slice(0, 16)}… in mempool. Broadcasting reveal…`);
      const revealId = await broadcast(plan.revealHex);
      recordBroadcast({
        txid: revealId,
        hex: plan.revealHex,
        broadcastAt: Date.now(),
        destAddr: plan.destAddr,
        sendSats: plan.postageSats,
        feeSats: plan.revealFeeSats,
      });
      setStatus(`Inscribed! Commit: ${commitId} · Reveal: ${revealId}`);
      setFile(null);
      setBytes(null);
      setPlan(null);
      setPreviewUrl(null);
      setTimeout(() => refreshUtxos(true), 15_000);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="panel">
      <h3 style={{ marginTop: 0 }}>Inscribe</h3>
      <div className="muted" style={{ marginBottom: 12 }}>
        Ordinals-style inscription via taproot commit/reveal. The data goes in the witness of
        the reveal tx, posted to a fresh receive address (postage = 1000 sats).
      </div>

      <label>File to inscribe (max {MAX_BYTES.toLocaleString()} bytes)</label>
      <input type="file" onChange={onPickFile} />

      {file && bytes && (
        <div className="panel" style={{ marginTop: 12, background: 'var(--panel-2)' }}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <div>
              <div className="mono">{file.name}</div>
              <div className="muted">
                {contentType} · {bytes.byteLength.toLocaleString()} bytes
              </div>
            </div>
            {previewUrl && (
              <img src={previewUrl} alt="preview" style={{ maxWidth: 120, maxHeight: 120, borderRadius: 6 }} />
            )}
          </div>
        </div>
      )}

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
        onChange={(e) => { setFeeRate(Number(e.target.value)); setPlan(null); }}
      />

      <div className="row" style={{ marginTop: 12 }}>
        <button className="secondary" onClick={onPrepare} disabled={!bytes || s.utxos.length === 0}>
          Build commit + reveal
        </button>
        {plan && (
          <button className="primary" onClick={onInscribe} disabled={busy}>
            {busy ? 'Broadcasting…' : 'Inscribe (broadcast both)'}
          </button>
        )}
      </div>

      {err && <div className="warn" style={{ marginTop: 12 }}>{err}</div>}
      {status && (
        <div className="warn" style={{ marginTop: 12, background: '#13301a', color: '#bdf2c8', borderColor: '#1f5a30' }}>
          {status}
        </div>
      )}

      {plan && (
        <div className="panel" style={{ marginTop: 12, background: 'var(--panel-2)' }}>
          <div className="muted">Commit</div>
          <div className="mono">→ {plan.commitOutputSats.toLocaleString()} sats to {plan.commitTxid.slice(0, 16)}…:0</div>
          <div className="muted">commit fee {plan.commitFeeSats} sats</div>
          <div className="muted" style={{ marginTop: 8 }}>Reveal ({plan.revealVsize} vB)</div>
          <div className="mono">→ {plan.postageSats} sats to {plan.destAddr.slice(0, 16)}…</div>
          <div className="muted">reveal fee {plan.revealFeeSats} sats</div>
          <div style={{ marginTop: 8 }}>
            <b>Total fee</b>: {plan.totalFeeSats.toLocaleString()} sats at {plan.feeSatPerVb} sat/vB
          </div>
        </div>
      )}
    </div>
  );
}
