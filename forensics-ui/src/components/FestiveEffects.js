import React, { useEffect, useRef } from 'react';

export function SantaHatIcon({ className = 'w-7 h-7' }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M12 44C14 26 26 12 43 13C49 13.4 54 18 55 24C49 21 43 22 39 26C36 29 36 35 39 42L12 44Z"
        fill="#DC2626"
      />
      <path
        d="M18 41C21 28 30 18 42 17.5C34 22 28 30 27 41H18Z"
        fill="#EF4444"
        opacity="0.65"
      />
      <circle cx="54" cy="25" r="6" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />
      <rect x="8" y="40" width="38" height="10" rx="5" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />
    </svg>
  );
}

export function SantaClausIllustration({ className = 'w-16 h-16' }) {
  return (
    <svg
      viewBox="0 0 96 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path d="M22 34C25 14 42 6 60 10C69 12 76 19 78 28C70 23 62 24 58 29L22 34Z" fill="#DC2626" />
      <circle cx="78" cy="30" r="6.5" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />
      <path d="M18 88C20 72 31 64 48 64C65 64 76 72 78 88H18Z" fill="#DC2626" />
      <rect x="44" y="66" width="8" height="22" rx="3" fill="#FFFFFF" />
      <circle cx="48" cy="45" r="18" fill="#FDE2C8" />
      <circle cx="37" cy="48" r="3.2" fill="#FDA4AF" opacity="0.75" />
      <circle cx="59" cy="48" r="3.2" fill="#FDA4AF" opacity="0.75" />
      <circle cx="41.5" cy="42" r="2.2" fill="#1E293B" />
      <circle cx="54.5" cy="42" r="2.2" fill="#1E293B" />
      <circle cx="42.2" cy="41.3" r="0.7" fill="#FFFFFF" />
      <circle cx="55.2" cy="41.3" r="0.7" fill="#FFFFFF" />
      <path
        d="M29 48C29 63 38 74 48 74C58 74 67 63 67 48C63 52 57 53 48 53C39 53 33 52 29 48Z"
        fill="#FFFFFF"
        stroke="#E2E8F0"
        strokeWidth="1.2"
      />
      <path
        d="M48 49C44 46 37 47 34 51C39 54 45 53 48 51C51 53 57 54 62 51C59 47 52 46 48 49Z"
        fill="#F8FAFC"
        stroke="#E2E8F0"
        strokeWidth="1"
      />
      <circle cx="48" cy="46.5" r="3" fill="#FB7185" />
      <path d="M44 55C46 57.5 50 57.5 52 55" stroke="#9F1239" strokeWidth="1.8" strokeLinecap="round" />
      <rect x="23" y="27" width="50" height="10" rx="5" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />
    </svg>
  );
}

export function ChristmasTreeIllustration({ className = 'w-14 h-16' }) {
  return (
    <svg
      viewBox="0 0 80 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="33" y="76" width="14" height="14" rx="2" fill="#92400E" />
      <path d="M40 42L10 78H70L40 42Z" fill="#047857" />
      <path d="M40 26L16 58H64L40 26Z" fill="#059669" />
      <path d="M40 12L22 39H58L40 12Z" fill="#10B981" />
      <path d="M25 36C33 41 47 41 55 36" stroke="#FDE047" strokeWidth="1.8" strokeLinecap="round" strokeDasharray="3 3" opacity="0.85" />
      <path d="M19 55C31 61 49 61 61 55" stroke="#FDE047" strokeWidth="1.8" strokeLinecap="round" strokeDasharray="3 3" opacity="0.85" />
      <path d="M14 73C29 79 51 79 66 73" stroke="#FDE047" strokeWidth="1.8" strokeLinecap="round" strokeDasharray="3 3" opacity="0.85" />
      <circle cx="34" cy="32" r="3" fill="#EF4444" className="christmas-twinkle" />
      <circle cx="47" cy="34" r="2.8" fill="#FBBF24" className="christmas-twinkle-delay-1" />
      <circle cx="29" cy="50" r="3.2" fill="#38BDF8" className="christmas-twinkle-delay-2" />
      <circle cx="42" cy="48" r="3" fill="#EF4444" className="christmas-twinkle" />
      <circle cx="53" cy="52" r="3" fill="#FBBF24" className="christmas-twinkle-delay-1" />
      <circle cx="23" cy="68" r="3.2" fill="#FBBF24" className="christmas-twinkle-delay-2" />
      <circle cx="38" cy="66" r="3.4" fill="#EF4444" className="christmas-twinkle" />
      <circle cx="55" cy="69" r="3.2" fill="#38BDF8" className="christmas-twinkle-delay-1" />
      <path
        d="M40 2L42.6 8.2L49.3 8.8L44.2 13.2L45.7 19.8L40 16.3L34.3 19.8L35.8 13.2L30.7 8.8L37.4 8.2L40 2Z"
        fill="#FACC15"
        className="christmas-star-glow"
      />
    </svg>
  );
}

export function ChristmasLightsBar({ compact = false }) {
  const bulbs = [
    { color: '#EF4444', delay: '0s' },
    { color: '#FACC15', delay: '0.4s' },
    { color: '#22C55E', delay: '0.8s' },
    { color: '#38BDF8', delay: '1.2s' },
    { color: '#EF4444', delay: '0.3s' },
    { color: '#FACC15', delay: '0.9s' },
    { color: '#22C55E', delay: '0.5s' },
    { color: '#38BDF8', delay: '1.1s' },
    { color: '#EF4444', delay: '0.7s' },
    { color: '#FACC15', delay: '0.2s' },
    { color: '#22C55E', delay: '1.0s' },
    { color: '#38BDF8', delay: '0.6s' },
  ];

  return (
    <div
      className={`w-full overflow-hidden pointer-events-none select-none ${compact ? 'h-5' : 'h-6'}`}
      aria-hidden="true"
    >
      <div className="max-w-7xl mx-auto px-4 flex justify-between items-start relative">
        <div className="absolute top-1 left-0 right-0 h-[1.5px] bg-slate-400/40" />
        {bulbs.map((bulb, idx) => (
          <div key={idx} className="relative flex flex-col items-center">
            <span className="w-1.5 h-1.5 bg-slate-500 rounded-t-sm" />
            <span
              className="w-2.5 h-3.5 rounded-full christmas-bulb"
              style={{
                backgroundColor: bulb.color,
                boxShadow: `0 0 10px ${bulb.color}`,
                animationDelay: bulb.delay,
              }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

export function SnowfallOverlay({ enabled = true }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!enabled) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const flakeCount = width < 640 ? 32 : 58;
    const flakes = Array.from({ length: flakeCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * 2.6 + 1.2,
      speedY: Math.random() * 0.85 + 0.35,
      speedX: Math.random() * 0.5 - 0.25,
      swayOffset: Math.random() * Math.PI * 2,
      swaySpeed: Math.random() * 0.015 + 0.008,
      opacity: Math.random() * 0.5 + 0.35,
    }));

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    const render = () => {
      ctx.clearRect(0, 0, width, height);
      const isDark = document.body.getAttribute('data-theme-mode') === 'tech';

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.swayOffset += f.swaySpeed;
        f.y += f.speedY;
        f.x += f.speedX + Math.sin(f.swayOffset) * 0.35;

        if (f.y > height + 6) {
          f.y = -6;
          f.x = Math.random() * width;
        }
        if (f.x > width + 6) f.x = -6;
        if (f.x < -6) f.x = width + 6;

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = isDark
          ? `rgba(255, 255, 255, ${f.opacity})`
          : `rgba(147, 197, 253, ${Math.min(0.85, f.opacity + 0.18)})`;
        ctx.fill();
      }

      animationFrameId = window.requestAnimationFrame(render);
    };

    render();

    return () => {
      window.cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 z-40 pointer-events-none select-none"
      aria-hidden="true"
    />
  );
}

export function ChristmasGreetingBanner({ variant = 'landing', onDismiss }) {
  const year = new Date().getFullYear();

  if (variant === 'dashboard') {
    return (
      <div className="relative overflow-hidden rounded-2xl border border-emerald-500/30 bg-gradient-to-r from-[#0f2922]/90 via-[#112240]/95 to-[#2b1420]/90 p-4 sm:p-5 mb-8 shadow-lg">
        <ChristmasLightsBar compact />
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-1">
          <div className="flex items-center gap-3 sm:gap-4 text-center sm:text-left">
            <div className="flex items-end shrink-0">
              <ChristmasTreeIllustration className="w-10 h-12 -mr-2 christmas-sway" />
              <SantaClausIllustration className="w-12 h-12 relative z-10" />
            </div>
            <div>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mb-1">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-widest bg-red-500/20 text-red-300 border border-red-400/30">
                  Season&apos;s Greetings {year}
                </span>
                <span className="text-xs font-mono text-emerald-300/90">
                  Systems Active &amp; Updated
                </span>
              </div>
              <p className="text-sm sm:text-base font-bold text-white">
                Merry Christmas from ChainForensix!
              </p>
              <p className="text-xs sm:text-sm text-slate-300">
                Wishing you peace, truth, and uninterrupted forensic integrity throughout the festive season.
              </p>
            </div>
          </div>
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              className="text-xs font-semibold text-slate-400 hover:text-white px-2.5 py-1 rounded-lg border border-white/10 hover:border-white/25 transition-colors shrink-0"
              aria-label="Dismiss holiday greeting"
            >
              Hide
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden bg-gradient-to-r from-red-900 via-emerald-950 to-slate-900 text-white border-b border-amber-400/30">
      <ChristmasLightsBar />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-5 relative z-10">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row items-center gap-3 sm:gap-4 text-center sm:text-left">
            <div className="flex items-end shrink-0">
              <ChristmasTreeIllustration className="w-11 h-14 -mr-2 christmas-sway" />
              <SantaClausIllustration className="w-14 h-14 relative z-10" />
              <ChristmasTreeIllustration className="w-9 h-11 -ml-2 opacity-90 christmas-sway-reverse hidden sm:block" />
            </div>
            <div>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mb-1">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-widest bg-amber-400/20 text-amber-200 border border-amber-300/35">
                  Merry Christmas {year}
                </span>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                  Holiday Edition &bull; 24/7 Evidence Protection
                </span>
              </div>
              <p className="text-sm sm:text-base font-semibold text-white">
                Warm holiday wishes from the ChainForensix team in Nairobi!
              </p>
              <p className="text-xs sm:text-sm text-slate-200/90 max-w-2xl">
                Thank you for trusting us this year. Even during the festive break, our AI triage, OCR, and blockchain preservation tools stay online and updated for you.
              </p>
            </div>
          </div>

          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              className="text-xs font-bold uppercase tracking-wider px-3 py-1.5 rounded-md bg-white/10 hover:bg-white/20 text-white/90 border border-white/20 transition-colors shrink-0"
              aria-label="Close holiday greeting"
            >
              Dismiss
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
