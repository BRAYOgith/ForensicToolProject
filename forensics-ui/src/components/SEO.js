import React from 'react';
import { Helmet } from 'react-helmet-async';

const SEO = ({ title, description, keywords, canonical, type = 'website', image, schema }) => {
    const siteUrl = 'https://chainforensix.com';
    const siteTitle = 'ChainForensix | Forensic X Post Evidence & AI Defamation Audit';
    const currentTitle = title ? `${title} | ChainForensix` : siteTitle;
    const currentDescription = description || 'Capture, analyze, and preserve X (Twitter) posts as court-ready digital evidence with Afro-XLMR defamation detection, English and Swahili OCR, and blockchain proof.';
    const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';
    const currentUrl = canonical || `${siteUrl}${pathname === '/' ? '/' : pathname}`;
    const currentImage = image || `${siteUrl}/logo512.png`;

    return (
        <Helmet>
            <title>{currentTitle}</title>
            <meta name="description" content={currentDescription} />
            {keywords && <meta name="keywords" content={keywords} />}
            <link rel="canonical" href={currentUrl} />

            <meta property="og:type" content={type} />
            <meta property="og:site_name" content="ChainForensix" />
            <meta property="og:url" content={currentUrl} />
            <meta property="og:title" content={currentTitle} />
            <meta property="og:description" content={currentDescription} />
            <meta property="og:image" content={currentImage} />

            <meta name="twitter:card" content="summary_large_image" />
            <meta name="twitter:creator" content="@BRAYO_44" />
            <meta name="twitter:title" content={currentTitle} />
            <meta name="twitter:description" content={currentDescription} />
            <meta name="twitter:image" content={currentImage} />

            {schema && (
                <script type="application/ld+json">
                    {JSON.stringify(schema)}
                </script>
            )}
        </Helmet>
    );
};

export default SEO;
