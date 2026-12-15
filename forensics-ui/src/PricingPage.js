import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import SEO from './components/SEO';
import { API_BASE } from './api';

const isSafeHttpsUrl = (u) => {
    try {
        const parsed = new URL(u);
        return parsed.protocol === 'https:';
    } catch {
        return false;
    }
};

const KES_PRESETS = [500, 1000, 2500, 5000];
const USD_PRESETS = [10, 25, 75, 250];

const PricingPage = () => {
    const location = useLocation();
    const pollTimerRef = useRef(null);

    const [paymentConfig, setPaymentConfig] = useState({
        mpesa_stk_enabled: false,
        paystack_api_enabled: false,
        paystack_payment_url: '',
        mchanga_url: '',
        card_donate_url: '',
        mpesa_paybill: '',
        mpesa_till: '',
        mpesa_account_name: 'CHAINFORENSIX',
        mpesa_pochi_phone: '',
        crypto_wallet: ''
    });

    const [paymentMethod, setPaymentMethod] = useState('mpesa');
    const [kesAmount, setKesAmount] = useState(1000);
    const [usdAmount, setUsdAmount] = useState(25);
    const [mpesaPhone, setMpesaPhone] = useState('');
    const [donorEmail, setDonorEmail] = useState('');
    const [donorName, setDonorName] = useState('');
    const [paymentPurpose, setPaymentPurpose] = useState('Mainnet Migration Donation');
    const [payLoading, setPayLoading] = useState(false);
    const [payNotice, setPayNotice] = useState({ type: '', text: '' });
    const [stkTracking, setStkTracking] = useState(null);
    const [copiedLabel, setCopiedLabel] = useState('');

    const [formData, setFormData] = useState({
        name: '',
        email: '',
        phone: '',
        topic: 'Client-Funded Mainnet Dossier',
        preferred_date: '',
        preferred_time: '',
        message: ''
    });
    const [submitting, setSubmitting] = useState(false);
    const [submitStatus, setSubmitStatus] = useState({ type: '', text: '' });

    const params = new URLSearchParams(location.search);
    const returnedPaymentSuccess = params.get('payment') === 'success';
    const returnedRef = params.get('ref') || '';

    useEffect(() => {
        const loadConfig = async () => {
            try {
                const res = await fetch(`${API_BASE}/payments/config`);
                if (res.ok) {
                    const cfg = await res.json();
                    setPaymentConfig(cfg);
                }
            } catch (e) {
            }
        };
        loadConfig();
        return () => {
            if (pollTimerRef.current) clearInterval(pollTimerRef.current);
        };
    }, []);

    useEffect(() => {
        if (location.hash) {
            const targetId = location.hash.replace('#', '');
            const element = document.getElementById(targetId);
            if (element) {
                setTimeout(() => element.scrollIntoView({ behavior: 'smooth' }), 100);
            }
        }
    }, [location.hash]);

    const scrollToSection = (id) => {
        const el = document.getElementById(id);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
    };

    const selectTopicAndScroll = (topic) => {
        setFormData((prev) => ({ ...prev, topic }));
        scrollToSection('inquiry');
    };

    const startDossierPayment = (amount, purpose) => {
        setPaymentPurpose(purpose);
        setKesAmount(amount);
        setPaymentMethod('mpesa');
        scrollToSection('sponsor');
    };

    const handleCopy = (label, value) => {
        if (!value) return;
        navigator.clipboard?.writeText(value).then(() => {
            setCopiedLabel(label);
            setTimeout(() => setCopiedLabel(''), 2000);
        });
    };

    const startPollingStkStatus = (checkoutRequestId) => {
        if (pollTimerRef.current) clearInterval(pollTimerRef.current);
        let attempts = 0;

        pollTimerRef.current = setInterval(async () => {
            attempts += 1;
            if (attempts > 20) {
                clearInterval(pollTimerRef.current);
                setStkTracking((prev) => prev ? { ...prev, status: 'timeout' } : null);
                return;
            }

            try {
                const res = await fetch(`${API_BASE}/payments/mpesa/status/${checkoutRequestId}`);
                if (!res.ok) return;
                const data = await res.json();
                if (data.status === 'completed') {
                    clearInterval(pollTimerRef.current);
                    setStkTracking({
                        status: 'completed',
                        receipt: data.receipt_number,
                        amount: data.amount,
                        reference: data.reference
                    });
                    setPayNotice({
                        type: 'success',
                        text: `Payment confirmed. M-Pesa Receipt: ${data.receipt_number || data.reference}. Thank you for supporting ChainForensix.`
                    });
                } else if (data.status === 'failed') {
                    clearInterval(pollTimerRef.current);
                    setStkTracking({ status: 'failed', reason: data.result_desc });
                    setPayNotice({
                        type: 'error',
                        text: data.result_desc || 'M-Pesa payment was cancelled or failed.'
                    });
                }
            } catch (e) {
            }
        }, 3000);
    };

    const handleMpesaStkPush = async (e) => {
        e.preventDefault();
        setPayNotice({ type: '', text: '' });
        setStkTracking(null);

        if (!mpesaPhone.trim()) {
            setPayNotice({ type: 'error', text: 'Enter your Safaricom M-Pesa phone number (e.g., 0712 345 678).' });
            return;
        }
        if (!kesAmount || Number(kesAmount) < 10) {
            setPayNotice({ type: 'error', text: 'Enter an amount of at least KES 10.' });
            return;
        }

        setPayLoading(true);
        try {
            const res = await fetch(`${API_BASE}/payments/mpesa/stk-push`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    phone: mpesaPhone.trim(),
                    amount: Number(kesAmount),
                    purpose: paymentPurpose,
                    name: donorName.trim() || 'Supporter',
                    email: donorEmail.trim()
                })
            });
            const data = await res.json();

            if (res.ok) {
                setStkTracking({
                    status: 'pending',
                    checkoutRequestId: data.checkout_request_id,
                    reference: data.reference,
                    amount: data.amount
                });
                setPayNotice({
                    type: 'success',
                    text: data.message || 'M-Pesa STK Push sent. Check your phone and enter your M-Pesa PIN.'
                });
                if (data.checkout_request_id) {
                    startPollingStkStatus(data.checkout_request_id);
                }
            } else if (data.fallback_redirect_url && isSafeHttpsUrl(data.fallback_redirect_url)) {
                setPayNotice({
                    type: 'info',
                    text: 'Redirecting you to our secure M-Pesa & Card checkout page...'
                });
                window.location.href = data.fallback_redirect_url;
            } else {
                setPayNotice({
                    type: 'error',
                    text: data.error || 'Could not initiate M-Pesa prompt right now.'
                });
            }
        } catch (err) {
            setPayNotice({
                type: 'error',
                text: 'Could not reach the payment server. Please retry in a few seconds or use the request form below.'
            });
        } finally {
            setPayLoading(false);
        }
    };

    const handlePaystackRedirect = async (e) => {
        e.preventDefault();
        setPayNotice({ type: '', text: '' });

        if (!donorEmail.trim() || !donorEmail.includes('@')) {
            setPayNotice({ type: 'error', text: 'Enter your email address to receive your payment receipt.' });
            return;
        }

        const isKes = paymentMethod === 'paystack_kes';
        const amount = isKes ? Number(kesAmount) : Number(usdAmount);
        const currency = isKes ? 'KES' : 'USD';

        if (!amount || amount <= 0) {
            setPayNotice({ type: 'error', text: 'Enter a valid payment amount.' });
            return;
        }

        setPayLoading(true);
        try {
            const res = await fetch(`${API_BASE}/payments/paystack/initialize`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    email: donorEmail.trim(),
                    name: donorName.trim() || 'Supporter',
                    amount,
                    currency,
                    purpose: paymentPurpose
                })
            });
            const data = await res.json();
            if (res.ok && data.authorization_url && isSafeHttpsUrl(data.authorization_url)) {
                window.location.href = data.authorization_url;
            } else {
                setPayNotice({
                    type: 'error',
                    text: data.error || 'Online checkout is not configured yet. Please submit a sponsorship request below for direct invoice or M-Pesa details.'
                });
            }
        } catch (err) {
            setPayNotice({
                type: 'error',
                text: 'Could not connect to checkout gateway. Please try again in a moment.'
            });
        } finally {
            setPayLoading(false);
        }
    };

    const handleChange = (field, value) => {
        setFormData((prev) => ({ ...prev, [field]: value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSubmitStatus({ type: '', text: '' });

        if (!formData.name.trim() || !formData.email.trim()) {
            setSubmitStatus({ type: 'error', text: 'Please provide your name and email address.' });
            return;
        }

        setSubmitting(true);
        try {
            const response = await fetch(`${API_BASE}/chatbot/schedule`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({
                    ...formData,
                    session_id: `pricing_${Date.now()}`
                })
            });
            const data = await response.json();
            if (response.ok) {
                setSubmitStatus({
                    type: 'success',
                    text: data.message || 'Request received. Our founder will contact you shortly with payment or onboarding details.'
                });
                setFormData({
                    name: '',
                    email: '',
                    phone: '',
                    topic: formData.topic,
                    preferred_date: '',
                    preferred_time: '',
                    message: ''
                });
            } else {
                setSubmitStatus({
                    type: 'error',
                    text: data.error || 'Could not submit your request. Please try again.'
                });
            }
        } catch (err) {
            setSubmitStatus({
                type: 'error',
                text: 'Server is waking up or unreachable. Please try again in 30 seconds or email briannjoki619@gmail.com directly.'
            });
        } finally {
            setSubmitting(false);
        }
    };

    const hasManualMpesa = Boolean(paymentConfig.mpesa_paybill || paymentConfig.mpesa_till || paymentConfig.mpesa_pochi_phone);
    const hasHostedRedirect = Boolean(paymentConfig.paystack_payment_url || paymentConfig.mchanga_url || paymentConfig.card_donate_url);

    return (
        <div className="min-h-screen bg-[var(--bg-color)] text-[var(--text-primary)] font-sans transition-colors duration-300 overflow-x-hidden">
            <SEO
                title="Pricing, M-Pesa Support, Mainnet Dossiers & Licensing"
                description="Use the free ChainForensix sandbox, pay via M-Pesa STK Push or card to support mainnet migration or fund a certified forensic dossier, or inquire about institutional licensing."
                keywords="ChainForensix pricing, M-Pesa donate Kenya tech, forensic X dossier Kenya, blockchain evidence mainnet, social media forensics licensing"
                canonical="https://chainforensix.com/pricing"
            />

            <header className="bg-[var(--bg-secondary)] py-12 sm:py-16 px-4 sm:px-6 border-b border-[var(--border-color)]">
                <div className="max-w-4xl mx-auto text-center">
                    <span className="text-accent font-bold tracking-widest uppercase text-xs mb-3 block">
                        Transparent Startup Model
                    </span>
                    <h1 className="text-3xl sm:text-4xl md:text-5xl font-heading font-bold mb-4 sm:mb-6 text-[var(--text-primary)] leading-tight">
                        Pricing, Mainnet Upgrades &amp; Support
                    </h1>
                    <p className="text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed max-w-2xl mx-auto">
                        Start free in our Sepolia Community Sandbox, pay via M-Pesa or card for permanent Mainnet anchoring and certified dossiers, or partner with us through licensing and sponsorship.
                    </p>
                </div>
            </header>

            <main className="py-10 sm:py-16 px-4 sm:px-6 max-w-6xl mx-auto space-y-16 sm:space-y-24">
                {returnedPaymentSuccess && (
                    <div role="alert" className="p-4 sm:p-6 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm sm:text-base">
                        <strong>Thank you for your payment.</strong> Your transaction {returnedRef ? `(${returnedRef})` : ''} was received. If this payment is for a Mainnet Dossier, submit your X post link in the form below referencing your receipt.
                    </div>
                )}

                <section>
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8 items-stretch">
                        <div className="card-base bg-white flex flex-col justify-between">
                            <div>
                                <span className="text-xs font-bold uppercase tracking-widest text-[var(--text-secondary)]">Self-Serve Testing</span>
                                <h2 className="text-2xl font-heading font-bold mt-2 mb-2">Community Sandbox</h2>
                                <div className="text-3xl font-black text-[var(--text-primary)] mb-1">Free</div>
                                <p className="text-xs text-[var(--text-secondary)] mb-5">KES 0 / $0 on Sepolia Testnet</p>
                                <p className="text-sm text-[var(--text-secondary)] mb-5 leading-relaxed">
                                    Built for victims, students, researchers, and investigators verifying our forensic workflow at no cost.
                                </p>
                                <ul className="space-y-2.5 text-sm text-[var(--text-secondary)] mb-8">
                                    <li>+ X Post URL, ID, and keyword capture</li>
                                    <li>+ Afro-XLMR defamation and NCIC hate speech triage</li>
                                    <li>+ English and Swahili EasyOCR image extraction</li>
                                    <li>+ Ethereum Sepolia testnet hash anchoring</li>
                                    <li>+ Standard PDF activity report download</li>
                                </ul>
                            </div>
                            <Link
                                to="/login"
                                className="w-full text-center px-5 py-3 rounded border border-[var(--border-color)] font-bold text-sm uppercase tracking-wider text-[var(--text-primary)] hover:border-accent hover:text-accent transition-colors"
                            >
                                Launch Free Sandbox
                            </Link>
                        </div>

                        <div className="card-base bg-white border-2 border-accent shadow-lg flex flex-col justify-between relative">
                            <div>
                                <span className="inline-block px-3 py-1 rounded-full bg-accent text-white text-xs font-bold uppercase tracking-widest mb-3">
                                    Client-Funded Mainnet
                                </span>
                                <h2 className="text-2xl font-heading font-bold mb-2">Certified Case Dossier</h2>
                                <div className="text-3xl font-black text-[var(--text-primary)] mb-1">KES 2,500</div>
                                <p className="text-xs text-[var(--text-secondary)] mb-5">Approx. $20 per mainnet dossier | Done-For-You from KES 15,000 ($120)</p>
                                <p className="text-sm text-[var(--text-secondary)] mb-5 leading-relaxed">
                                    Pay per case via M-Pesa or card when you need permanent production mainnet proof for defamation, harassment, or legal filing.
                                </p>
                                <ul className="space-y-2.5 text-sm text-[var(--text-secondary)] mb-8">
                                    <li>+ Client-funded anchoring on Polygon or Base Mainnet</li>
                                    <li>+ Independent block explorer verification receipt</li>
                                    <li>+ Full caption + Swahili/English OCR forensic audit</li>
                                    <li>+ Court-ready PDF dossier and raw JSON evidence package</li>
                                    <li>+ Optional Done-For-You multi-post litigation capture</li>
                                </ul>
                            </div>
                            <div className="flex flex-col gap-2.5">
                                <button
                                    type="button"
                                    onClick={() => startDossierPayment(2500, 'Client-Funded Mainnet Dossier')}
                                    className="btn-primary w-full text-xs sm:text-sm cursor-pointer"
                                >
                                    Pay KES 2,500 via M-Pesa / Card
                                </button>
                                <button
                                    type="button"
                                    onClick={() => selectTopicAndScroll('Done-For-You Litigation Package')}
                                    className="w-full text-center px-4 py-2.5 rounded border border-[var(--border-color)] text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] hover:border-accent hover:text-accent transition-colors cursor-pointer"
                                >
                                    Request Done-For-You Quote
                                </button>
                            </div>
                        </div>

                        <div id="licensing" className="card-base bg-white flex flex-col justify-between">
                            <div>
                                <span className="text-xs font-bold uppercase tracking-widest text-accent">B2B &amp; Strategic Buyers</span>
                                <h2 className="text-2xl font-heading font-bold mt-2 mb-2">License or Acquire</h2>
                                <div className="text-3xl font-black text-[var(--text-primary)] mb-1">Custom</div>
                                <p className="text-xs text-[var(--text-secondary)] mb-5">Annual License, White-Label, or Full System Acquisition</p>
                                <p className="text-sm text-[var(--text-secondary)] mb-5 leading-relaxed">
                                    Designed for law firms, human rights NGOs, election monitoring desks, media houses, and acquiring companies.
                                </p>
                                <ul className="space-y-2.5 text-sm text-[var(--text-secondary)] mb-8">
                                    <li>+ Dedicated mainnet and private cloud deployment</li>
                                    <li>+ Full Afro-XLMR (48k Kenyan tweets) + NCIC pipeline</li>
                                    <li>+ Multi-seat investigator roles and admin audit suite</li>
                                    <li>+ Custom branding for institutional forensic reports</li>
                                    <li>+ Full IP and codebase acquisition option available</li>
                                </ul>
                            </div>
                            <button
                                type="button"
                                onClick={() => selectTopicAndScroll('Institutional Licensing / Platform Acquisition')}
                                className="w-full text-center px-5 py-3 rounded bg-slate-900 text-white font-bold text-sm uppercase tracking-wider hover:bg-slate-800 transition-colors cursor-pointer"
                            >
                                Discuss Licensing or Buyout
                            </button>
                        </div>
                    </div>
                </section>

                <section id="sponsor" className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] p-5 sm:p-8 lg:p-10">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-10 items-start">
                        <div>
                            <span className="text-accent font-bold tracking-widest uppercase text-xs mb-3 block">
                                Instant M-Pesa STK Push &amp; Card Checkout
                            </span>
                            <h2 className="text-2xl sm:text-3xl font-heading font-bold mb-4 text-[var(--text-primary)]">
                                Sponsor Our Mainnet Migration
                            </h2>
                            <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed mb-6">
                                ChainForensix is independently built in Kenya without venture capital. Every direct M-Pesa or card contribution helps fund our <strong>$500 (KES 65,000)</strong> Mainnet Migration Pool so victims of online abuse keep free access to evidence preservation.
                            </p>

                            <div className="space-y-3 text-sm text-[var(--text-secondary)] mb-6 bg-white p-4 sm:p-5 rounded-xl border border-[var(--border-color)]">
                                <div className="flex flex-col sm:flex-row sm:justify-between gap-1 border-b border-[var(--border-color)] pb-2.5">
                                    <span>Layer-2 Mainnet Deployment &amp; Gas Reserve</span>
                                    <strong className="text-[var(--text-primary)] shrink-0">$150 (KES 19,500)</strong>
                                </div>
                                <div className="flex flex-col sm:flex-row sm:justify-between gap-1 border-b border-[var(--border-color)] pb-2.5">
                                    <span>Dedicated Always-On Backend Hosting</span>
                                    <strong className="text-[var(--text-primary)] shrink-0">$150 (KES 19,500)</strong>
                                </div>
                                <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
                                    <span>X v2 API &amp; Cloud OCR/AI Capacity</span>
                                    <strong className="text-[var(--text-primary)] shrink-0">$200 (KES 26,000)</strong>
                                </div>
                            </div>

                            <div className="space-y-3">
                                <h3 className="text-base font-heading font-bold text-[var(--text-primary)]">Founding Backer Recognition</h3>
                                <div className="p-3.5 rounded-lg bg-white border border-[var(--border-color)]">
                                    <div className="flex flex-wrap justify-between gap-2 mb-1">
                                        <strong className="text-sm text-[var(--text-primary)]">Community Supporter</strong>
                                        <span className="text-xs font-bold text-accent">KES 500 – 5,000</span>
                                    </div>
                                    <p className="text-xs text-[var(--text-secondary)]">Directly funds gas and server uptime for free harassment evidence captures.</p>
                                </div>
                                <div className="p-3.5 rounded-lg bg-white border border-[var(--border-color)]">
                                    <div className="flex flex-wrap justify-between gap-2 mb-1">
                                        <strong className="text-sm text-[var(--text-primary)]">Founding Mainnet Sponsor</strong>
                                        <span className="text-xs font-bold text-accent">KES 10,000+ ($75+)</span>
                                    </div>
                                    <p className="text-xs text-[var(--text-secondary)]">Recognized on ChainForensix as a Founding Sponsor plus 5 complimentary mainnet dossiers.</p>
                                </div>
                            </div>
                        </div>

                        <div className="bg-white rounded-xl p-5 sm:p-7 border border-[var(--border-color)] shadow-sm">
                            <h3 className="text-xl font-heading font-bold text-[var(--text-primary)] mb-1">
                                Complete Payment or Donation
                            </h3>
                            <p className="text-xs text-[var(--text-secondary)] mb-5">
                                Choose M-Pesa STK Push for instant Kenyan phone prompts or Card/Paystack redirect for international payments.
                            </p>

                            <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-slate-100 mb-5">
                                <button
                                    type="button"
                                    onClick={() => { setPaymentMethod('mpesa'); setPayNotice({ type: '', text: '' }); }}
                                    className={`py-2.5 px-3 rounded-md text-xs sm:text-sm font-bold transition-all cursor-pointer ${paymentMethod === 'mpesa' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-700 hover:text-slate-900'}`}
                                >
                                    M-Pesa STK Push
                                </button>
                                <button
                                    type="button"
                                    onClick={() => { setPaymentMethod('paystack_usd'); setPayNotice({ type: '', text: '' }); }}
                                    className={`py-2.5 px-3 rounded-md text-xs sm:text-sm font-bold transition-all cursor-pointer ${paymentMethod !== 'mpesa' ? 'bg-accent text-white shadow-sm' : 'text-slate-700 hover:text-slate-900'}`}
                                >
                                    Card / Global Pay
                                </button>
                            </div>

                            {paymentMethod === 'mpesa' ? (
                                <form onSubmit={handleMpesaStkPush} className="space-y-4">
                                    <div>
                                        <label htmlFor="mpesa-purpose" className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
                                            Payment Purpose
                                        </label>
                                        <select
                                            id="mpesa-purpose"
                                            value={paymentPurpose}
                                            onChange={(e) => setPaymentPurpose(e.target.value)}
                                            className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-color)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-emerald-600"
                                        >
                                            <option value="Mainnet Migration Donation">Mainnet Migration Donation</option>
                                            <option value="Client-Funded Mainnet Dossier">Client-Funded Mainnet Dossier (KES 2,500)</option>
                                            <option value="Founding Mainnet Sponsor">Founding Mainnet Sponsor (KES 10,000+)</option>
                                        </select>
                                    </div>

                                    <div>
                                        <span className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
                                            Select Amount (KES)
                                        </span>
                                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-2.5">
                                            {KES_PRESETS.map((amt) => (
                                                <button
                                                    key={amt}
                                                    type="button"
                                                    onClick={() => setKesAmount(amt)}
                                                    className={`py-2 px-2 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${Number(kesAmount) === amt ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-slate-50 text-slate-800 border-slate-300 hover:border-emerald-600'}`}
                                                >
                                                    KES {amt.toLocaleString()}
                                                </button>
                                            ))}
                                        </div>
                                        <input
                                            type="number"
                                            min="10"
                                            max="150000"
                                            value={kesAmount}
                                            onChange={(e) => setKesAmount(e.target.value)}
                                            placeholder="Custom amount in KES"
                                            aria-label="Custom KES amount"
                                            className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-color)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-emerald-600"
                                        />
                                    </div>

                                    <div>
                                        <label htmlFor="mpesa-phone" className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
                                            Safaricom M-Pesa Number *
                                        </label>
                                        <input
                                            id="mpesa-phone"
                                            type="tel"
                                            inputMode="tel"
                                            required
                                            value={mpesaPhone}
                                            onChange={(e) => setMpesaPhone(e.target.value)}
                                            placeholder="0712 345 678"
                                            className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-color)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-emerald-600"
                                        />
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <input
                                            type="text"
                                            value={donorName}
                                            onChange={(e) => setDonorName(e.target.value)}
                                            placeholder="Your Name (optional)"
                                            aria-label="Your Name"
                                            className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-color)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-emerald-600"
                                        />
                                        <input
                                            type="email"
                                            value={donorEmail}
                                            onChange={(e) => setDonorEmail(e.target.value)}
                                            placeholder="Receipt Email (optional)"
                                            aria-label="Receipt Email"
                                            className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-color)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-emerald-600"
                                        />
                                    </div>

                                    <button
                                        type="submit"
                                        disabled={payLoading}
                                        className="w-full py-3.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm uppercase tracking-wider transition-colors shadow-sm cursor-pointer disabled:opacity-60"
                                    >
                                        {payLoading ? 'Sending M-Pesa Prompt...' : `Send M-Pesa Prompt (KES ${Number(kesAmount || 0).toLocaleString()})`}
                                    </button>
                                </form>
                            ) : (
                                <form onSubmit={handlePaystackRedirect} className="space-y-4">
                                    <div className="flex gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setPaymentMethod('paystack_kes')}
                                            className={`flex-1 py-2 rounded-md text-xs font-bold border cursor-pointer ${paymentMethod === 'paystack_kes' ? 'border-accent bg-accent/10 text-accent' : 'border-slate-300 text-slate-600'}`}
                                        >
                                            Pay in KES (M-Pesa / Card)
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setPaymentMethod('paystack_usd')}
                                            className={`flex-1 py-2 rounded-md text-xs font-bold border cursor-pointer ${paymentMethod === 'paystack_usd' ? 'border-accent bg-accent/10 text-accent' : 'border-slate-300 text-slate-600'}`}
                                        >
                                            Pay in USD (Card)
                                        </button>
                                    </div>

                                    <div>
                                        <span className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
                                            Select Amount ({paymentMethod === 'paystack_kes' ? 'KES' : 'USD'})
                                        </span>
                                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-2.5">
                                            {(paymentMethod === 'paystack_kes' ? KES_PRESETS : USD_PRESETS).map((amt) => {
                                                const activeVal = paymentMethod === 'paystack_kes' ? Number(kesAmount) : Number(usdAmount);
                                                return (
                                                    <button
                                                        key={amt}
                                                        type="button"
                                                        onClick={() => paymentMethod === 'paystack_kes' ? setKesAmount(amt) : setUsdAmount(amt)}
                                                        className={`py-2 px-2 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${activeVal === amt ? 'bg-accent text-white border-accent' : 'bg-slate-50 text-slate-800 border-slate-300 hover:border-accent'}`}
                                                    >
                                                        {paymentMethod === 'paystack_kes' ? `KES ${amt.toLocaleString()}` : `$${amt}`}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                        <input
                                            type="number"
                                            min={paymentMethod === 'paystack_kes' ? '100' : '2'}
                                            value={paymentMethod === 'paystack_kes' ? kesAmount : usdAmount}
                                            onChange={(e) => paymentMethod === 'paystack_kes' ? setKesAmount(e.target.value) : setUsdAmount(e.target.value)}
                                            placeholder="Custom amount"
                                            aria-label="Custom payment amount"
                                            className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-color)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-accent"
                                        />
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <input
                                            type="text"
                                            value={donorName}
                                            onChange={(e) => setDonorName(e.target.value)}
                                            placeholder="Your Name"
                                            aria-label="Your Name"
                                            className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-color)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-accent"
                                        />
                                        <input
                                            type="email"
                                            required
                                            value={donorEmail}
                                            onChange={(e) => setDonorEmail(e.target.value)}
                                            placeholder="Email for Receipt *"
                                            aria-label="Email for Receipt"
                                            className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-color)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-accent"
                                        />
                                    </div>

                                    <button
                                        type="submit"
                                        disabled={payLoading}
                                        className="btn-primary w-full text-sm cursor-pointer disabled:opacity-60"
                                    >
                                        {payLoading ? 'Opening Secure Checkout...' : `Proceed to Checkout (${paymentMethod === 'paystack_kes' ? `KES ${Number(kesAmount || 0).toLocaleString()}` : `$${Number(usdAmount || 0)}`})`}
                                    </button>
                                </form>
                            )}

                            {stkTracking && stkTracking.status === 'pending' && (
                                <div className="mt-4 p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs leading-relaxed">
                                    <strong>Waiting for M-Pesa PIN confirmation...</strong> Reference: <span className="font-mono">{stkTracking.reference}</span>. Keep this page open for automatic confirmation.
                                </div>
                            )}

                            {payNotice.text && (
                                <div
                                    role="alert"
                                    className={`mt-4 p-3.5 rounded-lg text-xs sm:text-sm font-medium leading-relaxed ${
                                        payNotice.type === 'success'
                                            ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                                            : payNotice.type === 'info'
                                                ? 'bg-blue-50 text-blue-900 border border-blue-200'
                                                : 'bg-red-50 text-red-900 border border-red-200'
                                    }`}
                                >
                                    {payNotice.text}
                                </div>
                            )}

                            {(hasManualMpesa || hasHostedRedirect || paymentConfig.crypto_wallet) && (
                                <div className="mt-5 pt-5 border-t border-[var(--border-color)] space-y-3">
                                    <span className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                                        Direct Payment Channels
                                    </span>

                                    {hasHostedRedirect && (
                                        <div className="flex flex-wrap gap-2">
                                            {paymentConfig.paystack_payment_url && (
                                                <a
                                                    href={paymentConfig.paystack_payment_url}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="px-3.5 py-2 rounded-md bg-accent/10 text-accent text-xs font-bold hover:bg-accent hover:text-white transition-colors"
                                                >
                                                    Paystack M-Pesa / Card Page &rarr;
                                                </a>
                                            )}
                                            {paymentConfig.mchanga_url && (
                                                <a
                                                    href={paymentConfig.mchanga_url}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="px-3.5 py-2 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold hover:bg-emerald-600 hover:text-white transition-colors"
                                                >
                                                    Donate via M-Changa &rarr;
                                                </a>
                                            )}
                                            {paymentConfig.card_donate_url && (
                                                <a
                                                    href={paymentConfig.card_donate_url}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="px-3.5 py-2 rounded-md bg-slate-100 text-slate-800 text-xs font-bold hover:bg-slate-800 hover:text-white transition-colors"
                                                >
                                                    Global Card Support &rarr;
                                                </a>
                                            )}
                                        </div>
                                    )}

                                    {hasManualMpesa && (
                                        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1.5">
                                            {paymentConfig.mpesa_till && (
                                                <div className="flex justify-between items-center gap-2">
                                                    <span>M-Pesa Buy Goods Till: <strong>{paymentConfig.mpesa_till}</strong></span>
                                                    <button type="button" onClick={() => handleCopy('till', paymentConfig.mpesa_till)} className="text-accent font-bold cursor-pointer">
                                                        {copiedLabel === 'till' ? 'Copied' : 'Copy'}
                                                    </button>
                                                </div>
                                            )}
                                            {paymentConfig.mpesa_paybill && (
                                                <div className="flex justify-between items-center gap-2">
                                                    <span>Paybill: <strong>{paymentConfig.mpesa_paybill}</strong> | Acc: <strong>{paymentConfig.mpesa_account_name}</strong></span>
                                                    <button type="button" onClick={() => handleCopy('paybill', paymentConfig.mpesa_paybill)} className="text-accent font-bold cursor-pointer">
                                                        {copiedLabel === 'paybill' ? 'Copied' : 'Copy'}
                                                    </button>
                                                </div>
                                            )}
                                            {paymentConfig.mpesa_pochi_phone && (
                                                <div className="flex justify-between items-center gap-2">
                                                    <span>Pochi La Biashara / M-Pesa: <strong>{paymentConfig.mpesa_pochi_phone}</strong></span>
                                                    <button type="button" onClick={() => handleCopy('pochi', paymentConfig.mpesa_pochi_phone)} className="text-accent font-bold cursor-pointer">
                                                        {copiedLabel === 'pochi' ? 'Copied' : 'Copy'}
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {paymentConfig.crypto_wallet && (
                                        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2">
                                            <span className="break-all font-mono">EVM Wallet (Base/Polygon/ETH): {paymentConfig.crypto_wallet}</span>
                                            <button type="button" onClick={() => handleCopy('wallet', paymentConfig.crypto_wallet)} className="text-accent font-bold shrink-0 text-left cursor-pointer">
                                                {copiedLabel === 'wallet' ? 'Copied' : 'Copy Address'}
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </section>

                <section id="inquiry" className="max-w-3xl mx-auto">
                    <div className="text-center mb-8 sm:mb-10">
                        <span className="text-accent font-bold tracking-widest uppercase text-xs mb-2 block">Direct Founder Desk</span>
                        <h2 className="text-2xl sm:text-3xl font-heading font-bold mb-3">Request a Dossier, License, or Custom Invoice</h2>
                        <p className="text-[var(--text-secondary)] text-sm">
                            Need a formal institutional invoice, Done-For-You case capture, or platform acquisition discussion? Submit your details below for a direct response from Brian Njoki.
                        </p>
                    </div>

                    <form onSubmit={handleSubmit} className="card-base bg-white space-y-5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
                            <div>
                                <label htmlFor="pricing-name" className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
                                    Full Name / Organization *
                                </label>
                                <input
                                    id="pricing-name"
                                    type="text"
                                    required
                                    value={formData.name}
                                    onChange={(e) => handleChange('name', e.target.value)}
                                    placeholder="Jane Doe / Firm Name"
                                    className="w-full px-4 py-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-color)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-accent"
                                />
                            </div>
                            <div>
                                <label htmlFor="pricing-email" className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
                                    Email Address *
                                </label>
                                <input
                                    id="pricing-email"
                                    type="email"
                                    required
                                    value={formData.email}
                                    onChange={(e) => handleChange('email', e.target.value)}
                                    placeholder="you@organization.com"
                                    className="w-full px-4 py-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-color)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-accent"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
                            <div>
                                <label htmlFor="pricing-phone" className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
                                    Phone / WhatsApp (Optional)
                                </label>
                                <input
                                    id="pricing-phone"
                                    type="tel"
                                    inputMode="tel"
                                    value={formData.phone}
                                    onChange={(e) => handleChange('phone', e.target.value)}
                                    placeholder="+254 7XX XXX XXX"
                                    className="w-full px-4 py-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-color)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-accent"
                                />
                            </div>
                            <div>
                                <label htmlFor="pricing-topic" className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
                                    Request Type *
                                </label>
                                <select
                                    id="pricing-topic"
                                    value={formData.topic}
                                    onChange={(e) => handleChange('topic', e.target.value)}
                                    className="w-full px-4 py-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-color)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-accent"
                                >
                                    <option value="Client-Funded Mainnet Dossier">Client-Funded Mainnet Dossier (KES 2,500+)</option>
                                    <option value="Done-For-You Litigation Package">Done-For-You Litigation Package (KES 15,000+)</option>
                                    <option value="Institutional Licensing / Platform Acquisition">Institutional Licensing / Platform Acquisition</option>
                                    <option value="Mainnet Migration Sponsorship / Donation">Mainnet Migration Sponsorship / Donation</option>
                                    <option value="Grant / Civic-Tech Partnership">Grant / Civic-Tech Partnership</option>
                                </select>
                            </div>
                        </div>

                        <div>
                            <label htmlFor="pricing-message" className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
                                Case Details or Proposal
                            </label>
                            <textarea
                                id="pricing-message"
                                rows="4"
                                value={formData.message}
                                onChange={(e) => handleChange('message', e.target.value)}
                                placeholder="Share the X post links, M-Pesa receipt if already paid, organization requirements, or sponsorship details..."
                                className="w-full px-4 py-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-color)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-accent"
                            />
                        </div>

                        {submitStatus.text && (
                            <div
                                role="alert"
                                className={`p-4 rounded-lg text-sm font-medium ${
                                    submitStatus.type === 'success'
                                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                        : 'bg-red-50 text-red-800 border border-red-200'
                                }`}
                            >
                                {submitStatus.text}
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={submitting}
                            className="btn-primary w-full text-sm cursor-pointer disabled:opacity-60"
                        >
                            {submitting ? 'Submitting Request...' : 'Submit Request'}
                        </button>
                    </form>
                </section>
            </main>
        </div>
    );
};

export default PricingPage;
