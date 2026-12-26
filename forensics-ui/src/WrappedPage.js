import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from './api';
import { NewYearSparkleIcon, getNewYearContext } from './components/NewYearTheme';

function WrappedPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [slideIndex, setSlideIndex] = useState(0);
  const [copied, setCopied] = useState(false);

  const fallbackYears = getNewYearContext();

  useEffect(() => {
    let active = true;
    const fetchWrapped = async () => {
      try {
        setLoading(true);
        const res = await api.get('/wrapped');
        if (active) {
          setData(res.data);
          setError('');
        }
      } catch (err) {
        if (active) {
          setError(err.response?.data?.error || 'Could not load your Year in Review right now.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchWrapped();
    return () => {
      active = false;
    };
  }, []);

  const totalSlides = 5;

  const goNext = useCallback(() => {
    setSlideIndex((prev) => Math.min(prev + 1, totalSlides - 1));
  }, []);

  const goPrev = useCallback(() => {
    setSlideIndex((prev) => Math.max(prev - 1, 0));
  }, []);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'ArrowRight') goNext();
      if (e.key === 'ArrowLeft') goPrev();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goNext, goPrev]);

  const handleCopySummary = async () => {
    if (!data) return;
    const { year, next_year, username, stats, persona, busiest_month } = data;
    const lines = [
      `ChainForensix ${year} Wrapped - @${username}`,
      `Persona: ${persona.title}`,
      `- Posts Analyzed: ${stats.posts_analyzed}`,
      `- On-Chain Evidence Anchored: ${stats.evidence_anchored}`,
      `- Flagged Threats Caught: ${stats.categories.flagged}`,
      `- Active Days: ${stats.active_days}`,
      busiest_month?.name ? `- Busiest Month: ${busiest_month.name} (${busiest_month.count})` : null,
      `Ready for ${next_year} with verifiable digital evidence.`,
    ].filter(Boolean);

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadCard = () => {
    if (!data) return;
    const { year, next_year, username, stats, persona, busiest_month } = data;
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bg = ctx.createLinearGradient(0, 0, 1080, 1080);
    bg.addColorStop(0, '#091326');
    bg.addColorStop(0.55, '#112244');
    bg.addColorStop(1, '#1E1B3A');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1080, 1080);

    ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
    ctx.lineWidth = 4;
    ctx.strokeRect(48, 48, 984, 984);

    ctx.fillStyle = '#FBBF24';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(`CHAINFORENSIX | ${year} WRAPPED`, 96, 130);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText(`@${username}`, 96, 220);

    ctx.fillStyle = '#FDE68A';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(persona.badge, 96, 295);

    ctx.fillStyle = '#38BDF8';
    ctx.font = 'bold 46px sans-serif';
    ctx.fillText(persona.title, 96, 365);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '28px sans-serif';
    ctx.fillText(persona.tagline.slice(0, 62), 96, 420);

    const cards = [
      { label: 'POSTS ANALYZED', value: String(stats.posts_analyzed), color: '#38BDF8' },
      { label: 'ANCHORED ON-CHAIN', value: String(stats.evidence_anchored), color: '#34D399' },
      { label: 'THREATS FLAGGED', value: String(stats.categories.flagged), color: '#FBBF24' },
      { label: 'ACTIVE DAYS', value: String(stats.active_days), color: '#A78BFA' },
    ];

    cards.forEach((card, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = 96 + col * 460;
      const y = 490 + row * 190;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.fillRect(x, y, 428, 160);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, 428, 160);

      ctx.fillStyle = card.color;
      ctx.font = 'bold 64px sans-serif';
      ctx.fillText(card.value, x + 32, y + 92);

      ctx.fillStyle = '#94A3B8';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText(card.label, x + 32, y + 134);
    });

    ctx.fillStyle = '#94A3B8';
    ctx.font = '24px sans-serif';
    const footerNote = busiest_month?.name
      ? `Busiest Month: ${busiest_month.name} | Happy New Year ${next_year}`
      : `Happy New Year ${next_year} from ChainForensix`;
    ctx.fillText(footerNote, 96, 950);

    ctx.fillStyle = '#FBBF24';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('chainforensix.com', 96, 995);

    const link = document.createElement('a');
    link.download = `chainforensix-${year}-wrapped-${username}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  if (loading) {
    return (
      <div className="min-h-[75vh] bg-[#0A1428] text-white flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-4 border-amber-400 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-semibold uppercase tracking-widest text-amber-300">
            Unwrapping your {fallbackYears.wrappedYear} highlights...
          </p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-[75vh] bg-[#0A1428] text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl bg-[#112240] border border-amber-400/30 p-8 text-center">
          <NewYearSparkleIcon className="w-10 h-10 mx-auto mb-3" />
          <h1 className="text-2xl font-bold mb-2">Year in Review Unavailable</h1>
          <p className="text-slate-300 text-sm mb-6">{error || 'Unable to load Wrapped data.'}</p>
          <Link
            to={localStorage.getItem('is_admin') === '1' ? '/admin' : '/analyze'}
            className="inline-block px-5 py-2.5 rounded-xl bg-amber-400 text-slate-950 font-bold text-sm"
          >
            Return to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const { year, next_year, username, is_admin, has_activity, stats, monthly_activity, busiest_month, rhythm, persona, platform_summary } = data;
  const maxMonthly = Math.max(1, ...monthly_activity.map((m) => m.count));
  const totalCategorized = Math.max(
    1,
    stats.categories.safe + stats.categories.defamatory + stats.categories.hate_speech
  );
  const safePct = Math.round((stats.categories.safe / totalCategorized) * 100);
  const defamPct = Math.round((stats.categories.defamatory / totalCategorized) * 100);
  const hatePct = Math.round((stats.categories.hate_speech / totalCategorized) * 100);

  const slideLabels = ['Welcome', 'Impact', 'AI Triage', 'Rhythm', 'Your Card'];

  return (
    <div className="min-h-[85vh] bg-gradient-to-b from-[#091326] via-[#0F1E3A] to-[#0A1428] text-white py-8 sm:py-12 px-4">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-2">
            <NewYearSparkleIcon className="w-5 h-5" />
            <span className="text-xs sm:text-sm font-bold uppercase tracking-widest text-amber-300">
              {year} Forensic Wrapped
            </span>
          </div>
          <Link
            to={is_admin ? '/admin' : '/analyze'}
            className="text-xs font-semibold text-slate-300 hover:text-white px-3 py-1.5 rounded-lg border border-white/15 hover:border-white/30 transition-colors"
          >
            Back to Workspace
          </Link>
        </div>

        <div className="grid grid-cols-5 gap-2 mb-6" role="tablist" aria-label="Wrapped slides">
          {slideLabels.map((label, idx) => (
            <button
              key={label}
              type="button"
              role="tab"
              aria-selected={slideIndex === idx}
              onClick={() => setSlideIndex(idx)}
              className="group text-left focus:outline-none"
            >
              <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-200 ${
                    idx <= slideIndex ? 'bg-amber-400 w-full' : 'w-0'
                  }`}
                />
              </div>
              <span
                className={`block mt-1.5 text-[10px] sm:text-xs font-semibold uppercase tracking-wider truncate ${
                  idx === slideIndex ? 'text-amber-300' : 'text-slate-400 group-hover:text-slate-200'
                }`}
              >
                {label}
              </span>
            </button>
          ))}
        </div>

        <div className="relative rounded-3xl border border-amber-400/25 bg-[#112240]/90 shadow-2xl overflow-hidden min-h-[460px] flex flex-col justify-between p-6 sm:p-10">
          <div
            className="absolute inset-0 opacity-10 pointer-events-none"
            style={{
              backgroundImage:
                'radial-gradient(#FBBF24 1.5px, transparent 1.5px), radial-gradient(#38BDF8 1.5px, transparent 1.5px)',
              backgroundSize: '42px 42px',
              backgroundPosition: '0 0, 21px 21px',
            }}
            aria-hidden="true"
          />

          <div className="relative z-10 flex-1 flex flex-col justify-center">
            {slideIndex === 0 && (
              <div className="text-center space-y-5 py-4">
                <p className="text-xs font-bold uppercase tracking-widest text-amber-300">
                  Happy New Year {next_year}
                </p>
                <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight">
                  Welcome to your <span className="text-amber-300">{year}</span> Wrapped,{' '}
                  <span className="text-cyan-400">@{username}</span>
                </h1>
                <p className="text-slate-300 text-sm sm:text-base max-w-xl mx-auto leading-relaxed">
                  {has_activity
                    ? `Here is a fast, verifiable look back at the digital evidence you preserved, analyzed, and protected on ChainForensix in ${year}.`
                    : `You're stepping into ${next_year} with a clean slate on ChainForensix. Take a quick look at your profile and get ready for your first forensic capture.`}
                </p>
                {stats.first_activity && (
                  <p className="text-xs font-mono text-slate-400">
                    First {year} capture logged on {stats.first_activity.slice(0, 10)}
                  </p>
                )}
              </div>
            )}

            {slideIndex === 1 && (
              <div className="space-y-6">
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-amber-300 mb-1">
                    Your {year} Footprint
                  </p>
                  <h2 className="text-2xl sm:text-4xl font-black">
                    Every post preserved counts.
                  </h2>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="rounded-2xl bg-white/5 border border-white/10 p-5">
                    <p className="text-3xl sm:text-5xl font-black text-cyan-400">{stats.posts_analyzed}</p>
                    <p className="text-xs sm:text-sm font-semibold text-slate-300 mt-1">X Posts Analyzed</p>
                  </div>
                  <div className="rounded-2xl bg-white/5 border border-white/10 p-5">
                    <p className="text-3xl sm:text-5xl font-black text-emerald-400">{stats.evidence_anchored}</p>
                    <p className="text-xs sm:text-sm font-semibold text-slate-300 mt-1">Anchored On-Chain</p>
                  </div>
                  <div className="rounded-2xl bg-white/5 border border-white/10 p-5">
                    <p className="text-3xl sm:text-5xl font-black text-amber-300">{stats.active_days}</p>
                    <p className="text-xs sm:text-sm font-semibold text-slate-300 mt-1">Active Investigation Days</p>
                  </div>
                  <div className="rounded-2xl bg-white/5 border border-white/10 p-5">
                    <p className="text-3xl sm:text-5xl font-black text-purple-300">{stats.total_audit_actions}</p>
                    <p className="text-xs sm:text-sm font-semibold text-slate-300 mt-1">Hash-Chained Audit Entries</p>
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-slate-300">
                  {stats.posts_analyzed > 0
                    ? `You anchored ${stats.anchoring_rate}% of analyzed posts to immutable blockchain proof, generated ${stats.reports_generated} report action(s), and verified ${stats.retrievals_verified} retrieval(s).`
                    : `Run your first X post analysis in ${next_year} to start building your cryptographic chain of custody.`}
                </p>
              </div>
            )}

            {slideIndex === 2 && (
              <div className="space-y-6">
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-amber-300 mb-1">
                    Afro-XLMR Forensic Triage
                  </p>
                  <h2 className="text-2xl sm:text-4xl font-black">
                    What your AI scans uncovered
                  </h2>
                </div>

                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between text-sm font-semibold mb-1.5">
                      <span className="text-emerald-400">Safe Content</span>
                      <span>{stats.categories.safe} ({stats.posts_analyzed ? safePct : 0}%)</span>
                    </div>
                    <div className="h-3 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-emerald-400 rounded-full"
                        style={{ width: `${stats.posts_analyzed ? safePct : 0}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-sm font-semibold mb-1.5">
                      <span className="text-amber-300">Defamatory</span>
                      <span>{stats.categories.defamatory} ({stats.posts_analyzed ? defamPct : 0}%)</span>
                    </div>
                    <div className="h-3 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-amber-400 rounded-full"
                        style={{ width: `${stats.posts_analyzed ? defamPct : 0}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-sm font-semibold mb-1.5">
                      <span className="text-rose-400">Hate Speech</span>
                      <span>{stats.categories.hate_speech} ({stats.posts_analyzed ? hatePct : 0}%)</span>
                    </div>
                    <div className="h-3 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-rose-400 rounded-full"
                        style={{ width: `${stats.posts_analyzed ? hatePct : 0}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <div className="rounded-xl bg-white/5 border border-white/10 p-4">
                    <p className="text-xs uppercase tracking-wider text-slate-400 font-bold">Average AI Confidence</p>
                    <p className="text-2xl font-black text-cyan-400 mt-1">{stats.avg_confidence}%</p>
                  </div>
                  <div className="rounded-xl bg-white/5 border border-white/10 p-4">
                    <p className="text-xs uppercase tracking-wider text-slate-400 font-bold">Peak Detection Confidence</p>
                    <p className="text-2xl font-black text-amber-300 mt-1">{stats.highest_confidence}%</p>
                  </div>
                </div>
              </div>
            )}

            {slideIndex === 3 && (
              <div className="space-y-6">
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-amber-300 mb-1">
                    Your {year} Rhythm
                  </p>
                  <h2 className="text-2xl sm:text-4xl font-black">
                    {busiest_month?.name
                      ? `${busiest_month.name} was your peak month.`
                      : `Ready to set your ${next_year} pace.`}
                  </h2>
                  <p className="text-sm text-slate-300 mt-1">
                    {rhythm.title} - {rhythm.description}
                  </p>
                </div>

                <div className="rounded-2xl bg-white/5 border border-white/10 p-4 sm:p-5">
                  <div className="grid grid-cols-12 gap-1.5 sm:gap-2 items-end h-36 pt-4">
                    {monthly_activity.map((m) => {
                      const heightPct = m.count > 0 ? Math.max(12, Math.round((m.count / maxMonthly) * 100)) : 4;
                      const isPeak = busiest_month?.name && m.count === busiest_month.count && m.count > 0;
                      return (
                        <div key={m.month} className="flex flex-col items-center h-full justify-end">
                          <span className="text-[10px] text-slate-400 mb-1">{m.count > 0 ? m.count : ''}</span>
                          <div
                            className={`w-full rounded-t-md ${
                              isPeak ? 'bg-amber-400' : m.count > 0 ? 'bg-cyan-400/80' : 'bg-white/10'
                            }`}
                            style={{ height: `${heightPct}%` }}
                            title={`${m.month}: ${m.count} analyses`}
                          />
                          <span className="text-[10px] font-semibold text-slate-400 mt-1.5">{m.month}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {slideIndex === 4 && (
              <div className="space-y-6">
                <div className="text-center space-y-2">
                  <p className="text-xs font-bold uppercase tracking-widest text-amber-300">
                    {persona.badge}
                  </p>
                  <h2 className="text-3xl sm:text-4xl font-black text-white">{persona.title}</h2>
                  <p className="text-sm sm:text-base text-slate-300 max-w-lg mx-auto">{persona.tagline}</p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                  <div className="rounded-xl bg-white/5 border border-white/10 p-3.5">
                    <p className="text-2xl font-black text-cyan-400">{stats.posts_analyzed}</p>
                    <p className="text-[11px] text-slate-400 uppercase font-bold mt-0.5">Analyzed</p>
                  </div>
                  <div className="rounded-xl bg-white/5 border border-white/10 p-3.5">
                    <p className="text-2xl font-black text-emerald-400">{stats.evidence_anchored}</p>
                    <p className="text-[11px] text-slate-400 uppercase font-bold mt-0.5">Anchored</p>
                  </div>
                  <div className="rounded-xl bg-white/5 border border-white/10 p-3.5">
                    <p className="text-2xl font-black text-amber-300">{stats.categories.flagged}</p>
                    <p className="text-[11px] text-slate-400 uppercase font-bold mt-0.5">Flagged</p>
                  </div>
                  <div className="rounded-xl bg-white/5 border border-white/10 p-3.5">
                    <p className="text-2xl font-black text-purple-300">{stats.active_days}</p>
                    <p className="text-[11px] text-slate-400 uppercase font-bold mt-0.5">Active Days</p>
                  </div>
                </div>

                {is_admin && platform_summary && (
                  <div className="rounded-xl bg-cyan-500/10 border border-cyan-400/25 p-4 text-xs sm:text-sm text-cyan-100 flex flex-wrap justify-between gap-2">
                    <span className="font-bold text-cyan-300 uppercase tracking-wider">Platform {year} Total:</span>
                    <span>{platform_summary.total_posts_analyzed} posts analyzed</span>
                    <span>|</span>
                    <span>{platform_summary.total_evidence_anchored} anchored</span>
                    <span>|</span>
                    <span>{platform_summary.total_users} users</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleDownloadCard}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 font-bold text-sm hover:opacity-95 transition-opacity shadow-md"
                  >
                    Download Share Card (PNG)
                  </button>
                  <button
                    type="button"
                    onClick={handleCopySummary}
                    className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm border border-white/20 transition-colors"
                  >
                    {copied ? 'Summary Copied!' : 'Copy Text Summary'}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="relative z-10 flex items-center justify-between pt-6 mt-6 border-t border-white/10">
            <button
              type="button"
              onClick={goPrev}
              disabled={slideIndex === 0}
              className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold uppercase tracking-wider border border-white/15 text-slate-200 hover:bg-white/10 disabled:opacity-35 disabled:pointer-events-none transition-colors"
            >
              Previous
            </button>

            <span className="text-xs font-mono text-slate-400">
              {slideIndex + 1} / {totalSlides}
            </span>

            {slideIndex < totalSlides - 1 ? (
              <button
                type="button"
                onClick={goNext}
                className="px-5 py-2 rounded-xl text-xs sm:text-sm font-bold uppercase tracking-wider bg-amber-400 hover:bg-amber-300 text-slate-950 transition-colors"
              >
                Next
              </button>
            ) : (
              <Link
                to={is_admin ? '/admin' : '/analyze'}
                className="px-5 py-2 rounded-xl text-xs sm:text-sm font-bold uppercase tracking-wider bg-cyan-400 hover:bg-cyan-300 text-slate-950 transition-colors"
              >
                Start {next_year}
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default WrappedPage;
