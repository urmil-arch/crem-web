import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Loader2, MessageSquare } from 'lucide-react';
import { cn } from '../../lib/utils';
import { formatRelativeTime } from '../../lib/format';
import { ApiError } from '../../lib/api';
import { InquiryThread } from '../../components/inquiry/InquiryThread';
import { InquiryStatusPill } from '../../components/inquiry/InquiryStatusPill';
import {
  getMyInquiry,
  listMyInquiries,
  sendBuyerMessage,
  type ApiInquiry,
  type InquiryStatus,
} from '../../services/inquiriesApi';

/**
 * The buyer's conversations with builders.
 *
 * A list row carries no messages (the API omits them there), so opening a
 * thread is a second request — which is also what marks the builder's messages
 * read, so it must not be skipped or served from a cache.
 *
 * The open thread lives in the query string rather than component state so a
 * conversation is linkable and survives a refresh.
 */

const FILTERS: { label: string; value: InquiryStatus | 'ALL' }[] = [
  { label: 'All', value: 'ALL' },
  { label: 'Not answered yet', value: 'NEW' },
  { label: 'Replied', value: 'REPLIED' },
  { label: 'Closed', value: 'CLOSED' },
];

const PLACEHOLDER =
  'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=200&q=70';

export function BuyerInquiries() {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedId = searchParams.get('id');

  const [filter, setFilter] = useState<InquiryStatus | 'ALL'>('ALL');
  const [inquiries, setInquiries] = useState<ApiInquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [thread, setThread] = useState<ApiInquiry | null>(null);
  const [threadLoading, setThreadLoading] = useState(false);
  const [threadError, setThreadError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await listMyInquiries({
        limit: 50,
        status: filter === 'ALL' ? undefined : filter,
      });
      setInquiries(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load your inquiries');
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!selectedId) {
      setThread(null);
      return;
    }
    let cancelled = false;

    async function run() {
      setThreadLoading(true);
      setThreadError('');
      try {
        const data = await getMyInquiry(selectedId as string);
        if (cancelled) return;
        setThread(data);
        // The row's unread badge is stale the moment this resolves — opening a
        // thread is what clears it server-side.
        setInquiries((rows) =>
          rows.map((row) => (row._id === data._id ? { ...row, unreadByBuyer: 0 } : row)),
        );
      } catch (err) {
        if (!cancelled) setThreadError(err instanceof ApiError ? err.message : 'Could not open this inquiry');
      } finally {
        if (!cancelled) setThreadLoading(false);
      }
    }

    void run();
    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  async function handleSend(message: string) {
    if (!thread) return;
    const updated = await sendBuyerMessage(thread._id, message);
    setThread(updated);
    // messages stripped from the row: a list row never carries them, and
    // leaving them attached would make the two shapes silently diverge.
    setInquiries((rows) =>
      rows.map((row) => (row._id === updated._id ? { ...updated, messages: undefined } : row)),
    );
  }

  return (
    <div className="pt-6 pb-8">
      <div className="mb-8">
        <h1 className="text-4xl font-bold tracking-tighter text-dark">
          <span className="text-label">|</span>Inquiries
        </h1>
        <p className="text-secondary mt-2 text-sm">
          Questions you have sent to builders, and their replies.
        </p>
      </div>

      {error && (
        <div className="text-sm">
          <p className="text-red-600">{error}</p>
          <button onClick={() => void load()} className="mt-2 text-primary font-medium">
            Try again
          </button>
        </div>
      )}

      {!error && (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,380px)_1fr] gap-6 items-start">
          <div className="rounded-[28px] border border-black/[0.06] overflow-hidden flex flex-col">
            <div className="p-4 border-b border-black/[0.06]">
              <div className="flex flex-wrap gap-2">
                {FILTERS.map((option) => (
                  <button
                    key={option.value}
                    onClick={() => setFilter(option.value)}
                    className={cn(
                      'text-xs font-medium px-3.5 py-1.5 rounded-full border transition',
                      filter === option.value
                        ? 'bg-dark text-white border-dark'
                        : 'border-black/10 text-secondary hover:text-dark',
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y divide-black/[0.06] overflow-y-auto max-h-[70vh]">
              {loading && inquiries.length === 0 && (
                <div className="flex items-center justify-center gap-2 text-secondary text-sm py-10">
                  <Loader2 size={16} className="animate-spin" /> Loading inquiries…
                </div>
              )}

              {!loading && inquiries.length === 0 && (
                <div className="py-16 px-6 text-center">
                  <MessageSquare size={22} className="mx-auto text-label" />
                  <p className="text-dark font-medium mt-3">
                    {filter === 'ALL' ? 'No inquiries yet' : 'Nothing in this filter'}
                  </p>
                  <p className="text-secondary text-sm mt-1">
                    Open a project and ask the builder a question — it will show up here.
                  </p>
                  <Link to="/projects" className="inline-block mt-4 text-primary text-sm font-medium">
                    Browse projects
                  </Link>
                </div>
              )}

              {inquiries.map((inquiry) => (
                <button
                  key={inquiry._id}
                  onClick={() => setSearchParams({ id: inquiry._id }, { replace: true })}
                  className={cn(
                    'w-full text-left px-4 py-4 flex gap-3 transition',
                    selectedId === inquiry._id ? 'bg-primary/[0.06]' : 'hover:bg-black/[0.02]',
                  )}
                >
                  <span
                    className="w-12 h-12 shrink-0 rounded-xl bg-cover bg-center bg-black/[0.04]"
                    style={{ backgroundImage: `url(${inquiry.projectImageUrl ?? PLACEHOLDER})` }}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-medium text-dark truncate">{inquiry.projectName}</span>
                      <span className="text-[11px] text-label shrink-0">
                        {formatRelativeTime(inquiry.lastMessageAt)}
                      </span>
                    </span>
                    <span className="block text-xs text-secondary truncate mt-0.5">
                      {inquiry.builderName ??
                        [inquiry.projectLocality, inquiry.projectCity].filter(Boolean).join(', ')}
                    </span>
                    <span className="block text-sm text-secondary truncate mt-1.5">
                      {inquiry.lastMessageBy === 'BUYER' && 'You: '}
                      {inquiry.lastMessage}
                    </span>
                    <span className="flex items-center gap-2 mt-2">
                      <InquiryStatusPill inquiry={inquiry} />
                      {inquiry.unreadByBuyer > 0 && (
                        <span className="text-xs font-medium rounded-full px-2 py-0.5 bg-primary text-white">
                          {inquiry.unreadByBuyer} new
                        </span>
                      )}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-[28px] border border-black/[0.06] h-[70vh] min-h-[420px] flex flex-col overflow-hidden">
            {!selectedId && (
              <div className="flex-1 flex flex-col items-center justify-center text-center px-6">
                <MessageSquare size={22} className="text-label" />
                <p className="text-secondary text-sm mt-2">Select an inquiry to read the conversation.</p>
              </div>
            )}
            {selectedId && threadLoading && !thread && (
              <div className="flex-1 flex items-center justify-center gap-2 text-secondary text-sm">
                <Loader2 size={16} className="animate-spin" /> Loading conversation…
              </div>
            )}
            {selectedId && threadError && (
              <div className="flex-1 flex items-center justify-center text-sm text-red-600 px-6 text-center">
                {threadError}
              </div>
            )}
            {thread && (
              <InquiryThread
                inquiry={thread}
                viewerSide="BUYER"
                onSend={handleSend}
                disabledReason={
                  thread.status === 'CLOSED'
                    ? 'The builder closed this inquiry. Ask again from the project page to start a new one.'
                    : undefined
                }
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
