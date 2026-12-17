import React from 'react';
import { Link } from 'react-router-dom';
import SEO from './components/SEO';

const methodologySchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://chainforensix.com/' },
        { '@type': 'ListItem', position: 2, name: 'Methodology', item: 'https://chainforensix.com/methodology' }
    ]
};

const MethodologyPage = () => {
    return (
        <div className="min-h-screen bg-[var(--bg-color)] text-[var(--text-primary)] font-sans transition-colors duration-300">
            <SEO
                title="How to Preserve & Authenticate X (Twitter) Posts for Court"
                description="Learn how ChainForensix captures raw X (Twitter) payloads before deletion, runs Afro-XLMR defamation triage and English/Swahili OCR, anchors SHA-256 hashes, and exports a pre-filled draft Section 106B(4) certificate appendix."
                canonical="https://chainforensix.com/methodology"
                schema={methodologySchema}
            />
            <header className="bg-[var(--bg-secondary)] py-12 sm:py-16 px-4 sm:px-6 border-b border-[var(--border-color)]">
                <div className="max-w-4xl mx-auto text-center">
                    <span className="text-accent font-bold tracking-widest uppercase text-xs mb-3 block">Process &amp; Integrity</span>
                    <h1 className="text-3xl sm:text-4xl md:text-5xl font-heading font-bold mb-4 sm:mb-6 text-[var(--text-primary)]">
                        Methodology
                    </h1>
                    <p className="text-base sm:text-xl text-[var(--text-secondary)] leading-relaxed max-w-2xl mx-auto">
                        A deterministic three-stage workflow to Capture, Analyze, and Preserve digital evidence with a verifiable chain of custody.
                    </p>
                </div>
            </header>

            <main className="py-10 sm:py-16 max-w-4xl mx-auto px-4 sm:px-6">
                <section className="mb-20">
                    <div className="flex items-baseline gap-4 mb-6 border-b border-[var(--border-color)] pb-4">
                        <span className="text-4xl font-black text-accent/40 select-none">01.</span>
                        <h2 className="text-2xl font-bold font-heading text-[var(--text-primary)]">
                            Structured X Post Capture
                        </h2>
                    </div>
                    <div className="grid md:grid-cols-3 gap-8">
                        <div className="md:col-span-2">
                            <p className="text-[var(--text-secondary)] mb-4 leading-relaxed">
                                ChainForensix queries the X v2 API using a pasted post URL, numeric Post ID, or keyword query to retrieve structured JSON evidence rather than relying on easily manipulated browser screenshots:
                            </p>
                            <ul className="list-disc ml-6 space-y-2 text-[var(--text-secondary)] marker:text-accent">
                                <li>Complete text payload including long-form notes and expanded URLs.</li>
                                <li>Exact UTC creation timestamp and author identifiers.</li>
                                <li>Attached image/video URLs and public engagement metrics.</li>
                                <li>AES field-level encryption at rest inside our managed database.</li>
                            </ul>
                        </div>
                        <div className="bg-[var(--bg-secondary)] p-6 rounded border border-[var(--border-color)] h-fit">
                            <span className="text-xs font-bold uppercase tracking-widest text-accent mb-2 block">Visual Evidence</span>
                            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                                Attached images are scanned by EasyOCR in both English and Swahili so text embedded inside screenshots or memes is captured alongside the post caption.
                            </p>
                        </div>
                    </div>
                </section>

                <section className="mb-20">
                    <div className="flex items-baseline gap-4 mb-6 border-b border-[var(--border-color)] pb-4">
                        <span className="text-4xl font-black text-accent/40 select-none">02.</span>
                        <h2 className="text-2xl font-bold font-heading text-[var(--text-primary)]">
                            AI-Powered Legal Triage
                        </h2>
                    </div>
                    <p className="text-[var(--text-secondary)] mb-8 leading-relaxed">
                        Combined caption and OCR text is analyzed by our fine-tuned <strong>Afro-XLMR</strong> model trained on approximately 48,000 Kenyan X posts and reinforced with the <strong>NCIC Act 2008 Lexicon</strong> for immediate investigative triage.
                    </p>
                    <div className="card-base">
                        <h3 className="text-lg font-bold text-[var(--text-primary)] mb-4 font-heading">Model Specifications</h3>
                        <div className="grid sm:grid-cols-3 gap-6 text-sm">
                            <div>
                                <strong className="block text-[var(--text-primary)] mb-1">Task</strong>
                                <span className="text-[var(--text-secondary)]">3-Class Classification (Safe, Defamatory, Hate Speech)</span>
                            </div>
                            <div>
                                <strong className="block text-[var(--text-primary)] mb-1">Architecture</strong>
                                <span className="text-[var(--text-secondary)]">Afro-XLMR multilingual transformer with forensic marker extraction.</span>
                            </div>
                            <div>
                                <strong className="block text-[var(--text-primary)] mb-1">Output</strong>
                                <span className="text-[var(--text-secondary)]">Confidence score (0-100%), category label, and structured justification.</span>
                            </div>
                        </div>
                    </div>
                </section>

                <section className="mb-20">
                    <div className="flex items-baseline gap-4 mb-6 border-b border-[var(--border-color)] pb-4">
                        <span className="text-4xl font-black text-accent/40 select-none">03.</span>
                        <h2 className="text-2xl font-bold font-heading text-[var(--text-primary)]">
                            Cryptographic Preservation &amp; Audit Trail
                        </h2>
                    </div>
                    <div className="flex flex-col md:flex-row gap-8 items-start">
                        <div className="flex-1">
                            <p className="text-[var(--text-secondary)] mb-4 leading-relaxed">
                                ChainForensix generates a <strong>SHA-256 cryptographic hash</strong> of the captured evidence record and anchors it via our Solidity smart contract, while logging every investigator action in a hash-chained audit trail.
                            </p>
                            <p className="text-[var(--text-secondary)] leading-relaxed">
                                Free self-serve captures anchor on Ethereum Sepolia testnet for sandbox verification. For active legal filings, clients can request <strong>Client-Funded Mainnet Anchoring</strong> on Polygon or Base mainnet.
                            </p>
                        </div>
                        <div className="w-full md:w-80 bg-[#0A192F] p-6 rounded-lg shadow-inner border border-gray-800 font-mono text-xs overflow-hidden text-cyan-400">
                            <div className="text-pink-400">const</div> payload = <span className="text-yellow-300">JSON</span>.stringify(evidence);<br />
                            <div className="text-pink-400">const</div> digest = sha256(payload);<br />
                            <div className="text-green-400 mt-2">{'>>'} Anchor Digest On-Chain</div>
                        </div>
                    </div>
                </section>

                <section>
                    <div className="bg-accent text-white p-6 sm:p-8 rounded-lg shadow-lg">
                        <h2 className="text-xl font-bold mb-2 font-heading">Court-Ready Evidence Packaging</h2>
                        <p className="opacity-95 leading-relaxed mb-6 text-sm sm:text-base">
                            By combining raw post metadata, exact source URLs, OCR transcripts, tamper-evident SHA-256 audit logs, on-chain verification hashes, and a pre-filled draft Section 106B(4) electronic evidence certificate appendix ready for operator or advocate review and signature, ChainForensix provides far stronger technical authenticity than plain browser screenshots.
                        </p>
                        <div className="flex flex-col sm:flex-row flex-wrap gap-3 sm:gap-4">
                            <Link to="/login" className="w-full sm:w-auto text-center bg-white text-accent px-5 py-3 rounded font-bold text-xs uppercase tracking-wider hover:bg-gray-100 transition-colors">
                                Try Free Sandbox
                            </Link>
                            <Link to="/pricing#sponsor" className="w-full sm:w-auto text-center border border-white/40 text-white px-5 py-3 rounded font-bold text-xs uppercase tracking-wider hover:bg-white/10 transition-colors">
                                Request Mainnet Dossier
                            </Link>
                        </div>
                    </div>
                </section>
            </main>
        </div>
    );
};

export default MethodologyPage;
