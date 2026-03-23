import { useEffect, useState } from 'react';
import { Toaster } from 'sonner';
import { isSupabaseConfigured } from '/utils/supabase/info';
import Navbar from '../imports/Navbar';
import { BeatMaker } from './components/beat-maker/BeatMaker';
import { AuthModal } from './components/AuthModal';
import { PrivacyPage } from './components/PrivacyPage';
import { supabase } from '../lib/supabase';

export default function App() {
  const [user, setUser] = useState<any | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'signup'>('login');
  const [privacyOpen, setPrivacyOpen] = useState(false);

  useEffect(() => {
    const syncPrivacy = () => {
      setPrivacyOpen(window.location.hash === '#privacy');
    };
    syncPrivacy();
    window.addEventListener('hashchange', syncPrivacy);
    return () => window.removeEventListener('hashchange', syncPrivacy);
  }, []);

  // Restore session on mount
  useEffect(() => {
    if (!isSupabaseConfigured) return;

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        setUser(session.user);
        setAccessToken(session.access_token);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        setUser(session.user);
        setAccessToken(session.access_token);
      } else {
        setUser(null);
        setAccessToken(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleOpenLogin = () => {
    setAuthModalMode('login');
    setAuthModalOpen(true);
  };

  const handleOpenSignUp = () => {
    setAuthModalMode('signup');
    setAuthModalOpen(true);
  };

  const handleAuthSuccess = (authUser: any, token: string) => {
    setUser(authUser);
    setAccessToken(token);
    setAuthModalOpen(false);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setAccessToken(null);
  };

  const openPrivacy = () => {
    window.location.hash = '#privacy';
  };

  const closePrivacy = () => {
    const path = `${window.location.pathname}${window.location.search}`;
    window.history.replaceState(null, '', path);
    setPrivacyOpen(false);
  };

  if (!isSupabaseConfigured) {
    return (
      <div className="min-h-screen bg-[#18181b] text-white flex items-center justify-center p-8">
        <div className="max-w-lg text-center space-y-3">
          <h1 className="text-xl font-semibold">Supabase configuration required</h1>
          <p className="text-[#a1a1aa] text-sm leading-relaxed">
            Copy <code className="text-[#e4e4e7]">.env.example</code> to{' '}
            <code className="text-[#e4e4e7]">.env.local</code> and set{' '}
            <code className="text-[#e4e4e7]">VITE_SUPABASE_PROJECT_ID</code> and{' '}
            <code className="text-[#e4e4e7]">VITE_SUPABASE_ANON_KEY</code>. Production
            builds also require these variables at build time.
          </p>
        </div>
      </div>
    );
  }

  if (privacyOpen) {
    return (
      <PrivacyPage
        accessToken={accessToken}
        userEmail={user?.email}
        onBack={closePrivacy}
        onAccountDeleted={() => {
          setUser(null);
          setAccessToken(null);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#18181b] flex flex-col">
      <Toaster richColors position="top-center" />
      <div className="h-[80px] flex-shrink-0 relative">
        <Navbar
          onLoginClick={handleOpenLogin}
          onSignUpClick={handleOpenSignUp}
          onPrivacyClick={openPrivacy}
          user={user}
          onLogout={handleLogout}
        />
      </div>

      <div className="flex-1">
        <BeatMaker user={user} accessToken={accessToken} />
      </div>

      <AuthModal
        isOpen={authModalOpen}
        initialMode={authModalMode}
        onClose={() => setAuthModalOpen(false)}
        onAuthSuccess={handleAuthSuccess}
      />
    </div>
  );
}
