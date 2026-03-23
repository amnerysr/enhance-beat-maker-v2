import { useState } from 'react';
import { edgeFetch, parseEdgeJson } from '../../lib/serverApi';
import { supabase } from '../../lib/supabase';

interface PrivacyPageProps {
  accessToken: string | null;
  userEmail?: string | null;
  onBack: () => void;
  onAccountDeleted: () => void;
}

export function PrivacyPage({
  accessToken,
  userEmail,
  onBack,
  onAccountDeleted,
}: PrivacyPageProps) {
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleDeleteAccount = async () => {
    if (!accessToken) return;
    if (
      !window.confirm(
        'Delete your account permanently? All saved beats will be removed. This cannot be undone.',
      )
    ) {
      return;
    }
    if (
      !window.confirm(
        'This is your last chance. Your account and saved beats will be deleted forever.',
      )
    ) {
      return;
    }
    setDeleteError(null);
    setDeleting(true);
    try {
      const res = await edgeFetch('/delete-account', {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await parseEdgeJson<{ error?: string }>(res);
      if (!res.ok) {
        setDeleteError(data.error || `Request failed (${res.status})`);
        setDeleting(false);
        return;
      }
      await supabase.auth.signOut();
      onAccountDeleted();
      onBack();
    } catch {
      setDeleteError('Network error. Please try again.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#18181b] text-[#e4e4e7] flex flex-col">
      <header className="border-b border-[#3f3f47] px-6 py-4 flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="text-sm text-[#a855f7] hover:text-[#c084fc] transition-colors"
        >
          ← Back to app
        </button>
      </header>
      <main className="flex-1 max-w-2xl mx-auto px-6 py-10">
        <h1 className="text-2xl font-bold text-white mb-6">Privacy &amp; data</h1>
        <p className="text-[#a1a1aa] text-sm leading-relaxed mb-4">
          Super Beats (&quot;the app&quot;) is a browser-based drum sequencer. This page
          describes what we store and how it is used.
        </p>
        <h2 className="text-lg font-semibold text-white mt-8 mb-3">What we collect</h2>
        <ul className="list-disc pl-5 text-sm text-[#a1a1aa] space-y-2">
          <li>
            <strong className="text-[#e4e4e7]">Account:</strong> email address and display
            name you provide at sign-up, processed by Supabase Authentication.
          </li>
          <li>
            <strong className="text-[#e4e4e7]">Saved beats:</strong> when you are signed in
            and save a beat, we store the beat name, tempo (BPM), swing, and sequencer
            pattern data needed to reload your work.
          </li>
          <li>
            <strong className="text-[#e4e4e7]">Technical:</strong> your browser talks to
            Supabase over HTTPS; our hosting provider may log standard request metadata
            (for example IP address, timestamps) according to their policies.
          </li>
        </ul>
        <h2 className="text-lg font-semibold text-white mt-8 mb-3">Why we use it</h2>
        <p className="text-[#a1a1aa] text-sm leading-relaxed mb-4">
          We use this information to operate the service: authenticate you, sync saved
          beats to your account, and keep the app secure and reliable. We do not sell your
          personal data.
        </p>
        <h2 className="text-lg font-semibold text-white mt-8 mb-3">Retention &amp; deletion</h2>
        <p className="text-[#a1a1aa] text-sm leading-relaxed mb-4">
          Saved beats remain until you delete them in the app or delete your account.
          You can remove individual beats from the save panel at any time.
        </p>
        {accessToken ? (
          <div className="mt-6 p-4 rounded-xl border border-[#3f3f47] bg-[#09090b]">
            <h3 className="text-base font-semibold text-white mb-2">Delete your account</h3>
            <p className="text-[#a1a1aa] text-sm mb-4">
              {userEmail
                ? `Signed in as ${userEmail}. Deleting your account removes all saved beats and your login.`
                : 'Deleting your account removes all saved beats and your login.'}
            </p>
            {deleteError && (
              <p className="text-red-400 text-sm mb-3" role="alert">
                {deleteError}
              </p>
            )}
            <button
              type="button"
              disabled={deleting}
              onClick={handleDeleteAccount}
              className="px-4 py-2 rounded-lg text-sm font-medium border border-red-800 text-red-300 hover:bg-red-950/50 transition-colors disabled:opacity-50"
            >
              {deleting ? 'Deleting…' : 'Delete my account'}
            </button>
          </div>
        ) : (
          <p className="text-[#a1a1aa] text-sm mt-4">
            To delete your entire account and all saved beats, sign in and return to this
            page — the delete option will appear here.
          </p>
        )}
        <h2 className="text-lg font-semibold text-white mt-8 mb-3">Processors</h2>
        <p className="text-[#a1a1aa] text-sm leading-relaxed mb-4">
          Authentication and data storage are provided by{' '}
          <a
            href="https://supabase.com/privacy"
            className="text-[#a855f7] hover:underline"
            target="_blank"
            rel="noopener noreferrer"
          >
            Supabase
          </a>
          . Your site host (for example Vercel, Netlify, or Cloudflare) processes requests
          when you load the app.
        </p>
        <p className="text-[#71717a] text-xs mt-10">
          Last updated March 2025. For privacy questions, contact the site operator using
          the contact details they publish for this deployment.
        </p>
      </main>
    </div>
  );
}
