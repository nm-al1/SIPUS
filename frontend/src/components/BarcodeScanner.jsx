import React, { useEffect, useRef, useState } from 'react';
import { Camera } from 'lucide-react';
import { Dialog } from './Common';

function Camera_({ onScan, onClose }) {
  const video = useRef(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let controls, stopped = false;
    // Loaded on demand so the scanner library stays out of the main bundle.
    Promise.all([import('@zxing/browser'), import('@zxing/library')])
      .then(([{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }]) => new BrowserMultiFormatReader(
        new Map([[DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A]]]),
      ).decodeFromVideoDevice(undefined, video.current, (result) => {
        if (!result || stopped) return;
        stopped = true;
        onScan(result.getText());
      }))
      .then((c) => (stopped ? c.stop() : (controls = c)))
      .catch(() => setError('Kamera tidak bisa dibuka. Izinkan akses kamera atau ketik ISBN manual.'));
    return () => {
      stopped = true;
      controls?.stop();
    };
  }, [onScan]);
  return (
    <Dialog title="Scan barcode ISBN" onClose={onClose}>
      <video ref={video} muted playsInline className="scanner-video" />
      <p role="status">{error || 'Arahkan barcode di belakang buku ke kamera.'}</p>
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
