import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useGoogleLogin } from '@react-oauth/google';
import { startAuthentication } from '@simplewebauthn/browser';
import { API_BASE } from './api';

const safeParseJson = async (response) => {
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    return { error: `Server temporarily unavailable (HTTP ${response.status}). Please retry in a moment.` };
  }
};

function LoginPage({ setIsAuthenticated }) {
  const [isRegistering, setIsRegistering] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [resendEmail, setResendEmail] = useState('');
  const [forgotPasswordEmail, setForgotPasswordEmail] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const [mustResetAdminPassword, setMustResetAdminPassword] = useState(false);
  const [adminResetToken, setAdminResetToken] = useState('');
  const [adminNewPassword, setAdminNewPassword] = useState('');
  const [adminConfirmPassword, setAdminConfirmPassword] = useState('');
  const [recoveryKey, setRecoveryKey] = useState('');
  const [isAdminRecovery, setIsAdminRecovery] = useState(false);
  const [adminUsername, setAdminUsername] = useState('admin');
  const [adminRecoveryKeyInput, setAdminRecoveryKeyInput] = useState('');

  const navigate = useNavigate();
  const location = useLocation();
  const getPostLoginRoute = (isAdmin) => {
    const requestedPath = location.state?.from?.pathname;
    if (requestedPath === '/wrapped') return '/wrapped';
    return isAdmin ? '/admin' : '/analyze';
  };

  const handleGoogleSuccess = async (tokenResponse) => {
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE}/google-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ token: tokenResponse.access_token }),
      });
      const data = await safeParseJson(response);
      if (response.ok) {
        if (data.force_password_change) {
          setAdminResetToken(data.token);
          setMustResetAdminPassword(true);
          setLoading(false);
          return;
        }

        localStorage.setItem('token', data.token);
        localStorage.setItem('user_id', data.user_id);
        localStorage.setItem('is_admin', data.is_admin ? '1' : '0');

        if (setIsAuthenticated) setIsAuthenticated(true);
        navigate(getPostLoginRoute(data.is_admin), { replace: true });
      } else {
        setError(data.error || 'Google login failed');
      }
    } catch (err) {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const loginWithGoogle = useGoogleLogin({
    onSuccess: handleGoogleSuccess,
    onError: () => setError('Google Sign-In failed')
  });

  const handlePasskeyLogin = async () => {
    setError('');
    setLoading(true);
    try {
      const startRes = await fetch(`${API_BASE}/passkey/login/start`, {
        method: 'POST',
      });
      if (!startRes.ok) throw new Error('Failed to start passkey login');
      const startData = await startRes.json();
      
      const asseResp = await startAuthentication({ optionsJSON: startData.options });
      
      const finishRes = await fetch(`${API_BASE}/passkey/login/finish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          challenge_id: startData.challenge_id,
          response: asseResp
        })
      });
      
      const data = await safeParseJson(finishRes);
      if (finishRes.ok) {
        if (data.force_password_change) {
          setAdminResetToken(data.token);
          setMustResetAdminPassword(true);
          setLoading(false);
          return;
        }

        localStorage.setItem('token', data.token);
        localStorage.setItem('user_id', data.user_id);
        localStorage.setItem('is_admin', data.is_admin ? '1' : '0');

        if (setIsAuthenticated) setIsAuthenticated(true);
        navigate(getPostLoginRoute(data.is_admin), { replace: true });
      } else {
        setError(data.error || 'Passkey login failed');
      }
    } catch (err) {
      console.error(err);
      setError('Passkey login cancelled or failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleFacebookLogin = () => {
    const triggerLogin = () => {
      window.FB.init({
        appId: process.env.REACT_APP_FACEBOOK_APP_ID || '2015392212441918',
        cookie: true,
        xfbml: true,
        version: 'v19.0'
      });

      window.FB.login((response) => {
        if (response.status === 'connected') {
          const accessToken = response.authResponse.accessToken;
          submitFacebookToken(accessToken);
        } else {
          setError('Facebook login cancelled or failed.');
        }
      }, { scope: 'public_profile,email' });
    };

    if (window.FB) {
      triggerLogin();
      return;
    }

    const existingScript = document.getElementById('facebook-jssdk');
    if (existingScript) {
      setError('Facebook SDK is still loading. Please try again in a moment.');
      return;
    }

    window.fbAsyncInit = triggerLogin;
    const js = document.createElement('script');
    js.id = 'facebook-jssdk';
    js.src = 'https://connect.facebook.net/en_US/sdk.js';
    js.async = true;
    js.defer = true;
    js.onerror = () => setError('Could not load Facebook SDK. Please use email or Google sign-in.');
    document.body.appendChild(js);
  };

  const submitFacebookToken = async (accessToken) => {
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE}/facebook-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ accessToken }),
      });
      const data = await safeParseJson(response);
      if (response.ok) {
        if (data.force_password_change) {
          setAdminResetToken(data.token);
          setMustResetAdminPassword(true);
          setLoading(false);
          return;
        }

        localStorage.setItem('token', data.token);
        localStorage.setItem('user_id', data.user_id);
        localStorage.setItem('is_admin', data.is_admin ? '1' : '0');

        if (setIsAuthenticated) setIsAuthenticated(true);
        navigate(getPostLoginRoute(data.is_admin), { replace: true });
      } else {
        setError(data.error || 'Facebook login failed');
      }
    } catch (err) {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      const response = await fetch(`${API_BASE}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ username, password }),
      });

      const data = await safeParseJson(response);

      if (response.ok) {
        if (data.force_password_change) {
          setAdminResetToken(data.token);
          setMustResetAdminPassword(true);
          setLoading(false);
          return;
        }

        localStorage.setItem('token', data.token);
        localStorage.setItem('user_id', data.user_id);
        localStorage.setItem('is_admin', data.is_admin ? '1' : '0');

        if (setIsAuthenticated) setIsAuthenticated(true);

        navigate(getPostLoginRoute(data.is_admin), { replace: true });
      } else {
        setError(data.error || 'Login failed');
      }
    } catch (err) {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    if (isRegistering && password !== confirmPassword) {
      setError('Passwords do not match');
      setLoading(false);
      return;
    }

    if (isRegistering) {
      if (!isPasswordSecure(password)) {
        setError('Password must be 8–72 characters, include uppercase, lowercase, number, and symbol.');
        setLoading(false);
        return;
      }
    }

    if (!email.includes('@')) {
      setError('Please enter a valid email address');
      setLoading(false);
      return;
    }

    try {
      const response = await fetch(`${API_BASE}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ username, password, email }),
      });

      const data = await response.json();

      if (response.ok) {
        setSuccess('Registration successful! Please check your email (including spam) to activate your account.');
        setUsername('');
        setPassword('');
        setEmail('');
        setIsRegistering(false);
      } else {
        setError(data.error || 'Registration failed');
      }
    } catch (err) {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendActivation = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    if (!resendEmail.includes('@')) {
      setError('Please enter a valid email');
      setLoading(false);
      return;
    }

    try {
      const response = await fetch(`${API_BASE}/resend-activation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email: resendEmail }),
      });

      const data = await response.json();

      if (response.ok) {
        setSuccess('New activation link sent! Check your inbox and spam folder.');
        setResendEmail('');
      } else {
        setError(data.error || 'Failed to resend activation link');
      }
    } catch (err) {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      let payload = {};
      if (isAdminRecovery) {
        payload = { username: adminUsername, admin_recovery_key: adminRecoveryKeyInput };
      } else {
        payload = { email: forgotPasswordEmail };
      }

      const response = await fetch(`${API_BASE}/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (response.ok) {
        setSuccess(data.message);
        if (isAdminRecovery) {
          setIsAdminRecovery(false);
          setIsForgotPassword(false);
          setAdminRecoveryKeyInput('');
        } else {
          setForgotPasswordEmail('');
        }
      } else {
        setError(data.error || 'Failed to process request');
      }
    } catch (err) {
      setError('Network error');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminPasswordReset = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (adminNewPassword !== adminConfirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (!isPasswordSecure(adminNewPassword)) {
      setError('Password must be at least 8 characters, include uppercase, lowercase, number, and symbol.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API_BASE}/admin/change-password-force`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${adminResetToken}`
        },
        credentials: 'include',
        body: JSON.stringify({ password: adminNewPassword }),
      });
      const data = await response.json();
      if (response.ok) {
        setRecoveryKey(data.recovery_key);
        setSuccess('Security protocol complete. Primary administrative credentials updated.');
      } else {
        setError(data.error || 'Identity verification failed. Please check password requirements.');
      }
    } catch (err) {
      setError('Network error');
    } finally {
      setLoading(false);
    }
  };

  const handleDismissRecoveryKey = () => {
    setMustResetAdminPassword(false);
    setRecoveryKey('');
    localStorage.removeItem('token');
    localStorage.removeItem('user_id');
    localStorage.removeItem('is_admin');
    if (setIsAuthenticated) setIsAuthenticated(false);
    setUsername('');
    setPassword('');
    setAdminNewPassword('');
    setAdminConfirmPassword('');
    setSuccess('Primary credentials updated. Please log in with your new password.');
  };

  const isPasswordSecure = (p) => {
    if (!p || p.length < 8 || p.length > 72) return false;
    return /[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p) && /[^A-Za-z0-9\s]/.test(p);
  };

  const isFormValid = () => {
    if (isRegistering) {
      return username.trim().length >= 3 &&
        isPasswordSecure(password) &&
        password === confirmPassword &&
        email.includes('@') &&
        acceptedTerms &&
        acceptedPrivacy;
    }
    return username.trim() !== '' && password !== '';
  };

  const showActivationHelp = error.includes('not activated') || error.includes('activation');

  return (
    <div className="min-h-screen bg-[var(--bg-color)] flex flex-col md:flex-row font-sans overflow-hidden transition-colors duration-300">

      {/* Visual Pane (Left side on Desktop) */}
      <div className="hidden md:flex md:w-1/2 lg:w-3/5 relative overflow-hidden bg-[#0A192F] items-center justify-center p-12">
        {/* Background Graphic */}
        <div
          className="absolute inset-0 z-0 opacity-40 bg-cover bg-center mix-blend-luminosity"
          style={{ backgroundImage: 'url("/login-bg.png")' }}
        ></div>
        <div className="absolute inset-0 z-10 bg-gradient-to-br from-[#0A192F] via-[#0A192F]/80 to-transparent"></div>

        {/* Content */}
        <div className="relative z-20 max-w-lg text-white reveal-fade-in">
          <div className="mb-8 inline-block px-4 py-2 bg-accent/20 border border-accent/30 rounded-full">
            <span className="text-accent text-sm font-black tracking-[0.2em] uppercase">Enterprise Grade Intelligence</span>
          </div>
          <h1 className="text-5xl lg:text-6xl font-black mb-6 leading-tight font-heading">
            Securing the Internet<br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-accent to-cyan-400">Digital Frontline.</span>
          </h1>
          <p className="text-xl text-gray-300 mb-10 leading-relaxed font-light">
            The global standard for X post forensics and blockchain evidence anchoring. Trusted by legal professionals and elite OSINT investigators.
          </p>

          <div className="grid grid-cols-2 gap-8 pt-8 border-t border-white/10">
            <div>
              <p className="text-3xl font-bold text-white mb-1">99.9%</p>
              <p className="text-sm text-gray-400 uppercase tracking-widest font-bold">Metadata Recall</p>
            </div>
            <div>
              <p className="text-3xl font-bold text-white mb-1">10k+</p>
              <p className="text-sm text-gray-400 uppercase tracking-widest font-bold">Anchored Evidence</p>
            </div>
          </div>
        </div>

        {/* Branding Footer */}
        <div className="absolute bottom-10 left-12 z-20 flex items-center gap-4 text-white/40">
          <p className="text-xs tracking-[.3em] uppercase font-black text-white/50">Powered by Ethereum Blockchain & AI Analyzers</p>
        </div>
      </div>

      {/* Form Pane (Right side on Desktop) */}
      <div className="w-full md:w-1/2 lg:w-2/5 flex flex-col items-center justify-center p-8 md:p-16 bg-[var(--bg-color)] relative z-30">
        <div className="w-full max-w-md">
          {/* Form Header */}
          <div className="mb-12 flex flex-col items-center md:items-start pt-12">

            <h2 className="text-3xl font-bold text-[var(--text-primary)] mb-2">
              {isForgotPassword ? 'Reset Password' : isRegistering ? 'Register' : 'Login'}
            </h2>
            <p className="text-[var(--text-secondary)] text-base font-medium">
              {isForgotPassword
                ? 'Enter your email to receive a secure reset link.'
                : isRegistering
                  ? 'Create an account to start your forensic investigation.'
                  : 'Welcome back. Please login to your account.'}
            </p>
          </div>

          {success && (
            <div className="bg-emerald-500/10 border border-emerald-500/50 text-emerald-400 px-4 py-3 rounded-xl mb-8 text-center text-base font-bold">
              {success}
            </div>
          )}

          {mustResetAdminPassword ? (
            recoveryKey ? (
              <div className="space-y-6">
                <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 p-6 rounded-2xl text-center">
                  <p className="font-black text-lg uppercase tracking-wider mb-2">⚠ Security Key Generated ⚠</p>
                  <p className="text-sm opacity-90 leading-relaxed">
                    Your password has been updated. The system has generated a secure, one-time Recovery Key for your administrator account.
                  </p>
                </div>
                
                <div className="bg-black/40 border border-cyan-500/30 p-5 rounded-2xl text-center font-mono select-all">
                  <p className="text-xs text-gray-500 uppercase tracking-widest mb-2 font-sans font-bold">Your Recovery Key</p>
                  <p className="text-2xl font-black text-cyan-400 tracking-wider">{recoveryKey}</p>
                </div>

                <div className="bg-orange-500/10 border border-orange-500/30 text-orange-400 p-4 rounded-xl text-xs leading-relaxed font-medium">
                  <p className="font-bold uppercase mb-1">Warning:</p>
                  Save this key in a secure place (e.g. password manager). It is hashed in the database and **cannot be retrieved or shown again**.
                </div>

                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(recoveryKey);
                    alert('Recovery key copied to clipboard!');
                  }}
                  className="w-full bg-cyan-800/50 hover:bg-cyan-800 text-cyan-300 font-bold py-4 rounded-xl transition-all text-sm uppercase tracking-wider border border-cyan-500/20"
                >
                  Copy to Clipboard
                </button>

                <button
                  type="button"
                  onClick={handleDismissRecoveryKey}
                  className="w-full bg-cyan-500 text-[#0A192F] font-black py-4 rounded-xl hover:opacity-90 transition-all uppercase tracking-[0.2em] text-sm"
                >
                  I have saved it, Continue
                </button>
              </div>
            ) : (
              <form onSubmit={handleAdminPasswordReset} className="space-y-6">
                <div className="bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 p-5 rounded-xl mb-6 text-base font-medium">
                  <p className="font-black mb-1 uppercase tracking-tight">Security Protocol Required</p>
                  First-time administrator login detected. You must change your default password to continue.
                </div>
                <div className="relative">
                  <label className="block text-sm font-medium text-gray-400 mb-2 uppercase tracking-wide">New Admin Password</label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      value={adminNewPassword}
                      onChange={(e) => setAdminNewPassword(e.target.value)}
                      className="w-full px-4 py-4 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl focus:ring-2 focus:ring-cyan-500 focus:border-transparent text-[var(--text-primary)] transition-all font-sans"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-cyan-400 text-sm font-black uppercase transition-colors"
                    >
                      {showPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                </div>
                <div className="relative">
                  <label className="block text-sm font-medium text-gray-400 mb-2 uppercase tracking-wide">Confirm New Password</label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      value={adminConfirmPassword}
                      onChange={(e) => setAdminConfirmPassword(e.target.value)}
                      className="w-full px-4 py-4 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl focus:ring-2 focus:ring-cyan-500 focus:border-transparent text-[var(--text-primary)] transition-all font-sans"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-cyan-400 text-xs font-black uppercase"
                    >
                      {showPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                </div>
                {error && <div className="bg-red-500/10 border border-red-500/30 text-red-500 text-sm py-4 rounded-lg text-center font-black uppercase tracking-widest">{error}</div>}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-cyan-500 text-[#0A192F] font-black py-4 rounded-xl hover:opacity-90 transition-all uppercase tracking-[0.2em] text-sm"
                >
                  {loading ? 'Processing...' : 'Apply Admin Security'}
                </button>
              </form>
            )
          ) : isForgotPassword ? (
            <form onSubmit={handleForgotPassword} className="space-y-6">
              {isAdminRecovery ? (
                <>
                  <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-5 rounded-xl mb-6 text-sm font-medium font-mono text-center">
                    <p className="font-black mb-1 uppercase tracking-tight">{"// SECURE ADMINISTRATION RECOVERY //"}</p>
                    Enter your admin username and Recovery Key to reset your password back to default credentials.
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-400 mb-2 uppercase tracking-wide">Admin Username</label>
                    <input
                      type="text"
                      value={adminUsername}
                      onChange={(e) => setAdminUsername(e.target.value)}
                      className="w-full px-4 py-4 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent text-[var(--text-primary)] placeholder-gray-600 transition-all font-sans"
                      required
                      placeholder="e.g. admin"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-400 mb-2 uppercase tracking-wide">Admin Recovery Key</label>
                    <input
                      type="text"
                      value={adminRecoveryKeyInput}
                      onChange={(e) => setAdminRecoveryKeyInput(e.target.value)}
                      className="w-full px-4 py-4 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent text-[var(--text-primary)] placeholder-gray-600 transition-all font-mono"
                      required
                      placeholder="FRSC-XXXX-XXXX-XXXX"
                    />
                  </div>
                </>
              ) : (
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-2 uppercase tracking-wide">Email Address</label>
                  <input
                    type="email"
                    value={forgotPasswordEmail}
                    onChange={(e) => setForgotPasswordEmail(e.target.value)}
                    className="w-full px-4 py-4 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl focus:ring-2 focus:ring-accent focus:border-transparent text-[var(--text-primary)] placeholder-gray-600 transition-all"
                    required
                    placeholder="name@example.com"
                  />
                </div>
              )}

              {error && <div className="bg-red-500/10 border border-red-500/30 text-red-500 text-sm py-4 rounded-lg text-center font-black uppercase tracking-widest">{error}</div>}

              <button
                type="submit"
                disabled={loading}
                className={`w-full ${isAdminRecovery ? 'bg-red-600 hover:bg-red-500 shadow-red-500/20' : 'bg-accent'} text-white font-black py-5 rounded-xl hover:opacity-90 transition-all shadow-xl uppercase tracking-[0.25em] text-sm`}
              >
                {loading ? 'Transmitting...' : isAdminRecovery ? 'Recover Admin Account' : 'Send Reset Link'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsAdminRecovery(!isAdminRecovery);
                  setError('');
                  setSuccess('');
                }}
                className={`w-full text-center text-xs font-black uppercase tracking-widest mt-2 transition-colors ${isAdminRecovery ? 'text-gray-400 hover:text-white' : 'text-red-400 hover:text-red-300'}`}
              >
                {isAdminRecovery ? '← Standard Account Recovery' : '⚠ Admin Account Recovery'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsForgotPassword(false);
                  setIsAdminRecovery(false);
                  setError('');
                  setSuccess('');
                }}
                className="w-full text-gray-500 hover:text-accent text-sm font-black uppercase tracking-widest mt-6 transition-colors"
              >
                ← Return to Login
              </button>
            </form>
          ) : (
            <form onSubmit={isRegistering ? handleRegister : handleLogin} className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-2 uppercase tracking-wide">Username</label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full px-4 py-4 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl focus:ring-2 focus:ring-accent focus:border-transparent text-[var(--text-primary)] placeholder-gray-600 transition-all font-sans"
                  required
                  disabled={loading}
                  placeholder="Enter username"
                />
              </div>

              <div className="relative">
                <label className="block text-sm font-medium text-gray-400 mb-2 uppercase tracking-wide">Password</label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-4 py-4 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl focus:ring-2 focus:ring-accent focus:border-transparent text-[var(--text-primary)] placeholder-gray-600 transition-all font-sans"
                    required
                    disabled={loading}
                    placeholder="********"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-accent text-sm font-black uppercase"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
                {isRegistering && password && (
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <div className={`p-2 rounded border ${password.length >= 8 ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500' : 'bg-gray-100 border-gray-200 text-gray-400'} text-xs font-bold text-center`}>LENGTH 8+</div>
                    <div className={`p-2 rounded border ${/[A-Z]/.test(password) && /[a-z]/.test(password) ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500' : 'bg-gray-100 border-gray-200 text-gray-400'} text-xs font-bold text-center`}>CASE MIX</div>
                    <div className={`p-2 rounded border ${/\d/.test(password) ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500' : 'bg-gray-100 border-gray-200 text-gray-400'} text-xs font-bold text-center`}>NUMERIC</div>
                    <div className={`p-2 rounded border ${/[@$!%*?&]/.test(password) ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500' : 'bg-gray-100 border-gray-200 text-gray-400'} text-xs font-bold text-center`}>SYMBOL</div>
                  </div>
                )}
              </div>

              {isRegistering && (
                <>
                  <div className="relative">
                    <label className="block text-sm font-medium text-gray-400 mb-2 uppercase tracking-wide">Confirm Password</label>
                    <input
                      type={showPassword ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className={`w-full px-4 py-4 bg-[var(--bg-secondary)] border ${confirmPassword ? (password === confirmPassword ? 'border-emerald-500/50' : 'border-red-500/50') : 'border-[var(--border-color)]'} rounded-xl focus:ring-2 focus:ring-accent focus:border-transparent text-[var(--text-primary)] placeholder-gray-600 transition-all font-sans`}
                      required
                      disabled={loading}
                      placeholder="********"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-400 mb-2 uppercase tracking-wide">Email</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-4 py-4 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl focus:ring-2 focus:ring-accent focus:border-transparent text-[var(--text-primary)] placeholder-gray-600 transition-all font-sans"
                      placeholder="name@example.com"
                      required
                      disabled={loading}
                    />
                  </div>
                  <div className="space-y-3 pt-2">
                    <div className="flex items-start gap-3">
                      <div className="flex items-center h-5">
                        <input
                          id="terms"
                          type="checkbox"
                          checked={acceptedTerms}
                          onChange={(e) => setAcceptedTerms(e.target.checked)}
                          className="w-4 h-4 rounded border-gray-300 text-accent focus:ring-accent accent-accent cursor-pointer"
                          required
                        />
                      </div>
                      <label htmlFor="terms" className="text-sm text-gray-500 font-bold leading-normal cursor-pointer hover:text-accent transition-colors">
                        I agree to the <Link to="/terms" className="text-accent hover:underline font-bold">Terms and Conditions</Link>
                      </label>
                    </div>
                    <div className="flex items-start gap-3">
                      <div className="flex items-center h-5">
                        <input
                          id="privacy"
                          type="checkbox"
                          checked={acceptedPrivacy}
                          onChange={(e) => setAcceptedPrivacy(e.target.checked)}
                          className="w-4 h-4 rounded border-gray-300 text-accent focus:ring-accent accent-accent cursor-pointer"
                          required
                        />
                      </div>
                      <label htmlFor="privacy" className="text-sm text-gray-500 font-bold leading-normal cursor-pointer hover:text-accent transition-colors">
                        I acknowledge the <Link to="/privacy" className="text-accent hover:underline font-bold">Privacy Policy</Link>
                      </label>
                    </div>
                  </div>
                </>
              )}

              {!isRegistering && (
                <div className="flex justify-between items-center py-2">
                  <div className="flex items-center gap-2">
                    <input type="checkbox" className="w-4 h-4 rounded border-gray-300 text-accent focus:ring-accent" id="remember" />
                    <label htmlFor="remember" className="text-sm text-gray-300 font-bold cursor-pointer">Stay logged in</label>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsForgotPassword(true)}
                    className="text-xs text-accent hover:underline font-black uppercase tracking-widest"
                  >
                    Forgot Password?
                  </button>
                </div>
              )}

              {error && (
                <div className="bg-red-500/10 border border-red-500/30 text-red-500 px-4 py-4 rounded-xl text-center text-sm font-black uppercase tracking-widest">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading || !isFormValid()}
                className="w-full bg-accent text-white font-black py-5 rounded-2xl transition-all shadow-xl shadow-cyan-500/20 transform hover:-translate-y-1 disabled:opacity-50 disabled:cursor-not-allowed uppercase tracking-[0.25em] text-sm mt-4"
              >
                {loading ? 'Processing...' : isRegistering ? 'Register' : 'Login'}
              </button>

              {/* Social Login Section */}
              <div className="relative my-8">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-[var(--border-color)]"></div>
                </div>
                <div className="relative flex justify-center text-sm uppercase">
                  <span className="bg-[var(--bg-color)] px-4 text-gray-400 font-black tracking-widest">Or continue with</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => loginWithGoogle()}
                  className="flex items-center justify-center gap-3 px-4 py-4 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl hover:border-accent hover:shadow-lg hover:shadow-accent/5 transition-all group"
                >
                  <svg className="w-5 h-5 group-hover:scale-110 transition-transform" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 12-4.53z"
                    />
                  </svg>
                  <span className="text-sm font-black text-[var(--text-primary)]">Google</span>
                </button>

                <button
                  type="button"
                  onClick={handleFacebookLogin}
                  className="flex items-center justify-center gap-3 px-4 py-4 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl hover:border-blue-500 hover:shadow-lg hover:shadow-blue-500/10 transition-all group"
                >
                  <svg className="w-5 h-5 group-hover:scale-110 transition-transform text-[#1877F2]" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.469h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.469h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                  </svg>
                  <span className="text-sm font-black text-[var(--text-primary)]">Facebook</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handlePasskeyLogin}
                className="w-full mt-4 flex items-center justify-center gap-3 px-4 py-4 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl hover:border-emerald-500 hover:shadow-lg hover:shadow-emerald-500/10 transition-all group"
              >
                <svg className="w-5 h-5 group-hover:scale-110 transition-transform text-emerald-500" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12.65 10A5.99 5.99 0 0 0 7 6c-3.31 0-6 2.69-6 6s2.69 6 6 6a5.99 5.99 0 0 0 5.65-4H17v4h4v-4h2v-4H12.65zM7 14c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2z"/>
                </svg>
                <span className="text-sm font-black text-[var(--text-primary)]">Continue with Passkey</span>
              </button>

            </form>
          )}

          {showActivationHelp && (
            <div className="mt-8 bg-amber-500/5 border border-amber-500/20 rounded-2xl p-6">
              <h3 className="text-sm font-bold text-amber-500 mb-2 uppercase tracking-tight">Account Not Activated?</h3>
              <p className="text-sm text-gray-400 mb-4 font-bold">Please check your email to activate your account. If missing, request a new link below.</p>

              <form onSubmit={handleResendActivation} className="space-y-4">
                <input
                  type="email"
                  value={resendEmail}
                  onChange={(e) => setResendEmail(e.target.value)}
                  placeholder="Registered email"
                  className="w-full px-4 py-4 bg-[var(--bg-secondary)] border border-amber-500/20 rounded-xl focus:ring-2 focus:ring-amber-500 text-[var(--text-primary)] placeholder-gray-600 text-sm font-bold"
                  required
                  disabled={loading}
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-amber-500/10 hover:bg-amber-500/20 text-amber-500 border border-amber-500/20 font-black py-4 rounded-xl transition-all uppercase tracking-[0.15em] text-xs"
                >
                  {loading ? 'Requesting...' : 'Resend Activation Link'}
                </button>
              </form>
            </div>
          )}

          <div className="mt-12 text-center border-t border-gray-100 pt-8">
            <button
              type="button"
              onClick={() => {
                setIsRegistering(!isRegistering);
                setError('');
                setSuccess('');
                setResendEmail('');
              }}
              className="text-gray-400 hover:text-accent font-black text-sm uppercase tracking-widest transition-colors flex items-center justify-center gap-2 mx-auto"
              disabled={loading}
            >
              <span>{isRegistering ? 'Already have an account? Login' : "Don't have an account? Register"}</span>
              <span className="text-accent">&rarr;</span>
            </button>
          </div>
        </div>
      </div>
    </div >
  );
}

export default LoginPage;
