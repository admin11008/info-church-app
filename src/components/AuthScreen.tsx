import { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { Download, Eye, EyeOff, Loader2, Lock, Mail, User as UserIcon } from 'lucide-react';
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
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-[#0f235c] via-[#1e3a8a] to-[#2563eb] p-4 sm:p-6 relative overflow-hidden">
      <div className="absolute -top-28 -right-24 w-72 h-72 rounded-full bg-amber-400/15 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-28 -left-24 w-80 h-80 rounded-full bg-blue-300/15 blur-3xl pointer-events-none" />

      {!isInstalled && (
        <button
          onClick={onShowInstall}
          className="absolute top-4 right-4 z-10 inline-flex items-center gap-1.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur transition cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Install App
        </button>
      )}

      <div className="relative w-full max-w-md space-y-5 animate-scale-in">
        {/* Clean Minimal Brand Header */}
        <div className="flex flex-col items-center text-white">
          <img
            src="/icon-192.png"
            alt="Info"
            className="w-16 h-16 rounded-2xl shadow-xl ring-4 ring-white/20 mb-3"
          />
          <h1 className="font-display text-3xl font-extrabold tracking-tight leading-none">
            Info
          </h1>
          <p className="text-xs font-medium text-blue-200 tracking-wide mt-1">
            info.sni.org.in
          </p>
        </div>

        {/* Login Card */}
        <div className="bg-white rounded-3xl shadow-2xl border border-white/40 p-6 sm:p-7">
          {pendingEventHint && (
            <div className="mb-4 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900 font-medium">
              Please sign in to open the shared link.
            </div>
          )}

          <div className="mb-5 text-center">
            <h2 className="font-display text-xl font-bold text-slate-900 tracking-tight">
              {mode === 'login'
                ? 'Sign In'
                : mode === 'signup'
                  ? 'Create Account'
                  : 'Reset Password'}
            </h2>
          </div>

          {error && (
            <div className="mb-4 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs sm:text-sm text-rose-700 font-medium">
              {error}
            </div>
          )}
          {message && (
            <div className="mb-4 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs sm:text-sm text-emerald-700 font-medium">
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

              <div className="my-4 flex items-center gap-3 text-[11px] text-slate-400 font-medium">
                <div className="h-px flex-1 bg-slate-200" />
                <span>OR</span>
                <div className="h-px flex-1 bg-slate-200" />
              </div>
            </>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter name"
                    required
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white pl-10 pr-4 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10 transition"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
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
                <div className="flex items-center justify-between mb-1">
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

          <div className="mt-5 text-center text-xs sm:text-sm text-slate-600">
            {mode === 'login' ? (
              <>
                New user?{' '}
                <button
                  onClick={() => {
                    setMode('signup');
                    setError('');
                    setMessage('');
                  }}
                  className="font-semibold text-blue-700 hover:underline cursor-pointer"
                >
                  Create account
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
