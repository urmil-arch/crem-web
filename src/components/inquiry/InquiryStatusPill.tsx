import { cn } from '../../lib/utils';
import type { ApiInquiry } from '../../services/inquiriesApi';

/**
 * Status as both sides understand it.
 *
 * "Awaiting reply" wins over REPLIED when the buyer has written since the last
 * builder message: the thread has been answered before, but right now it is
 * waiting, and that is the state that matters on a list.
 */
export function InquiryStatusPill({ inquiry }: { inquiry: Pick<ApiInquiry, 'status' | 'isAwaitingReply'> }) {
  const { label, className } =
    inquiry.status === 'CLOSED'
      ? { label: 'Closed', className: 'bg-black/[0.06] text-secondary' }
      : inquiry.status === 'NEW'
        ? { label: 'New', className: 'bg-green/10 text-green' }
        : inquiry.isAwaitingReply
          ? { label: 'Awaiting reply', className: 'bg-star/15 text-star' }
          : { label: 'Replied', className: 'bg-primary/10 text-primary' };

  return (
    <span className={cn('text-xs font-medium rounded-full px-2.5 py-1 shrink-0', className)}>{label}</span>
  );
}
