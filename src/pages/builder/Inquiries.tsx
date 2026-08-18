import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Loader2, MessageSquare, Search } from 'lucide-react';
import { cn } from '../../lib/utils';
import { formatRelativeTime } from '../../lib/format';
import { ApiError } from '../../lib/api';
import { InquiryThread } from '../../components/inquiry/InquiryThread';
import { InquiryStatusPill } from '../../components/inquiry/InquiryStatusPill';
import {
  closeInquiry,
  getBuilderInquiry,
  listBuilderInquiries,
  sendBuilderReply,
  type ApiInquiry,
} from '../../services/inquiriesApi';

/**
 * Leads for the signed-in builder's company.
 *
 * Every call is company-scoped server-side, so a second login under the same
 * company picks up conversations the first one started — the same rule that
 * lets any login edit the company's listings.
 *
 * "Needs a reply" is deliberately a separate filter from status rather than a
 * fourth status value: a thread that was answered last week and has a new buyer
 * message today is REPLIED and still owed an answer.
 */

type FilterValue = 'ALL' | 'AWAITING' | 'NEW' | 'REPLIED' | 'CLOSED';

const FILTERS: { label: string; value: FilterValue }[] = [
  { label: 'All', value: 'ALL' },
  { label: 'Needs a reply', value: 'AWAITING' },
  { label: 'New', value: 'NEW' },
  { label: 'Replied', value: 'REPLIED' },
  { label: 'Closed', value: 'CLOSED' },
];

export function BuilderInquiries() {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedId = searchParams.get('id');

  const [filter, setFilter] = useState<FilterValue>('ALL');
  const [query, setQuery] = useState('');
  // Debounced so a keystroke does not fire a request per character.
  const [search, setSearch] = useState('');

  const [inquiries, setInquiries] = useState<ApiInquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [thread, setThread] = useState<ApiInquiry | null>(null);
  const [threadLoading, setThreadLoading] = useState(false);
  const [threadError, setThreadError] = useState('');
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setSearch(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await listBuilderInquiries({
        limit: 50,
        status: filter === 'ALL' || filter === 'AWAITING' ? undefined : filter,
        awaitingReply: filter === 'AWAITING',
        search: search || undefined,
      });
      setInquiries(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load inquiries');
    } finally {
      setLoading(false);
    }
  }, [filter, search]);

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
        const data = await getBuilderInquiry(selectedId as string);
        if (cancelled) return;
        setThread(data);
        setInquiries((rows) =>
          rows.map((row) => (row._id === data._id ? { ...row, unreadByBuilder: 0 } : row)),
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

  function applyUpdate(updated: ApiInquiry) {
    setThread(updated);
    setInquiries((rows) =>
      rows.map((row) => (row._id === updated._id ? { ...updated, messages: undefined } : row)),
    );
  }

  async function handleReply(message: string) {
    if (!thread) return;
    applyUpdate(await sendBuilderReply(thread._id, message));
  }

  async function handleClose() {
    if (!thread) return;
    if (!window.confirm('Close this inquiry? The buyer will not be able to reply to this thread.')) return;

    setClosing(true);
    try {
      applyUpdate(await closeInquiry(thread._id));
    } catch (err) {
      window.alert(err instanceof ApiError ? err.message : 'Could not close this inquiry');
    } finally {
      setClosing(false);
    }
  }

  return (
    <div className="pt-6 pb-8">
      <div className="mb-6">
        <h1 className="text-4xl font-bold tracking-tighter text-dark">
          <span className="text-label">|</span>Inquiries
        </h1>
        <p className="text-secondary mt-2 text-sm">
          Buyers who asked about your listings. Replies go straight to them.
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
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,400px)_1fr] gap-6 items-start">
          <div className="rounded-[28px] border border-black/[0.06] overflow-hidden flex flex-col">
            <div className="p-4 space-y-3 border-b border-black/[0.06]">
              <div className="flex items-center gap-2 bg-light border border-black/10 rounded-full px-4 py-2.5">
                <Search size={15} className="text-label shrink-0" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by buyer, phone or project"
                  className="bg-transparent outline-none text-sm text-dark placeholder:text-label flex-1"
                />
                {loading && <Loader2 size={14} className="animate-spin text-label shrink-0" />}
              </div>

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
                    {filter === 'ALL' && !search ? 'No inquiries yet' : 'Nothing matches this filter'}
                  </p>
                  <p className="text-secondary text-sm mt-1">
                    Buyers can only inquire about listings that are live.{' '}
                    <Link to="/builder/listings" className="text-primary font-medium">
                      Check your listings
                    </Link>
                  </p>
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
                  <Avatar
                    name={inquiry.buyerName || inquiry.buyerPhone}
                    url={inquiry.buyerAvatarUrl}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-medium text-dark truncate">
                        {inquiry.buyerName || inquiry.buyerPhone}
                      </span>
                      <span className="text-[11px] text-label shrink-0">
                        {formatRelativeTime(inquiry.lastMessageAt)}
                      </span>
                    </span>
                    <span className="block text-xs text-secondary truncate mt-0.5">
                      {inquiry.projectName}
                    </span>
                    <span className="block text-sm text-secondary truncate mt-1.5">
                      {inquiry.lastMessageBy === 'BUILDER' && 'You: '}
                      {inquiry.lastMessage}
                    </span>
                    <span className="flex items-center gap-2 mt-2">
                      <InquiryStatusPill inquiry={inquiry} />
                      {inquiry.unreadByBuilder > 0 && (
                        <span className="text-xs font-medium rounded-full px-2 py-0.5 bg-primary text-white">
                          {inquiry.unreadByBuilder} new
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
                <p className="text-secondary text-sm mt-2">Select an inquiry to read and reply.</p>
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
              <>
                {thread.status !== 'CLOSED' && (
                  <div className="px-5 pt-4 flex justify-end">
                    <button
                      onClick={() => void handleClose()}
                      disabled={closing}
                      className="text-xs font-medium text-secondary hover:text-dark inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <CheckCircle2 size={14} />
                      {closing ? 'Closing…' : 'Mark as handled'}
                    </button>
                  </div>
                )}
                <InquiryThread
                  inquiry={thread}
                  viewerSide="BUILDER"
                  onSend={handleReply}
                  disabledReason={
                    thread.status === 'CLOSED' ? 'This inquiry is closed. Neither side can add messages.' : undefined
                  }
                />
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Avatar({ name, url }: { name: string; url?: string | null }) {
  return url ? (
    <img src={url} alt="" className="w-10 h-10 shrink-0 rounded-full object-cover" />
  ) : (
    <span className="w-10 h-10 shrink-0 rounded-full bg-dark text-white text-sm font-semibold flex items-center justify-center">
      {name.charAt(0).toUpperCase()}
    </span>
  );
}
