import React, { useEffect, useState, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import api from './api';
import { getNewYearContext } from './components/NewYearTheme';

function WrappedPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [slideIndex, setSlideIndex] = useState(0);
  const [activeMonthIdx, setActiveMonthIdx] = useState(null);
  const [copied, setCopied] = useState(false);
  const touchStartX = useRef(null);

  const fallbackYears = getNewYearContext();
  const totalSlides = 6;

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

  const goNext = useCallback(() => {
    setSlideIndex((prev) => Math.min(prev + 1, totalSlides - 1));
  }, []);

  const goPrev = useCallback(() => {
    setSlideIndex((prev) => Math.max(prev - 1, 0));
  }, []);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        goNext();
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goNext, goPrev]);

  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e) => {
    if (touchStartX.current === null) return;
    const delta = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (delta < -45) goNext();
    if (delta > 45) goPrev();
  };

  const handleStageClick = (e) => {
    if (e.target.closest('button, a')) return;
    if (slideIndex === totalSlides - 1) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    if (clickX < rect.width * 0.3) {
      goPrev();
    } else {
      goNext();
    }
  };

  const handleCopySummary = async () => {
    if (!data) return;
    const { year, next_year, username, stats, persona, busiest_month } = data;
    const lines = [
      `CHAINFORENSIX ${year} WRAPPED - @${username}`,
      `Archetype: ${persona.title}`,
      `Posts Captured: ${stats.posts_analyzed}`,
      `Anchored On-Chain: ${stats.evidence_anchored}`,
      `Threats Flagged: ${stats.categories.flagged}`,
      `Active Days: ${stats.active_days}`,
      busiest_month?.name ? `Peak Month: ${busiest_month.name} (${busiest_month.count})` : null,
      `On the record for ${next_year}.`,
    ].filter(Boolean);

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadPoster = () => {
    if (!data) return;
    const { year, next_year, username, stats, persona, busiest_month } = data;
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#090D16';
    ctx.fillRect(0, 0, 1080, 1350);

    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(0, 0, 1080, 22);

    ctx.fillStyle = 'rgba(245, 158, 11, 0.08)';
    ctx.font = '900 320px sans-serif';
    ctx.fillText(String(year), 54, 340);

    ctx.fillStyle = '#F59E0B';
    ctx.font = 'bold 28px monospace';
    ctx.fillText(`CHAINFORENSIX // EVIDENCE RECEIPT ${year}`, 84, 118);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 72px sans-serif';
    ctx.fillText(`@${username}`, 84, 225);

    ctx.fillStyle = '#FDE68A';
    ctx.font = '900 50px sans-serif';
    ctx.fillText(persona.title.toUpperCase(), 84, 355);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '28px sans-serif';
    ctx.fillText(persona.tagline.slice(0, 56), 84, 412);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.setLineDash([10, 10]);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(84, 470);
    ctx.lineTo(996, 470);
    ctx.stroke();
    ctx.setLineDash([]);

    const rows = [
      ['X POSTS CAPTURED', String(stats.posts_analyzed), '#38BDF8'],
      ['ANCHORED ON-CHAIN', String(stats.evidence_anchored), '#34D399'],
      ['THREATS FLAGGED', String(stats.categories.flagged), '#FB7185'],
      ['ACTIVE DAYS', String(stats.active_days), '#FBBF24'],
      ['PEAK MONTH', busiest_month?.name ? busiest_month.name.toUpperCase() : 'READY', '#C4B5FD'],
    ];

    rows.forEach(([label, val, color], idx) => {
      const y = 560 + idx * 120;
      ctx.fillStyle = '#94A3B8';
      ctx.font = 'bold 26px monospace';
      ctx.fillText(label, 84, y);

      ctx.fillStyle = color;
      ctx.font = '900 54px sans-serif';
      const valWidth = ctx.measureText(val).width;
      ctx.fillText(val, 996 - valWidth, y + 6);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fillRect(84, y + 32, 912, 2);
    });

    for (let i = 0; i < 42; i++) {
      const barW = (i % 3 === 0 ? 10 : i % 2 === 0 ? 5 : 3);
      ctx.fillStyle = i % 5 === 0 ? '#F59E0B' : 'rgba(255, 255, 255, 0.35)';
      ctx.fillRect(84 + i * 21, 1180, barW, 54);
    }

    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 24px monospace';
    ctx.fillText(`ON THE RECORD FOR ${next_year}  |  CHAINFORENSIX.COM`, 84, 1285);

    const link = document.createElement('a');
    link.download = `chainforensix-${year}-receipt-${username}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  if (loading) {
    return (
      <div className="min-h-[82vh] bg-[#070B14] text-white flex items-center justify-center p-6">
        <div className="text-center space-y-4">
          <div className="w-10 h-10 border-4 border-amber-400 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-mono uppercase tracking-[0.25em] text-amber-300">
            Pulling your {fallbackYears.wrappedYear} receipts...
          </p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-[82vh] bg-[#070B14] text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full border border-white/15 bg-[#101727] p-8 text-center">
          <h1 className="text-2xl font-black mb-2">Year in Review Unavailable</h1>
          <p className="text-slate-300 text-sm mb-6">{error || 'Unable to load Wrapped data.'}</p>
          <Link
            to={localStorage.getItem('is_admin') === '1' ? '/admin' : '/analyze'}
            className="inline-block px-5 py-2.5 bg-amber-400 text-slate-950 font-bold text-sm"
          >
            Return to Workspace
          </Link>
        </div>
      </div>
    );
  }

  const {
    year,
    next_year,
    username,
    is_admin,
    has_activity,
    stats,
    monthly_activity,
    busiest_month,
    rhythm,
    persona,
    platform_summary,
  } = data;

  const maxMonthly = Math.max(1, ...monthly_activity.map((m) => m.count));
  const totalCategorized = Math.max(
    1,
    stats.categories.safe + stats.categories.defamatory + stats.categories.hate_speech
  );
  const safePct = Math.round((stats.categories.safe / totalCategorized) * 100);
  const defamPct = Math.round((stats.categories.defamatory / totalCategorized) * 100);
  const hatePct = Math.round((stats.categories.hate_speech / totalCategorized) * 100);
  const mostlyFlagged = stats.categories.flagged > 0 && stats.categories.flagged >= stats.categories.safe;

  const getReceiptQuip = () => {
    if (stats.posts_analyzed === 0) return `Fresh notebook. Zero deleted posts getting past you in ${next_year}.`;
    if (stats.posts_analyzed >= 25) return 'Deleted tweets never stood a chance against your timeline.';
    if (stats.posts_analyzed >= 10) return 'Sharp eyes, fast captures, receipts locked in.';
    return 'Every single capture was one less post lost to the delete button.';
  };

  const slideThemes = [
    'bg-[#0A0E17] text-white',
    'bg-gradient-to-br from-[#1E40AF] via-[#172554] to-[#090D1A] text-white',
    mostlyFlagged
      ? 'bg-gradient-to-br from-[#9F1239] via-[#7C2D12] to-[#111827] text-white'
      : 'bg-gradient-to-br from-[#065F46] via-[#115E59] to-[#09121D] text-white',
    'bg-gradient-to-br from-[#4C1D95] via-[#312E81] to-[#0B0F1E] text-white',
    'bg-gradient-to-br from-[#FBBF24] via-[#F59E0B] to-[#D97706] text-slate-950',
    'bg-[#0B0F19] text-white',
  ];

  const isLightSlide = slideIndex === 4;
  const inspectedMonth =
    activeMonthIdx !== null ? monthly_activity[activeMonthIdx] : null;

  return (
    <div className="min-h-[88vh] bg-[#060911] text-white py-5 sm:py-8 px-3 sm:px-6 flex flex-col items-center justify-center">
      <div className="w-full max-w-[460px] sm:max-w-[520px] flex items-center justify-between mb-3 px-1">
        <span className="text-[11px] font-mono uppercase tracking-[0.22em] text-slate-400">
          ChainForensix // {year} Wrapped
        </span>
        <Link
          to={is_admin ? '/admin' : '/analyze'}
          className="text-xs font-semibold text-slate-400 hover:text-white transition-colors"
        >
          Close
        </Link>
      </div>

      <div
        onClick={handleStageClick}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className={`relative w-full max-w-[460px] sm:max-w-[520px] min-h-[600px] sm:min-h-[640px] rounded-[28px] overflow-hidden shadow-2xl border border-white/10 flex flex-col justify-between select-none transition-colors duration-300 ${slideThemes[slideIndex]} ${slideIndex < totalSlides - 1 ? 'cursor-pointer' : ''}`}
      >
        <div className="relative z-20 px-5 pt-5">
          <div className="grid grid-cols-6 gap-1.5" role="tablist" aria-label="Story progress">
            {Array.from({ length: totalSlides }).map((_, idx) => (
              <button
                key={idx}
                type="button"
                role="tab"
                aria-label={`Slide ${idx + 1}`}
                aria-selected={slideIndex === idx}
                onClick={() => setSlideIndex(idx)}
                className="py-2 focus:outline-none"
              >
                <div
                  className={`h-1 rounded-full transition-all duration-200 ${
                    idx <= slideIndex
                      ? isLightSlide
                        ? 'bg-slate-950'
                        : 'bg-white'
                      : isLightSlide
                      ? 'bg-slate-950/25'
                      : 'bg-white/25'
                  }`}
                />
              </button>
            ))}
          </div>
        </div>

        <div key={slideIndex} className="relative z-10 flex-1 flex flex-col justify-center px-7 sm:px-9 py-6 wrapped-enter">
          {slideIndex === 0 && (
            <div className="relative space-y-6">
              <div
                className="absolute -top-16 -right-8 text-[10rem] sm:text-[12rem] font-black leading-none tracking-tighter text-amber-400/10 pointer-events-none"
                aria-hidden="true"
              >
                {year}
              </div>
              <div className="w-14 h-1.5 bg-amber-400" />
              <p className="text-xs font-mono uppercase tracking-[0.28em] text-amber-400">
                Happy New Year {next_year}
              </p>
              <h1 className="text-4xl sm:text-5xl font-black tracking-tight leading-[1.05]">
                @{username},{' '}
                <span className="text-amber-300 block mt-1">
                  {has_activity ? 'you kept receipts.' : 'your record starts now.'}
                </span>
              </h1>
              <p className="text-slate-300 text-base leading-relaxed max-w-sm">
                {has_activity
                  ? `Before we step into ${next_year}, here is the story of the posts you caught, the threats you flagged, and the proof you locked down in ${year}.`
                  : `Step into ${next_year} ready to capture volatile X posts before they disappear. Let us preview your profile card.`}
              </p>
              <div className="pt-4">
                <button
                  type="button"
                  onClick={goNext}
                  className="px-6 py-3.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm uppercase tracking-wider transition-colors"
                >
                  Unwrap {year}
                </button>
              </div>
            </div>
          )}

          {slideIndex === 1 && (
            <div className="space-y-7">
              <p className="text-xs font-mono uppercase tracking-[0.25em] text-sky-300">
                Chapter 01 // The Receipts
              </p>
              <div>
                <p className="text-7xl sm:text-8xl font-black tracking-tighter leading-none text-white">
                  {stats.posts_analyzed}
                </p>
                <p className="text-xl sm:text-2xl font-bold text-sky-200 mt-2">
                  X {stats.posts_analyzed === 1 ? 'post' : 'posts'} analyzed in {year}
                </p>
              </div>
              <p className="text-base text-slate-200/90 leading-relaxed max-w-sm">
                {getReceiptQuip()}
              </p>

              <div className="grid grid-cols-3 gap-4 pt-5 border-t border-white/15">
                <div>
                  <p className="text-3xl font-black text-emerald-300">{stats.evidence_anchored}</p>
                  <p className="text-[11px] font-mono uppercase tracking-wider text-slate-300 mt-1">On-Chain</p>
                </div>
                <div>
                  <p className="text-3xl font-black text-amber-300">{stats.active_days}</p>
                  <p className="text-[11px] font-mono uppercase tracking-wider text-slate-300 mt-1">Active Days</p>
                </div>
                <div>
                  <p className="text-3xl font-black text-white">{stats.anchoring_rate}%</p>
                  <p className="text-[11px] font-mono uppercase tracking-wider text-slate-300 mt-1">Sealed</p>
                </div>
              </div>
            </div>
          )}

          {slideIndex === 2 && (
            <div className="space-y-7">
              <p className="text-xs font-mono uppercase tracking-[0.25em] text-white/75">
                Chapter 02 // The Verdict
              </p>
              <div>
                <h2 className="text-3xl sm:text-4xl font-black leading-tight">
                  {stats.categories.flagged > 0
                    ? `You flagged ${stats.categories.flagged} high-risk ${stats.categories.flagged === 1 ? 'post' : 'posts'}.`
                    : stats.posts_analyzed > 0
                    ? 'Every post you scanned came back clean.'
                    : 'Your AI triage radar is warmed up.'}
                </h2>
                <p className="text-sm text-white/80 mt-2">
                  Peak Afro-XLMR confidence hit <strong className="text-white">{stats.highest_confidence}%</strong> with an average of {stats.avg_confidence}%.
                </p>
              </div>

              <div className="space-y-3">
                <div className="h-5 w-full flex overflow-hidden bg-black/30">
                  {stats.posts_analyzed > 0 ? (
                    <>
                      <div className="bg-emerald-400 h-full" style={{ width: `${safePct}%` }} />
                      <div className="bg-amber-400 h-full" style={{ width: `${defamPct}%` }} />
                      <div className="bg-rose-400 h-full" style={{ width: `${hatePct}%` }} />
                    </>
                  ) : (
                    <div className="bg-white/20 h-full w-full" />
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2">
                  <div>
                    <p className="text-2xl font-black text-emerald-300">{stats.categories.safe}</p>
                    <p className="text-xs font-semibold text-white/80">Safe ({stats.posts_analyzed ? safePct : 0}%)</p>
                  </div>
                  <div>
                    <p className="text-2xl font-black text-amber-300">{stats.categories.defamatory}</p>
                    <p className="text-xs font-semibold text-white/80">Defamatory ({stats.posts_analyzed ? defamPct : 0}%)</p>
                  </div>
                  <div>
                    <p className="text-2xl font-black text-rose-300">{stats.categories.hate_speech}</p>
                    <p className="text-xs font-semibold text-white/80">Hate Speech ({stats.posts_analyzed ? hatePct : 0}%)</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {slideIndex === 3 && (
            <div className="space-y-6">
              <p className="text-xs font-mono uppercase tracking-[0.25em] text-violet-300">
                Chapter 03 // Your Rhythm
              </p>
              <div>
                <h2 className="text-4xl sm:text-5xl font-black uppercase tracking-tight leading-none text-white">
                  {busiest_month?.name || next_year}
                </h2>
                <p className="text-sm sm:text-base text-violet-200 mt-2">
                  {busiest_month?.name
                    ? `Your busiest month with ${busiest_month.count} ${busiest_month.count === 1 ? 'capture' : 'captures'}.`
                    : `No captures logged yet in ${year} - your peak month is waiting.`}
                </p>
              </div>

              <div className="pt-2">
                <div className="flex items-center justify-between text-xs font-mono text-violet-200/80 mb-2">
                  <span>12-MONTH PULSE</span>
                  <span>
                    {inspectedMonth
                      ? `${inspectedMonth.month}: ${inspectedMonth.count}`
                      : 'Tap a bar to inspect'}
                  </span>
                </div>
                <div className="grid grid-cols-12 gap-1.5 items-end h-32 pt-3 border-b border-white/15 pb-2">
                  {monthly_activity.map((m, idx) => {
                    const h = m.count > 0 ? Math.max(16, Math.round((m.count / maxMonthly) * 100)) : 6;
                    const isPeak = busiest_month?.name && m.count === busiest_month.count && m.count > 0;
                    const isSelected = activeMonthIdx === idx;
                    return (
                      <button
                        key={m.month}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveMonthIdx(idx);
                        }}
                        className="flex flex-col items-center justify-end h-full focus:outline-none group"
                        aria-label={`${m.month}: ${m.count}`}
                      >
                        <div
                          className={`w-full transition-colors ${
                            isSelected
                              ? 'bg-white'
                              : isPeak
                              ? 'bg-amber-400'
                              : m.count > 0
                              ? 'bg-violet-300/75 group-hover:bg-white'
                              : 'bg-white/15'
                          }`}
                          style={{ height: `${h}%` }}
                        />
                        <span className="text-[9px] font-mono text-violet-200/80 mt-1.5">
                          {m.month.slice(0, 1)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-1">
                <p className="text-lg font-black text-amber-300">{rhythm.title}</p>
                <p className="text-sm text-slate-200/85 mt-0.5">{rhythm.description}</p>
              </div>
            </div>
          )}

          {slideIndex === 4 && (
            <div className="space-y-6">
              <p className="text-xs font-mono font-bold uppercase tracking-[0.28em] text-slate-900/75">
                Chapter 04 // Your Forensic Archetype
              </p>
              <div className="w-16 h-1.5 bg-slate-950" />
              <h2 className="text-4xl sm:text-5xl font-black tracking-tight leading-[1.02] text-slate-950">
                {persona.title}
              </h2>
              <p className="text-base sm:text-lg font-medium text-slate-900/85 leading-relaxed max-w-sm">
                {persona.tagline}
              </p>
              <div className="pt-4 border-t border-slate-950/20 flex items-center justify-between text-xs font-mono font-bold uppercase tracking-widest text-slate-950/80">
                <span>CLASS OF {year}</span>
                <span>{stats.total_audit_actions} HASH-CHAINED LOGS</span>
              </div>
            </div>
          )}

          {slideIndex === 5 && (
            <div className="space-y-5">
              <div className="border border-white/15 bg-[#111726] p-5 sm:p-6">
                <div className="flex items-start justify-between gap-2 pb-4 border-b border-dashed border-white/20">
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-[0.22em] text-amber-400">
                      Official Evidence Receipt
                    </p>
                    <h2 className="text-2xl font-black mt-1">@{username}</h2>
                    <p className="text-xs font-semibold text-sky-300 mt-0.5">{persona.title}</p>
                  </div>
                  <span className="text-3xl font-black text-white/20 font-mono">{year}</span>
                </div>

                <div className="divide-y divide-white/10 text-sm my-3 font-mono">
                  <div className="flex justify-between py-2">
                    <span className="text-slate-400">X POSTS CAPTURED</span>
                    <span className="font-bold text-sky-300">{stats.posts_analyzed}</span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-slate-400">ANCHORED ON-CHAIN</span>
                    <span className="font-bold text-emerald-300">{stats.evidence_anchored}</span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-slate-400">THREATS FLAGGED</span>
                    <span className="font-bold text-rose-300">{stats.categories.flagged}</span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-slate-400">ACTIVE DAYS</span>
                    <span className="font-bold text-amber-300">{stats.active_days}</span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-slate-400">PEAK MONTH</span>
                    <span className="font-bold text-violet-300">
                      {busiest_month?.name || 'Ready'}
                    </span>
                  </div>
                </div>

                {is_admin && platform_summary && (
                  <div className="mt-3 pt-3 border-t border-dashed border-white/20 text-[11px] font-mono text-slate-300 flex justify-between">
                    <span>PLATFORM {year}</span>
                    <span>
                      {platform_summary.total_posts_analyzed} POSTS / {platform_summary.total_evidence_anchored} ANCHORED
                    </span>
                  </div>
                )}

                <div className="mt-4 pt-3 border-t border-dashed border-white/20 flex items-center justify-between">
                  <div className="flex items-end gap-[3px] h-6" aria-hidden="true">
                    {[3, 1, 2, 4, 1, 2, 1, 3, 2, 1, 4, 2, 1, 3, 2, 1, 2, 3].map((w, i) => (
                      <span
                        key={i}
                        className={i % 6 === 0 ? 'bg-amber-400 h-full' : 'bg-white/40 h-full'}
                        style={{ width: `${w * 2}px` }}
                      />
                    ))}
                  </div>
                  <span className="text-[10px] font-mono uppercase tracking-widest text-amber-400">
                    READY FOR {next_year}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleDownloadPoster}
                  className="py-3 px-4 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs uppercase tracking-wider transition-colors"
                >
                  Save Receipt PNG
                </button>
                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="py-3 px-4 bg-white/10 hover:bg-white/15 text-white font-bold text-xs uppercase tracking-wider border border-white/15 transition-colors"
                >
                  {copied ? 'Copied!' : 'Copy Recap'}
                </button>
              </div>
            </div>
          )}
        </div>

        <div
          className={`relative z-20 px-6 pb-5 pt-3 flex items-center justify-between text-xs font-mono ${
            isLightSlide ? 'text-slate-900/75' : 'text-white/65'
          }`}
        >
          <button
            type="button"
            onClick={goPrev}
            disabled={slideIndex === 0}
            className={`uppercase tracking-widest font-bold disabled:opacity-25 ${
              isLightSlide ? 'hover:text-slate-950' : 'hover:text-white'
            }`}
          >
            Prev
          </button>

          <span>
            {slideIndex < totalSlides - 1 ? 'Tap or use arrows' : `${year} // ${next_year}`}
          </span>

          {slideIndex < totalSlides - 1 ? (
            <button
              type="button"
              onClick={goNext}
              className={`uppercase tracking-widest font-bold ${
                isLightSlide ? 'hover:text-slate-950' : 'hover:text-white'
              }`}
            >
              Next
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setSlideIndex(0)}
              className="uppercase tracking-widest font-bold text-amber-400 hover:text-amber-300"
            >
              Replay
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default WrappedPage;
