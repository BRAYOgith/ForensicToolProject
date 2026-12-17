const fs = require('fs');
const path = require('path');

const buildDir = path.join(__dirname, '..', 'build');
const templatePath = path.join(buildDir, 'index.html');

if (!fs.existsSync(templatePath)) {
  console.error('Missing build/index.html');
  process.exit(1);
}

const templateHtml = fs.readFileSync(templatePath, 'utf8');

const escapeHtml = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const routes = [
  {
    route: 'pricing',
    title: 'Pricing, M-Pesa Support, Mainnet Dossiers & Licensing | ChainForensix',
    description:
      'Use the free ChainForensix sandbox on Ethereum Sepolia, pay via Safaricom M-Pesa or Paystack for Certified Case Dossiers (KES 2,500), or request institutional licensing.',
    canonical: 'https://chainforensix.com/pricing',
    schema: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://chainforensix.com/' },
            { '@type': 'ListItem', position: 2, name: 'Pricing and Support', item: 'https://chainforensix.com/pricing' }
          ]
        },
        {
          '@type': 'OfferCatalog',
          name: 'ChainForensix Plans and Dossiers',
          itemListElement: [
            {
              '@type': 'Offer',
              name: 'Community Sandbox',
              price: '0',
              priceCurrency: 'USD',
              description: 'Free X post capture, Afro-XLMR classification, English and Swahili EasyOCR, and Ethereum Sepolia testnet anchoring.'
            },
            {
              '@type': 'Offer',
              name: 'Certified Case Dossier',
              price: '2500',
              priceCurrency: 'KES',
              description: 'Client-funded Polygon or Base mainnet anchoring, court-ready PDF dossier, and raw JSON evidence package.'
            }
          ]
        }
      ]
    },
    heading: 'ChainForensix Pricing, Mainnet Dossiers & Support',
    lead: 'Start free in the Community Sandbox on Ethereum Sepolia, order a Certified Case Dossier (KES 2,500) via M-Pesa or Paystack, or request institutional licensing.',
    sections: [
      {
        heading: 'Official Payment Verification',
        body: 'ChainForensix processes payments exclusively at https://chainforensix.com via Safaricom M-Pesa or Paystack, or via formal invoice from contact@chainforensix.com. ChainForensix is strictly a social media evidence preservation tool for X posts and never charges fees to trace or recover stolen cryptocurrency.'
      },
      {
        heading: 'Available Tiers',
        body: 'Community Sandbox (Free on Sepolia testnet), Certified Case Dossier (KES 2,500 per mainnet dossier; Done-For-You litigation capture from KES 15,000), and Custom Institutional Licensing or White-Label deployment for law firms, NGOs, and media houses.'
      }
    ]
  },
  {
    route: 'methodology',
    title: 'Forensic Methodology | ChainForensix',
    description:
      'A deterministic three-stage forensic workflow to capture X (Twitter) posts, classify defamation and hate speech with Afro-XLMR and English/Swahili OCR, and anchor SHA-256 hashes on-chain.',
    canonical: 'https://chainforensix.com/methodology',
    schema: {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://chainforensix.com/' },
        { '@type': 'ListItem', position: 2, name: 'Methodology', item: 'https://chainforensix.com/methodology' }
      ]
    },
    heading: 'ChainForensix Forensic Methodology',
    lead: 'A deterministic three-stage workflow to Capture, Analyze, and Preserve volatile X (Twitter) posts with verifiable chain of custody.',
    sections: [
      {
        heading: '01. Structured X Post Capture',
        body: 'Queries the X v2 API via pasted post URL, numeric Post ID, or keyword query to preserve complete text payloads, UTC timestamps, author identifiers, media URLs, and AES-encrypted records at rest.'
      },
      {
        heading: '02. AI-Powered Legal Triage & Swahili/English OCR',
        body: 'EasyOCR extracts text embedded in attached screenshots and memes in English and Swahili, and a fine-tuned Afro-XLMR transformer trained on 48,000 Kenyan X posts with NCIC Act 2008 lexicon alignment classifies Safe, Defamatory, and Hate Speech risk.'
      },
      {
        heading: '03. Cryptographic Preservation & Audit Trail',
        body: 'Generates a SHA-256 cryptographic hash of captured evidence, logs every investigator action in a hash-chained audit trail, and anchors proof-of-existence via Solidity smart contracts on Sepolia testnet or client-funded Polygon/Base mainnet.'
      }
    ]
  },
  {
    route: 'use-cases',
    title: 'Use Cases & Applications | ChainForensix',
    description:
      'Explore how ChainForensix helps victims of online abuse, legal counsel, NGOs, media desks, and OSINT investigators preserve verifiable social media evidence.',
    canonical: 'https://chainforensix.com/use-cases',
    schema: {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://chainforensix.com/' },
        { '@type': 'ListItem', position: 2, name: 'Use Cases', item: 'https://chainforensix.com/use-cases' }
      ]
    },
    heading: 'ChainForensix Use Cases & Applications',
    lead: 'Practical social media forensic workflows for victims of online abuse, legal counsel, human rights NGOs, media houses, and OSINT investigators.',
    sections: [
      {
        heading: 'Justice Seekers & Online Defamation Victims',
        body: 'Preserve defamatory X posts and edited image flyers before perpetrators delete posts or lock accounts, with English and Swahili OCR and timestamped PDF dossiers.'
      },
      {
        heading: 'Legal Counsel & Litigation Support',
        body: 'Replace contested browser screenshots with SHA-256 hash-chained audit trails and independently verifiable blockchain proof-of-existence records.'
      },
      {
        heading: 'NGOs, Media Desks & Election Monitors',
        body: 'Track coordinated harassment and hate speech across English, Swahili, and Kenyan political discourse using NCIC Act 2008 lexicon alignment and institutional deployment options.'
      }
    ]
  },
  {
    route: 'docs',
    title: 'Documentation & Technical Specs | ChainForensix',
    description:
      'Technical documentation, official trust verification, and FAQs for digital investigators, legal professionals, and institutional partners using ChainForensix.',
    canonical: 'https://chainforensix.com/docs',
    schema: {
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
                text: 'No. ChainForensix (chainforensix.com) is an independent social media digital forensics platform built in Nairobi, Kenya for preserving X (Twitter) posts as verifiable legal evidence. It does not trace or recover stolen cryptocurrency and never contacts individuals on Telegram or WhatsApp offering fund recovery.'
              }
            },
            {
              '@type': 'Question',
              name: 'How do I verify official ChainForensix domains and emails?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'ChainForensix operates exclusively at https://chainforensix.com with official email addresses info@chainforensix.com, support@chainforensix.com, and contact@chainforensix.com, and public source code at https://github.com/BRAYOgith/ForensicToolProject.'
              }
            }
          ]
        }
      ]
    },
    heading: 'ChainForensix Documentation & Technical Specifications',
    lead: 'Technical reference, academic citation guidance, and trust verification for investigators, advocates, and institutional teams.',
    sections: [
      {
        heading: 'Trust & Entity Disambiguation FAQ',
        body: 'ChainForensix (https://chainforensix.com) is not a cryptocurrency recovery service. It is an X (Twitter) evidence preservation tool created by Brian Njoki in Nairobi, Kenya. Official emails are info@chainforensix.com, support@chainforensix.com, and contact@chainforensix.com.'
      },
      {
        heading: 'Technical Stack & Specifications',
        body: 'X (Twitter) v2 API, Afro-XLMR 3-class model trained on 48,000 Kenyan tweets with NCIC Act 2008 lexicon, EasyOCR (English and Swahili), SHA-256 evidence hashing and hash-chained audit logs, AES encryption at rest, Solidity 0.8.x EVM smart contracts, Python Flask backend, and React 18 frontend.'
      }
    ]
  },
  {
    route: 'privacy',
    title: 'Privacy Policy | ChainForensix',
    description:
      'ChainForensix Privacy Policy detailing data collection, AES encryption at rest, Kenya Data Protection Act 2019 alignment, and official privacy contact channels.',
    canonical: 'https://chainforensix.com/privacy',
    schema: {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://chainforensix.com/' },
        { '@type': 'ListItem', position: 2, name: 'Privacy Policy', item: 'https://chainforensix.com/privacy' }
      ]
    },
    heading: 'ChainForensix Privacy Policy',
    lead: 'Operated by Brian Njoki in Nairobi, Kenya in alignment with the Kenya Data Protection Act, 2019.',
    sections: [
      {
        heading: 'Data Protection & Security',
        body: 'ChainForensix encrypts sensitive evidence fields at rest with AES, writes only cryptographic hashes on-chain (no plaintext personal identifiers), and handles privacy or deletion requests via support@chainforensix.com and contact@chainforensix.com.'
      }
    ]
  },
  {
    route: 'terms',
    title: 'Terms of Service | ChainForensix',
    description:
      'ChainForensix Terms of Service, authorized forensic scope, anti-impersonation notice, payment and refund terms, and legal disclaimers.',
    canonical: 'https://chainforensix.com/terms',
    schema: {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://chainforensix.com/' },
        { '@type': 'ListItem', position: 2, name: 'Terms of Service', item: 'https://chainforensix.com/terms' }
      ]
    },
    heading: 'ChainForensix Terms of Service',
    lead: 'Authorized social media forensic scope, anti-impersonation policy, payment and refund rules, and evidentiary disclaimers.',
    sections: [
      {
        heading: 'Scope & Anti-Impersonation Policy',
        body: 'ChainForensix (https://chainforensix.com) is strictly a social media digital evidence tool for X posts and does not offer cryptocurrency recovery services. Official support and refund inquiries are handled through support@chainforensix.com, info@chainforensix.com, and contact@chainforensix.com.'
      }
    ]
  }
];

const buildStaticSurface = (page) => {
  const sectionsHtml = page.sections
    .map(
      (section) =>
        `<section style="margin-bottom:28px"><h2 style="color:#0a192f;font-size:1.45rem;border-left:5px solid #2563eb;padding-left:12px;margin-bottom:10px">${escapeHtml(section.heading)}</h2><p style="margin:0;color:#333">${escapeHtml(section.body)}</p></section>`
    )
    .join('');

  return `<div id="static-knowledge-surface" style="font-family:sans-serif;padding:40px;max-width:900px;margin:0 auto;line-height:1.6;color:#1a1a1a;background:#fff"><header style="margin-bottom:36px;border-bottom:4px solid #0a192f;padding-bottom:20px"><h1 style="color:#0a192f;font-size:2.2rem;margin-bottom:10px;font-weight:800">${escapeHtml(page.heading)}</h1><p style="font-size:1.15rem;color:#444;font-weight:500">${escapeHtml(page.lead)}</p><nav style="margin-top:16px"><a href="/" style="color:#2563eb;font-weight:700;text-decoration:none;margin-right:18px">Home</a><a href="/pricing" style="color:#2563eb;font-weight:700;text-decoration:none;margin-right:18px">Pricing &amp; Support</a><a href="/methodology" style="color:#2563eb;font-weight:700;text-decoration:none;margin-right:18px">Methodology</a><a href="/use-cases" style="color:#2563eb;font-weight:700;text-decoration:none;margin-right:18px">Use Cases</a><a href="/docs" style="color:#2563eb;font-weight:700;text-decoration:none">Documentation</a></nav></header><main>${sectionsHtml}</main><footer style="margin-top:44px;padding-top:20px;border-top:1px solid #eee;font-size:.9rem;color:#555"><p>&copy; 2026 ChainForensix by Brian Njoki (Nairobi, Kenya). Official contacts: info@chainforensix.com | support@chainforensix.com | contact@chainforensix.com</p></footer></div>`;
};

for (const page of routes) {
  let html = templateHtml;
  const escapedTitle = escapeHtml(page.title);
  const escapedDesc = escapeHtml(page.description);
  const escapedUrl = escapeHtml(page.canonical);

  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapedTitle}</title>`);
  html = html.replace(
    /<meta name="description" content="[^"]*"\s*\/?>/,
    `<meta name="description" content="${escapedDesc}"/>`
  );
  html = html.replace(
    /<link rel="canonical" href="[^"]*"\s*\/?>/,
    `<link rel="canonical" href="${escapedUrl}"/>`
  );
  html = html.replace(
    /<meta property="og:url" content="[^"]*"\s*\/?>/,
    `<meta property="og:url" content="${escapedUrl}"/>`
  );
  html = html.replace(
    /<meta property="og:title" content="[^"]*"\s*\/?>/,
    `<meta property="og:title" content="${escapedTitle}"/>`
  );
  html = html.replace(
    /<meta property="og:description" content="[^"]*"\s*\/?>/,
    `<meta property="og:description" content="${escapedDesc}"/>`
  );
  html = html.replace(
    /<meta name="twitter:title" content="[^"]*"\s*\/?>/,
    `<meta name="twitter:title" content="${escapedTitle}"/>`
  );
  html = html.replace(
    /<meta name="twitter:description" content="[^"]*"\s*\/?>/,
    `<meta name="twitter:description" content="${escapedDesc}"/>`
  );
  html = html.replace(
    /<script type="application\/ld\+json">[\s\S]*?<\/script>/,
    `<script type="application/ld+json">${JSON.stringify(page.schema)}</script>`
  );
  html = html.replace(
    /<div id="root">[\s\S]*?<\/div><\/body>/,
    `<div id="root">${buildStaticSurface(page)}</div></body>`
  );

  const outDir = path.join(buildDir, page.route);
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8');
}

console.log(`Prerendered ${routes.length} static routes in build/`);
