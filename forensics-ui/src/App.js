import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Link, useLocation, useSearchParams, useNavigate } from 'react-router-dom';
import { startRegistration } from '@simplewebauthn/browser';
import { HelmetProvider } from 'react-helmet-async';
import FetchPage from './FetchPage';
import RetrievePage from './RetrievePage';
import LoginPage from './LoginPage';
import ReportPage from './ReportPage';
import LandingPage from './LandingPage';
import ResetPasswordPage from './ResetPasswordPage';
import MethodologyPage from './MethodologyPage';
import DocumentationPage from './DocumentationPage';
import UseCasesPage from './UseCasesPage';
import PricingPage from './PricingPage';
import ReviewsPage from './ReviewsPage';
import PrivacyPage from './PrivacyPage';
import TermsPage from './TermsPage';
import Footer from './Footer';
import ChatbotWidget from './components/ChatbotWidget';
import { SnowfallOverlay, SantaHatIcon } from './components/FestiveEffects';
import AdminDashboard from './AdminDashboard';
import { API_BASE } from './api';
import './index.css';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('UI ErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#0A192F] text-white p-6">
          <div className="max-w-md w-full bg-[#112240] border border-cyan-500/30 rounded-2xl p-8 text-center">
            <h2 className="text-2xl font-bold text-cyan-400 mb-3">Something went wrong</h2>
            <p className="text-gray-300 text-sm mb-6">
              An unexpected display error occurred. Your session and saved evidence are safe.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-6 py-2.5 bg-cyan-500 text-[#0A192F] font-bold rounded-xl hover:bg-cyan-400 transition"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function ActivatePage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token');

  const [message, setMessage] = useState('Activating your account...');
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    if (!token) {
      setMessage('Invalid activation link -- no token found');
      return;
    }

    const activateAccount = async () => {
      try {
        const response = await fetch(`${API_BASE}/activate?token=${encodeURIComponent(token)}`);

        if (response.ok) {
          setMessage('Account activated successfully! Redirecting to login...');
          setIsSuccess(true);
          setTimeout(() => navigate('/login'), 3000);
        } else {
          const text = await response.text();
          setMessage(text || 'Activation failed. Link may be invalid or expired.');
        }
      } catch (err) {
        setMessage('Network error. Could not connect to server.');
      }
    };

    activateAccount();
  }, [token, navigate]);

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center px-4">
      <div className="bg-white shadow-lg rounded-xl p-8 max-w-md w-full text-center">
        <h2 className="text-2xl font-bold mb-4">Account Activation</h2>
        <p className={`text-lg ${isSuccess ? 'text-green-600' : 'text-gray-700'}`}>
          {message}
        </p>
        {isSuccess && (
          <p className="mt-6 text-gray-600">
            You will be redirected to login in 3 seconds...
          </p>
        )}
      </div>
    </div>
  );
}

function UserProtectedRoute({ children }) {
  const token = localStorage.getItem('token');
  const isAdmin = localStorage.getItem('is_admin') === '1';
  const location = useLocation();

  if (!token) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (isAdmin) {
    return <Navigate to="/admin" replace />;
  }

  return children;
}

function AdminProtectedRoute({ children }) {
  const token = localStorage.getItem('token');
  const isAdmin = localStorage.getItem('is_admin') === '1';
  const location = useLocation();

  if (!token) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!isAdmin) {
    return <Navigate to="/analyze" replace />;
  }

  return children;
}

function ProtectedRoute({ children }) {
  const token = localStorage.getItem('token');
  const location = useLocation();

  if (!token) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}

function MainLayout() {
  const location = useLocation();
  const [isAuthenticated, setIsAuthenticated] = useState(!!localStorage.getItem('token'));
  const [isPwdMode, setIsPwdMode] = useState(localStorage.getItem('pwd') === 'true');
  const [isSnowEnabled, setIsSnowEnabled] = useState(() => localStorage.getItem('festive_snow') !== 'false');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    const path = location.pathname;
    const isTechRoute = ['/login', '/analyze', '/retrieve', '/report', '/activate', '/reset-password', '/admin'].some(r => path.startsWith(r));
    const mode = isTechRoute ? 'tech' : 'consultancy';

    document.body.setAttribute('data-theme-mode', mode);
    setIsMobileMenuOpen(false);
  }, [location]);

  useEffect(() => {
    document.documentElement.setAttribute('data-accessibility', isPwdMode ? 'pwd' : 'none');
    localStorage.setItem('pwd', isPwdMode);
  }, [isPwdMode]);

  const handleLogout = async () => {
    try {
      const token = localStorage.getItem('token');
      await fetch(`${API_BASE}/logout`, {
        method: 'POST',
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
    } catch (e) { /* proceed with client-side cleanup even if server call fails */ }
    localStorage.removeItem('token');
    localStorage.removeItem('user_id');
    localStorage.removeItem('username');
    localStorage.removeItem('is_admin');
    setIsAuthenticated(false);
    window.location.href = '/login';
  };

  const handleEnrollPasskey = async () => {
    try {
      const startRes = await fetch(`${API_BASE}/passkey/register/start`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      if (!startRes.ok) {
        const errData = await startRes.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to start passkey registration');
      }
      const startData = await startRes.json();
      
      const attResp = await startRegistration({ optionsJSON: startData.options });
      
      const finishRes = await fetch(`${API_BASE}/passkey/register/finish`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          challenge_id: startData.challenge_id,
          response: attResp
        })
      });
      
      if (finishRes.ok) {
        alert('Passkey successfully enrolled!');
      } else {
        const errorData = await finishRes.json().catch(() => ({}));
        alert(`Failed to enroll passkey: ${errorData.error || 'Unknown error'}`);
      }
    } catch (err) {
      console.error(err);
      alert(err.message || 'Passkey enrollment failed or was cancelled.');
    }
  };

  const togglePwd = () => setIsPwdMode(prev => !prev);
  const toggleSnow = () => {
    setIsSnowEnabled(prev => {
      const next = !prev;
      localStorage.setItem('festive_snow', String(next));
      return next;
    });
  };

  return (
    <div className="min-h-screen flex flex-col font-sans transition-colors duration-300 overflow-x-hidden">
      <SnowfallOverlay enabled={isSnowEnabled && !isPwdMode} />
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-orange-500 focus:text-white focus:rounded-md">
        Skip to main content
      </a>

      <nav role="navigation" aria-label="Main Navigation" className="bg-[var(--bg-color)]/95 backdrop-blur-md border-b border-[var(--border-color)] px-4 sm:px-6 py-3 sm:py-4 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto flex justify-between items-center gap-3">
          <Link to="/" className="flex items-center gap-2.5 text-xl sm:text-2xl font-bold text-[var(--text-primary)] shrink-0 group" aria-label="ChainForensix Home">
            <div className="relative w-9 h-9 sm:w-10 sm:h-10 shrink-0">
              <SantaHatIcon className="w-7 h-7 sm:w-8 sm:h-8 absolute -top-3.5 -left-2 z-20 pointer-events-none santa-hat-bob drop-shadow-sm" />
              <div className="w-full h-full rounded-full flex items-center justify-center overflow-hidden border border-white/10">
                <img src="/logo.png" alt="" role="presentation" className="w-full h-full object-cover" />
              </div>
            </div>
            <span className="tracking-tight font-heading">ChainForensix</span>
          </Link>

          <div className="hidden lg:flex items-center gap-5">
            <div className="flex items-center gap-2 border-r border-[var(--border-color)] pr-5">
              <button
                type="button"
                onClick={toggleSnow}
                className={`px-2.5 py-1.5 rounded-lg bg-[var(--bg-secondary)] transition-all text-xs font-bold uppercase tracking-wider border ${isSnowEnabled && !isPwdMode ? 'text-sky-500 border-sky-500/30' : 'text-[var(--text-secondary)] border-transparent hover:text-accent'}`}
                title="Toggle Christmas Snowfall"
                aria-pressed={isSnowEnabled && !isPwdMode}
              >
                Snow: {isSnowEnabled && !isPwdMode ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={togglePwd}
                className={`px-2.5 py-1.5 rounded-lg bg-[var(--bg-secondary)] transition-all text-xs font-bold uppercase tracking-widest ${isPwdMode ? 'text-orange-500 border border-orange-500/30' : 'text-[var(--text-primary)] hover:text-accent'}`}
                title="Toggle Accessibility Mode"
                aria-pressed={isPwdMode}
              >
                PWD: {isPwdMode ? 'ON' : 'OFF'}
              </button>
            </div>

            {!isAuthenticated ? (
              <>
                <Link to="/" className="text-[var(--text-secondary)] hover:text-accent font-medium text-sm transition-colors">Home</Link>
                <Link to="/pricing" className="text-[var(--text-secondary)] hover:text-accent font-medium text-sm transition-colors">Pricing &amp; Support</Link>
                <Link to="/methodology" className="text-[var(--text-secondary)] hover:text-accent font-medium text-sm transition-colors">Methodology</Link>
                <Link to="/use-cases" className="text-[var(--text-secondary)] hover:text-accent font-medium text-sm transition-colors">Use Cases</Link>
                <Link to="/reviews" className="text-[var(--text-secondary)] hover:text-accent font-medium text-sm transition-colors">Reviews</Link>
                <Link to="/docs" className="text-[var(--text-secondary)] hover:text-accent font-medium text-sm transition-colors">Docs</Link>
                <Link
                  to="/login"
                  className="bg-accent text-white hover:opacity-90 font-semibold text-xs uppercase tracking-wider px-4 py-2.5 rounded-md transition-all shadow-sm"
                >
                  Start Free
                </Link>
              </>
            ) : (
              <>
                {localStorage.getItem('is_admin') === '1' ? (
                  <Link to="/admin" className="text-cyan-400 hover:text-cyan-300 font-bold text-sm transition-colors border border-cyan-500/30 px-3 py-1 rounded-lg bg-cyan-500/10">Admin Dashboard</Link>
                ) : (
                  <>
                    <Link to="/analyze" className="text-[var(--text-secondary)] hover:text-accent font-medium text-sm transition-colors">Analysis</Link>
                    <Link to="/retrieve" className="text-[var(--text-secondary)] hover:text-accent font-medium text-sm transition-colors">Evidence</Link>
                    <Link to="/report" className="text-[var(--text-secondary)] hover:text-accent font-medium text-sm transition-colors">Reports</Link>
                    <Link to="/pricing" className="text-[var(--text-secondary)] hover:text-accent font-medium text-sm transition-colors">Support</Link>
                  </>
                )}
                <button
                  type="button"
                  onClick={handleEnrollPasskey}
                  className="text-emerald-400 hover:text-emerald-600 font-medium text-sm transition-colors ml-2"
                  aria-label="Enroll Passkey"
                >
                  Enroll Passkey
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="text-red-400 hover:text-red-600 font-medium text-sm transition-colors ml-2"
                  aria-label="Logout"
                >
                  Logout
                </button>
              </>
            )}
          </div>

          <div className="flex lg:hidden items-center gap-2">
            <button
              type="button"
              onClick={toggleSnow}
              className={`px-2 py-1.5 rounded-md bg-[var(--bg-secondary)] border text-[11px] font-bold uppercase tracking-wider ${isSnowEnabled && !isPwdMode ? 'text-sky-500 border-sky-500/40' : 'text-[var(--text-secondary)] border-[var(--border-color)]'}`}
              title="Toggle Christmas Snowfall"
              aria-pressed={isSnowEnabled && !isPwdMode}
            >
              Snow
            </button>
            <button
              type="button"
              onClick={togglePwd}
              className={`px-2 py-1.5 rounded-md bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[11px] font-bold uppercase tracking-wider ${isPwdMode ? 'text-orange-500 border-orange-500/40' : 'text-[var(--text-primary)]'}`}
              title="Toggle Accessibility Mode"
              aria-pressed={isPwdMode}
            >
              PWD
            </button>
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(prev => !prev)}
              className="p-2 rounded-md border border-[var(--border-color)] bg-[var(--bg-secondary)] text-[var(--text-primary)]"
              aria-label="Toggle navigation menu"
              aria-expanded={isMobileMenuOpen}
            >
              {isMobileMenuOpen ? (
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {isMobileMenuOpen && (
          <div className="lg:hidden mt-3 pt-3 border-t border-[var(--border-color)] flex flex-col gap-2">
            {!isAuthenticated ? (
              <>
                <Link to="/" className="px-3 py-2.5 rounded-md text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] font-medium text-base">Home</Link>
                <Link to="/pricing" className="px-3 py-2.5 rounded-md text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] font-medium text-base">Pricing &amp; Support</Link>
                <Link to="/methodology" className="px-3 py-2.5 rounded-md text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] font-medium text-base">Methodology</Link>
                <Link to="/use-cases" className="px-3 py-2.5 rounded-md text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] font-medium text-base">Use Cases</Link>
                <Link to="/reviews" className="px-3 py-2.5 rounded-md text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] font-medium text-base">Reviews</Link>
                <Link to="/docs" className="px-3 py-2.5 rounded-md text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] font-medium text-base">Docs</Link>
                <Link
                  to="/login"
                  className="mt-2 w-full text-center bg-accent text-white font-bold text-sm uppercase tracking-wider px-4 py-3 rounded-md shadow-sm"
                >
                  Start Free Analysis
                </Link>
              </>
            ) : (
              <>
                {localStorage.getItem('is_admin') === '1' ? (
                  <Link to="/admin" className="px-3 py-2.5 rounded-md text-cyan-400 font-bold text-base">Admin Dashboard</Link>
                ) : (
                  <>
                    <Link to="/analyze" className="px-3 py-2.5 rounded-md text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] font-medium text-base">Analysis</Link>
                    <Link to="/retrieve" className="px-3 py-2.5 rounded-md text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] font-medium text-base">Evidence</Link>
                    <Link to="/report" className="px-3 py-2.5 rounded-md text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] font-medium text-base">Reports</Link>
                    <Link to="/pricing" className="px-3 py-2.5 rounded-md text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] font-medium text-base">Support &amp; Mainnet</Link>
                  </>
                )}
                <button
                  type="button"
                  onClick={handleEnrollPasskey}
                  className="text-left px-3 py-2.5 rounded-md text-emerald-400 font-medium text-base"
                >
                  Enroll Passkey
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="text-left px-3 py-2.5 rounded-md text-red-400 font-medium text-base"
                >
                  Logout
                </button>
              </>
            )}
          </div>
        )}
      </nav>

      <main id="main-content" role="main" className="flex-1 flex flex-col">
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/reviews" element={<ReviewsPage />} />
          <Route path="/methodology" element={<MethodologyPage />} />
          <Route path="/docs" element={<DocumentationPage />} />
          <Route path="/use-cases" element={<UseCasesPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/login" element={<LoginPage setIsAuthenticated={setIsAuthenticated} />} />
          <Route path="/activate" element={<ActivatePage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route
            path="/analyze"
            element={
              <UserProtectedRoute>
                <div className="flex items-center justify-center p-3 sm:p-6 w-full h-full flex-1">
                  <div className="w-full max-w-4xl">
                    <FetchPage />
                  </div>
                </div>
              </UserProtectedRoute>
            }
          />
          <Route
            path="/retrieve"
            element={
              <UserProtectedRoute>
                <div className="flex items-center justify-center p-3 sm:p-6 w-full h-full flex-1">
                  <div className="w-full max-w-4xl">
                    <RetrievePage />
                  </div>
                </div>
              </UserProtectedRoute>
            }
          />
          <Route
            path="/report"
            element={
              <UserProtectedRoute>
                <div className="flex items-center justify-center p-3 sm:p-6 w-full h-full flex-1">
                  <div className="w-full max-w-4xl">
                    <ReportPage />
                  </div>
                </div>
              </UserProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <AdminProtectedRoute>
                <div className="flex items-center justify-center p-3 sm:p-6 w-full h-full flex-1">
                  <div className="w-full">
                    <AdminDashboard />
                  </div>
                </div>
              </AdminProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer />
      <ChatbotWidget />
    </div>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <HelmetProvider>
        <Router>
          <MainLayout />
        </Router>
      </HelmetProvider>
    </ErrorBoundary>
  );
}

export default App;
