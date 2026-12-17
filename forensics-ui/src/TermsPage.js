import React from 'react';
import SEO from './components/SEO';

const TermsPage = () => {
    return (
        <div className="bg-[var(--bg-color)] text-[var(--text-primary)] min-h-screen font-sans py-16 sm:py-24 px-4 sm:px-6">
            <SEO
                title="Terms of Service"
                description="ChainForensix Terms of Service, authorized forensic scope, anti-impersonation notice, payment and refund terms, and legal disclaimers."
                canonical="https://chainforensix.com/terms"
            />
            <div className="max-w-4xl mx-auto">
                <h1 className="text-3xl sm:text-4xl font-heading font-bold mb-6 border-b border-[var(--border-color)] pb-4">Terms of Service</h1>
                <div className="prose prose-lg text-[var(--text-secondary)] leading-relaxed space-y-6 text-sm sm:text-base">
                    <p><strong>Last updated:</strong> December 17, 2026</p>
                    <section>
                        <h2 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] mb-3">1. Acceptance and Operator Identity</h2>
                        <p>By accessing or using ChainForensix at <strong>https://chainforensix.com</strong>, operated by Brian Njoki in Nairobi, Kenya, you agree to be bound by these Terms of Service and all applicable laws of the Republic of Kenya.</p>
                    </section>
                    <section>
                        <h2 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] mb-3">2. Authorized Scope and Anti-Impersonation Notice</h2>
                        <p>ChainForensix is strictly a social media digital evidence preservation and AI triage platform for public X (Twitter) posts. ChainForensix does <strong>not</strong> offer cryptocurrency recovery, wallet tracing, or fund-retrieval services, and is completely unrelated to third-party actors using names such as "Chain Forensics" to solicit victims of financial fraud. Official communications originate only from <strong>@chainforensix.com</strong> addresses.</p>
                    </section>
                    <section>
                        <h2 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] mb-3">3. Permitted Use</h2>
                        <p>You may use ChainForensix for lawful personal, journalistic, academic, compliance, or legal evidence preservation. You agree not to misuse the platform for harassment, unauthorized data scraping beyond platform features, or circumvention of security controls.</p>
                    </section>
                    <section>
                        <h2 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] mb-3">4. Payments, Dossiers, and Refunds</h2>
                        <p>The Community Sandbox on Ethereum Sepolia is provided free of charge. Paid Certified Case Dossiers, institutional licenses, and voluntary infrastructure sponsorships are processed transparently via Safaricom M-Pesa or Paystack on https://chainforensix.com or through formal invoices issued by <a href="mailto:contact@chainforensix.com" className="text-accent font-semibold hover:underline">contact@chainforensix.com</a>. If a paid dossier cannot be fulfilled due to technical failure or post unavailability prior to capture, email <a href="mailto:support@chainforensix.com" className="text-accent font-semibold hover:underline">support@chainforensix.com</a> within 7 days for a review and refund.</p>
                    </section>
                    <section>
                        <h2 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] mb-3">5. Legal and Evidentiary Disclaimer</h2>
                        <p>AI classifications (Safe, Defamatory, Hate Speech) are provided for rapid investigative triage and do not constitute formal legal advice. While ChainForensix applies SHA-256 hashing, hash-chained audit logs, and on-chain anchoring to support integrity, final admissibility of electronic evidence depends on applicable jurisdictional rules and judicial discretion.</p>
                    </section>
                    <section>
                        <h2 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] mb-3">6. Contact</h2>
                        <p>Questions regarding these terms may be directed to <a href="mailto:info@chainforensix.com" className="text-accent font-semibold hover:underline">info@chainforensix.com</a> or <a href="mailto:support@chainforensix.com" className="text-accent font-semibold hover:underline">support@chainforensix.com</a>.</p>
                    </section>
                </div>
            </div>
        </div>
    );
};

export default TermsPage;
