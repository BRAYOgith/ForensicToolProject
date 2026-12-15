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
import PrivacyPage from './PrivacyPage';
import TermsPage from './TermsPage';
import Footer from './Footer';
import ChatbotWidget from './components/ChatbotWidget';
import AdminDashboard from './AdminDashboard';
import './index.css';

const API_BASE = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
  ? 'http://localhost:5000'
  : 'https://forensictoolproject.onrender.com';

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
        const response = await fetch(`${API_BASE}/activate?token=${token}`);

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

  // Theme State
  // We don't store "theme" in local storage anymore for mode; mode is determined by route.
  // We only store "accessibility" (pwd).
  const [isPwdMode, setIsPwdMode] = useState(localStorage.getItem('pwd') === 'true');

  useEffect(() => {
    // Determine Theme Mode based on Route
    const path = location.pathname;
    const isTechRoute = ['/login', '/analyze', '/retrieve', '/report', '/activate', '/reset-password', '/admin'].some(r => path.startsWith(r));
    const mode = isTechRoute ? 'tech' : 'consultancy';

    document.body.setAttribute('data-theme-mode', mode);
  }, [location]);

  useEffect(() => {
    document.documentElement.setAttribute('data-accessibility', isPwdMode ? 'pwd' : 'none');
    localStorage.setItem('pwd', isPwdMode);
  }, [isPwdMode]);

  const handleLogout = async () => {
    try {
      await fetch(`${API_BASE}/logout`, { method: 'POST', credentials: 'include' });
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

  return (
    <div className="min-h-screen flex flex-col font-sans transition-colors duration-300">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-orange-500 focus:text-white focus:rounded-md">
        Skip to main content
      </a>

      <nav role="navigation" aria-label="Main Navigation" className="bg-[var(--bg-color)]/80 backdrop-blur-md border-b border-[var(--border-color)] px-6 py-4 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row justify-between items-center">
          <Link to="/" className="flex items-center gap-3 text-2xl font-bold text-[var(--text-primary)] mb-4 sm:mb-0 group" aria-label="ChainForensix Home">
            <div className="w-10 h-10 rounded-full flex items-center justify-center overflow-hidden border border-white/10">
              <img src="/logo.png" alt="" role="presentation" className="w-full h-full object-cover" />
            </div>
            <span className="tracking-tight font-heading">ChainForensix</span>
          </Link>
          <div className="flex flex-wrap justify-center items-center gap-6">
            <div className="flex items-center gap-2 border-r border-[var(--border-color)] pr-6 mr-2">
              <button
                onClick={togglePwd}
                className={`p-2 rounded-lg bg-[var(--bg-secondary)] transition-all text-xs font-bold uppercase tracking-widest ${isPwdMode ? 'text-orange-500 border border-orange-500/30' : 'text-[var(--text-primary)] hover:text-accent'}`}
                title="Toggle Accessibility Mode"
                aria-pressed={isPwdMode}
              >
                PWD: {isPwdMode ? 'ON' : 'OFF'}
              </button>
            </div>

            {!isAuthenticated ? (
              <>
                <Link to="/" className="text-[var(--text-secondary)] hover:text-accent font-medium text-base transition-colors">Home</Link>
                <Link to="/pricing" className="text-[var(--text-secondary)] hover:text-accent font-medium text-base transition-colors">Pricing &amp; Support</Link>
                <Link to="/methodology" className="text-[var(--text-secondary)] hover:text-accent font-medium text-base transition-colors">Methodology</Link>
                <Link to="/use-cases" className="text-[var(--text-secondary)] hover:text-accent font-medium text-base transition-colors">Use Cases</Link>
                <Link to="/docs" className="text-[var(--text-secondary)] hover:text-accent font-medium text-base transition-colors">Docs</Link>
                <Link
                  to="/login"
                  className="bg-accent text-white hover:opacity-90 font-semibold text-sm uppercase tracking-wider px-5 py-2.5 rounded-md transition-all shadow-sm"
                >
                  Start Free
                </Link>
              </>
            ) : (
              <>
                {localStorage.getItem('is_admin') === '1' ? (
                  <Link to="/admin" className="text-cyan-400 hover:text-cyan-300 font-bold text-base transition-colors border border-cyan-500/30 px-3 py-1 rounded-lg bg-cyan-500/10">Admin Dashboard</Link>
                ) : (
                  <>
                    <Link to="/analyze" className="text-[var(--text-secondary)] hover:text-accent font-medium text-base transition-colors">Analysis</Link>
                    <Link to="/retrieve" className="text-[var(--text-secondary)] hover:text-accent font-medium text-base transition-colors">Evidence</Link>
                    <Link to="/report" className="text-[var(--text-secondary)] hover:text-accent font-medium text-base transition-colors">Reports</Link>
                  </>
                )}
                <button
                  onClick={handleEnrollPasskey}
                  className="text-emerald-400 hover:text-emerald-600 font-medium text-base transition-colors ml-4"
                  aria-label="Enroll Passkey"
                >
                  Enroll Passkey
                </button>
                <button
                  onClick={handleLogout}
                  className="text-red-400 hover:text-red-600 font-medium text-base transition-colors ml-4"
                  aria-label="Logout"
                >
                  Logout
                </button>
              </>
            )}
          </div>
        </div>
      </nav>

      <main id="main-content" role="main" className="flex-1 flex flex-col">
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/pricing" element={<PricingPage />} />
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
                <div className="flex items-center justify-center p-6 w-full h-full flex-1">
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
                <div className="flex items-center justify-center p-6 w-full h-full flex-1">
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
                <div className="flex items-center justify-center p-6 w-full h-full flex-1">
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
                <div className="flex items-center justify-center p-6 w-full h-full flex-1">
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
    <HelmetProvider>
      <Router>
        <MainLayout />
      </Router>
    </HelmetProvider>
  );
}

export default App;
