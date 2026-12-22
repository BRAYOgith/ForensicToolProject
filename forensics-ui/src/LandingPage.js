import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import SEO from './components/SEO';
import ReviewsSection from './components/ReviewsSection';
import {
    ChristmasGreetingBanner,
    ChristmasTreeIllustration,
    SantaHatIcon
} from './components/FestiveEffects';
import { MAIL_LINKS } from './utils/mailLinks';

const LandingPage = () => {
    const [activePointSeeker, setActivePointSeeker] = useState(0);
    const [activePointInv, setActivePointInv] = useState(0);
    const [activeFact, setActiveFact] = useState(0);
    const [isFlipping, setIsFlipping] = useState(false);
    const [showHolidayBanner, setShowHolidayBanner] = useState(() => sessionStorage.getItem('hide_holiday_banner') !== '1');

    const handleDismissHolidayBanner = () => {
        setShowHolidayBanner(false);
        sessionStorage.setItem('hide_holiday_banner', '1');
    };

    const forensicBriefs = [
        {
            id: 1,
            category: 'AI Classification',
            title: '48,000 Kenyan Tweets',
            fact: 'Our fine-tuned Afro-XLMR transformer classifies Safe, Defamatory, and Hate Speech content with NCIC Act 2008 lexicon alignment for Kenyan legal contexts.',
            color: 'from-blue-700 to-indigo-800'
        },
        {
            id: 2,
            category: 'Visual Forensics',
            title: 'English & Swahili OCR',
            fact: 'Harassment and hate speech frequently hide inside screenshots and memes. EasyOCR extracts text from attached images in English and Swahili for combined analysis.',
            color: 'from-slate-800 to-blue-900'
        },
        {
            id: 3,
            category: 'Audit Integrity',
            title: 'Hash-Chained Logs',
            fact: 'Every fetch, anchor, retrieval, and report export is written to a SHA-256 hash-chained audit trail with AES encryption at rest for sensitive evidence fields.',
            color: 'from-emerald-700 to-teal-800'
        },
        {
            id: 4,
            category: 'Blockchain Proof',
            title: 'Sandbox to Mainnet',
            fact: 'Test freely on our Ethereum Sepolia Community Sandbox, or request Client-Funded Mainnet anchoring on Polygon/Base for permanent court-ready proof.',
            color: 'from-amber-600 to-orange-700'
        }
    ];

    const handleNextFact = () => {
        if (isFlipping) return;
        setIsFlipping(true);
        setTimeout(() => {
            setActiveFact((prev) => (prev + 1) % forensicBriefs.length);
            setIsFlipping(false);
        }, 220);
    };

    useEffect(() => {
        const observerOptions = {
            threshold: 0.08,
            rootMargin: '0px 0px -30px 0px'
        };

        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('active');
                }
            });
        }, observerOptions);

        const revealElements = document.querySelectorAll('.reveal');
        revealElements.forEach((el) => observer.observe(el));

        return () => observer.disconnect();
    }, []);

    const technicalPillars = [
        'Afro-XLMR on 48k Kenyan Posts',
        'NCIC Act 2008 Alignment',
        'English & Swahili OCR',
        'SHA-256 Audit Chain',
        'Court-Ready PDF Dossiers'
    ];

    return (
        <div className="bg-[var(--bg-color)] text-[var(--text-primary)] min-h-screen font-sans overflow-x-hidden">
            <SEO
                title="Save X (Twitter) Posts as Court-Ready Legal Evidence"
                description="Preserve X (Twitter) posts before deletion for defamation suits, cyberstalking reports, and hate speech investigations. Includes English and Swahili OCR, Afro-XLMR triage, PDF dossiers with a pre-filled draft Section 106B(4) certificate appendix, and cryptographic proof."
                canonical="https://chainforensix.com/"
            />

            {showHolidayBanner && (
                <ChristmasGreetingBanner variant="landing" onDismiss={handleDismissHolidayBanner} />
            )}

            <header className="relative py-12 sm:py-20 lg:py-28 px-4 sm:px-6 overflow-hidden bg-[var(--bg-secondary)] border-b border-[var(--border-color)]">
                <div className="hidden xl:block absolute bottom-2 left-4 opacity-85 pointer-events-none select-none z-0">
                    <ChristmasTreeIllustration className="w-16 h-20 christmas-sway" />
                </div>
                <div className="hidden xl:block absolute bottom-2 right-4 opacity-85 pointer-events-none select-none z-0">
                    <ChristmasTreeIllustration className="w-16 h-20 christmas-sway-reverse" />
                </div>

                <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-14 items-center relative z-10">
                    <div className="reveal active">
                        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/10 text-accent font-bold tracking-widest uppercase text-xs mb-4 relative">
                            <SantaHatIcon className="w-5 h-5 -ml-1 -mt-1 shrink-0" />
                            Digital Evidence &amp; Legal Forensics
                        </span>
                        <h1 className="text-3xl sm:text-5xl lg:text-6xl font-bold mb-5 leading-tight font-heading text-[var(--text-primary)]">
                            Preserve X Posts as <br className="hidden sm:inline" />
                            <span className="italic font-serif text-accent">Verifiable Digital Evidence.</span>
                        </h1>
                        <p className="text-base sm:text-lg text-[var(--text-secondary)] mb-7 leading-relaxed max-w-xl">
                            Capture volatile X posts before deletion. Built with <strong>Afro-XLMR defamation and hate speech AI</strong>, <strong>English &amp; Swahili image OCR</strong>, <strong>court-ready PDF dossiers</strong>, and <strong>blockchain proof-of-existence</strong>.
                        </p>
                        <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
                            <Link to="/login" className="btn-primary w-full sm:w-auto text-sm">
                                Start Free Analysis
                            </Link>
                            <Link to="/pricing" className="w-full sm:w-auto px-6 py-3 border border-[var(--border-color)] rounded-md text-[var(--text-primary)] font-semibold hover:border-accent hover:text-accent bg-white transition-colors text-center text-sm">
                                Mainnet Dossiers &amp; M-Pesa Support
                            </Link>
                        </div>
                        <p className="text-xs text-[var(--text-secondary)] mt-4 leading-relaxed">
                            Free Community Sandbox on Sepolia testnet. Client-funded Mainnet anchoring and institutional licensing available on demand.
                        </p>
                    </div>

                    <div className="reveal active relative">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                            <div className="space-y-3 sm:space-y-4 lg:pt-8">
                                <div className="bg-white p-5 sm:p-6 rounded-lg shadow-soft border border-gray-200">
                                    <span className="text-xs font-bold uppercase tracking-widest text-accent">NLP Engine</span>
                                    <h3 className="font-bold text-lg mt-1 mb-1 text-[var(--text-primary)]">Afro-XLMR + NCIC</h3>
                                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed">Trained on 48,000 Kenyan posts to triage Safe, Defamatory, and Hate Speech content.</p>
                                </div>
                                <div className="bg-white p-5 sm:p-6 rounded-lg shadow-soft border border-gray-200">
                                    <span className="text-xs font-bold uppercase tracking-widest text-accent">Visual Analysis</span>
                                    <h3 className="font-bold text-lg mt-1 mb-1 text-[var(--text-primary)]">English &amp; Swahili OCR</h3>
                                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed">Extracts hidden text from attached screenshots, flyers, and memes automatically.</p>
                                </div>
                            </div>
                            <div className="space-y-3 sm:space-y-4">
                                <div className="bg-white p-5 sm:p-6 rounded-lg shadow-soft border border-gray-200">
                                    <span className="text-xs font-bold uppercase tracking-widest text-accent">Court Export</span>
                                    <h3 className="font-bold text-lg mt-1 mb-1 text-[var(--text-primary)]">PDF Dossiers + Draft 106B(4)</h3>
                                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed">Structured reports with exact X URLs, UTC timestamps, verification hashes, and a pre-filled draft Section 106B(4) certificate appendix ready for review and signature.</p>
                                </div>
                                <div className="bg-accent p-5 sm:p-6 rounded-lg shadow-md text-white">
                                    <span className="text-xs font-bold uppercase tracking-widest opacity-85">Chain of Custody</span>
                                    <h3 className="font-bold text-xl sm:text-2xl mt-1 mb-1">Tamper-Evident</h3>
                                    <p className="text-sm opacity-95 leading-relaxed">AES encryption at rest, SHA-256 chained audit logs, and on-chain hash anchoring.</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </header>

            <div className="border-b border-[var(--border-color)] bg-white py-5">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-wrap justify-center gap-x-6 sm:gap-x-10 gap-y-2.5 text-[11px] sm:text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    {technicalPillars.map((pillar, i) => (
                        <span key={i} className="flex items-center gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-accent shrink-0"></span>
                            {pillar}
                        </span>
                    ))}
                </div>
            </div>

            <main>
                <section className="py-14 sm:py-20 px-4 sm:px-6 bg-slate-50">
                    <div className="max-w-4xl mx-auto text-center reveal">
                        <span className="text-accent font-bold tracking-widest uppercase text-xs mb-3 block">Why Screenshots Fail in Court</span>
                        <h2 className="text-2xl sm:text-4xl lg:text-5xl font-heading font-bold mb-6 text-[var(--text-primary)] leading-tight">
                            From Volatile Posts to <span className="text-accent">Defensible Evidence</span>.
                        </h2>
                        <div className="text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed space-y-4">
                            <p>
                                A defamatory post or coordinated harassment campaign can be deleted in seconds, while plain browser screenshots are routinely challenged in court as edited or incomplete.
                            </p>
                            <p>
                                <strong>ChainForensix</strong> captures structured post payloads, runs dual text-and-image AI analysis tuned for East African and international speech, logs every action in a hash-chained audit trail, and anchors cryptographic proof on-chain.
                            </p>
                        </div>
                    </div>
                </section>

                <section className="py-14 sm:py-20 px-4 sm:px-6 bg-[var(--bg-secondary)] border-y border-[var(--border-color)] relative overflow-hidden">
                    <div className="max-w-7xl mx-auto">
                        <div className="text-center mb-10 sm:mb-14 reveal">
                            <h2 className="text-2xl sm:text-3xl font-heading font-bold mb-3">Who ChainForensix Serves</h2>
                            <p className="text-sm sm:text-base text-[var(--text-secondary)]">Tap any capability below to inspect how it protects your case or investigation.</p>
                        </div>
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
                            <article className="glass-card p-5 sm:p-8 lg:p-10 rounded-2xl reveal bg-white border border-[var(--border-color)]">
                                <h3 className="text-xl sm:text-2xl font-black mb-3 text-[var(--text-primary)] uppercase tracking-tight">For Victims &amp; Legal Counsel</h3>
                                <p className="text-[var(--text-secondary)] text-sm sm:text-base mb-6 leading-relaxed">
                                    Preserve online defamation, cyberstalking, and hate speech before accounts go private or delete posts.
                                </p>
                                <div className="space-y-3.5 mb-8">
                                    {[
                                        { title: 'One-Paste URL Capture', desc: 'Paste any X status URL or Post ID to capture full post text, timestamps, author metadata, media URLs, and engagement figures.' },
                                        { title: 'Swahili & English OCR', desc: 'Automatically extracts text embedded inside screenshots and images so abuse hidden in visual attachments is never missed.' },
                                        { title: 'Defamation & NCIC Triage', desc: 'AI flags Safe, Defamatory, or Hate Speech content with probability scores and extracted forensic markers.' },
                                        { title: 'Court-Ready PDF Dossiers & Draft 106B(4)', desc: 'Export structured PDF dossiers with exact post URLs, verification hashes, and a pre-filled draft Section 106B(4) certificate appendix ready for review and signature by you or your advocate.' }
                                    ].map((item, i) => (
                                        <button
                                            key={i}
                                            type="button"
                                            className={`w-full text-left cursor-pointer block p-3 rounded-lg border transition-colors ${activePointSeeker === i ? 'border-accent/40 bg-accent/5' : 'border-transparent hover:border-gray-200'}`}
                                            onClick={() => setActivePointSeeker(i)}
                                            onMouseEnter={() => setActivePointSeeker(i)}
                                        >
                                            <div className="flex gap-3 items-center mb-1">
                                                <div className={`w-2 h-2 rounded-full shrink-0 transition-all duration-300 ${activePointSeeker === i ? 'bg-accent scale-125' : 'bg-gray-300'}`}></div>
                                                <span className={`text-xs font-bold uppercase tracking-widest transition-colors duration-300 ${activePointSeeker === i ? 'text-accent' : 'text-[var(--text-primary)]'}`}>{item.title}</span>
                                            </div>
                                            <p className="pl-5 text-sm text-[var(--text-secondary)] leading-relaxed">
                                                {item.desc}
                                            </p>
                                        </button>
                                    ))}
                                </div>
                                <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3 sm:gap-6 items-start sm:items-center">
                                    <Link to="/login" className="inline-block text-accent font-bold border-b border-accent/40 pb-1 hover:text-[var(--text-primary)] hover:border-[var(--text-primary)] transition-all uppercase tracking-wider text-xs sm:text-sm">
                                        Start Free Capture &rarr;
                                    </Link>
                                    <Link to="/pricing#sponsor" className="inline-block text-[var(--text-secondary)] font-semibold hover:text-accent transition-colors text-xs sm:text-sm">
                                        Pay for Mainnet Dossier
                                    </Link>
                                </div>
                            </article>

                            <article className="glass-card p-5 sm:p-8 lg:p-10 rounded-2xl reveal bg-white border border-[var(--border-color)]">
                                <h3 className="text-xl sm:text-2xl font-black mb-3 text-[var(--text-primary)] uppercase tracking-tight">For NGOs, Media &amp; Investigators</h3>
                                <p className="text-[var(--text-secondary)] text-sm sm:text-base mb-6 leading-relaxed">
                                    Monitor hate speech, election disinformation, and coordinated harassment with verifiable chain-of-custody.
                                </p>
                                <div className="space-y-3.5 mb-8">
                                    {[
                                        { title: 'Keyword Discovery & Capture', desc: 'Search recent matching X posts directly inside the workspace without needing exact post URLs beforehand.' },
                                        { title: 'Encrypted Evidence Vault', desc: 'Sensitive evidence fields are encrypted at rest with AES and accessed only by authorized investigators.' },
                                        { title: 'Tamper-Evident Audit Chain', desc: 'Every platform event is chained via SHA-256 hashes so any historical alteration breaks integrity immediately.' },
                                        { title: 'White-Label & Acquisition Ready', desc: 'Deploy ChainForensix on your institution infrastructure, fund dedicated mainnet anchoring, or license the full codebase.' }
                                    ].map((item, i) => (
                                        <button
                                            key={i}
                                            type="button"
                                            className={`w-full text-left cursor-pointer block p-3 rounded-lg border transition-colors ${activePointInv === i ? 'border-accent/40 bg-accent/5' : 'border-transparent hover:border-gray-200'}`}
                                            onClick={() => setActivePointInv(i)}
                                            onMouseEnter={() => setActivePointInv(i)}
                                        >
                                            <div className="flex gap-3 items-center mb-1">
                                                <div className={`w-2 h-2 rounded-full shrink-0 transition-all duration-300 ${activePointInv === i ? 'bg-accent scale-125' : 'bg-gray-300'}`}></div>
                                                <span className={`text-xs font-bold uppercase tracking-widest transition-colors duration-300 ${activePointInv === i ? 'text-accent' : 'text-[var(--text-primary)]'}`}>{item.title}</span>
                                            </div>
                                            <p className="pl-5 text-sm text-[var(--text-secondary)] leading-relaxed">
                                                {item.desc}
                                            </p>
                                        </button>
                                    ))}
                                </div>
                                <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3 sm:gap-6 items-start sm:items-center">
                                    <Link to="/pricing#licensing" className="inline-block text-accent font-bold border-b border-accent/40 pb-1 hover:text-[var(--text-primary)] hover:border-[var(--text-primary)] transition-all uppercase tracking-wider text-xs sm:text-sm">
                                        Institutional Licensing &rarr;
                                    </Link>
                                    <Link to="/docs" className="inline-block text-[var(--text-secondary)] font-semibold hover:text-accent transition-colors text-xs sm:text-sm">
                                        Read Technical Docs
                                    </Link>
                                </div>
                            </article>
                        </div>
                    </div>
                </section>

                <section className="py-14 sm:py-20 px-4 sm:px-6 bg-slate-50">
                    <div className="max-w-7xl mx-auto">
                        <div className="text-center mb-10 sm:mb-14 reveal">
                            <span className="text-accent font-bold tracking-widest uppercase text-xs mb-2 block">Transparent Model</span>
                            <h2 className="text-2xl sm:text-3xl font-heading font-bold">How ChainForensix Operates Today</h2>
                            <p className="text-sm sm:text-base text-[var(--text-secondary)] mt-3 max-w-2xl mx-auto">
                                Built as an independent forensic startup in Kenya. Self-serve testing stays free while paid mainnet dossiers, institutional licensing, and M-Pesa/card sponsorships fund our mainnet rollout.
                            </p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
                            {[
                                {
                                    tag: 'Free Sandbox',
                                    title: 'Community Testnet Access',
                                    desc: 'Try full X post capture, Afro-XLMR classification, English/Swahili OCR, and Sepolia testnet anchoring at no cost to verify our workflow.',
                                    ctaLabel: 'Launch Free Tool',
                                    ctaTo: '/login'
                                },
                                {
                                    tag: 'Pay-Per-Case',
                                    title: 'Client-Funded Mainnet Dossier',
                                    desc: 'Need permanent mainnet anchoring and a court-ready PDF dossier for active litigation? Pay per case via M-Pesa or card.',
                                    ctaLabel: 'Pay via M-Pesa / Card',
                                    ctaTo: '/pricing#sponsor'
                                },
                                {
                                    tag: 'Partners & Sponsors',
                                    title: 'License, Acquire, or Sponsor',
                                    desc: 'Law firms, NGOs, and civic-tech funders can license the platform, acquire the full system, or sponsor our public mainnet migration.',
                                    ctaLabel: 'Explore Options',
                                    ctaTo: '/pricing#licensing'
                                }
                            ].map((item, i) => (
                                <div key={i} className="card-base bg-white shadow-sm hover:shadow-md transition-all duration-300 reveal flex flex-col justify-between">
                                    <div>
                                        <span className="text-xs font-bold uppercase tracking-widest text-accent">{item.tag}</span>
                                        <div className="w-10 h-1 bg-accent mt-2 mb-4"></div>
                                        <h3 className="text-xl font-bold mb-3 font-heading text-[var(--text-primary)]">{item.title}</h3>
                                        <p className="text-[var(--text-secondary)] leading-relaxed text-sm mb-6">
                                            {item.desc}
                                        </p>
                                    </div>
                                    <Link to={item.ctaTo} className="text-xs sm:text-sm font-bold text-accent hover:underline uppercase tracking-wider">
                                        {item.ctaLabel} &rarr;
                                    </Link>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                <section className="py-14 sm:py-20 px-4 sm:px-6 bg-white border-y border-[var(--border-color)] overflow-hidden relative">
                    <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-14 items-center">
                        <div className="reveal order-2 lg:order-1 relative">
                            <span className="text-accent font-bold tracking-widest uppercase text-xs mb-3 block">Founder &amp; Architecture</span>
                            <h2 className="text-3xl sm:text-4xl font-heading font-bold mb-5 text-[var(--text-primary)] leading-tight">
                                Built for Accountability, <br className="hidden sm:inline" />
                                <span className="text-[var(--text-secondary)] italic font-serif">Engineered in Kenya.</span>
                            </h2>
                            <div className="space-y-4 text-[var(--text-secondary)] leading-relaxed text-sm sm:text-base">
                                <p>
                                    ChainForensix was engineered by <strong>Brian Njoki</strong>, a technology security and digital forensics consultant specializing in blockchain-secured digital evidence, social media forensics, and IT audit governance.
                                </p>
                                <p>
                                    Drawing from public-sector IT security audit experience with the Internal Audit Sector at Nairobi City County Government, the platform combines practical legal workflows with rigorous access controls, field-level AES encryption, and tamper-evident logging.
                                </p>
                                <p className="italic font-medium text-[var(--text-primary)] border-l-4 border-accent pl-4">
                                    "Our mission is to make legally defensible digital evidence accessible across Kenya, East Africa, and beyond so online harm cannot simply be erased."
                                </p>
                            </div>
                            <div className="mt-6">
                                <h4 className="text-lg sm:text-xl font-bold text-[var(--text-primary)]">Brian Njoki</h4>
                                <p className="text-[var(--text-secondary)] text-xs uppercase tracking-widest mt-1">Founder &amp; Lead Forensic Architect</p>
                            </div>
                            <div className="mt-6 flex flex-wrap gap-3 items-center">
                                <Link to="/pricing#inquiry" className="btn-primary text-xs">
                                    Book Forensic Consultation
                                </Link>
                                <a href="https://x.com/BRAYO_44" target="_blank" rel="noopener noreferrer" aria-label="Founder X Profile" className="p-2.5 rounded-full bg-slate-100 hover:bg-accent hover:text-white transition-colors">
                                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"></path></svg>
                                </a>
                                <a href="https://github.com/BRAYOgith" target="_blank" rel="noopener noreferrer" aria-label="Founder GitHub Profile" className="p-2.5 rounded-full bg-slate-100 hover:bg-accent hover:text-white transition-colors">
                                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path fillRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" clipRule="evenodd"></path></svg>
                                </a>
                            </div>
                        </div>

                        <div className="order-1 lg:order-2 reveal">
                            <button
                                type="button"
                                className="relative block cursor-pointer group w-full text-left"
                                onClick={handleNextFact}
                                aria-label="Next forensic architecture highlight"
                            >
                                <div className={`relative w-full min-h-[340px] sm:min-h-[400px] bg-slate-900 rounded-xl shadow-xl overflow-hidden transition-all duration-300 ${isFlipping ? 'opacity-80 scale-[0.99]' : ''}`}>
                                    <div className={`absolute inset-0 bg-gradient-to-br ${forensicBriefs[activeFact].color} opacity-95 transition-all duration-500`}></div>

                                    <div className="relative z-10 min-h-[340px] sm:min-h-[400px] flex flex-col items-center justify-center p-6 sm:p-8 text-center text-white">
                                        <span className="inline-block bg-white/20 backdrop-blur-sm px-3.5 py-1 rounded-full text-xs font-bold tracking-widest uppercase mb-4 border border-white/15">
                                            Architecture Highlight
                                        </span>
                                        <h3 className="text-2xl sm:text-3xl font-black font-heading mb-4 uppercase leading-tight">
                                            {forensicBriefs[activeFact].title}
                                        </h3>
                                        <div className="w-14 h-1 bg-white/50 mb-5 rounded-full"></div>
                                        <p className="text-sm sm:text-base leading-relaxed font-medium opacity-95 max-w-md">
                                            {forensicBriefs[activeFact].fact}
                                        </p>
                                        <div className="mt-6 text-xs font-mono opacity-80">
                                            {forensicBriefs[activeFact].category} | {activeFact + 1} / {forensicBriefs.length}
                                        </div>
                                    </div>
                                </div>

                                <div className="mt-3 text-center">
                                    <span className="text-xs text-[var(--text-secondary)] font-bold uppercase tracking-widest">
                                        Tap Card for Next Highlight &rarr;
                                    </span>
                                </div>
                            </button>
                        </div>
                    </div>
                </section>

                <section className="py-12 sm:py-16 px-4 sm:px-6 bg-slate-50 border-b border-[var(--border-color)]">
                    <div className="max-w-5xl mx-auto rounded-2xl bg-white border border-[var(--border-color)] p-6 sm:p-8 shadow-sm reveal">
                        <span className="text-accent font-bold tracking-widest uppercase text-xs mb-2 block">Official Identity &amp; Anti-Impersonation Notice</span>
                        <h2 className="text-xl sm:text-2xl font-heading font-bold text-[var(--text-primary)] mb-3">
                            What ChainForensix Is — and What It Is Not
                        </h2>
                        <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed mb-4">
                            <strong>ChainForensix (https://chainforensix.com)</strong> is an independent social media digital forensics platform engineered in Nairobi, Kenya strictly for preserving public X (Twitter) posts as legal evidence in defamation, harassment, and hate speech cases. <strong>ChainForensix is NOT a cryptocurrency recovery service</strong>, does not trace or recover stolen crypto funds, and is completely unrelated to fraudulent actors using names like "Chain Forensics" to target financial scam victims on Telegram or WhatsApp.
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs sm:text-sm text-[var(--text-secondary)] pt-2 border-t border-[var(--border-color)]">
                            <div>
                                <strong className="text-[var(--text-primary)] block">Official Domain</strong>
                                <span>https://chainforensix.com</span>
                            </div>
                            <div>
                                <strong className="text-[var(--text-primary)] block">Verified Email Channels</strong>
                                <span className="flex flex-wrap gap-x-2 gap-y-1">
                                    <a href={MAIL_LINKS.info} className="text-accent font-semibold hover:underline">info@</a>
                                    <a href={MAIL_LINKS.support} className="text-accent font-semibold hover:underline">support@</a>
                                    <a href={MAIL_LINKS.contact} className="text-accent font-semibold hover:underline">contact@chainforensix.com</a>
                                </span>
                            </div>
                            <div>
                                <strong className="text-[var(--text-primary)] block">Public Source Repository</strong>
                                <a href="https://github.com/BRAYOgith/ForensicToolProject" target="_blank" rel="noopener noreferrer" className="text-accent font-semibold hover:underline">github.com/BRAYOgith/ForensicToolProject</a>
                            </div>
                        </div>
                    </div>
                </section>

                <section className="py-14 sm:py-20 px-4 sm:px-6 bg-[var(--bg-secondary)] border-b border-[var(--border-color)]">
                    <div className="max-w-5xl mx-auto text-center reveal">
                        <span className="text-accent font-bold tracking-widest uppercase text-xs mb-3 block">Mainnet Migration Campaign</span>
                        <h2 className="text-2xl sm:text-3xl font-heading font-bold mb-4">Help Us Bring ChainForensix to Production Mainnet</h2>
                        <p className="text-sm sm:text-base text-[var(--text-secondary)] max-w-2xl mx-auto mb-8 leading-relaxed">
                            ChainForensix is currently bootstrapped. Every M-Pesa donation, paid certified dossier, or institutional license directly funds permanent Layer-2 mainnet deployment, higher X API limits, and free protection for victims of online abuse.
                        </p>
                        <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center">
                            <Link to="/pricing#sponsor" className="btn-primary w-full sm:w-auto text-sm">
                                Support via M-Pesa / Card
                            </Link>
                            <Link to="/pricing#licensing" className="w-full sm:w-auto px-6 py-3 border border-[var(--border-color)] rounded-md bg-white text-[var(--text-primary)] font-semibold hover:border-accent hover:text-accent transition-colors text-sm text-center">
                                License or Acquire Platform
                            </Link>
                        </div>
                    </div>
                </section>

                <ReviewsSection compact />

                <section className="py-14 sm:py-20 px-4 sm:px-6 bg-accent text-white text-center">
                    <div className="max-w-4xl mx-auto reveal">
                        <h2 className="text-3xl sm:text-4xl font-heading font-bold mb-5">Ready to Preserve Your Evidence?</h2>
                        <p className="text-base sm:text-lg opacity-95 mb-8 max-w-2xl mx-auto">
                            Capture posts before they disappear. Start free in the Community Sandbox or fund a Mainnet Certified Dossier via M-Pesa or card.
                        </p>
                        <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center">
                            <Link to="/login" className="w-full sm:w-auto bg-white text-accent px-7 py-3.5 rounded-md font-bold uppercase tracking-wider hover:bg-gray-100 transition-colors shadow-lg text-sm">
                                Start Free Analysis
                            </Link>
                            <Link to="/pricing#sponsor" className="w-full sm:w-auto border border-white/40 text-white px-7 py-3.5 rounded-md font-bold uppercase tracking-wider hover:bg-white/10 transition-colors text-sm">
                                Request Mainnet Dossier
                            </Link>
                        </div>
                    </div>
                </section>
            </main>
        </div>
    );
};

export default LandingPage;
