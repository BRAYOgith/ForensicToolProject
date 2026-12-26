import React, { useEffect, useState, useCallback, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from './api';
import { getNewYearContext } from './components/NewYearTheme';
import { createWrappedMusicPlayer } from './utils/wrappedAudio';

const SHARE_URL = 'https://chainforensix.com';

const SLIDE_NAMES = [
  'Cover',
  'The Receipts',
  'The Verdict',
  'Your Rhythm',
  'Your Archetype',
  'Evidence Receipt',
];

const SLIDE_DURATIONS_MS = [6000, 6500, 6500, 7000, 6000, 8500];

function SoundIcon({ muted }) {
  if (muted) {
    return (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />
      </svg>
    );
  }
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
    </svg>
  );
}

function ShareIcon() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
    </svg>
  );
}

function buildCaption(data, scope, slideIdx) {
  if (!data) return '';
  const { year, next_year, username, stats, persona, busiest_month, rhythm } = data;
  const tag = `#ChainForensixWrapped #NewYear${next_year}`;

  if (scope === 'entire' || slideIdx === 5) {
    if (stats.posts_analyzed > 0) {
      return `${year} on the record. I captured ${stats.posts_analyzed} X ${stats.posts_analyzed === 1 ? 'post' : 'posts'}, locked ${stats.evidence_anchored} on-chain, and flagged ${stats.categories.flagged} high-risk ${stats.categories.flagged === 1 ? 'threat' : 'threats'} before anyone could hit delete. My archetype: ${persona.title}. Truth stays verifiable in ${next_year}. ${tag}`;
    }
    return `Stepping into ${next_year} on the record with ChainForensix as a ${persona.title}. Ready to preserve volatile X posts before they vanish. ${tag}`;
  }

  if (slideIdx === 0) {
    return `${year} was loud, but @${username} kept receipts. Unwrapping my year in digital forensics on ChainForensix before stepping into ${next_year}. ${tag}`;
  }

  if (slideIdx === 1) {
    return `${stats.posts_analyzed} X ${stats.posts_analyzed === 1 ? 'post' : 'posts'} captured and ${stats.evidence_anchored} sealed on-chain across ${stats.active_days} active ${stats.active_days === 1 ? 'day' : 'days'} in ${year}. Deleted tweets never stood a chance. ${tag}`;
  }

  if (slideIdx === 2) {
    if (stats.categories.flagged > 0) {
      return `My Afro-XLMR forensic radar hit ${stats.highest_confidence}% peak confidence and flagged ${stats.categories.flagged} high-risk ${stats.categories.flagged === 1 ? 'post' : 'posts'} in ${year}. Receipts do not lie. ${tag}`;
    }
    return `My Afro-XLMR forensic scans averaged ${stats.avg_confidence}% confidence across ${stats.posts_analyzed} ${stats.posts_analyzed === 1 ? 'capture' : 'captures'} in ${year}. Clean record heading into ${next_year}. ${tag}`;
  }

  if (slideIdx === 3) {
    if (busiest_month?.name) {
      return `${busiest_month.name} was my peak month on the forensic timeline with ${busiest_month.count} ${busiest_month.count === 1 ? 'capture' : 'captures'} logged as a ${rhythm.title}. Ready for ${next_year}. ${tag}`;
    }
    return `Setting my ${next_year} forensic pace on ChainForensix. Time to keep volatile digital evidence on the record. ${tag}`;
  }

  return `Official ${year} ChainForensix Archetype: ${persona.title}. ${persona.tagline} Stepping into ${next_year} with tamper-evident proof. ${tag}`;
}

function renderShareCanvas(data, scope, slideIdx) {
  const { year, next_year, username, stats, persona, busiest_month, rhythm } = data;
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  if (scope === 'entire' || slideIdx === 5) {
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
    ctx.font = '900 48px sans-serif';
    ctx.fillText(persona.title.toUpperCase(), 84, 350);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '28px sans-serif';
    ctx.fillText(persona.tagline.slice(0, 56), 84, 408);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.setLineDash([10, 10]);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(84, 468);
    ctx.lineTo(996, 468);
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
      const y = 556 + idx * 118;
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
      const barW = i % 3 === 0 ? 10 : i % 2 === 0 ? 5 : 3;
      ctx.fillStyle = i % 5 === 0 ? '#F59E0B' : 'rgba(255, 255, 255, 0.35)';
      ctx.fillRect(84 + i * 21, 1180, barW, 54);
    }

    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 24px monospace';
    ctx.fillText(`ON THE RECORD FOR ${next_year}  |  CHAINFORENSIX.COM`, 84, 1285);
    return canvas;
  }

  const palettes = [
    ['#0A0E17', '#131A2C', '#FBBF24', '#FFFFFF', '#CBD5E1'],
    ['#1E40AF', '#090D1A', '#7DD3FC', '#FFFFFF', '#BFDBFE'],
    ['#9F1239', '#111827', '#FDA4AF', '#FFFFFF', '#FECDD3'],
    ['#4C1D95', '#0B0F1E', '#C4B5FD', '#FFFFFF', '#DDD6FE'],
    ['#FBBF24', '#D97706', '#0F172A', '#0F172A', '#1E293B'],
  ];
  const [c1, c2, accent, mainText, subText] = palettes[slideIdx] || palettes[0];
  const grad = ctx.createLinearGradient(0, 0, 1080, 1350);
  grad.addColorStop(0, c1);
  grad.addColorStop(1, c2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1080, 1350);

  ctx.fillStyle = accent;
  ctx.fillRect(84, 140, 120, 12);

  ctx.font = 'bold 28px monospace';
  ctx.fillText(`CHAINFORENSIX ${year} WRAPPED // ${SLIDE_NAMES[slideIdx].toUpperCase()}`, 84, 210);

  ctx.fillStyle = mainText;
  if (slideIdx === 0) {
    ctx.font = '900 84px sans-serif';
    ctx.fillText(`@${username}`, 84, 420);
    ctx.fillStyle = accent;
    ctx.font = '900 76px sans-serif';
    ctx.fillText(stats.posts_analyzed > 0 ? 'kept receipts.' : 'starts the record.', 84, 520);
    ctx.fillStyle = subText;
    ctx.font = '34px sans-serif';
    ctx.fillText(`Happy New Year ${next_year} from ChainForensix.`, 84, 640);
  } else if (slideIdx === 1) {
    ctx.font = '900 220px sans-serif';
    ctx.fillText(String(stats.posts_analyzed), 84, 540);
    ctx.fillStyle = accent;
    ctx.font = 'bold 52px sans-serif';
    ctx.fillText(`X POSTS CAPTURED IN ${year}`, 84, 635);
    ctx.fillStyle = subText;
    ctx.font = '34px monospace';
    ctx.fillText(`${stats.evidence_anchored} ON-CHAIN  |  ${stats.active_days} ACTIVE DAYS  |  ${stats.anchoring_rate}% SEALED`, 84, 760);
  } else if (slideIdx === 2) {
    ctx.font = '900 180px sans-serif';
    ctx.fillText(String(stats.categories.flagged), 84, 510);
    ctx.fillStyle = accent;
    ctx.font = 'bold 48px sans-serif';
    ctx.fillText('HIGH-RISK POSTS FLAGGED', 84, 600);
    ctx.fillStyle = subText;
    ctx.font = '34px monospace';
    ctx.fillText(`PEAK CONFIDENCE: ${stats.highest_confidence}%  |  AVG: ${stats.avg_confidence}%`, 84, 720);
    ctx.fillText(`SAFE: ${stats.categories.safe}  |  DEFAMATORY: ${stats.categories.defamatory}  |  HATE: ${stats.categories.hate_speech}`, 84, 785);
  } else if (slideIdx === 3) {
    ctx.font = '900 118px sans-serif';
    ctx.fillText((busiest_month?.name || String(next_year)).toUpperCase(), 84, 490);
    ctx.fillStyle = accent;
    ctx.font = 'bold 46px sans-serif';
    ctx.fillText(rhythm.title.toUpperCase(), 84, 590);
    ctx.fillStyle = subText;
    ctx.font = '32px sans-serif';
    ctx.fillText(
      busiest_month?.name
        ? `${busiest_month.count} captures logged in your peak month.`
        : `Ready to set your ${next_year} pace.`,
      84,
      680
    );
  } else {
    ctx.font = '900 84px sans-serif';
    ctx.fillText(persona.title.toUpperCase().slice(0, 26), 84, 470);
    ctx.fillStyle = subText;
    ctx.font = '34px sans-serif';
    ctx.fillText(persona.tagline.slice(0, 56), 84, 570);
    ctx.font = 'bold 30px monospace';
    ctx.fillText(`CLASS OF ${year}  |  @${username}`, 84, 700);
  }

  ctx.fillStyle = mainText;
  ctx.font = 'bold 26px monospace';
  ctx.fillText(`CHAINFORENSIX.COM  |  HAPPY NEW YEAR ${next_year}`, 84, 1255);
  return canvas;
}

function WrappedPage() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [slideIndex, setSlideIndex] = useState(0);
  const [activeMonthIdx, setActiveMonthIdx] = useState(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareScope, setShareScope] = useState('slide');
  const [caption, setCaption] = useState('');
  const [shareFeedback, setShareFeedback] = useState('');
  const [isMuted, setIsMuted] = useState(() => localStorage.getItem('wrapped_music_muted') === '1');
  const [musicStarted, setMusicStarted] = useState(false);
  const [isHolding, setIsHolding] = useState(false);

  const touchStartX = useRef(null);
  const playerRef = useRef(null);
  const remainingMsRef = useRef(SLIDE_DURATIONS_MS[0]);
  const slideStartedAtRef = useRef(null);

  const fallbackYears = getNewYearContext();
  const totalSlides = SLIDE_NAMES.length;
  const isPaused = shareOpen || isHolding;

  const exitWrapped = useCallback(() => {
    if (playerRef.current) {
      playerRef.current.stop();
    }
    const target = data?.is_admin || localStorage.getItem('is_admin') === '1' ? '/admin' : '/analyze';
    navigate(target, { replace: true });
  }, [data, navigate]);

  useEffect(() => {
    const player = createWrappedMusicPlayer();
    player.setMuted(localStorage.getItem('wrapped_music_muted') === '1');
    playerRef.current = player;
    return () => {
      player.stop();
      playerRef.current = null;
    };
  }, []);

  const ensureMusicStarted = useCallback(async () => {
    if (!playerRef.current || musicStarted) return;
    if (isMuted) return;
    const isPwd = document.documentElement.getAttribute('data-accessibility') === 'pwd';
    if (isPwd) return;
    const started = await playerRef.current.start();
    if (started) setMusicStarted(true);
  }, [isMuted, musicStarted]);

  const toggleMute = async (e) => {
    if (e) e.stopPropagation();
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    localStorage.setItem('wrapped_music_muted', nextMuted ? '1' : '0');
    if (playerRef.current) {
      playerRef.current.setMuted(nextMuted);
      if (!nextMuted && !musicStarted) {
        const started = await playerRef.current.start();
        if (started) setMusicStarted(true);
      }
    }
  };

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

  useEffect(() => {
    if (!shareOpen || !data) return;
    setCaption(buildCaption(data, shareScope, slideIndex));
  }, [shareOpen, shareScope, slideIndex, data]);

  const goNext = useCallback(() => {
    ensureMusicStarted();
    if (slideIndex >= totalSlides - 1) {
      exitWrapped();
      return;
    }
    setSlideIndex((prev) => prev + 1);
  }, [ensureMusicStarted, slideIndex, totalSlides, exitWrapped]);

  const goPrev = useCallback(() => {
    ensureMusicStarted();
    setSlideIndex((prev) => Math.max(prev - 1, 0));
  }, [ensureMusicStarted]);

  useEffect(() => {
    remainingMsRef.current = SLIDE_DURATIONS_MS[slideIndex] || 6500;
  }, [slideIndex]);

  useEffect(() => {
    if (loading || error || !data) return;
    if (isPaused) {
      if (slideStartedAtRef.current !== null) {
        const elapsed = Date.now() - slideStartedAtRef.current;
        remainingMsRef.current = Math.max(250, remainingMsRef.current - elapsed);
        slideStartedAtRef.current = null;
      }
      return;
    }

    slideStartedAtRef.current = Date.now();
    const timer = window.setTimeout(() => {
      slideStartedAtRef.current = null;
      if (slideIndex >= totalSlides - 1) {
        exitWrapped();
      } else {
        setSlideIndex((prev) => prev + 1);
      }
    }, remainingMsRef.current);

    return () => {
      window.clearTimeout(timer);
      if (slideStartedAtRef.current !== null) {
        const elapsed = Date.now() - slideStartedAtRef.current;
        remainingMsRef.current = Math.max(250, remainingMsRef.current - elapsed);
        slideStartedAtRef.current = null;
      }
    };
  }, [loading, error, data, slideIndex, isPaused, totalSlides, exitWrapped]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (shareOpen) {
        if (e.key === 'Escape') setShareOpen(false);
        return;
      }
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
  }, [goNext, goPrev, shareOpen]);

  const handleTouchStart = (e) => {
    if (shareOpen) return;
    if (e.target.closest('button, a, textarea, input')) return;
    touchStartX.current = e.touches[0].clientX;
    setIsHolding(true);
  };

  const handleTouchEnd = (e) => {
    setIsHolding(false);
    if (shareOpen || touchStartX.current === null) return;
    const delta = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (delta < -45) goNext();
    if (delta > 45) goPrev();
  };

  const handleStageClick = (e) => {
    if (shareOpen) return;
    if (e.target.closest('button, a, textarea, input')) return;
    ensureMusicStarted();
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    if (clickX < rect.width * 0.28) {
      goPrev();
    } else {
      goNext();
    }
  };

  const openShareModal = (defaultScope, e) => {
    if (e) e.stopPropagation();
    setShareScope(defaultScope);
    setShareFeedback('');
    setShareOpen(true);
  };

  const flashFeedback = (msg) => {
    setShareFeedback(msg);
    setTimeout(() => setShareFeedback(''), 2600);
  };

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(`${caption}\n${SHARE_URL}`);
      flashFeedback('Caption copied to clipboard.');
    } catch {
      flashFeedback('Select and copy the caption above.');
    }
  };

  const handleDownloadImage = (scopeOverride) => {
    if (!data) return;
    const effectiveScope = typeof scopeOverride === 'string' ? scopeOverride : shareScope;
    const canvas = renderShareCanvas(data, effectiveScope, slideIndex);
    if (!canvas) return;
    const suffix = effectiveScope === 'entire' ? 'full-receipt' : SLIDE_NAMES[slideIndex].toLowerCase().replace(/\s+/g, '-');
    const link = document.createElement('a');
    link.download = `chainforensix-${data.year}-${suffix}-${data.username}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    flashFeedback('Image saved. Ready to attach on any platform.');
  };

  const handleSocialShare = async (platform) => {
    const encodedText = encodeURIComponent(caption);
    const encodedUrl = encodeURIComponent(SHARE_URL);

    if (platform === 'x') {
      window.open(`https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`, '_blank', 'noopener,noreferrer');
      return;
    }

    if (platform === 'whatsapp') {
      window.open(`https://wa.me/?text=${encodeURIComponent(`${caption}\n${SHARE_URL}`)}`, '_blank', 'noopener,noreferrer');
      return;
    }

    if (platform === 'linkedin') {
      try {
        await navigator.clipboard.writeText(caption);
        flashFeedback('Caption copied for LinkedIn - paste it in your post.');
      } catch {
        flashFeedback('Opening LinkedIn share.');
      }
      window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`, '_blank', 'noopener,noreferrer');
      return;
    }

    if (platform === 'facebook') {
      try {
        await navigator.clipboard.writeText(caption);
      } catch {
        setShareFeedback('');
      }
      window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}&quote=${encodedText}`, '_blank', 'noopener,noreferrer');
      return;
    }

    if (platform === 'native' && navigator.share) {
      try {
        const canvas = renderShareCanvas(data, shareScope, slideIndex);
        if (canvas && navigator.canShare) {
          const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
          if (blob) {
            const file = new File([blob], `chainforensix-${data.year}-wrapped.png`, { type: 'image/png' });
            if (navigator.canShare({ files: [file] })) {
              await navigator.share({
                title: `ChainForensix ${data.year} Wrapped`,
                text: caption,
                url: SHARE_URL,
                files: [file],
              });
              return;
            }
          }
        }
        await navigator.share({
          title: `ChainForensix ${data.year} Wrapped`,
          text: caption,
          url: SHARE_URL,
        });
      } catch {
        flashFeedback('Share cancelled.');
      }
    }
  };

  if (loading) {
    return (
      <div className="min-h-[100dvh] w-full bg-[#070B14] text-white flex items-center justify-center p-6">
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
      <div className="min-h-[100dvh] w-full bg-[#070B14] text-white flex items-center justify-center p-6">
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
    'bg-[#080C15] text-white',
    'bg-gradient-to-br from-[#1D4ED8] via-[#172554] to-[#080C18] text-white',
    mostlyFlagged
      ? 'bg-gradient-to-br from-[#9F1239] via-[#7C2D12] to-[#0F172A] text-white'
      : 'bg-gradient-to-br from-[#065F46] via-[#115E59] to-[#08121E] text-white',
    'bg-gradient-to-br from-[#5B21B6] via-[#312E81] to-[#0A0E1D] text-white',
    'bg-gradient-to-br from-[#FBBF24] via-[#F59E0B] to-[#D97706] text-slate-950',
    'bg-[#090D16] text-white',
  ];

  const isLightSlide = slideIndex === 4;
  const inspectedMonth = activeMonthIdx !== null ? monthly_activity[activeMonthIdx] : null;
  const controlTone = isLightSlide
    ? 'text-slate-950 border-slate-950/25 hover:bg-slate-950/10'
    : 'text-white border-white/20 hover:bg-white/10';

  return (
    <div
      onClick={handleStageClick}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className={`min-h-[100dvh] w-full flex flex-col justify-between select-none transition-colors duration-300 relative overflow-hidden ${slideThemes[slideIndex]} ${!shareOpen ? 'cursor-pointer' : ''}`}
    >
      <header className="relative z-20 w-full max-w-5xl mx-auto px-4 sm:px-8 pt-4 sm:pt-6">
        <div className="grid grid-cols-6 gap-2" role="tablist" aria-label="Story progress">
          {SLIDE_NAMES.map((name, idx) => (
            <button
              key={name}
              type="button"
              role="tab"
              aria-label={name}
              aria-selected={slideIndex === idx}
              onClick={(e) => {
                e.stopPropagation();
                ensureMusicStarted();
                setSlideIndex(idx);
              }}
              className="py-2 focus:outline-none"
            >
              <div
                className={`h-1 overflow-hidden ${
                  isLightSlide ? 'bg-slate-950/25' : 'bg-white/25'
                }`}
              >
                {idx < slideIndex && (
                  <div className={`h-full w-full ${isLightSlide ? 'bg-slate-950' : 'bg-white'}`} />
                )}
                {idx === slideIndex && (
                  <div
                    key={`progress-${slideIndex}`}
                    className={`h-full w-full wrapped-progress-fill ${
                      isLightSlide ? 'bg-slate-950' : 'bg-white'
                    }`}
                    style={{
                      animationDuration: `${SLIDE_DURATIONS_MS[slideIndex]}ms`,
                      animationPlayState: isPaused ? 'paused' : 'running',
                    }}
                  />
                )}
              </div>
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between gap-3 mt-2">
          <span
            className={`text-[11px] sm:text-xs font-mono uppercase tracking-[0.22em] ${
              isLightSlide ? 'text-slate-900/80' : 'text-white/75'
            }`}
          >
            ChainForensix // {year} Wrapped
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleMute}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono uppercase tracking-wider border transition-colors ${controlTone}`}
              aria-label={isMuted ? 'Unmute background music' : 'Mute background music'}
              aria-pressed={isMuted}
            >
              <SoundIcon muted={isMuted} />
              <span className="hidden sm:inline">{isMuted ? 'Muted' : 'Sound'}</span>
            </button>

            <button
              type="button"
              onClick={(e) => openShareModal(slideIndex === totalSlides - 1 ? 'entire' : 'slide', e)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono uppercase tracking-wider border transition-colors ${controlTone}`}
            >
              <ShareIcon />
              <span>Share</span>
            </button>

            <Link
              to={is_admin ? '/admin' : '/analyze'}
              onClick={(e) => e.stopPropagation()}
              className={`px-3 py-1.5 text-xs font-mono uppercase tracking-wider border transition-colors ${controlTone}`}
            >
              Exit
            </Link>
          </div>
        </div>
      </header>

      <div
        key={slideIndex}
        className="relative z-10 flex-1 w-full max-w-4xl mx-auto px-6 sm:px-10 py-8 flex flex-col justify-center wrapped-enter"
      >
        {slideIndex === 0 && (
          <div className="relative space-y-7 max-w-2xl">
            <div
              className="fixed sm:absolute -top-6 right-0 sm:-right-12 text-[10rem] sm:text-[18rem] font-black leading-none tracking-tighter text-amber-400/10 pointer-events-none"
              aria-hidden="true"
            >
              {year}
            </div>
            <div className="w-16 h-1.5 bg-amber-400" />
            <p className="text-xs sm:text-sm font-mono uppercase tracking-[0.28em] text-amber-400">
              Happy New Year {next_year}
            </p>
            <h1 className="text-5xl sm:text-7xl font-black tracking-tight leading-[1.02]">
              @{username},
              <span className="text-amber-300 block mt-2">
                {has_activity ? 'you kept receipts.' : 'your record starts now.'}
              </span>
            </h1>
            <p className="text-slate-300 text-base sm:text-xl leading-relaxed max-w-xl">
              {has_activity
                ? `Before we step into ${next_year}, here is the full story of the posts you caught, the threats you flagged, and the proof you locked on-chain in ${year}.`
                : `Step into ${next_year} ready to preserve volatile X posts before they vanish. Let us preview your profile card.`}
            </p>
            <div className="pt-3 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={goNext}
                className="px-8 py-4 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm uppercase tracking-widest transition-colors"
              >
                Unwrap {year}
              </button>
              <span className="text-xs font-mono text-slate-400 uppercase tracking-wider">
                {isMuted ? 'Audio muted' : 'Tap to begin with sound'}
              </span>
            </div>
          </div>
        )}

        {slideIndex === 1 && (
          <div className="space-y-8 max-w-3xl">
            <p className="text-xs sm:text-sm font-mono uppercase tracking-[0.26em] text-sky-300">
              Chapter 01 // The Receipts
            </p>
            <div>
              <p className="text-8xl sm:text-[10rem] font-black tracking-tighter leading-none text-white">
                {stats.posts_analyzed}
              </p>
              <p className="text-2xl sm:text-4xl font-bold text-sky-200 mt-3">
                X {stats.posts_analyzed === 1 ? 'post' : 'posts'} captured in {year}
              </p>
            </div>
            <p className="text-base sm:text-xl text-slate-200/90 leading-relaxed max-w-xl">
              {getReceiptQuip()}
            </p>

            <div className="grid grid-cols-3 gap-6 sm:gap-10 pt-6 border-t border-white/15 max-w-xl">
              <div>
                <p className="text-3xl sm:text-5xl font-black text-emerald-300">{stats.evidence_anchored}</p>
                <p className="text-xs font-mono uppercase tracking-wider text-slate-300 mt-1">On-Chain</p>
              </div>
              <div>
                <p className="text-3xl sm:text-5xl font-black text-amber-300">{stats.active_days}</p>
                <p className="text-xs font-mono uppercase tracking-wider text-slate-300 mt-1">Active Days</p>
              </div>
              <div>
                <p className="text-3xl sm:text-5xl font-black text-white">{stats.anchoring_rate}%</p>
                <p className="text-xs font-mono uppercase tracking-wider text-slate-300 mt-1">Sealed</p>
              </div>
            </div>
          </div>
        )}

        {slideIndex === 2 && (
          <div className="space-y-8 max-w-3xl">
            <p className="text-xs sm:text-sm font-mono uppercase tracking-[0.26em] text-white/75">
              Chapter 02 // The Verdict
            </p>
            <div>
              <h2 className="text-4xl sm:text-6xl font-black leading-[1.05]">
                {stats.categories.flagged > 0
                  ? `You flagged ${stats.categories.flagged} high-risk ${stats.categories.flagged === 1 ? 'post' : 'posts'}.`
                  : stats.posts_analyzed > 0
                  ? 'Every post you scanned came back clean.'
                  : 'Your AI triage radar is warmed up.'}
              </h2>
              <p className="text-base sm:text-xl text-white/80 mt-4">
                Peak Afro-XLMR confidence hit <strong className="text-white">{stats.highest_confidence}%</strong> with an average of {stats.avg_confidence}%.
              </p>
            </div>

            <div className="space-y-4 max-w-2xl">
              <div className="h-6 w-full flex overflow-hidden bg-black/30">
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

              <div className="grid grid-cols-3 gap-4 pt-2">
                <div>
                  <p className="text-3xl sm:text-4xl font-black text-emerald-300">{stats.categories.safe}</p>
                  <p className="text-xs sm:text-sm font-semibold text-white/80">Safe ({stats.posts_analyzed ? safePct : 0}%)</p>
                </div>
                <div>
                  <p className="text-3xl sm:text-4xl font-black text-amber-300">{stats.categories.defamatory}</p>
                  <p className="text-xs sm:text-sm font-semibold text-white/80">Defamatory ({stats.posts_analyzed ? defamPct : 0}%)</p>
                </div>
                <div>
                  <p className="text-3xl sm:text-4xl font-black text-rose-300">{stats.categories.hate_speech}</p>
                  <p className="text-xs sm:text-sm font-semibold text-white/80">Hate Speech ({stats.posts_analyzed ? hatePct : 0}%)</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {slideIndex === 3 && (
          <div className="space-y-7 max-w-3xl">
            <p className="text-xs sm:text-sm font-mono uppercase tracking-[0.26em] text-violet-300">
              Chapter 03 // Your Rhythm
            </p>
            <div>
              <h2 className="text-5xl sm:text-7xl font-black uppercase tracking-tight leading-none text-white">
                {busiest_month?.name || next_year}
              </h2>
              <p className="text-base sm:text-xl text-violet-200 mt-3">
                {busiest_month?.name
                  ? `Your busiest month with ${busiest_month.count} ${busiest_month.count === 1 ? 'capture' : 'captures'}.`
                  : `No captures logged yet in ${year} - your peak month is waiting.`}
              </p>
            </div>

            <div className="pt-2 max-w-2xl">
              <div className="flex items-center justify-between text-xs font-mono text-violet-200/80 mb-3">
                <span>12-MONTH PULSE</span>
                <span>
                  {inspectedMonth
                    ? `${inspectedMonth.month}: ${inspectedMonth.count} ${inspectedMonth.count === 1 ? 'capture' : 'captures'}`
                    : 'Tap any bar to inspect'}
                </span>
              </div>
              <div className="grid grid-cols-12 gap-2 items-end h-40 sm:h-48 pt-4 border-b border-white/20 pb-2">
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
                      <span className="text-[10px] sm:text-xs font-mono text-violet-200/80 mt-2">
                        {m.month.slice(0, 3)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-1">
              <p className="text-xl sm:text-2xl font-black text-amber-300">{rhythm.title}</p>
              <p className="text-sm sm:text-base text-slate-200/85 mt-1">{rhythm.description}</p>
            </div>
          </div>
        )}

        {slideIndex === 4 && (
          <div className="space-y-7 max-w-3xl">
            <p className="text-xs sm:text-sm font-mono font-bold uppercase tracking-[0.28em] text-slate-900/75">
              Chapter 04 // Your Forensic Archetype
            </p>
            <div className="w-20 h-2 bg-slate-950" />
            <h2 className="text-5xl sm:text-7xl font-black tracking-tight leading-[1.02] text-slate-950">
              {persona.title}
            </h2>
            <p className="text-lg sm:text-2xl font-medium text-slate-900/85 leading-relaxed max-w-xl">
              {persona.tagline}
            </p>
            <div className="pt-6 border-t border-slate-950/20 flex flex-wrap items-center justify-between gap-4 text-xs sm:text-sm font-mono font-bold uppercase tracking-widest text-slate-950/80 max-w-xl">
              <span>CLASS OF {year}</span>
              <span>{stats.total_audit_actions} HASH-CHAINED LOGS</span>
            </div>
          </div>
        )}

        {slideIndex === 5 && (
          <div className="w-full max-w-xl mx-auto space-y-6">
            <div className="border border-white/15 bg-[#111726] p-6 sm:p-8 shadow-2xl">
              <div className="flex items-start justify-between gap-3 pb-5 border-b border-dashed border-white/20">
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-[0.22em] text-amber-400">
                    Official Evidence Receipt
                  </p>
                  <h2 className="text-3xl font-black mt-1">@{username}</h2>
                  <p className="text-sm font-semibold text-sky-300 mt-1">{persona.title}</p>
                </div>
                <span className="text-4xl font-black text-white/20 font-mono">{year}</span>
              </div>

              <div className="divide-y divide-white/10 text-sm sm:text-base my-4 font-mono">
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-400">X POSTS CAPTURED</span>
                  <span className="font-bold text-sky-300">{stats.posts_analyzed}</span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-400">ANCHORED ON-CHAIN</span>
                  <span className="font-bold text-emerald-300">{stats.evidence_anchored}</span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-400">THREATS FLAGGED</span>
                  <span className="font-bold text-rose-300">{stats.categories.flagged}</span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-400">ACTIVE DAYS</span>
                  <span className="font-bold text-amber-300">{stats.active_days}</span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-400">PEAK MONTH</span>
                  <span className="font-bold text-violet-300">
                    {busiest_month?.name || 'Ready'}
                  </span>
                </div>
              </div>

              {is_admin && platform_summary && (
                <div className="mt-3 pt-3 border-t border-dashed border-white/20 text-xs font-mono text-slate-300 flex justify-between">
                  <span>PLATFORM {year}</span>
                  <span>
                    {platform_summary.total_posts_analyzed} POSTS / {platform_summary.total_evidence_anchored} ANCHORED
                  </span>
                </div>
              )}

              <div className="mt-5 pt-4 border-t border-dashed border-white/20 flex items-center justify-between">
                <div className="flex items-end gap-[3px] h-7" aria-hidden="true">
                  {[3, 1, 2, 4, 1, 2, 1, 3, 2, 1, 4, 2, 1, 3, 2, 1, 2, 3, 1, 4].map((w, i) => (
                    <span
                      key={i}
                      className={i % 6 === 0 ? 'bg-amber-400 h-full' : 'bg-white/40 h-full'}
                      style={{ width: `${w * 2}px` }}
                    />
                  ))}
                </div>
                <span className="text-xs font-mono uppercase tracking-widest text-amber-400">
                  READY FOR {next_year}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={(e) => openShareModal('entire', e)}
                className="py-3.5 px-5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs uppercase tracking-widest transition-colors"
              >
                Share My {year} Wrapped
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleDownloadImage('entire');
                }}
                className="py-3.5 px-5 bg-white/10 hover:bg-white/15 text-white font-bold text-xs uppercase tracking-widest border border-white/20 transition-colors"
              >
                Save Receipt PNG
              </button>
            </div>
          </div>
        )}
      </div>

      <footer
        className={`relative z-20 w-full max-w-5xl mx-auto px-6 sm:px-8 pb-6 pt-3 flex items-center justify-between text-xs font-mono ${
          isLightSlide ? 'text-slate-900/75' : 'text-white/65'
        }`}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            goPrev();
          }}
          disabled={slideIndex === 0}
          className={`uppercase tracking-widest font-bold disabled:opacity-25 ${
            isLightSlide ? 'hover:text-slate-950' : 'hover:text-white'
          }`}
        >
          Prev
        </button>

        <span>
          {slideIndex < totalSlides - 1
            ? `${slideIndex + 1} / ${totalSlides}  |  Tap or press arrows`
            : `${year} // ${next_year}`}
        </span>

        {slideIndex < totalSlides - 1 ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goNext();
            }}
            className={`uppercase tracking-widest font-bold ${
              isLightSlide ? 'hover:text-slate-950' : 'hover:text-white'
            }`}
          >
            Next
          </button>
        ) : (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setSlideIndex(0);
            }}
            className="uppercase tracking-widest font-bold text-amber-400 hover:text-amber-300"
          >
            Replay
          </button>
        )}
      </footer>

      {shareOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center p-0 sm:p-6"
          onClick={() => setShareOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Share your Wrapped"
        >
          <div
            className="w-full sm:max-w-lg bg-[#0F172A] text-white border-t sm:border border-white/15 p-6 sm:p-7 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.22em] text-amber-400">
                  Share Your Story
                </p>
                <h3 className="text-xl font-black mt-0.5">
                  {shareScope === 'entire' ? `Entire ${year} Wrapped` : `Slide: ${SLIDE_NAMES[slideIndex]}`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShareOpen(false)}
                className="text-xs font-mono uppercase tracking-wider text-slate-400 hover:text-white px-2 py-1"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-2 border border-white/15">
              <button
                type="button"
                onClick={() => setShareScope('slide')}
                className={`py-2.5 text-xs font-mono uppercase tracking-wider font-bold transition-colors ${
                  shareScope === 'slide'
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-transparent text-slate-300 hover:bg-white/5'
                }`}
              >
                This Slide Only
              </button>
              <button
                type="button"
                onClick={() => setShareScope('entire')}
                className={`py-2.5 text-xs font-mono uppercase tracking-wider font-bold transition-colors ${
                  shareScope === 'entire'
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-transparent text-slate-300 hover:bg-white/5'
                }`}
              >
                Entire Wrapped
              </button>
            </div>

            <div>
              <label
                htmlFor="wrapped-share-caption"
                className="block text-[11px] font-mono uppercase tracking-widest text-slate-400 mb-2"
              >
                Pre-typed Caption (Editable)
              </label>
              <textarea
                id="wrapped-share-caption"
                rows={4}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                className="w-full bg-[#090F1E] border border-white/15 p-3.5 text-sm text-white leading-relaxed focus:outline-none focus:border-amber-400 resize-none"
              />
            </div>

            <div>
              <p className="text-[11px] font-mono uppercase tracking-widest text-slate-400 mb-2.5">
                Share To Platform
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => handleSocialShare('x')}
                  className="py-2.5 px-3 bg-white/10 hover:bg-white/20 text-white text-xs font-bold uppercase tracking-wider transition-colors"
                >
                  X / Twitter
                </button>
                <button
                  type="button"
                  onClick={() => handleSocialShare('whatsapp')}
                  className="py-2.5 px-3 bg-emerald-600/80 hover:bg-emerald-600 text-white text-xs font-bold uppercase tracking-wider transition-colors"
                >
                  WhatsApp
                </button>
                <button
                  type="button"
                  onClick={() => handleSocialShare('linkedin')}
                  className="py-2.5 px-3 bg-sky-700/85 hover:bg-sky-700 text-white text-xs font-bold uppercase tracking-wider transition-colors"
                >
                  LinkedIn
                </button>
                <button
                  type="button"
                  onClick={() => handleSocialShare('facebook')}
                  className="py-2.5 px-3 bg-blue-700/85 hover:bg-blue-700 text-white text-xs font-bold uppercase tracking-wider transition-colors"
                >
                  Facebook
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={handleDownloadImage}
                className="py-3 px-4 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs uppercase tracking-wider transition-colors"
              >
                Save Card PNG
              </button>
              <button
                type="button"
                onClick={handleCopyCaption}
                className="py-3 px-4 bg-white/10 hover:bg-white/15 text-white font-bold text-xs uppercase tracking-wider border border-white/15 transition-colors"
              >
                Copy Caption
              </button>
            </div>

            {typeof navigator !== 'undefined' && navigator.share && (
              <button
                type="button"
                onClick={() => handleSocialShare('native')}
                className="w-full py-2.5 px-4 border border-amber-400/40 text-amber-300 hover:bg-amber-400/10 font-bold text-xs uppercase tracking-widest transition-colors"
              >
                Share via Device Apps (With Image)
              </button>
            )}

            {shareFeedback && (
              <p className="text-xs font-mono text-amber-300 text-center">{shareFeedback}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default WrappedPage;
