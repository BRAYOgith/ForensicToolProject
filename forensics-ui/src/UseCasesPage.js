import React from 'react';
import { Link } from 'react-router-dom';
import SEO from './components/SEO';

const useCasesSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://chainforensix.com/' },
        { '@type': 'ListItem', position: 2, name: 'Use Cases', item: 'https://chainforensix.com/use-cases' }
    ]
};

const UseCasesPage = () => {
    return (
        <div className="min-h-screen bg-[var(--bg-color)] text-[var(--text-primary)] font-sans transition-colors duration-300">
            <SEO
                title="Twitter Defamation, Cyberstalking & Election Evidence Preservation"
                description="Preserve X (Twitter) posts before deletion for defamation lawsuits, Computer Misuse and Cybercrimes Act complaints, DCI reporting, and election hate speech monitoring."
                keywords="Twitter defamation evidence Kenya, save tweet before deletion, Section 106B electronic evidence, DCI cybercrime complaint evidence, Computer Misuse and Cybercrimes Act, Election Monitoring Kenya, OSINT Investigation"
                canonical="https://chainforensix.com/use-cases"
                schema={useCasesSchema}
            />

            <header className="bg-[var(--bg-secondary)] py-12 sm:py-16 px-4 sm:px-6 border-b border-[var(--border-color)]">
                <div className="max-w-4xl mx-auto text-center">
                    <span className="text-accent font-bold tracking-widest uppercase text-xs mb-3 block">Applications</span>
                    <h1 className="text-3xl sm:text-4xl md:text-5xl font-heading font-bold mb-4 sm:mb-6 text-[var(--text-primary)]">
                        Use Cases
                    </h1>
                    <p className="text-base sm:text-xl text-[var(--text-secondary)] leading-relaxed max-w-2xl mx-auto">
                        Practical forensic workflows for harassment victims, legal practitioners, human rights NGOs, and investigators.
                    </p>
                </div>
            </header>

            <main className="py-10 sm:py-16 max-w-5xl mx-auto px-4 sm:px-6">
                <section className="mb-14 sm:mb-24 grid grid-cols-1 md:grid-cols-2 gap-8 sm:gap-12 items-center">
                    <div>
                        <div className="flex items-center gap-3 mb-4">
                            <span className="bg-accent/10 p-2 rounded text-accent">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                                </svg>
                            </span>
                            <h2 className="text-3xl font-heading font-bold text-[var(--text-primary)]">Justice Seekers</h2>
                        </div>
                        <p className="text-[var(--text-secondary)] mb-6 leading-relaxed">
                            For individuals facing online harassment, cyberstalking, or defamation, timing is critical. Perpetrators frequently delete posts or lock accounts the moment they anticipate legal action.
                        </p>
                        <ul className="space-y-3 mb-6">
                            <li className="flex items-start gap-3">
                                <span className="text-accent font-bold mt-0.5">+</span>
                                <span className="text-[var(--text-secondary)]"><strong>Preserve before deletion:</strong> Paste the X link and lock down text, metadata, and media immediately.</span>
                            </li>
                            <li className="flex items-start gap-3">
                                <span className="text-accent font-bold mt-0.5">+</span>
                                <span className="text-[var(--text-secondary)]"><strong>Verifiable integrity:</strong> SHA-256 hashing and blockchain anchoring prove the captured post was not altered.</span>
                            </li>
                        </ul>
                        <Link to="/login" className="text-accent font-bold hover:underline">Start Preserving Evidence &rarr;</Link>
                    </div>
                    <div className="bg-[var(--bg-secondary)] p-8 rounded-xl border border-[var(--border-color)]">
                        <h3 className="text-lg font-bold mb-4 font-heading">Scenario: Online Defamation &amp; Cyberstalking</h3>
                        <p className="text-base text-[var(--text-secondary)] italic mb-4">
                            "An account is publishing defamatory claims and edited flyers about my business, then deleting posts hours later before I can document them."
                        </p>
                        <div className="bg-[var(--bg-color)] p-4 rounded text-xs border border-[var(--border-color)] leading-relaxed">
                            <strong>ChainForensix Solution:</strong><br />
                            Immediate capture of the post URL, metadata, and attached image text via English/Swahili OCR, bundled into a timestamped PDF dossier with a pre-filled draft Section 106B(4) certificate appendix ready for your advocate or DCI cybercrime complaint.
                        </div>
                    </div>
                </section>

                <section className="mb-14 sm:mb-24 grid grid-cols-1 md:grid-cols-2 gap-8 sm:gap-12 items-center">
                    <div className="md:order-2">
                        <div className="flex items-center gap-3 mb-4">
                            <span className="bg-accent/10 p-2 rounded text-accent">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3" />
                                </svg>
                            </span>
                            <h2 className="text-3xl font-heading font-bold text-[var(--text-primary)]">Legal Counsel</h2>
                        </div>
                        <p className="text-[var(--text-secondary)] mb-6 leading-relaxed">
                            Advocates require electronic evidence that withstands cross-examination. Simple screenshots are routinely challenged in court as doctored or out of context.
                        </p>
                        <ul className="space-y-3 mb-6">
                            <li className="flex items-start gap-3">
                                <span className="text-accent font-bold mt-0.5">+</span>
                                <span className="text-[var(--text-secondary)]"><strong>Chain of Custody:</strong> Cryptographically chained audit logs from initial capture to PDF export.</span>
                            </li>
                            <li className="flex items-start gap-3">
                                <span className="text-accent font-bold mt-0.5">+</span>
                                <span className="text-[var(--text-secondary)]"><strong>Draft Section 106B(4) Appendix:</strong> Every PDF dossier includes a pre-populated Section 106B(4) electronic evidence certificate template with exact URLs, system particulars, and hashes ready for operator or advocate review and signature.</span>
                            </li>
                        </ul>
                        <Link to="/pricing#inquiry" className="text-accent font-bold hover:underline">Request a Certified Dossier &rarr;</Link>
                    </div>
                    <div className="md:order-1 bg-[var(--bg-secondary)] p-8 rounded-xl border border-[var(--border-color)]">
                        <h3 className="text-lg font-bold mb-4 font-heading">Scenario: Defamation Litigation</h3>
                        <p className="text-base text-[var(--text-secondary)] italic mb-4">
                            "Opposing counsel argues that the plaintiff's social media screenshots were fabricated or edited after the fact."
                        </p>
                        <div className="bg-[var(--bg-color)] p-4 rounded text-xs border border-[var(--border-color)] leading-relaxed">
                            <strong>ChainForensix Solution:</strong><br />
                            Independent verification of the evidence hash against the blockchain transaction record proves the exact payload existed at the recorded UTC timestamp.
                        </div>
                    </div>
                </section>

                <section className="grid grid-cols-1 md:grid-cols-2 gap-8 sm:gap-12 items-center">
                    <div>
                        <div className="flex items-center gap-3 mb-4">
                            <span className="bg-accent/10 p-2 rounded text-accent">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                </svg>
                            </span>
                            <h2 className="text-3xl font-heading font-bold text-[var(--text-primary)]">NGOs, Media &amp; OSINT Teams</h2>
                        </div>
                        <p className="text-[var(--text-secondary)] mb-6 leading-relaxed">
                            Civic-tech organizations, election monitors, and investigative newsrooms track hate speech and coordinated disinformation across multilingual posts and images.
                        </p>
                        <ul className="space-y-3 mb-6">
                            <li className="flex items-start gap-3">
                                <span className="text-accent font-bold mt-0.5">+</span>
                                <span className="text-[var(--text-secondary)]"><strong>NCIC &amp; Multilingual Triage:</strong> Flag hate speech in English, Swahili, and Kenyan political discourse at speed.</span>
                            </li>
                            <li className="flex items-start gap-3">
                                <span className="text-accent font-bold mt-0.5">+</span>
                                <span className="text-[var(--text-secondary)]"><strong>Institutional Deployment:</strong> License ChainForensix for your newsroom, monitoring desk, or civil society program.</span>
                            </li>
                        </ul>
                        <Link to="/pricing#licensing" className="text-accent font-bold hover:underline">Explore Institutional Licensing &rarr;</Link>
                    </div>
                    <div className="bg-[var(--bg-secondary)] p-8 rounded-xl border border-[var(--border-color)]">
                        <h3 className="text-lg font-bold mb-4 font-heading">Scenario: Election Hate Speech Monitoring</h3>
                        <p className="text-base text-[var(--text-secondary)] italic mb-4">
                            "Coordinated accounts are spreading inciting slogans inside graphic posters across X during a sensitive election window."
                        </p>
                        <div className="bg-[var(--bg-color)] p-4 rounded text-xs border border-[var(--border-color)] leading-relaxed">
                            <strong>ChainForensix Solution:</strong><br />
                            Keyword search, Swahili/English OCR extraction, NCIC lexicon flagging, and archived evidence exports ready for regulatory reporting.
                        </div>
                    </div>
                </section>
            </main>
        </div>
    );
};

export default UseCasesPage;
