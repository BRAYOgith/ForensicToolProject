import React from 'react';
import { Link } from 'react-router-dom';
import SEO from './components/SEO';
import { MAIL_LINKS } from './utils/mailLinks';

const docsSchema = {
    '@context': 'https://schema.org',
    '@graph': [
        {
            '@type': 'BreadcrumbList',
            itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://chainforensix.com/' },
                { '@type': 'ListItem', position: 2, name: 'Documentation', item: 'https://chainforensix.com/docs' }
            ]
        },
        {
            '@type': 'FAQPage',
            mainEntity: [
                {
                    '@type': 'Question',
                    name: 'Is ChainForensix a cryptocurrency recovery service?',
                    acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'No. ChainForensix (chainforensix.com) is an independent social media digital forensics platform built in Nairobi, Kenya for preserving X (Twitter) posts as verifiable legal evidence. It does not trace or recover stolen cryptocurrency, cannot reverse blockchain transactions, and never contacts users on Telegram or WhatsApp offering fund recovery.'
                    }
                },
                {
                    '@type': 'Question',
                    name: 'How do I verify official ChainForensix domains and emails?',
                    acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'ChainForensix operates exclusively at https://chainforensix.com with official email addresses info@chainforensix.com, support@chainforensix.com, and contact@chainforensix.com. Its public source repository is maintained at https://github.com/BRAYOgith/ForensicToolProject.'
                    }
                },
                {
                    '@type': 'Question',
                    name: 'Can a Twitter or X screenshot be used as evidence in court in Kenya?',
                    acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'Plain screenshots are often contested as edited or incomplete, and electronic records in Kenya must be accompanied by a signed Certificate of Electronic Evidence under Section 106B(4) of the Evidence Act (Cap 80). ChainForensix preserves structured X v2 API metadata, exact post URLs, UTC timestamps, English and Swahili OCR transcripts, and SHA-256 hashes, and appends a pre-filled draft Section 106B(4) certificate template for review and signature by the responsible operator or advocate.'
                    }
                },
                {
                    '@type': 'Question',
                    name: 'Does ChainForensix generate a signed Section 106B(4) certificate or DCI forensic report?',
                    acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'ChainForensix automatically populates a Draft Section 106B(4) Certificate of Electronic Evidence appendix inside every PDF dossier with exact source URLs, capture timestamps, system particulars, SHA-256 hashes, and signatory fields. Because statutory certificates legally require human attestation, a responsible operator, forensic examiner, or advocate must review and sign the draft before filing. ChainForensix is a private legal-tech tool and does not issue official government DCI forensic certificates, though its dossiers are structured to support advocates and DCI cybercrime complaints.'
                    }
                },
                {
                    '@type': 'Question',
                    name: 'How do I preserve an X post as evidence?',
                    acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'Sign in, open the Analysis workspace, and paste the full X post URL or numeric Post ID. ChainForensix extracts metadata and media text, runs Afro-XLMR classification, and anchors the cryptographic hash on-chain.'
                    }
                },
                {
                    '@type': 'Question',
                    name: 'Why does the free tier use Ethereum Sepolia testnet?',
                    acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'Running the open Community Sandbox on Sepolia lets victims, students, and investigators test the full forensic pipeline for free without gas costs. Clients requiring permanent mainnet anchoring for legal filing can request a Client-Funded Mainnet Dossier on the Pricing and Support page.'
                    }
                },
                {
                    '@type': 'Question',
                    name: 'Is the AI model a replacement for legal review?',
                    acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'No. The AI model provides rapid triage and marker extraction for defamation and hate speech. The core evidentiary value lies in the preserved raw post payload, OCR transcript, tamper-evident audit log, and cryptographic hash anchored on-chain for independent verification.'
                    }
                },
                {
                    '@type': 'Question',
                    name: 'Can institutions license or acquire ChainForensix?',
                    acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'Yes. Law firms, civil society organizations, media houses, and technology buyers can request a dedicated institutional license, custom mainnet deployment, or full platform acquisition through the Institutional Licensing form or by emailing contact@chainforensix.com.'
                    }
                }
            ]
        }
    ]
};

const DocumentationPage = () => {
    return (
        <div className="min-h-screen bg-[var(--bg-color)] text-[var(--text-primary)] font-sans transition-colors duration-300">
            <SEO
                title="Documentation & Technical Specs"
                description="Technical documentation, official trust verification, and FAQs for digital investigators, legal professionals, and institutional partners using ChainForensix for X post preservation."
                canonical="https://chainforensix.com/docs"
                schema={docsSchema}
            />

            <header className="bg-[var(--bg-secondary)] py-12 sm:py-16 px-4 sm:px-6 border-b border-[var(--border-color)]">
                <div className="max-w-4xl mx-auto text-center">
                    <span className="text-accent font-bold tracking-widest uppercase text-xs mb-3 block">Knowledge Base</span>
                    <h1 className="text-3xl sm:text-4xl md:text-5xl font-heading font-bold mb-4 sm:mb-6 text-[var(--text-primary)]">
                        Documentation
                    </h1>
                    <p className="text-base sm:text-xl text-[var(--text-secondary)] leading-relaxed max-w-2xl mx-auto">
                        Technical reference for digital investigators, advocates, grant reviewers, and institutional teams evaluating ChainForensix.
                    </p>
                </div>
            </header>

            <main className="py-10 sm:py-16 max-w-4xl mx-auto px-4 sm:px-6">
                <section className="mb-20">
                    <h2 className="text-3xl font-heading font-bold text-[var(--text-primary)] mb-8 border-b border-[var(--border-color)] pb-4">
                        Platform Capabilities
                    </h2>
                    <div className="space-y-6">
                        <div className="card-base group hover:border-accent transition-colors">
                            <h3 className="text-lg font-bold text-[var(--text-primary)] mb-2">AI-Powered Content Classification</h3>
                            <p className="text-[var(--text-secondary)] leading-relaxed">
                                Our fine-tuned <strong>Afro-XLMR</strong> transformer model classifies X posts into three categories: <strong>Safe</strong>, <strong>Defamatory</strong>, and <strong>Hate Speech</strong>. The model was trained on approximately 48,000 Kenyan tweets with class-weighted loss to handle data imbalance, incorporates the <strong>NCIC Act 2008 Lexicon</strong>, and applies an emoji sentiment bridge for nuanced analysis.
                            </p>
                        </div>

                        <div className="card-base group hover:border-accent transition-colors">
                            <h3 className="text-lg font-bold text-[var(--text-primary)] mb-2">OCR Visual Analysis (English &amp; Swahili)</h3>
                            <p className="text-[var(--text-secondary)] leading-relaxed">
                                ChainForensix uses <strong>EasyOCR</strong> to extract text from images and videos attached to X posts in both <strong>English</strong> and <strong>Swahili</strong>. Extracted visual text is combined with the post caption for dual-evidence analysis so hate speech or defamation embedded in images is not missed.
                            </p>
                        </div>

                        <div className="card-base group hover:border-accent transition-colors">
                            <h3 className="text-lg font-bold text-[var(--text-primary)] mb-2">Blockchain Evidence Anchoring (Sandbox &amp; Mainnet Upgrade)</h3>
                            <p className="text-[var(--text-secondary)] leading-relaxed">
                                Evidence records are cryptographically hashed with <strong>SHA-256</strong> and anchored via our Solidity smart contract. The free Community Sandbox currently anchors on the <strong>Ethereum Sepolia testnet</strong> so users can test end-to-end verification at zero cost. Clients requiring production permanence can request <strong>Client-Funded Mainnet Anchoring</strong> (Polygon/Base) through our <Link to="/pricing" className="text-accent font-semibold hover:underline">Pricing &amp; Support</Link> page.
                            </p>
                        </div>

                        <div className="card-base group hover:border-accent transition-colors">
                            <h3 className="text-lg font-bold text-[var(--text-primary)] mb-2">Forensic Analytics Dashboard &amp; PDF Reports</h3>
                            <p className="text-[var(--text-secondary)] leading-relaxed">
                                The Reports workspace provides 7-day activity trends, daily comparisons, and 3-class AI distribution charts. Investigators can export structured PDF forensic dossiers containing captured evidence, AI scores, blockchain transaction hashes, investigator identity, timestamps, and embedded charts.
                            </p>
                        </div>

                        <div className="card-base group hover:border-accent transition-colors">
                            <h3 className="text-lg font-bold text-[var(--text-primary)] mb-2">URL &amp; Keyword Evidence Acquisition</h3>
                            <p className="text-[var(--text-secondary)] leading-relaxed">
                                Investigators can paste a full X status URL, enter a numeric Post ID, or search recent X posts by content keywords to locate and preserve target evidence rapidly.
                            </p>
                        </div>

                        <div className="card-base group hover:border-accent transition-colors">
                            <h3 className="text-lg font-bold text-[var(--text-primary)] mb-2">Tamper-Evident Audit Logging &amp; Encryption</h3>
                            <p className="text-[var(--text-secondary)] leading-relaxed">
                                Sensitive evidence fields are encrypted at rest using AES via <code className="text-accent">crypto_utils</code>, and every user action is recorded in a SHA-256 hash-chained audit trail so any historical tampering is immediately detectable.
                            </p>
                        </div>

                        <div className="card-base group hover:border-accent transition-colors">
                            <h3 className="text-lg font-bold text-[var(--text-primary)] mb-2">Security Hardening &amp; Cloud AI Fallback</h3>
                            <p className="text-[var(--text-secondary)] leading-relaxed">
                                Production endpoints enforce CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, JWT authentication, passkey (WebAuthn) support, and Flask-Limiter rate limiting, with automatic Hugging Face Inference API fallback when local GPU resources are unavailable.
                            </p>
                        </div>
                    </div>
                </section>

                <section className="mb-20">
                    <h2 className="text-3xl font-heading font-bold text-[var(--text-primary)] mb-8 border-b border-[var(--border-color)] pb-4">
                        Frequently Asked Questions
                    </h2>
                    <div className="space-y-6">
                        <div className="card-base group hover:border-accent transition-colors border-l-4 border-l-accent">
                            <h3 className="text-lg font-bold text-[var(--text-primary)] mb-2">Is ChainForensix a cryptocurrency recovery service?</h3>
                            <p className="text-[var(--text-secondary)] leading-relaxed">
                                <strong>No.</strong> ChainForensix (<strong>https://chainforensix.com</strong>) is exclusively a social media digital forensics software platform built in Nairobi, Kenya for preserving X (Twitter) posts as verifiable legal evidence in defamation, harassment, and hate speech cases. ChainForensix does <strong>not</strong> trace or recover stolen cryptocurrency, cannot reverse blockchain transactions, and never reaches out to individuals on Telegram, WhatsApp, or social media offering fund recovery. Be cautious of unrelated fraudsters using names like "Chain Forensics" to run crypto recovery scams.
                            </p>
                        </div>

                        <div className="card-base group hover:border-accent transition-colors">
                            <h3 className="text-lg font-bold text-[var(--text-primary)] mb-2">How do I verify official ChainForensix domains and emails?</h3>
                            <p className="text-[var(--text-secondary)] leading-relaxed">
                                Our only official website is <strong>https://chainforensix.com</strong>, and official emails come strictly from <a href={MAIL_LINKS.info} className="text-accent font-semibold hover:underline">info@chainforensix.com</a>, <a href={MAIL_LINKS.support} className="text-accent font-semibold hover:underline">support@chainforensix.com</a>, and <a href={MAIL_LINKS.contact} className="text-accent font-semibold hover:underline">contact@chainforensix.com</a>. Our public source code is maintained by founder Brian Njoki at <a href="https://github.com/BRAYOgith/ForensicToolProject" target="_blank" rel="noopener noreferrer" className="text-accent font-semibold hover:underline">github.com/BRAYOgith/ForensicToolProject</a>.
                            </p>
                        </div>

                        <div className="card-base group hover:border-accent transition-colors">
                            <h3 className="text-lg font-bold text-[var(--text-primary)] mb-2">Can a Twitter or X screenshot be used as evidence in court in Kenya?</h3>
                            <p className="text-[var(--text-secondary)] leading-relaxed">
                                Plain screenshots are routinely challenged as doctored or out of context, and electronic records in Kenya require authentication under <strong>Section 106B of the Evidence Act (Cap 80)</strong>. ChainForensix captures raw X v2 API metadata, exact post URLs, UTC timestamps, English and Swahili OCR text, and SHA-256 hashes so your advocate has structured technical proof rather than an unverified screenshot.
                            </p>
                        </div>

                        <div className="card-base group hover:border-accent transition-colors">
                            <h3 className="text-lg font-bold text-[var(--text-primary)] mb-2">Does ChainForensix generate a Section 106B(4) certificate or DCI forensic report?</h3>
                            <p className="text-[var(--text-secondary)] leading-relaxed">
                                Every ChainForensix PDF dossier includes <strong>Appendix A: Draft Certificate of Electronic Evidence (Section 106B(4))</strong> pre-populated with exact captured X URLs, UTC timestamps, system particulars, SHA-256 digests, blockchain anchor references, and signatory fields. Because statutory certificates legally require human attestation, a responsible operator, forensic examiner, or advocate must review and sign the draft before filing in court. ChainForensix is a private software platform and does not issue government DCI forensic reports, though our dossiers are formatted to assist advocates and complainants filing Computer Misuse and Cybercrimes Act (2018) or DCI cybercrime complaints.
                            </p>
                        </div>

                        <div className="card-base group hover:border-accent transition-colors">
                            <h3 className="text-lg font-bold text-[var(--text-primary)] mb-2">How do I preserve an X post as evidence?</h3>
                            <p className="text-[var(--text-secondary)] leading-relaxed">
                                Sign in, open the Analysis workspace, and paste the full X post URL (for example, <code className="text-accent">https://x.com/user/status/...</code>) or numeric Post ID. ChainForensix extracts metadata and media text, runs Afro-XLMR classification, and anchors the cryptographic hash on-chain.
                            </p>
                        </div>

                        <div className="card-base group hover:border-accent transition-colors">
                            <h3 className="text-lg font-bold text-[var(--text-primary)] mb-2">Why does the free tier use Ethereum Sepolia testnet?</h3>
                            <p className="text-[var(--text-secondary)] leading-relaxed">
                                As an independent startup, running the open Community Sandbox on Sepolia lets victims, students, and investigators test the full forensic pipeline for free without gas costs. When you need permanent mainnet anchoring for legal filing, you can request a Client-Funded Mainnet Dossier or sponsor our full mainnet migration on the <Link to="/pricing" className="text-accent font-semibold hover:underline">Pricing &amp; Support</Link> page.
                            </p>
                        </div>

                        <div className="card-base group hover:border-accent transition-colors">
                            <h3 className="text-lg font-bold text-[var(--text-primary)] mb-2">Is the AI model a replacement for legal review?</h3>
                            <p className="text-[var(--text-secondary)] leading-relaxed">
                                No. The AI model provides rapid triage and marker extraction for defamation and hate speech. The core evidentiary value lies in the preserved raw post payload, OCR transcript, tamper-evident audit log, and cryptographic hash anchored on-chain for independent verification.
                            </p>
                        </div>

                        <div className="card-base group hover:border-accent transition-colors">
                            <h3 className="text-lg font-bold text-[var(--text-primary)] mb-2">Can institutions license or acquire ChainForensix?</h3>
                            <p className="text-[var(--text-secondary)] leading-relaxed">
                                Yes. Law firms, civil society organizations, media houses, and technology buyers can request a dedicated institutional license, custom mainnet deployment, or full platform acquisition through our <Link to="/pricing#licensing" className="text-accent font-semibold hover:underline">Institutional Licensing</Link> form.
                            </p>
                        </div>
                    </div>
                </section>

                <section className="mb-20">
                    <h2 className="text-2xl font-heading font-bold text-[var(--text-primary)] mb-6">Citing ChainForensix</h2>
                    <p className="mb-4 text-[var(--text-secondary)]">
                        If you reference ChainForensix in academic research, policy papers, or forensic reports, please use:
                    </p>
                    <div className="bg-[var(--text-primary)] text-[var(--bg-color)] p-6 rounded-lg font-mono text-sm overflow-x-auto border border-transparent">
                        Njoki, B. (2026). ChainForensix: A Blockchain-Based Forensic Tool for X Post Preservation (v1.0) [Software]. Available at https://chainforensix.com
                    </div>
                </section>

                <section>
                    <h2 className="text-2xl font-heading font-bold text-[var(--text-primary)] mb-6">Technical Specifications</h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="card-base py-4 px-5 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1">
                            <span className="text-sm text-[var(--text-secondary)]">Supported Platform</span>
                            <span className="text-[var(--text-primary)] font-semibold text-sm sm:text-right">X (Twitter) v2 API</span>
                        </div>
                        <div className="card-base py-4 px-5 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1">
                            <span className="text-sm text-[var(--text-secondary)]">Blockchain Network</span>
                            <span className="text-[var(--text-primary)] font-semibold text-sm sm:text-right">Sepolia / Mainnet On-Demand</span>
                        </div>
                        <div className="card-base py-4 px-5 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1">
                            <span className="text-sm text-[var(--text-secondary)]">Evidence Hashing</span>
                            <span className="text-[var(--text-primary)] font-semibold text-sm sm:text-right">SHA-256</span>
                        </div>
                        <div className="card-base py-4 px-5 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1">
                            <span className="text-sm text-[var(--text-secondary)]">AI Model</span>
                            <span className="text-[var(--text-primary)] font-semibold text-sm sm:text-right">Afro-XLMR (3-Class)</span>
                        </div>
                        <div className="card-base py-4 px-5 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1">
                            <span className="text-sm text-[var(--text-secondary)]">OCR Engine</span>
                            <span className="text-[var(--text-primary)] font-semibold text-sm sm:text-right">EasyOCR (English &amp; Swahili)</span>
                        </div>
                        <div className="card-base py-4 px-5 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1">
                            <span className="text-sm text-[var(--text-secondary)]">Smart Contract</span>
                            <span className="text-[var(--text-primary)] font-semibold text-sm sm:text-right">Solidity 0.8.x (EVM)</span>
                        </div>
                        <div className="card-base py-4 px-5 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1">
                            <span className="text-sm text-[var(--text-secondary)]">Backend Stack</span>
                            <span className="text-[var(--text-primary)] font-semibold text-sm sm:text-right">Python Flask</span>
                        </div>
                        <div className="card-base py-4 px-5 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1">
                            <span className="text-sm text-[var(--text-secondary)]">Frontend Stack</span>
                            <span className="text-[var(--text-primary)] font-semibold text-sm sm:text-right">React 18 + Tailwind CSS</span>
                        </div>
                        <div className="card-base py-4 px-5 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1">
                            <span className="text-sm text-[var(--text-secondary)]">Data Encryption</span>
                            <span className="text-[var(--text-primary)] font-semibold text-sm sm:text-right">AES (at rest)</span>
                        </div>
                        <div className="card-base py-4 px-5 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1">
                            <span className="text-sm text-[var(--text-secondary)]">Audit Integrity</span>
                            <span className="text-[var(--text-primary)] font-semibold text-sm sm:text-right">SHA-256 Hash Chain</span>
                        </div>
                    </div>
                </section>
            </main>
        </div>
    );
};

export default DocumentationPage;
