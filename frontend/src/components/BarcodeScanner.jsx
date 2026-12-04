import React, { useEffect, useRef, useState } from 'react';
import { Camera } from 'lucide-react';
import { Dialog } from './Common';

function Camera_({ onScan, onClose }) {
  const video = useRef(null);
  const found = useRef(onScan);
  found.current = onScan;
  const [error, setError] = useState('');
  useEffect(() => {
    let controls, stopped = false;
    // Loaded on demand so the scanner library stays out of the main bundle.
    Promise.all([import('@zxing/browser'), import('@zxing/library')])
      .then(([{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }]) => new BrowserMultiFormatReader(new Map([
        [DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A]],
        [DecodeHintType.TRY_HARDER, true],
      ]), { delayBetweenScanAttempts: 150 }).decodeFromConstraints(
        // Back camera at HD: the browser default (640x480) blurs ISBN bars too much to decode.
        { video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } } },
        video.current,
        (result) => {
          if (!result || stopped) return;
          stopped = true;
          found.current(result.getText());
        },
      ))
      .then((c) => (stopped ? c.stop() : (controls = c)))
      .catch(() => setError('Kamera tidak bisa dibuka. Izinkan akses kamera atau ketik ISBN manual.'));
    return () => {
      stopped = true;
      controls?.stop();
    };
  }, []);
  return (
    <Dialog title="Scan barcode ISBN" onClose={onClose}>
      <video ref={video} muted playsInline className="scanner-video" />
      <p role="status">{error || 'Arahkan barcode ke kamera dengan jarak 15–25 cm sampai garisnya tajam dan memenuhi kotak.'}</p>
    </Dialog>
  );
}

export default function BarcodeScanner({ onScan }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="secondary" onClick={() => setOpen(true)}>
        <Camera size={18} aria-hidden="true" /> Scan kamera
      </button>
      {open && <Camera_ onClose={() => setOpen(false)} onScan={(code) => { setOpen(false); onScan(code); }} />}
    </>
  );
}
