import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { API_BASE } from '../api';

const StarIcon = ({ filled, className = 'w-5 h-5' }) => (
    <svg
        className={className}
        viewBox="0 0 24 24"
        fill={filled ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.8"
        aria-hidden="true"
    >
        <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z"
        />
    </svg>
);

const formatReviewDate = (iso) => {
    try {
        return new Date(iso).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    } catch {
        return '';
    }
};

const ReviewsSection = ({ compact = false, onReviewsLoaded }) => {
    const [reviews, setReviews] = useState([]);
    const [stats, setStats] = useState({ total_count: 0, average_rating: 0 });
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');

    const [rating, setRating] = useState(5);
    const [hoverRating, setHoverRating] = useState(0);
    const [name, setName] = useState('');
    const [role, setRole] = useState('');
    const [email, setEmail] = useState('');
    const [comment, setComment] = useState('');
    const [website, setWebsite] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [status, setStatus] = useState({ type: '', text: '' });

    const fetchReviews = useCallback(async () => {
        setLoading(true);
        setLoadError('');
        try {
            const res = await fetch(`${API_BASE}/reviews`);
            if (!res.ok) {
                throw new Error('Could not load reviews right now.');
            }
            const data = await res.json();
            const list = Array.isArray(data.reviews) ? data.reviews : [];
            const nextStats = {
                total_count: Number(data.total_count || list.length),
                average_rating: Number(data.average_rating || 0)
            };
            setReviews(list);
            setStats(nextStats);
            if (onReviewsLoaded) {
                onReviewsLoaded({ reviews: list, ...nextStats });
            }
        } catch (err) {
            setLoadError('Reviews are temporarily unavailable while the server wakes up.');
        } finally {
            setLoading(false);
        }
    }, [onReviewsLoaded]);

    useEffect(() => {
        fetchReviews();
    }, [fetchReviews]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setStatus({ type: '', text: '' });

        if (name.trim().length < 2) {
            setStatus({ type: 'error', text: 'Please enter your name (at least 2 characters).' });
            return;
        }
        if (comment.trim().length < 10) {
            setStatus({ type: 'error', text: 'Please share a bit more detail (at least 10 characters).' });
            return;
        }

        setSubmitting(true);
        try {
            const token = localStorage.getItem('token');
            const headers = { 'Content-Type': 'application/json' };
            if (token) {
                headers.Authorization = `Bearer ${token}`;
            }

            const res = await fetch(`${API_BASE}/reviews`, {
                method: 'POST',
                headers,
                credentials: 'include',
                body: JSON.stringify({
                    name: name.trim(),
                    role: role.trim(),
                    email: email.trim(),
                    rating,
                    comment: comment.trim(),
                    website
                })
            });
            const data = await res.json();

            if (!res.ok) {
                setStatus({ type: 'error', text: data.error || 'Could not submit your review. Please try again.' });
                return;
            }

            if (data.review) {
                setReviews((prev) => {
                    const updated = [data.review, ...prev];
                    const total = updated.length;
                    const avg = Number((updated.reduce((sum, item) => sum + Number(item.rating || 0), 0) / total).toFixed(2));
                    setStats({ total_count: total, average_rating: avg });
                    if (onReviewsLoaded) {
                        onReviewsLoaded({ reviews: updated, total_count: total, average_rating: avg });
                    }
                    return updated;
                });
            }

            setName('');
            setRole('');
            setEmail('');
            setComment('');
            setRating(5);
            setStatus({
                type: 'success',
                text: data.message || 'Thank you. Your review is now live and has been sent to the ChainForensix team.'
            });
        } catch (err) {
            setStatus({
                type: 'error',
                text: 'Server is waking up or unreachable. Please retry in a few seconds.'
            });
        } finally {
            setSubmitting(false);
        }
    };

    const visibleReviews = compact ? reviews.slice(0, 6) : reviews;
    const activeStar = hoverRating || rating;

    return (
        <section id="reviews" className="py-14 sm:py-20 px-4 sm:px-6 bg-white border-b border-[var(--border-color)]">
            <div className="max-w-7xl mx-auto">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10 sm:mb-12">
                    <div>
                        <span className="text-accent font-bold tracking-widest uppercase text-xs mb-2 block">
                            Verified Community Feedback
                        </span>
                        <h2 className="text-2xl sm:text-4xl font-heading font-bold text-[var(--text-primary)]">
                            User Reviews &amp; Testimonials
                        </h2>
                        <p className="text-sm sm:text-base text-[var(--text-secondary)] mt-2 max-w-2xl">
                            Read real feedback from investigators, advocates, researchers, and individuals who have used ChainForensix, or publish your own review below.
                        </p>
                    </div>

                    {stats.total_count > 0 && (
                        <div className="bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl px-5 py-4 flex items-center gap-4 shrink-0">
                            <div className="text-3xl font-black text-[var(--text-primary)]">
                                {stats.average_rating.toFixed(1)}
                            </div>
                            <div>
                                <div className="flex items-center gap-0.5 text-amber-500">
                                    {[1, 2, 3, 4, 5].map((star) => (
                                        <StarIcon
                                            key={star}
                                            filled={star <= Math.round(stats.average_rating)}
                                            className="w-4 h-4"
                                        />
                                    ))}
                                </div>
                                <div className="text-xs text-[var(--text-secondary)] mt-1 font-medium">
                                    Based on {stats.total_count} {stats.total_count === 1 ? 'review' : 'reviews'}
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
                    <div className="lg:col-span-5 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-2xl p-5 sm:p-7">
                        <h3 className="text-xl font-heading font-bold text-[var(--text-primary)] mb-1">
                            Leave a Review
                        </h3>
                        <p className="text-xs sm:text-sm text-[var(--text-secondary)] mb-5">
                            Your review is published directly on ChainForensix and emailed to our team. Your email address is optional and never displayed publicly.
                        </p>

                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div>
                                <span className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
                                    Your Rating *
                                </span>
                                <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Star rating">
                                    {[1, 2, 3, 4, 5].map((star) => (
                                        <button
                                            key={star}
                                            type="button"
                                            onClick={() => setRating(star)}
                                            onMouseEnter={() => setHoverRating(star)}
                                            onMouseLeave={() => setHoverRating(0)}
                                            aria-label={`${star} out of 5 stars`}
                                            aria-pressed={rating === star}
                                            className={`p-1 rounded transition-transform hover:scale-110 cursor-pointer ${star <= activeStar ? 'text-amber-500' : 'text-gray-300'}`}
                                        >
                                            <StarIcon filled={star <= activeStar} className="w-7 h-7" />
                                        </button>
                                    ))}
                                    <span className="ml-2 text-xs font-bold text-[var(--text-primary)]">
                                        {activeStar} / 5
                                    </span>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label htmlFor="review-name" className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
                                        Your Name *
                                    </label>
                                    <input
                                        id="review-name"
                                        type="text"
                                        required
                                        maxLength={80}
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        placeholder="e.g., Wanjiku M."
                                        className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--border-color)] bg-white text-sm text-[var(--text-primary)] focus:outline-none focus:border-accent"
                                    />
                                </div>
                                <div>
                                    <label htmlFor="review-role" className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
                                        Role / Organization
                                    </label>
                                    <input
                                        id="review-role"
                                        type="text"
                                        maxLength={80}
                                        value={role}
                                        onChange={(e) => setRole(e.target.value)}
                                        placeholder="e.g., Advocate, Researcher"
                                        className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--border-color)] bg-white text-sm text-[var(--text-primary)] focus:outline-none focus:border-accent"
                                    />
                                </div>
                            </div>

                            <div>
                                <label htmlFor="review-email" className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
                                    Email (Optional, kept private)
                                </label>
                                <input
                                    id="review-email"
                                    type="email"
                                    maxLength={120}
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="you@example.com"
                                    className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--border-color)] bg-white text-sm text-[var(--text-primary)] focus:outline-none focus:border-accent"
                                />
                            </div>

                            <div style={{ position: 'absolute', left: '-9999px' }} aria-hidden="true">
                                <label htmlFor="review-website">Website</label>
                                <input
                                    id="review-website"
                                    type="text"
                                    tabIndex={-1}
                                    autoComplete="off"
                                    value={website}
                                    onChange={(e) => setWebsite(e.target.value)}
                                />
                            </div>

                            <div>
                                <div className="flex justify-between items-center mb-1.5">
                                    <label htmlFor="review-comment" className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                                        Your Review *
                                    </label>
                                    <span className="text-[11px] text-[var(--text-secondary)]">
                                        {comment.length} / 1000
                                    </span>
                                </div>
                                <textarea
                                    id="review-comment"
                                    rows="4"
                                    required
                                    minLength={10}
                                    maxLength={1000}
                                    value={comment}
                                    onChange={(e) => setComment(e.target.value)}
                                    placeholder="Share how you used ChainForensix (e.g., preserving an X post, OCR extraction, PDF dossier quality, or support experience)..."
                                    className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--border-color)] bg-white text-sm text-[var(--text-primary)] focus:outline-none focus:border-accent"
                                />
                            </div>

                            {status.text && (
                                <div
                                    role="alert"
                                    className={`p-3.5 rounded-lg text-xs sm:text-sm font-medium ${
                                        status.type === 'success'
                                            ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                                            : 'bg-red-50 text-red-900 border border-red-200'
                                    }`}
                                >
                                    {status.text}
                                </div>
                            )}

                            <button
                                type="submit"
                                disabled={submitting}
                                className="btn-primary w-full text-sm cursor-pointer disabled:opacity-60"
                            >
                                {submitting ? 'Publishing Review...' : 'Publish Review'}
                            </button>
                        </form>
                    </div>

                    <div className="lg:col-span-7">
                        {loading ? (
                            <div className="p-8 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-secondary)] text-center text-sm text-[var(--text-secondary)]">
                                Loading published reviews...
                            </div>
                        ) : loadError ? (
                            <div className="p-8 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-secondary)] text-center space-y-3">
                                <p className="text-sm text-[var(--text-secondary)]">{loadError}</p>
                                <button
                                    type="button"
                                    onClick={fetchReviews}
                                    className="px-4 py-2 rounded-md border border-[var(--border-color)] bg-white text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] hover:border-accent hover:text-accent cursor-pointer"
                                >
                                    Retry
                                </button>
                            </div>
                        ) : visibleReviews.length === 0 ? (
                            <div className="p-8 sm:p-10 rounded-2xl border border-dashed border-[var(--border-color)] bg-[var(--bg-secondary)] text-center">
                                <h3 className="text-lg font-heading font-bold text-[var(--text-primary)] mb-2">
                                    No Reviews Published Yet
                                </h3>
                                <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
                                    Have you tested the ChainForensix sandbox or ordered a forensic dossier? Be the first to share an honest review using the form on the left.
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    {visibleReviews.map((item) => (
                                        <article
                                            key={item.id}
                                            className="p-5 rounded-xl bg-white border border-[var(--border-color)] shadow-sm flex flex-col justify-between"
                                        >
                                            <div>
                                                <div className="flex items-center justify-between gap-2 mb-3">
                                                    <div className="flex items-center gap-0.5 text-amber-500" aria-label={`Rated ${item.rating} out of 5`}>
                                                        {[1, 2, 3, 4, 5].map((star) => (
                                                            <StarIcon key={star} filled={star <= item.rating} className="w-4 h-4" />
                                                        ))}
                                                    </div>
                                                    {item.verified_user && (
                                                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold uppercase tracking-wider">
                                                            Verified User
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-sm text-[var(--text-secondary)] leading-relaxed mb-4 whitespace-pre-line break-words">
                                                    "{item.comment}"
                                                </p>
                                            </div>
                                            <div className="pt-3 border-t border-[var(--border-color)] flex items-baseline justify-between gap-2">
                                                <div>
                                                    <div className="text-sm font-bold text-[var(--text-primary)]">{item.name}</div>
                                                    {item.role && (
                                                        <div className="text-xs text-[var(--text-secondary)]">{item.role}</div>
                                                    )}
                                                </div>
                                                <span className="text-[11px] text-[var(--text-secondary)] shrink-0">
                                                    {formatReviewDate(item.created_at)}
                                                </span>
                                            </div>
                                        </article>
                                    ))}
                                </div>

                                {compact && reviews.length > 6 && (
                                    <div className="pt-2 text-right">
                                        <Link to="/reviews" className="text-xs sm:text-sm font-bold text-accent hover:underline uppercase tracking-wider">
                                            View All {reviews.length} Reviews &rarr;
                                        </Link>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </section>
    );
};

export default ReviewsSection;
