import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Loader2, LogIn, Send } from 'lucide-react';
import { cn } from '../../lib/utils';
import { ApiError } from '../../lib/api';
import { getUser } from '../../services/auth';
import { createInquiry, QUICK_QUESTIONS, type InquiryType } from '../../services/inquiriesApi';

/**
 * The "ask the builder" box on a project page.
 *
 * Only a buyer token can create an inquiry — the endpoint 403s anything else —
 * so the three cases are handled up front rather than letting someone type a
 * message and then be told it cannot be sent: signed out gets a sign-in
 * prompt, a builder or admin gets an explanation, a buyer gets the composer.
 *
 * A second inquiry on a listing the buyer already asked about appends to that
 * thread server-side, so this deliberately does not check for an existing one:
 * the button always works and never creates a duplicate lead.
 */
export function InquiryComposer({
  projectId,
  projectName,
  builderName,
}: {
  /** Id or slug — whichever the page was routed with. */
  projectId: string;
  projectName: string;
  builderName: string;
}) {
  const user = getUser();
  const [type, setType] = useState<InquiryType>('GENERAL');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [sentId, setSentId] = useState<string | null>(null);

  if (!user) {
    return (
      <Shell>
        <p className="text-sm text-stone-body">
          Sign in to ask {builderName} about {projectName}. Your questions and their replies stay in one
          place under Inquiries.
        </p>
        <Link
          to="/login"
          className="mt-4 inline-flex items-center gap-2 bg-stone-ink text-white text-sm font-semibold px-5 py-2.5 hover:bg-stone-ink/90 transition"
        >
          <LogIn size={15} /> Sign in to inquire
        </Link>
      </Shell>
    );
  }

  if (user.role !== 'buyer') {
    return (
      <Shell>
        <p className="text-sm text-stone-body">
          Inquiries come from buyer accounts only. You are signed in as a {user.role}
          {user.role === 'builder' ? ' — your own inquiries are under Inquiries in the builder area.' : '.'}
        </p>
      </Shell>
    );
  }

  if (sentId) {
    return (
      <Shell>
        <div className="flex items-start gap-3">
          <CheckCircle2 size={20} className="text-success-text shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-stone-ink">Sent to {builderName}</p>
            <p className="text-sm text-stone-body mt-1">
              They typically reply within a few hours. You will see the reply under Inquiries.
            </p>
            <div className="flex flex-wrap items-center gap-4 mt-4">
              <Link
                to={`/buyer/inquiries?id=${sentId}`}
                className="inline-flex items-center bg-stone-ink text-white text-sm font-semibold px-5 py-2.5 hover:bg-stone-ink/90 transition"
              >
                Open the conversation
              </Link>
              <button
                onClick={() => {
                  setSentId(null);
                  setMessage('');
                  setType('GENERAL');
                }}
                className="text-sm font-semibold text-accent-blue"
              >
                Ask something else
              </button>
            </div>
          </div>
        </div>
      </Shell>
    );
  }

  async function handleSend() {
    const body = message.trim();
    if (!body || sending) return;

    setSending(true);
    setError('');
    try {
      const inquiry = await createInquiry({ projectId, type, message: body });
      setSentId(inquiry._id);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send your inquiry');
    } finally {
      setSending(false);
    }
  }

  return (
    <Shell>
      <p className="text-xs font-semibold text-stone-label uppercase tracking-wide">Quick questions</p>
      <div className="flex flex-wrap gap-2 mt-3">
        {QUICK_QUESTIONS.map((chip) => (
          <button
            key={chip.type}
            onClick={() => {
              // Toggling off returns to a plain question rather than leaving a
              // chip's canned text behind under a GENERAL type.
              const active = type === chip.type;
              setType(active ? 'GENERAL' : chip.type);
              setMessage(active ? '' : chip.message);
            }}
            className={cn(
              'text-sm font-medium px-4 py-1.5 border transition',
              type === chip.type
                ? 'bg-stone-ink text-white border-stone-ink'
                : 'border-stone-border text-stone-body hover:text-stone-ink',
            )}
          >
            {chip.label}
          </button>
        ))}
      </div>

      <div className="flex items-end gap-2 mt-4">
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={3}
          maxLength={2000}
          placeholder="Type your question…"
          className="flex-1 resize-none bg-white border border-stone-border px-3.5 py-2.5 text-sm text-stone-ink placeholder:text-stone-label outline-none focus:border-accent-blue/50 transition-colors"
        />
        <button
          onClick={() => void handleSend()}
          disabled={sending || !message.trim()}
          className="w-11 h-11 shrink-0 bg-accent-blue text-white flex items-center justify-center transition disabled:opacity-40 hover:bg-accent-blue/90"
          aria-label="Send inquiry"
        >
          {sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
        </button>
      </div>

      {error && <p className="text-xs text-red-600 mt-2">{error}</p>}
      <p className="text-xs text-stone-label mt-3">
        Goes to {builderName}'s sales team along with your name and phone number.
      </p>
    </Shell>
  );
}

/**
 * Restyled 2026-08-11 to the "stone" page's sharp-cornered, hairline-bordered
 * look (this component has exactly one consumer — `ProjectDetail.tsx` — so
 * this changes nothing elsewhere). Same `GlassCard`-free shell everywhere
 * else on that page now uses.
 */
function Shell({ children }: { children: React.ReactNode }) {
  return <div className="border border-stone-border bg-stone-card p-7 max-w-3xl">{children}</div>;
}
