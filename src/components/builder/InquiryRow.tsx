import { Link } from 'react-router-dom';

import { Avatar, AvatarImage, AvatarFallback } from '../ui/avatar';
import { formatRelativeTime } from '../../lib/format';
import type { ApiInquiry } from '../../services/inquiriesApi';

export function InquiryRow({ inquiry }: { inquiry: ApiInquiry }) {
  const buyerLabel = inquiry.buyerName || inquiry.buyerPhone;
  const initials = buyerLabel
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <Link
      to={`/builder/inquiries?id=${inquiry._id}`}
      className="group flex items-start gap-3 rounded-2xl p-3 -mx-3 transition hover:bg-light"
    >
      <span className="relative shrink-0">
        <Avatar className="w-10 h-10 text-xs">
          {inquiry.buyerAvatarUrl && <AvatarImage src={inquiry.buyerAvatarUrl} alt="" />}
          <AvatarFallback>{initials}</AvatarFallback>
        </Avatar>
        {inquiry.unreadByBuilder > 0 && (
          <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-green ring-2 ring-white" />
        )}
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-medium text-dark truncate group-hover:text-primary">{buyerLabel}</p>
          <span className="text-[11px] text-label shrink-0">
            {formatRelativeTime(inquiry.lastMessageAt)}
          </span>
        </div>
        <p className="text-xs text-secondary truncate mt-0.5">{inquiry.projectName}</p>
        {inquiry.lastMessage && (
          <p className="text-xs text-label truncate mt-1">{inquiry.lastMessage}</p>
        )}
      </div>
    </Link>
  );
}
