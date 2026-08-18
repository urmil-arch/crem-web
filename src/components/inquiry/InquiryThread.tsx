import { useEffect, useRef, useState } from 'react';
import { Loader2, Send } from 'lucide-react';
import { cn } from '../../lib/utils';
import { formatMessageTime } from '../../lib/format';
import { INQUIRY_TYPE_LABELS, type ApiInquiry, type MessageSender } from '../../services/inquiriesApi';

/**
 * One conversation, rendered identically for both surfaces.
 *
 * `viewerSide` is the only difference between the buyer's and the builder's
 * view: whichever side is looking gets the right-aligned bubbles. Both read the
 * same thread, in the same order, so a message can never appear on one side and
 * not the other — which is exactly what two copies of this component would
 * eventually produce.
 */
export function InquiryThread({
  inquiry,
  viewerSide,
  onSend,
  disabledReason,
}: {
  inquiry: ApiInquiry;
  viewerSide: MessageSender;
  onSend: (message: string) => Promise<void>;
  /** Set when the composer must be inert — a closed thread, typically. */
  disabledReason?: string;
}) {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  const messages = inquiry.messages ?? [];

  useEffect(() => {
    // Anchored to the count rather than the id: the id is stable while a reply
    // is appended, and this must fire on every new message.
    endRef.current?.scrollIntoView({ block: 'nearest' });
  }, [messages.length, inquiry._id]);

  async function handleSend() {
    const message = draft.trim();
    if (!message || sending) return;

    setSending(true);
    setError('');
    try {
      await onSend(message);
      // Cleared only after the server accepted it, so a failed send does not
      // lose what the user typed.
      setDraft('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send the message');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="px-5 py-4 border-b border-black/[0.06] shrink-0">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-semibold text-dark truncate">{inquiry.projectName}</p>
            <p className="text-xs text-secondary mt-0.5 truncate">
              {viewerSide === 'BUILDER'
                ? `${inquiry.buyerName || 'Buyer'} · ${inquiry.buyerPhone}`
                : [inquiry.projectLocality, inquiry.projectCity].filter(Boolean).join(', ') ||
                  inquiry.builderName ||
                  ''}
            </p>
          </div>
          <span className="text-xs font-medium rounded-full px-3 py-1 bg-black/[0.04] text-secondary shrink-0">
            {INQUIRY_TYPE_LABELS[inquiry.type]}
          </span>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-3">
        {messages.length === 0 && <p className="text-sm text-secondary">No messages yet.</p>}
        {messages.map((message) => {
          const mine = message.sender === viewerSide;
          const avatarUrl = message.sender === 'BUYER' ? inquiry.buyerAvatarUrl : inquiry.builderAvatarUrl;
          const avatarName =
            message.sender === 'BUYER' ? inquiry.buyerName || inquiry.buyerPhone : inquiry.builderName || 'Builder';
          return (
            <div key={message._id} className={cn('flex items-end gap-2', mine ? 'justify-end' : 'justify-start')}>
              {!mine && <MessageAvatar url={avatarUrl} name={avatarName} />}
              <div className={cn('max-w-[78%] flex flex-col', mine ? 'items-end' : 'items-start')}>
                <div
                  className={cn(
                    'rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap break-words',
                    mine ? 'bg-dark text-white' : 'bg-black/[0.04] text-dark',
                  )}
                >
                  {message.body}
                </div>
                <p className={cn('text-[11px] text-label mt-1', mine ? 'text-right' : 'text-left')}>
                  {formatMessageTime(message.sentAt)}
                </p>
              </div>
              {mine && <MessageAvatar url={avatarUrl} name={avatarName} />}
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      <div className="px-5 py-4 border-t border-black/[0.06] shrink-0">
        {disabledReason ? (
          <p className="text-sm text-secondary text-center py-1">{disabledReason}</p>
        ) : (
          <>
            <div className="flex items-end gap-2">
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  // Enter sends, Shift+Enter breaks the line — the convention
                  // every messaging UI uses, and a reply is usually one line.
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSend();
                  }
                }}
                rows={2}
                maxLength={2000}
                placeholder={viewerSide === 'BUILDER' ? 'Write a reply…' : 'Type your message…'}
                className="flex-1 resize-none bg-white rounded-xl border border-black/[0.08] px-3.5 py-2.5 text-sm text-dark placeholder:text-label outline-none focus:border-primary/40 transition-colors"
              />
              <button
                onClick={() => void handleSend()}
                disabled={sending || !draft.trim()}
                className="w-11 h-11 shrink-0 rounded-full bg-primary text-white flex items-center justify-center transition disabled:opacity-40 hover:bg-primary/90"
                aria-label="Send message"
              >
                {sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
              </button>
            </div>
            {error && <p className="text-xs text-red-600 mt-2">{error}</p>}
          </>
        )}
      </div>
    </div>
  );
}

function MessageAvatar({ url, name }: { url?: string | null; name: string }) {
  return url ? (
    <img src={url} alt="" className="w-7 h-7 rounded-full object-cover shrink-0" />
  ) : (
    <span className="w-7 h-7 shrink-0 rounded-full bg-black/[0.06] text-secondary text-xs font-semibold flex items-center justify-center">
      {name.charAt(0).toUpperCase()}
    </span>
  );
}
