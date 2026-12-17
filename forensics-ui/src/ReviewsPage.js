import React, { useState, useCallback } from 'react';
import SEO from './components/SEO';
import ReviewsSection from './components/ReviewsSection';

const ReviewsPage = () => {
    const [reviewPayload, setReviewPayload] = useState({ reviews: [], total_count: 0, average_rating: 0 });

    const handleLoaded = useCallback((payload) => {
        setReviewPayload(payload);
    }, []);

    const baseGraph = [
        {
            '@type': 'BreadcrumbList',
            itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://chainforensix.com/' },
                { '@type': 'ListItem', position: 2, name: 'User Reviews', item: 'https://chainforensix.com/reviews' }
            ]
        }
    ];

    if (reviewPayload.total_count > 0) {
        baseGraph.push({
            '@type': 'SoftwareApplication',
            '@id': 'https://chainforensix.com/#software',
            name: 'ChainForensix',
            applicationCategory: 'SecurityApplication',
            operatingSystem: 'Web',
            url: 'https://chainforensix.com/',
            aggregateRating: {
                '@type': 'AggregateRating',
                ratingValue: String(reviewPayload.average_rating),
                reviewCount: String(reviewPayload.total_count),
                bestRating: '5',
                worstRating: '1'
            },
            review: reviewPayload.reviews.slice(0, 10).map((item) => ({
                '@type': 'Review',
                author: {
                    '@type': 'Person',
                    name: item.name
                },
                datePublished: item.created_at,
                reviewBody: item.comment,
                reviewRating: {
                    '@type': 'Rating',
                    ratingValue: String(item.rating),
                    bestRating: '5',
                    worstRating: '1'
                }
            }))
        });
    }

    const schema = {
        '@context': 'https://schema.org',
        '@graph': baseGraph
    };

    return (
        <div className="min-h-screen bg-[var(--bg-color)] text-[var(--text-primary)] font-sans transition-colors duration-300 overflow-x-hidden">
            <SEO
                title="User Reviews & Testimonials"
                description="Read verified user reviews of ChainForensix from advocates, investigators, researchers, and individuals preserving X (Twitter) posts as legal evidence, or leave your own review."
                keywords="ChainForensix reviews, ChainForensix testimonials, is ChainForensix legit, X post evidence tool reviews, digital forensics Kenya reviews"
                canonical="https://chainforensix.com/reviews"
                schema={schema}
            />

            <header className="bg-[var(--bg-secondary)] py-12 sm:py-16 px-4 sm:px-6 border-b border-[var(--border-color)]">
                <div className="max-w-4xl mx-auto text-center">
                    <span className="text-accent font-bold tracking-widest uppercase text-xs mb-3 block">
                        Public Transparency
                    </span>
                    <h1 className="text-3xl sm:text-4xl md:text-5xl font-heading font-bold mb-4 sm:mb-6 text-[var(--text-primary)] leading-tight">
                        ChainForensix User Reviews
                    </h1>
                    <p className="text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed max-w-2xl mx-auto">
                        Real experiences from people and legal teams using ChainForensix to preserve X (Twitter) posts as court-ready digital evidence.
                    </p>
                </div>
            </header>

            <main>
                <ReviewsSection onReviewsLoaded={handleLoaded} />
            </main>
        </div>
    );
};

export default ReviewsPage;
