import React, { useState, useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import {
  X,
  QrCode,
  Download,
  Copy,
  Check,
  ExternalLink,
  Printer,
  Sparkles,
  Wifi,
  Globe,
  Smartphone
} from 'lucide-react';

export default function TableQRStudioModal({ isOpen, onClose }) {
  const [qrMode, setQrMode] = useState('table'); // 'table' | 'takeaway'
  const [tableNumber, setTableNumber] = useState(1);
  const [baseDomainType, setBaseDomainType] = useState('custom'); // 'wifi' | 'localhost' | 'custom'
  const [customDomain, setCustomDomain] = useState('https://cafe-7-amb.vercel.app');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const printCardRef = useRef(null);

  // Network IP detected during Vite startup
  const wifiHost = '192.168.29.111:5173';

  // Compute active target URL
  const getActiveUrl = () => {
    let base = `http://${wifiHost}`;
    if (baseDomainType === 'localhost') {
      base = window.location.origin || 'http://localhost:5173';
    } else if (baseDomainType === 'custom') {
      base = customDomain.trim().replace(/\/+$/, '');
    }
    return qrMode === 'takeaway' ? `${base}/?takeaway` : `${base}/?table=${tableNumber}`;
  };

  const activeUrl = getActiveUrl();

  // Generate QR code data URL whenever mode, table number or URL changes
  useEffect(() => {
    if (!isOpen) return;
    QRCode.toDataURL(activeUrl, {
      width: 450,
      margin: 2,
      color: {
        dark: '#0d0b0a',
        light: '#ffffff',
      },
    })
      .then((url) => setQrDataUrl(url))
      .catch((err) => console.error(err));
  }, [qrMode, tableNumber, baseDomainType, customDomain, isOpen, activeUrl]);

  if (!isOpen) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(activeUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleDownload = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download =
      qrMode === 'takeaway'
        ? 'CafeSeven_Takeaway_QR.png'
        : `CafeSeven_Table_${tableNumber}_QR.png`;
    a.click();
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
      <div className="relative w-full max-w-2xl rounded-3xl bg-[#14110f] border border-amber-900/30 p-6 shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto">

        {/* Subtle Ambient Glow */}
        <div className="absolute top-0 right-0 w-56 h-56 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Modal Header */}
        <div className="flex items-center justify-between pb-4 border-b border-white/10 mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display font-black text-lg text-white flex items-center gap-2">
                Table QR Code Studio
                <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-bold">
                  Dine-In System
                </span>
              </h3>
              <p className="text-xs text-stone-400">
                Generate, test, download, and print instant contactless ordering QR codes
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-stone-400 hover:text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Studio Content Grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">

          {/* Left: Controls & Selector (6 cols) */}
          <div className="md:col-span-6 space-y-5">

            {/* QR Type Selector (Counter Takeaway vs Table Dine-In) */}
            <div>
              <label className="block text-xs font-bold text-stone-300 mb-2">
                Select QR Type / Table Number:
              </label>

              <button
                type="button"
                onClick={() => setQrMode('takeaway')}
                className={`w-full mb-2.5 py-2 px-3 rounded-xl text-xs font-extrabold transition-all flex items-center justify-center gap-1.5 ${qrMode === 'takeaway'
                    ? 'bg-amber-500 text-black shadow-warm-amber'
                    : 'bg-white/5 hover:bg-white/10 text-stone-300 border border-white/10'
                  }`}
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>Counter Takeaway QR (?takeaway)</span>
              </button>

              <div className="grid grid-cols-5 gap-2">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => {
                      setQrMode('table');
                      setTableNumber(num);
                    }}
                    className={`py-2 rounded-xl text-xs font-extrabold transition-all ${qrMode === 'table' && tableNumber === num
                        ? 'bg-amber-500 text-black shadow-warm-amber scale-105'
                        : 'bg-white/5 hover:bg-white/10 text-stone-300 border border-white/5'
                      }`}
                  >
                    #{num}
                  </button>
                ))}
              </div>
            </div>

            {/* Network / Domain URL Mode Switcher */}
            <div>
              <label className="block text-xs font-bold text-stone-300 mb-1.5">
                QR Destination URL:
              </label>

              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-black/60 border border-white/10 text-xs font-semibold mb-2">
                <button
                  type="button"
                  onClick={() => setBaseDomainType('wifi')}
                  className={`py-1.5 rounded-lg flex items-center justify-center gap-1 transition-all ${baseDomainType === 'wifi'
                      ? 'bg-amber-500 text-black font-extrabold shadow-warm-amber'
                      : 'text-stone-400 hover:text-white'
                    }`}
                  title="Phone can scan this on same Wi-Fi"
                >
                  <Wifi className="w-3.5 h-3.5" />
                  <span>Wi-Fi IP</span>
                </button>

                <button
                  type="button"
                  onClick={() => setBaseDomainType('localhost')}
                  className={`py-1.5 rounded-lg flex items-center justify-center gap-1 transition-all ${baseDomainType === 'localhost'
                      ? 'bg-amber-500 text-black font-extrabold shadow-warm-amber'
                      : 'text-stone-400 hover:text-white'
                    }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Local</span>
                </button>

                <button
                  type="button"
                  onClick={() => setBaseDomainType('custom')}
                  className={`py-1.5 rounded-lg flex items-center justify-center gap-1 transition-all ${baseDomainType === 'custom'
                      ? 'bg-amber-500 text-black font-extrabold shadow-warm-amber'
                      : 'text-stone-400 hover:text-white'
                    }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>Public</span>
                </button>
              </div>

              {baseDomainType === 'custom' && (
                <input
                  type="url"
                  placeholder="https://your-domain.com"
                  value={customDomain}
                  onChange={(e) => setCustomDomain(e.target.value)}
                  className="w-full bg-[#1c1815] border border-amber-900/30 rounded-xl px-3 py-2 text-xs text-white placeholder-stone-600 focus:outline-none focus:border-amber-500"
                />
              )}

              <p className="text-[11px] text-stone-400 mt-1.5 break-all font-mono bg-black/40 p-2 rounded-xl border border-white/5">
                {activeUrl}
              </p>
            </div>

            {/* Quick Actions */}
            <div className="flex flex-col gap-2 pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownload}
                  className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-black font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-warm-amber transition-all active:scale-95"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PNG</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopy}
                  className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-xs flex items-center gap-1.5 border border-white/10 transition-all active:scale-95"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedLink ? 'Copied!' : 'Copy Link'}</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={activeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-stone-300 hover:text-white text-xs font-semibold flex items-center justify-center gap-1.5 border border-white/5 transition-all"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-amber-400" />
                  <span>{qrMode === 'takeaway' ? 'Test Takeaway Link' : `Test Table #${tableNumber} Link`}</span>
                </a>

                <button
                  type="button"
                  onClick={handlePrint}
                  className="px-3.5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-stone-300 hover:text-white text-xs font-semibold flex items-center gap-1.5 border border-white/5 transition-all"
                  title="Print Table Tent"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print</span>
                </button>
              </div>
            </div>

          </div>

          {/* Right: Print-Ready Acrylic Table Tent Stand Card (6 cols) */}
          <div className="md:col-span-6 flex justify-center">
            <div
              ref={printCardRef}
              className="relative w-full max-w-xs rounded-2xl bg-white text-black p-5 shadow-2xl flex flex-col items-center text-center border-4 border-amber-500/80"
            >
              {/* Brand Top */}
              <div className="flex items-center gap-2 mb-2">
                <div className="w-7 h-7 rounded-lg bg-amber-500 text-black font-black text-sm flex items-center justify-center">
                  7
                </div>
                <span className="font-display font-black text-base tracking-tight text-black">
                  CAFE <span className="text-amber-600">SEVEN</span>
                </span>
              </div>

              <p className="text-[10px] text-stone-600 uppercase tracking-widest font-extrabold mb-3">
                Amb, Himachal Pradesh
              </p>

              {/* Table Number / Mode Pill */}
              <div className="px-4 py-1 rounded-full bg-black text-white text-xs font-black tracking-wider uppercase mb-3 shadow">
                {qrMode === 'takeaway' ? 'COUNTER TAKEAWAY' : `TABLE #${tableNumber}`}
              </div>

              {/* QR Image */}
              <div className="p-2 rounded-xl bg-white border-2 border-stone-200 shadow-inner mb-3">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={qrMode === 'takeaway' ? 'Counter Takeaway QR' : `Table ${tableNumber} QR`}
                    className="w-48 h-48 object-contain"
                  />
                ) : (
                  <div className="w-48 h-48 bg-stone-100 flex items-center justify-center text-xs text-stone-400">
                    Generating...
                  </div>
                )}
              </div>

              {/* Bottom Instructions */}
              <div className="space-y-1">
                <p className="text-xs font-black text-stone-900 flex items-center justify-center gap-1">
                  <Smartphone className="w-3.5 h-3.5 text-amber-600" />
                  SCAN WITH PHONE CAMERA
                </p>
                <p className="text-[10px] text-stone-500">
                  Instant Contactless Menu, Order & UPI Payment
                </p>
              </div>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
