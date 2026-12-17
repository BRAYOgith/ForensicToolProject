import React from 'react';
import SEO from './components/SEO';
import { MAIL_LINKS } from './utils/mailLinks';

const PrivacyPage = () => {
    return (
        <div className="bg-[var(--bg-color)] text-[var(--text-primary)] min-h-screen font-sans py-16 sm:py-24 px-4 sm:px-6">
            <SEO
                title="Privacy Policy"
                description="ChainForensix Privacy Policy detailing data collection, AES encryption at rest, Kenya Data Protection Act 2019 alignment, and official privacy contact channels."
                canonical="https://chainforensix.com/privacy"
            />
            <div className="max-w-4xl mx-auto">
                <h1 className="text-3xl sm:text-4xl font-heading font-bold mb-6 border-b border-[var(--border-color)] pb-4">Privacy Policy</h1>
                <div className="prose prose-lg text-[var(--text-secondary)] leading-relaxed space-y-6 text-sm sm:text-base">
                    <p><strong>Last updated:</strong> December 17, 2026</p>
                    <section>
                        <h2 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] mb-3">1. Operator Identity and Scope</h2>
                        <p>ChainForensix (<strong>https://chainforensix.com</strong>) is an independent social media digital forensics platform engineered and operated by Brian Njoki in Nairobi, Kenya. This Privacy Policy explains how we collect, process, store, and safeguard personal and evidentiary data when you use our platform to preserve public X (Twitter) posts.</p>
                    </section>
                    <section>
                        <h2 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] mb-3">2. Data We Collect</h2>
                        <p>We collect only the information required to operate the forensic workspace, verify accounts, and fulfill requested dossiers:</p>
                        <ul className="list-disc pl-6 space-y-2">
                            <li>Account registration details (username, email address, and WebAuthn passkey credentials where enrolled).</li>
                            <li>Target X (Twitter) post URLs, Post IDs, keyword queries, and associated public post metadata and media submitted for preservation.</li>
                            <li>Payment confirmation metadata (M-Pesa receipt references or Paystack transaction references) when you order a Certified Case Dossier or sponsor mainnet infrastructure. We do not store raw card numbers or M-Pesa PINs.</li>
                            <li>Tamper-evident SHA-256 audit log entries recording platform actions for chain-of-custody verification.</li>
                        </ul>
                    </section>
                    <section>
                        <h2 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] mb-3">3. How We Use and Protect Data</h2>
                        <p>Captured data is used strictly to perform Afro-XLMR classification, English and Swahili EasyOCR extraction, PDF forensic dossier generation, and cryptographic hash anchoring. Sensitive evidence fields are encrypted at rest using AES encryption, and only cryptographic hashes (not raw personal data) are written to public blockchain networks. We never sell or rent user data to third parties.</p>
                    </section>
                    <section>
                        <h2 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] mb-3">4. Data Protection Rights and Retention</h2>
                        <p>In alignment with the Kenya Data Protection Act, 2019 and international privacy best practices, you may request access to, correction of, or deletion of your account profile and stored workspace records at any time. Note that cryptographic SHA-256 hashes already anchored on public blockchains are immutable by design and contain no plaintext personal identifiers.</p>
                    </section>
                    <section>
                        <h2 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] mb-3">5. Official Privacy Contact</h2>
                        <p>For privacy requests, data deletion, or compliance questions, contact us exclusively through our verified domain channels: <a href={MAIL_LINKS.privacy} className="text-accent font-semibold hover:underline">support@chainforensix.com</a> or <a href={MAIL_LINKS.contact} className="text-accent font-semibold hover:underline">contact@chainforensix.com</a>.</p>
                    </section>
                </div>
            </div>
        </div>
    );
};

export default PrivacyPage;
