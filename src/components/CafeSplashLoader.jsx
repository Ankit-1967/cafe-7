import React, { useEffect, useState } from 'react';

const BRAND_LETTERS = [
  { char: 'C', isAccent: false },
  { char: 'A', isAccent: false },
  { char: 'F', isAccent: false },
  { char: 'E', isAccent: false },
  { char: ' ', isAccent: false },
  { char: '7', isAccent: true },
];

export default function CafeSplashLoader({ isVisible }) {
  const [shouldRender, setShouldRender] = useState(isVisible);

  useEffect(() => {
    if (isVisible) {
      setShouldRender(true);
      return;
    }
    const timer = setTimeout(() => setShouldRender(false), 450);
    return () => clearTimeout(timer);
  }, [isVisible]);

  useEffect(() => {
    if (!shouldRender) return;

    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;

    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, [shouldRender]);

  if (!shouldRender) return null;

  return (
    <div
      className={`fixed inset-0 z-[100] bg-[#0d0b0a] flex flex-col items-center justify-center px-6 overscroll-none transition-opacity duration-500 ${isVisible ? 'opacity-100 pointer-events-auto touch-none' : 'opacity-0 pointer-events-none'
        }`}
    >
      {/* Warm Ambient Espresso & Crimson Glow */}
      <div className="absolute w-80 h-80 rounded-full bg-amber-500/15 blur-[130px] pointer-events-none" />
      <div className="absolute w-72 h-72 rounded-full bg-rose-600/15 blur-[120px] translate-x-12 translate-y-12 pointer-events-none" />

      <div className="relative flex flex-col items-center text-center space-y-6">
        {/* Glowing Brand Emblem */}
        <div className="relative w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-500 to-rose-700 flex items-center justify-center font-display font-black text-4xl text-white shadow-warm-amber">
          7
          <span className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-amber-400 ring-4 ring-[#0d0b0a] animate-ping" />
          <span className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-amber-400 ring-4 ring-[#0d0b0a]" />
        </div>

        {/* Letter-by-Letter Animated CAFE 7 */}
        <div className="font-display font-black text-5xl sm:text-6xl tracking-[0.16em] select-none flex items-center justify-center">
          {BRAND_LETTERS.map((item, idx) =>
            item.char === ' ' ? (
              <span key={idx} className="w-4 sm:w-5" />
            ) : (
              <span
                key={idx}
                style={{ animationDelay: `${idx * 150}ms` }}
                className={`animate-cafe-letter ${item.isAccent
                    ? 'text-transparent bg-clip-text bg-gradient-to-br from-amber-400 via-amber-300 to-rose-500 drop-shadow-[0_0_20px_rgba(245,158,11,0.55)]'
                    : 'text-white'
                  }`}
              >
                {item.char}
              </span>
            )
          )}
        </div>

        {/* Subtitle & Progress Shimmer */}
        <div className="space-y-3">
          <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.28em] text-stone-400">
            Fast Food & Specialty Coffee • Amb
          </p>
          <div className="w-48 h-1 rounded-full bg-white/10 overflow-hidden mx-auto">
            <div className="w-2/5 h-full rounded-full bg-gradient-to-r from-amber-500 via-amber-300 to-rose-500 animate-cafe-bar" />
          </div>
        </div>
      </div>
    </div>
  );
}
