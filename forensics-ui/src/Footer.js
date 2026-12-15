import React from 'react';
import { Link } from 'react-router-dom';

const Footer = () => {
    return (
        <footer className="bg-[var(--bg-color)] py-12 px-6 border-t border-[var(--border-color)]">
            <div className="max-w-7xl mx-auto grid md:grid-cols-4 gap-12 mb-8">
                <div className="col-span-2">
                    <Link to="/" className="flex items-center gap-2 mb-4 text-[var(--text-primary)]">
                        <span className="text-2xl font-bold font-heading">ChainForensix</span>
                    </Link>
                    <p className="text-[var(--text-secondary)] max-w-md mb-4 leading-relaxed text-sm">
                        Social media digital forensics built for legal accountability. Powered by Afro-XLMR defamation detection, English and Swahili OCR, tamper-evident audit logs, and cryptographic blockchain anchoring.
                    </p>
                    <div className="flex flex-wrap gap-3 pt-2">
                        <Link to="/pricing#sponsor" className="inline-block text-xs font-bold uppercase tracking-wider px-4 py-2 rounded bg-accent/10 text-accent hover:bg-accent hover:text-white transition-colors">
                            Sponsor Mainnet Migration
                        </Link>
                        <Link to="/pricing#licensing" className="inline-block text-xs font-bold uppercase tracking-wider px-4 py-2 rounded border border-[var(--border-color)] text-[var(--text-primary)] hover:border-accent hover:text-accent transition-colors">
                            License or Acquire
                        </Link>
                    </div>
                </div>
                <div>
                    <h4 className="font-bold text-[var(--text-primary)] mb-4 uppercase tracking-wider text-sm">Platform</h4>
                    <ul className="space-y-3 text-sm text-[var(--text-secondary)]">
                        <li><Link to="/login" className="hover:text-accent transition-colors">Start Free Analysis</Link></li>
                        <li><Link to="/pricing" className="hover:text-accent transition-colors">Pricing &amp; Support</Link></li>
                        <li><Link to="/methodology" className="hover:text-accent transition-colors">Methodology</Link></li>
                        <li><Link to="/use-cases" className="hover:text-accent transition-colors">Use Cases</Link></li>
                        <li><Link to="/docs" className="hover:text-accent transition-colors">Documentation</Link></li>
                    </ul>
                </div>
                <div>
                    <h4 className="font-bold text-[var(--text-primary)] mb-4 uppercase tracking-wider text-sm">Legal &amp; Contact</h4>
                    <ul className="space-y-3 text-sm text-[var(--text-secondary)]">
                        <li><Link to="/privacy" className="hover:text-accent transition-colors">Privacy Policy</Link></li>
                        <li><Link to="/terms" className="hover:text-accent transition-colors">Terms of Service</Link></li>
                        <li><Link to="/pricing#inquiry" className="hover:text-accent transition-colors">Request Certified Dossier</Link></li>
                        <li><a href="mailto:briannjoki619@gmail.com" className="hover:text-accent transition-colors">Direct Founder Email</a></li>
                    </ul>
                </div>
            </div>
            <div className="max-w-7xl mx-auto pt-6 border-t border-[var(--border-color)] flex flex-col md:flex-row justify-between items-center text-xs text-[var(--text-secondary)]">
                <p>&copy; {new Date().getFullYear()} ChainForensix by Brian Njoki. All rights reserved.</p>
                <div className="flex gap-5 mt-4 md:mt-0">
                    <a href="https://x.com/BRAYO_44" target="_blank" rel="noopener noreferrer" className="hover:text-accent transition-colors">X (Twitter)</a>
                    <a href="https://github.com/BRAYOgith" target="_blank" rel="noopener noreferrer" className="hover:text-accent transition-colors">GitHub</a>
                </div>
            </div>
        </footer>
    );
};

export default Footer;
