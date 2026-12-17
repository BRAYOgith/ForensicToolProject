import React from 'react';
import { Link } from 'react-router-dom';
import { MAIL_LINKS } from './utils/mailLinks';

const Footer = () => {
    return (
        <footer className="bg-[var(--bg-color)] py-10 sm:py-12 px-4 sm:px-6 border-t border-[var(--border-color)] overflow-x-hidden">
            <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-8 sm:gap-12 mb-8">
                <div className="md:col-span-2">
                    <Link to="/" className="flex items-center gap-2 mb-4 text-[var(--text-primary)]">
                        <span className="text-2xl font-bold font-heading">ChainForensix</span>
                    </Link>
                    <p className="text-[var(--text-secondary)] max-w-md mb-3 leading-relaxed text-sm">
                        Independent social media digital forensics platform built in Nairobi, Kenya for preserving X (Twitter) posts as verifiable legal evidence with Afro-XLMR classification, English and Swahili OCR, tamper-evident audit logs, and cryptographic proof-of-existence.
                    </p>
                    <p className="text-xs text-[var(--text-secondary)] max-w-md mb-4 leading-relaxed">
                        Official Scope Notice: ChainForensix is strictly a social media evidence preservation tool. We are not a cryptocurrency recovery service and never solicit individuals via Telegram or WhatsApp.
                    </p>
                    <div className="flex flex-col sm:flex-row flex-wrap gap-3 pt-1">
                        <Link to="/pricing#sponsor" className="inline-block text-center text-xs font-bold uppercase tracking-wider px-4 py-2.5 rounded bg-accent/10 text-accent hover:bg-accent hover:text-white transition-colors">
                            Sponsor via M-Pesa / Card
                        </Link>
                        <Link to="/pricing#licensing" className="inline-block text-center text-xs font-bold uppercase tracking-wider px-4 py-2.5 rounded border border-[var(--border-color)] text-[var(--text-primary)] hover:border-accent hover:text-accent transition-colors">
                            License or Acquire
                        </Link>
                    </div>
                </div>
                <div>
                    <h4 className="font-bold text-[var(--text-primary)] mb-3 sm:mb-4 uppercase tracking-wider text-sm">Platform</h4>
                    <ul className="space-y-2.5 text-sm text-[var(--text-secondary)]">
                        <li><Link to="/login" className="hover:text-accent transition-colors">Start Free Analysis</Link></li>
                        <li><Link to="/pricing" className="hover:text-accent transition-colors">Pricing &amp; Support</Link></li>
                        <li><Link to="/methodology" className="hover:text-accent transition-colors">Methodology</Link></li>
                        <li><Link to="/use-cases" className="hover:text-accent transition-colors">Use Cases</Link></li>
                        <li><Link to="/reviews" className="hover:text-accent transition-colors">User Reviews</Link></li>
                        <li><Link to="/docs" className="hover:text-accent transition-colors">Documentation</Link></li>
                    </ul>
                </div>
                <div>
                    <h4 className="font-bold text-[var(--text-primary)] mb-3 sm:mb-4 uppercase tracking-wider text-sm">Legal &amp; Official Contact</h4>
                    <ul className="space-y-2.5 text-sm text-[var(--text-secondary)]">
                        <li><Link to="/privacy" className="hover:text-accent transition-colors">Privacy Policy</Link></li>
                        <li><Link to="/terms" className="hover:text-accent transition-colors">Terms of Service</Link></li>
                        <li><a href={MAIL_LINKS.info} className="hover:text-accent transition-colors break-all">info@chainforensix.com</a></li>
                        <li><a href={MAIL_LINKS.support} className="hover:text-accent transition-colors break-all">support@chainforensix.com</a></li>
                        <li><a href={MAIL_LINKS.contact} className="hover:text-accent transition-colors break-all">contact@chainforensix.com</a></li>
                    </ul>
                </div>
            </div>
            <div className="max-w-7xl mx-auto pt-6 border-t border-[var(--border-color)] flex flex-col sm:flex-row justify-between items-center gap-3 text-xs text-[var(--text-secondary)] text-center sm:text-left">
                <p>&copy; {new Date().getFullYear()} ChainForensix by Brian Njoki (Nairobi, Kenya). All rights reserved.</p>
                <div className="flex flex-wrap justify-center gap-5">
                    <a href="https://github.com/BRAYOgith/ForensicToolProject" target="_blank" rel="noopener noreferrer" className="hover:text-accent transition-colors">Source Code</a>
                    <a href="https://github.com/BRAYOgith" target="_blank" rel="noopener noreferrer" className="hover:text-accent transition-colors">GitHub</a>
                    <a href="https://x.com/BRAYO_44" target="_blank" rel="noopener noreferrer" className="hover:text-accent transition-colors">X (Twitter)</a>
                </div>
            </div>
        </footer>
    );
};

export default Footer;
