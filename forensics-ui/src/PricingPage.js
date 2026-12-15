import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import SEO from './components/SEO';

const API_BASE = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? 'http://localhost:5000'
    : 'https://forensictoolproject.onrender.com';

const PricingPage = () => {
    const location = useLocation();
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

    useEffect(() => {
        if (location.hash) {
            const targetId = location.hash.replace('#', '');
            const element = document.getElementById(targetId);
            if (element) {
                element.scrollIntoView({ behavior: 'smooth' });
            }
        }
    }, [location.hash]);

    const selectTopicAndScroll = (topic) => {
        setFormData((prev) => ({ ...prev, topic }));
        const inquiryEl = document.getElementById('inquiry');
        if (inquiryEl) {
            inquiryEl.scrollIntoView({ behavior: 'smooth' });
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

    return (
        <div className="min-h-screen bg-[var(--bg-color)] text-[var(--text-primary)] font-sans transition-colors duration-300">
            <SEO
                title="Pricing, Mainnet Dossiers, Licensing & Sponsorship"
                description="Use the free ChainForensix sandbox, request Client-Funded Mainnet forensic dossiers, inquire about institutional licensing or acquisition, or sponsor our mainnet migration."
                keywords="ChainForensix pricing, forensic X dossier Kenya, blockchain evidence mainnet, social media forensics licensing, sponsor civic tech Kenya"
                canonical="https://chainforensix.com/pricing"
            />

            <header className="bg-[var(--bg-secondary)] py-16 px-6 border-b border-[var(--border-color)]">
                <div className="max-w-4xl mx-auto text-center">
                    <span className="text-accent font-bold tracking-widest uppercase text-xs mb-4 block">
                        Transparent Startup Model
                    </span>
                    <h1 className="text-4xl md:text-5xl font-heading font-bold mb-6 text-[var(--text-primary)]">
                        Pricing, Mainnet Upgrades &amp; Support
                    </h1>
                    <p className="text-lg text-[var(--text-secondary)] leading-relaxed max-w-2xl mx-auto">
                        Start free in our Sepolia Community Sandbox, pay only when you need permanent Mainnet anchoring or a court-ready dossier, or partner with us through licensing and sponsorship.
                    </p>
                </div>
            </header>

            <main className="py-16 px-6 max-w-6xl mx-auto space-y-24">
                <section>
                    <div className="grid lg:grid-cols-3 gap-8 items-stretch">
                        <div className="card-base bg-white flex flex-col justify-between">
                            <div>
                                <span className="text-xs font-bold uppercase tracking-widest text-[var(--text-secondary)]">Self-Serve Testing</span>
                                <h2 className="text-2xl font-heading font-bold mt-2 mb-2">Community Sandbox</h2>
                                <div className="text-3xl font-black text-[var(--text-primary)] mb-1">Free</div>
                                <p className="text-xs text-[var(--text-secondary)] mb-6">KES 0 / $0 on Sepolia Testnet</p>
                                <p className="text-sm text-[var(--text-secondary)] mb-6 leading-relaxed">
                                    Built for victims, students, researchers, and investigators verifying our forensic workflow at no cost.
                                </p>
                                <ul className="space-y-3 text-sm text-[var(--text-secondary)] mb-8">
                                    <li>+ X Post URL, ID, and keyword capture</li>
                                    <li>+ Afro-XLMR defamation and NCIC hate speech triage</li>
                                    <li>+ English and Swahili EasyOCR image extraction</li>
                                    <li>+ Ethereum Sepolia testnet hash anchoring</li>
                                    <li>+ Standard PDF activity report download</li>
                                </ul>
                            </div>
                            <Link
                                to="/login"
                                className="w-full text-center px-6 py-3 rounded border border-[var(--border-color)] font-bold text-sm uppercase tracking-wider text-[var(--text-primary)] hover:border-accent hover:text-accent transition-colors"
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
                                <p className="text-xs text-[var(--text-secondary)] mb-6">Approx. $20 per mainnet dossier | Done-For-You from KES 15,000 ($120)</p>
                                <p className="text-sm text-[var(--text-secondary)] mb-6 leading-relaxed">
                                    Pay per case when you need permanent production mainnet proof for defamation, harassment, or active legal filing.
                                </p>
                                <ul className="space-y-3 text-sm text-[var(--text-secondary)] mb-8">
                                    <li>+ Client-funded anchoring on Polygon or Base Mainnet</li>
                                    <li>+ Independent block explorer verification receipt</li>
                                    <li>+ Full caption + Swahili/English OCR forensic audit</li>
                                    <li>+ Court-ready PDF dossier and raw JSON evidence package</li>
                                    <li>+ Optional Done-For-You multi-post litigation capture</li>
                                    <li>+ M-Pesa, bank transfer, or international card invoicing</li>
                                </ul>
                            </div>
                            <button
                                type="button"
                                onClick={() => selectTopicAndScroll('Client-Funded Mainnet Dossier')}
                                className="btn-primary w-full text-sm cursor-pointer"
                            >
                                Request Mainnet Dossier
                            </button>
                        </div>

                        <div id="licensing" className="card-base bg-white flex flex-col justify-between">
                            <div>
                                <span className="text-xs font-bold uppercase tracking-widest text-accent">B2B &amp; Strategic Buyers</span>
                                <h2 className="text-2xl font-heading font-bold mt-2 mb-2">License or Acquire</h2>
                                <div className="text-3xl font-black text-[var(--text-primary)] mb-1">Custom</div>
                                <p className="text-xs text-[var(--text-secondary)] mb-6">Annual License, White-Label, or Full System Acquisition</p>
                                <p className="text-sm text-[var(--text-secondary)] mb-6 leading-relaxed">
                                    Designed for law firms, human rights NGOs, election monitoring desks, media houses, and acquiring companies.
                                </p>
                                <ul className="space-y-3 text-sm text-[var(--text-secondary)] mb-8">
                                    <li>+ Dedicated mainnet &amp; private cloud deployment</li>
                                    <li>+ Full Afro-XLMR (48k Kenyan tweets) + NCIC model pipeline</li>
                                    <li>+ Multi-seat investigator roles and admin audit suite</li>
                                    <li>+ Custom branding for institutional forensic reports</li>
                                    <li>+ Full IP &amp; codebase acquisition option available</li>
                                </ul>
                            </div>
                            <button
                                type="button"
                                onClick={() => selectTopicAndScroll('Institutional Licensing / Platform Acquisition')}
                                className="w-full text-center px-6 py-3 rounded bg-slate-900 text-white font-bold text-sm uppercase tracking-wider hover:bg-slate-800 transition-colors cursor-pointer"
                            >
                                Discuss Licensing or Buyout
                            </button>
                        </div>
                    </div>
                </section>

                <section id="sponsor" className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] p-8 sm:p-12">
                    <div className="grid lg:grid-cols-2 gap-10 items-center">
                        <div>
                            <span className="text-accent font-bold tracking-widest uppercase text-xs mb-3 block">
                                Community &amp; Grant Backers
                            </span>
                            <h2 className="text-3xl font-heading font-bold mb-4 text-[var(--text-primary)]">
                                Sponsor Our Mainnet Migration
                            </h2>
                            <p className="text-[var(--text-secondary)] leading-relaxed mb-5">
                                ChainForensix is independently built without outside venture funding. Our immediate goal is raising <strong>$500 (KES 65,000)</strong> to move the open platform permanently onto production mainnet while keeping free digital abuse protection accessible to victims.
                            </p>
                            <div className="space-y-3 text-sm text-[var(--text-secondary)] mb-6">
                                <div className="flex justify-between border-b border-[var(--border-color)] pb-2">
                                    <span>Production Layer-2 Mainnet Deployment &amp; Gas Pool</span>
                                    <strong className="text-[var(--text-primary)]">$150</strong>
                                </div>
                                <div className="flex justify-between border-b border-[var(--border-color)] pb-2">
                                    <span>Dedicated Always-On Backend Hosting (No Cold Starts)</span>
                                    <strong className="text-[var(--text-primary)]">$150</strong>
                                </div>
                                <div className="flex justify-between pb-1">
                                    <span>X API &amp; Cloud OCR/AI Inference Capacity</span>
                                    <strong className="text-[var(--text-primary)]">$200</strong>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => selectTopicAndScroll('Mainnet Migration Sponsorship / Donation')}
                                className="btn-primary text-xs cursor-pointer"
                            >
                                Pledge Support or Request Sponsor Details
                            </button>
                        </div>

                        <div className="bg-white rounded-xl p-8 border border-[var(--border-color)] shadow-sm space-y-5">
                            <h3 className="text-xl font-heading font-bold text-[var(--text-primary)]">Founding Backer Tiers</h3>
                            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
                                <div className="flex justify-between items-center mb-1">
                                    <strong className="text-sm text-[var(--text-primary)]">Community Supporter</strong>
                                    <span className="text-xs font-bold text-accent">KES 1,000+ ($8+)</span>
                                </div>
                                <p className="text-xs text-[var(--text-secondary)]">Helps fund free evidence captures for individuals experiencing online harassment.</p>
                            </div>
                            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
                                <div className="flex justify-between items-center mb-1">
                                    <strong className="text-sm text-[var(--text-primary)]">Founding Mainnet Sponsor</strong>
                                    <span className="text-xs font-bold text-accent">KES 10,000+ ($75+)</span>
                                </div>
                                <p className="text-xs text-[var(--text-secondary)]">Listed as a Founding Mainnet Sponsor on ChainForensix plus 5 complimentary mainnet dossiers.</p>
                            </div>
                            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
                                <div className="flex justify-between items-center mb-1">
                                    <strong className="text-sm text-[var(--text-primary)]">Grant / Institutional Partner</strong>
                                    <span className="text-xs font-bold text-accent">$500+</span>
                                </div>
                                <p className="text-xs text-[var(--text-secondary)]">Co-branded civic-tech deployment, pilot access for your legal or monitoring team, and roadmap input.</p>
                            </div>
                        </div>
                    </div>
                </section>

                <section id="inquiry" className="max-w-3xl mx-auto">
                    <div className="text-center mb-10">
                        <span className="text-accent font-bold tracking-widest uppercase text-xs mb-3 block">Direct Founder Desk</span>
                        <h2 className="text-3xl font-heading font-bold mb-3">Request a Dossier, License, or Sponsorship</h2>
                        <p className="text-[var(--text-secondary)] text-sm">
                            Submit your request below. You will receive a direct response from Brian Njoki with scope, M-Pesa/invoice instructions, or a live demo slot.
                        </p>
                    </div>

                    <form onSubmit={handleSubmit} className="card-base bg-white space-y-5">
                        <div className="grid sm:grid-cols-2 gap-5">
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

                        <div className="grid sm:grid-cols-2 gap-5">
                            <div>
                                <label htmlFor="pricing-phone" className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
                                    Phone / WhatsApp (Optional)
                                </label>
                                <input
                                    id="pricing-phone"
                                    type="text"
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
                                placeholder="Share the number of X posts, urgency, organization requirements, or sponsorship details..."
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
