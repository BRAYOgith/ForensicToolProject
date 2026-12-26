import React from 'react';
import { Link } from 'react-router-dom';

export function getNewYearContext() {
  const now = new Date();
  const currentYear = now.getFullYear();
  const month = now.getMonth();
  if (month === 0) {
    return { wrappedYear: currentYear - 1, newYear: currentYear };
  }
  return { wrappedYear: currentYear, newYear: currentYear + 1 };
}

export function NewYearBanner({ variant = 'landing', onDismiss }) {
  const { wrappedYear, newYear } = getNewYearContext();

  if (variant === 'dashboard') {
    return (
      <div className="relative overflow-hidden rounded-2xl border border-amber-400/30 bg-gradient-to-r from-[#0B162C] via-[#122447] to-[#1D1B3A] p-4 sm:p-5 mb-8 shadow-lg">
        <div className="relative z-10 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-center sm:text-left">
            <p className="text-sm sm:text-base font-bold text-white">
              Happy New Year {newYear} from ChainForensix!
            </p>
            <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
              Step into {newYear} with verified forensic integrity — explore your personalized {wrappedYear} Year in Review.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              to="/wrapped"
              className="text-xs font-bold uppercase tracking-wider px-3.5 py-2 rounded-lg bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 hover:opacity-95 transition-opacity shadow-sm"
            >
              Open {wrappedYear} Wrapped
            </Link>
            {onDismiss && (
              <button
                type="button"
                onClick={onDismiss}
                className="text-xs font-semibold text-slate-400 hover:text-white px-2.5 py-2 rounded-lg border border-white/10 hover:border-white/25 transition-colors"
                aria-label="Dismiss New Year banner"
              >
                Hide
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden bg-gradient-to-r from-[#0A1428] via-[#132347] to-[#1C1B38] text-white border-b border-amber-400/30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 sm:py-4 relative z-10">
        <div className="flex flex-col md:flex-row items-center justify-between gap-3.5">
          <div className="text-center sm:text-left">
            <p className="text-sm sm:text-base font-semibold text-white">
              Happy New Year {newYear} from the ChainForensix team in Nairobi!
            </p>
            <p className="text-xs sm:text-sm text-slate-200/90 max-w-2xl">
              Thank you for protecting digital truth with us in {wrappedYear}. Sign in to view your personalized {wrappedYear} Forensic Wrapped.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              to="/wrapped"
              className="text-xs font-bold uppercase tracking-wider px-3.5 py-2 rounded-md bg-amber-400 hover:bg-amber-300 text-slate-950 transition-colors shadow-sm"
            >
              View {wrappedYear} Wrapped
            </Link>
            {onDismiss && (
              <button
                type="button"
                onClick={onDismiss}
                className="text-xs font-bold uppercase tracking-wider px-3 py-2 rounded-md bg-white/10 hover:bg-white/20 text-white/90 border border-white/20 transition-colors"
                aria-label="Dismiss New Year greeting"
              >
                Dismiss
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
