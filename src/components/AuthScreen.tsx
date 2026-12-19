import { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { Download, Eye, EyeOff, Loader2, Lock, Mail, Radio, ShieldCheck, Users, QrCode, User as UserIcon } from 'lucide-react';
import { auth, googleProvider } from '../firebase';
import { syncUserProfile } from '../services/firestoreService';

interface AuthScreenProps {
  onShowInstall: () => void;
  isInstalled: boolean;
  pendingEventHint?: boolean;
}

function getFriendlyAuthError(code: string): string {
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please try again.';
    case 'auth/email-already-in-use':
      return 'This email is already registered. Please sign in instead.';
    case 'auth/weak-password':
      return 'Password should be at least 6 characters long.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before finishing.';
    case 'auth/network-request-failed':
      return 'Network error. Please check your internet connection.';
    case 'auth/unauthorized-domain':
      return 'This domain is not yet authorized in Firebase Authentication.';
    case 'auth/operation-not-allowed':
      return 'This sign-in method is being activated. Please try again shortly.';
    default:
      return 'Authentication failed. Please check your details and try again.';
  }
}

export function AuthScreen({ onShowInstall, isInstalled, pendingEventHint }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'signup' | 'reset'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const handleGoogle = async () => {
    setError('');
    setMessage('');
    setGoogleLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await syncUserProfile(cred.user, 'google');
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      setError(getFriendlyAuthError(code));
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);
    try {
      if (mode === 'reset') {
        await sendPasswordResetEmail(auth, email.trim());
        setMessage('Password reset link sent to your email.');
        return;
      }
      if (mode === 'signup') {
        if (!name.trim()) {
          setError('Please enter your full name.');
          return;
        }
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(cred.user, { displayName: name.trim() });
        await syncUserProfile(cred.user, 'password', name.trim());
      } else {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        await syncUserProfile(cred.user, 'password');
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      setError(getFriendlyAuthError(code));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#f6f7fb]">
      {/* Left Hero Panel */}
      <div className="relative overflow-hidden bg-gradient-to-br from-[#0f235c] via-[#1e3a8a] to-[#2563eb] text-white lg:w-[48%] px-6 py-10 sm:px-12 lg:py-16 flex flex-col justify-between">
        <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-amber-400/15 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-28 -left-20 w-80 h-80 rounded-full bg-blue-300/15 blur-3xl pointer-events-none" />

        <div className="relative flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src="/icon-192.png"
              alt="Info"
              className="w-11 h-11 rounded-2xl shadow-lg ring-2 ring-white/25"
            />
            <div>
              <h1 className="font-display text-2xl font-extrabold tracking-tight leading-none">
                Info
              </h1>
              <p className="text-[11px] font-medium text-blue-200 tracking-wide uppercase mt-0.5">
                info.sni.org.in
              </p>
            </div>
          </div>

          {!isInstalled && (
            <button
              onClick={onShowInstall}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Install App
            </button>
          )}
        </div>

        <div className="relative my-8 lg:my-0">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3 py-1 text-xs font-medium text-amber-200 mb-5">
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            Live Church Counting Platform
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight leading-[1.15]">
            Every gathering, counted with clarity &amp; care.
          </h2>
          <p className="mt-4 text-blue-100/90 text-sm sm:text-base max-w-md leading-relaxed">
            Record participant names by age group and incharge leader, track real-time totals together, see who added or removed each entry, and share effortlessly via link or QR code.
          </p>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-lg">
            <div className="rounded-2xl bg-white/10 border border-white/10 p-3.5 backdrop-blur-sm">
              <Users className="w-4 h-4 text-amber-300 mb-2" />
              <p className="text-xs font-semibold">Names &amp; Groups</p>
              <p className="text-[11px] text-blue-100/80 mt-0.5">Custom age groups &amp; leaders</p>
            </div>
            <div className="rounded-2xl bg-white/10 border border-white/10 p-3.5 backdrop-blur-sm">
              <ShieldCheck className="w-4 h-4 text-emerald-300 mb-2" />
              <p className="text-xs font-semibold">Audit Stamps</p>
              <p className="text-[11px] text-blue-100/80 mt-0.5">Added &amp; removed tracking</p>
            </div>
            <div className="rounded-2xl bg-white/10 border border-white/10 p-3.5 backdrop-blur-sm">
              <QrCode className="w-4 h-4 text-sky-300 mb-2" />
              <p className="text-xs font-semibold">QR Sharing</p>
              <p className="text-[11px] text-blue-100/80 mt-0.5">Opens live inside the app</p>
            </div>
          </div>
        </div>

        <p className="relative text-xs text-blue-200/80 hidden lg:block">
          Sign in required for all church leaders &amp; members to keep attendance records accurate.
        </p>
      </div>

      {/* Right Login Card */}
      <div className="flex-1 flex items-center justify-center p-5 sm:p-10">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-xl shadow-slate-200/70 border border-slate-200/80 p-6 sm:p-8 animate-scale-in">
          {pendingEventHint && (
            <div className="mb-5 rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900 font-medium">
              A shared event link was opened. Please sign in to view and count participants in that event.
            </div>
          )}

          <div className="mb-6">
            <h3 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
              {mode === 'login'
                ? 'Welcome back'
                : mode === 'signup'
                  ? 'Create account'
                  : 'Reset password'}
            </h3>
            <p className="text-sm text-slate-500 mt-1">
              {mode === 'login'
                ? 'Sign in with Google or Gmail & password to continue.'
                : mode === 'signup'
                  ? 'Join Info to create and collaborate on church events.'
                  : 'Enter your email and we will send a reset link.'}
            </p>
          </div>

          {error && (
            <div className="mb-4 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-sm text-rose-700 font-medium">
              {error}
            </div>
          )}
          {message && (
            <div className="mb-4 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-sm text-emerald-700 font-medium">
              {message}
            </div>
          )}

          {mode !== 'reset' && (
            <>
              <button
                type="button"
                onClick={handleGoogle}
                disabled={googleLoading || loading}
                className="w-full flex items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white hover:bg-slate-50 active:scale-[0.99] px-4 py-3 text-sm font-semibold text-slate-800 shadow-sm transition cursor-pointer disabled:opacity-60"
              >
                {googleLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin text-blue-700" />
                ) : (
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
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
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                )}
                Continue with Google
              </button>

              <div className="my-5 flex items-center gap-3 text-xs text-slate-400 font-medium">
                <div className="h-px flex-1 bg-slate-200" />
                <span>OR WITH EMAIL</span>
                <div className="h-px flex-1 bg-slate-200" />
              </div>
            </>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Full Name
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Suresh Kumar"
                    required
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white pl-10 pr-4 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10 transition"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Email Address (Gmail)
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@gmail.com"
                  required
                  autoComplete="email"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white pl-10 pr-4 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10 transition"
                />
              </div>
            </div>

            {mode !== 'reset' && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-700">Password</label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('reset');
                        setError('');
                        setMessage('');
                      }}
                      className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPw ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    required
                    minLength={6}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white pl-10 pr-10 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || googleLoading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#1e3a8a] to-[#2563eb] hover:from-[#172d75] hover:to-[#1d4ed8] active:scale-[0.99] text-white font-semibold py-3 text-sm shadow-lg shadow-blue-900/20 transition cursor-pointer disabled:opacity-60"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {mode === 'login'
                ? 'Sign In'
                : mode === 'signup'
                  ? 'Create Account'
                  : 'Send Reset Link'}
            </button>
          </form>

          <div className="mt-6 text-center text-sm text-slate-600">
            {mode === 'login' ? (
              <>
                New member?{' '}
                <button
                  onClick={() => {
                    setMode('signup');
                    setError('');
                    setMessage('');
                  }}
                  className="font-semibold text-blue-700 hover:underline cursor-pointer"
                >
                  Create an account
                </button>
              </>
            ) : (
              <button
                onClick={() => {
                  setMode('login');
                  setError('');
                  setMessage('');
                }}
                className="font-semibold text-blue-700 hover:underline cursor-pointer"
              >
                Back to Sign In
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
