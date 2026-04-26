import { useEffect, useRef } from 'react';
import QRCode from 'qrcode';

export function Qr({ text, size = 220 }: { text: string; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    QRCode.toCanvas(ref.current, text, { width: size, margin: 1 });
  }, [text, size]);
  return (
    <div className="qrwrap">
      <canvas ref={ref} />
    </div>
  );
}
