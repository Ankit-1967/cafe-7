import React, { useState } from 'react';
import { useCafe } from '../context/CafeContext';
import { 
  X, 
  RefreshCw, 
  Check, 
  AlertCircle, 
  FileSpreadsheet, 
  ExternalLink, 
  Copy, 
  HelpCircle,
  Clock,
  Sparkles,
  Layers,
  Tag
} from 'lucide-react';

export default function SheetSyncModal({ isOpen, onClose }) {
  const { 
    settings, 
    syncWithGoogleSheet, 
    isSyncingSheet, 
    sheetSyncError, 
    lastSyncedTime,
    menuItems,
    offers,
    banners
  } = useCafe();

  const [urlInput, setUrlInput] = useState(settings.googleSheetUrl || '');
  const [successMsg, setSuccessMsg] = useState('');
  const [showGuide, setShowGuide] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  if (!isOpen) return null;

  const handleSync = async (e) => {
    e.preventDefault();
    setSuccessMsg('');
    const result = await syncWithGoogleSheet(urlInput);
    if (result.success) {
      setSuccessMsg('Successfully synced Menu, Offers, Banners & Settings from Google Sheet!');
      setTimeout(() => setSuccessMsg(''), 5000);
    }
  };

  const copyScriptPath = () => {
    navigator.clipboard.writeText('src/backend/GoogleAppsScript.js');
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
      <div className="relative w-full max-w-xl rounded-3xl bg-[#14110f] border border-amber-900/30 p-6 shadow-2xl overflow-hidden">
        
        {/* Subtle Ambient Glow */}
        <div className="absolute top-0 right-0 w-48 h-48 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Modal Header */}
        <div className="flex items-center justify-between pb-4 border-b border-white/10 mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display font-black text-lg text-white flex items-center gap-2">
                Google Sheets Live Sync
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-bold">
                  v2.0 Realtime
                </span>
              </h3>
              <p className="text-xs text-stone-400">
                Update Menu, Banners, Offers & Prices straight from Google Sheets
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

        {/* Live Status Counter Badges */}
        <div className="grid grid-cols-3 gap-2 mb-5">
          <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/5 text-center">
            <span className="text-[10px] text-stone-400 block">Menu Items</span>
            <span className="text-sm font-black text-white">{menuItems.length} Loaded</span>
          </div>

          <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/5 text-center">
            <span className="text-[10px] text-stone-400 block">Active Offers</span>
            <span className="text-sm font-black text-amber-400">{offers.length} Offers</span>
          </div>

          <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/5 text-center">
            <span className="text-[10px] text-stone-400 block">Hero Banners</span>
            <span className="text-sm font-black text-rose-400">{banners.length} Slides</span>
          </div>
        </div>

        {/* URL Form */}
        <form onSubmit={handleSync} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-stone-300 mb-1.5 flex items-center justify-between">
              <span>Google Apps Script Web App URL:</span>
              {lastSyncedTime && (
                <span className="text-[10px] text-stone-500 font-normal flex items-center gap-1">
                  <Clock className="w-3 h-3 text-amber-500" /> Last synced: {lastSyncedTime}
                </span>
              )}
            </label>
            <div className="relative">
              <input
                type="url"
                required
                placeholder="https://script.google.com/macros/s/.../exec"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                className="w-full bg-[#1c1815] border border-amber-900/30 rounded-2xl px-4 py-3 text-xs text-white placeholder-stone-600 focus:outline-none focus:border-amber-500 transition-colors"
              />
            </div>
            <p className="text-[11px] text-stone-500 mt-1">
              Enter your deployed Google Apps Script Web App URL (Execute as: "Me", Access: "Anyone").
            </p>
          </div>

          {/* Error & Success Alerts */}
          {sheetSyncError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{sheetSyncError}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
              <Check className="w-4 h-4 flex-shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Action Button */}
          <div className="flex items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={isSyncingSheet}
              className="flex-1 py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-600 to-rose-600 hover:opacity-95 text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-warm-amber transition-all active:scale-95 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isSyncingSheet ? 'animate-spin' : ''}`} />
              <span>{isSyncingSheet ? 'Connecting & Syncing...' : 'Sync Now with Google Sheet'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowGuide(!showGuide)}
              className="px-4 py-3.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-stone-300 text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              <HelpCircle className="w-4 h-4 text-amber-400" />
              <span>{showGuide ? 'Hide Guide' : 'Setup Steps'}</span>
            </button>
          </div>
        </form>

        {/* Expandable Step-by-Step Guide */}
        {showGuide && (
          <div className="mt-5 p-4 rounded-2xl bg-black/40 border border-white/5 text-xs text-stone-300 space-y-3 animate-fadeIn">
            <h4 className="font-bold text-white flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              How to Setup Google Sheet in 3 Minutes:
            </h4>
            <ol className="list-decimal list-inside space-y-1.5 text-stone-400 text-[11px] leading-relaxed">
              <li>Open your Google Sheet and click <strong>Extensions &gt; Apps Script</strong>.</li>
              <li>
                Copy the backend code from{' '}
                <button
                  type="button"
                  onClick={copyScriptPath}
                  className="text-amber-400 hover:underline font-mono inline-flex items-center gap-1"
                >
                  src/backend/GoogleAppsScript.js
                  {copiedCode ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                </button>{' '}
                and paste it into the editor.
              </li>
              <li>Run the function <code className="bg-black/60 px-1 py-0.5 rounded text-amber-300">setupCafeSevenSheets()</code> once to create <strong>Menu, Offers, Banners &amp; Settings</strong> tabs automatically!</li>
              <li>Click <strong>Deploy &gt; New deployment &gt; Web app</strong>.</li>
              <li>Set <em>Execute as: Me</em> and <em>Who has access: Anyone</em>.</li>
              <li>Copy the Web App URL, paste it above, and click <strong>Sync Now</strong>!</li>
            </ol>
          </div>
        )}

      </div>
    </div>
  );
}
