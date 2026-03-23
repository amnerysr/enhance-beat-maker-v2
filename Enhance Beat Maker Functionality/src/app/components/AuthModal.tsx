import { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { publicAnonKey } from '/utils/supabase/info';
import { edgeFetch, parseEdgeJson } from '../../lib/serverApi';

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: 'login' | 'signup';
  onClose: () => void;
  onAuthSuccess: (user: any, token: string) => void;
}

export function AuthModal({ isOpen, initialMode = 'login', onClose, onAuthSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const resetForm = () => {
    setName('');
    setEmail('');
    setPassword('');
    setConfirmPassword('');
    setError('');
  };

  const switchMode = (newMode: 'login' | 'signup') => {
    setMode(newMode);
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!email.trim()) return setError('Email is required.');
    if (!password) return setError('Password is required.');
    if (mode === 'signup') {
      if (!name.trim()) return setError('Name is required.');
      if (password.length < 8) return setError('Password must be at least 8 characters.');
      if (password.length > 128) return setError('Password must be at most 128 characters.');
      if (password !== confirmPassword) return setError('Passwords do not match.');
    }

    setLoading(true);
    try {
      if (mode === 'signup') {
        const res = await edgeFetch('/signup', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${publicAnonKey}`,
          },
          body: JSON.stringify({
            email: email.trim(),
            password,
            name: name.trim(),
          }),
        });
        const data = await parseEdgeJson<{ error?: string; user?: unknown }>(res);
        if (!res.ok) {
          setError(
            data.error ||
              `Sign up failed (${res.status}). Check that the server function is deployed.`,
          );
          setLoading(false);
          return;
        }
        // Auto-login after signup
        const { data: signInData, error: signInErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInErr || !signInData.session) {
          setError('Account created! Please log in.');
          switchMode('login');
          setLoading(false);
          return;
        }
        onAuthSuccess(signInData.user, signInData.session.access_token);
        resetForm();
        onClose();
      } else {
        // Login
        const { data: signInData, error: signInErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInErr || !signInData.session) {
          setError(signInErr?.message || 'Invalid email or password.');
          setLoading(false);
          return;
        }
        onAuthSuccess(signInData.user, signInData.session.access_token);
        resetForm();
        onClose();
      }
    } catch (err) {
      console.error('Auth error:', err);
      setError('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(4px)' }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="w-full max-w-md bg-[#09090b] border border-[#3f3f47] rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="relative px-8 pt-8 pb-6 border-b border-[#3f3f47]">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 text-[#71717a] hover:text-white transition-colors w-8 h-8 flex items-center justify-center rounded-lg hover:bg-[#27272a]"
          >
            ✕
          </button>
          <div className="flex items-center gap-2 mb-1">
            <div className="bg-[#8200db] px-2 py-0.5 rounded text-white font-black italic text-sm">SB</div>
            <span className="text-[#71717a] text-sm">Super Beats</span>
          </div>
          <h2 className="text-white text-2xl font-bold">
            {mode === 'login' ? 'Welcome back' : 'Create your account'}
          </h2>
          <p className="text-[#71717a] text-sm mt-1">
            {mode === 'login'
              ? 'Log in to access and save your beats.'
              : 'Join Super Beats and start creating.'}
          </p>
        </div>

        {/* Tab switcher */}
        <div className="flex border-b border-[#3f3f47]">
          <button
            onClick={() => switchMode('login')}
            className="flex-1 py-3 text-sm font-medium transition-colors"
            style={{
              color: mode === 'login' ? '#8200db' : '#71717a',
              borderBottom: mode === 'login' ? '2px solid #8200db' : '2px solid transparent',
            }}
          >
            Log In
          </button>
          <button
            onClick={() => switchMode('signup')}
            className="flex-1 py-3 text-sm font-medium transition-colors"
            style={{
              color: mode === 'signup' ? '#8200db' : '#71717a',
              borderBottom: mode === 'signup' ? '2px solid #8200db' : '2px solid transparent',
            }}
          >
            Sign Up
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="px-8 py-6 flex flex-col gap-4">
          {/* Name – signup only */}
          {mode === 'signup' && (
            <div className="flex flex-col gap-1.5">
              <label className="text-[#a1a1aa] text-sm">Full Name</label>
              <input
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Your name"
                autoComplete="name"
                className="w-full bg-[#18181b] border border-[#3f3f47] rounded-lg px-4 py-2.5 text-white placeholder-[#52525b] outline-none focus:border-[#8200db] transition-colors text-sm"
              />
            </div>
          )}

          {/* Email */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[#a1a1aa] text-sm">Email address</label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              className="w-full bg-[#18181b] border border-[#3f3f47] rounded-lg px-4 py-2.5 text-white placeholder-[#52525b] outline-none focus:border-[#8200db] transition-colors text-sm"
            />
          </div>

          {/* Password */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[#a1a1aa] text-sm">Password</label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder={mode === 'signup' ? 'Min. 8 characters' : '••••••••'}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              className="w-full bg-[#18181b] border border-[#3f3f47] rounded-lg px-4 py-2.5 text-white placeholder-[#52525b] outline-none focus:border-[#8200db] transition-colors text-sm"
            />
          </div>

          {/* Confirm Password – signup only */}
          {mode === 'signup' && (
            <div className="flex flex-col gap-1.5">
              <label className="text-[#a1a1aa] text-sm">Confirm Password</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                placeholder="Repeat your password"
                autoComplete="new-password"
                className="w-full bg-[#18181b] border border-[#3f3f47] rounded-lg px-4 py-2.5 text-white placeholder-[#52525b] outline-none focus:border-[#8200db] transition-colors text-sm"
              />
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="bg-red-950/50 border border-red-800/60 rounded-lg px-4 py-2.5 text-red-400 text-sm">
              {error}
            </div>
          )}

          {/* Submit */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg font-semibold text-white transition-all mt-1 disabled:opacity-50 disabled:cursor-not-allowed"
            style={{
              background: '#8200db',
              boxShadow: '0 0 20px #8200db60',
            }}
          >
            {loading
              ? (mode === 'login' ? 'Logging in...' : 'Creating account...')
              : (mode === 'login' ? 'Log In' : 'Create Account')}
          </button>

          {/* Switch mode link */}
          <p className="text-center text-[#71717a] text-sm">
            {mode === 'login' ? "Don't have an account? " : "Already have an account? "}
            <button
              type="button"
              onClick={() => switchMode(mode === 'login' ? 'signup' : 'login')}
              className="text-[#a855f7] hover:text-[#c084fc] transition-colors"
            >
              {mode === 'login' ? 'Sign up' : 'Log in'}
            </button>
          </p>
        </form>
      </div>
    </div>
  );
}
