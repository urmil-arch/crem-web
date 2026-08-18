import { Link } from 'react-router-dom';
import { MapPin, Plus, MessageSquare, BadgeCheck } from 'lucide-react';

import { Avatar, AvatarImage, AvatarFallback } from '../ui/avatar';
import { Badge } from '../ui/badge';

interface DashboardHeroProps {
  name: string;
  logo: string | null | undefined;
  initials: string;
  city: string | null | undefined;
  yearsInBusiness: number | null | undefined;
  certifications: string[];
  isOwner: boolean;
  liveListings: number | null;
  openInquiries: number;
}

export function DashboardHero({
  name,
  logo,
  initials,
  city,
  yearsInBusiness,
  certifications,
  isOwner,
  liveListings,
  openInquiries,
}: DashboardHeroProps) {
  return (
    <div className="relative overflow-hidden rounded-[28px] bg-dark text-white p-6 md:p-8">
      {/* Two soft radial washes give the flat dark panel depth without an image asset. */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 -right-20 w-[420px] h-[420px] rounded-full opacity-70 blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(58,111,219,0.55) 0%, rgba(58,111,219,0) 70%)' }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-32 left-12 w-[360px] h-[360px] rounded-full opacity-50 blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(107,79,216,0.5) 0%, rgba(107,79,216,0) 70%)' }}
      />

      <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div className="flex items-center gap-4 min-w-0">
          <Avatar className="w-16 h-16 text-xl ring-2 ring-white/15">
            {logo && <AvatarImage src={logo} alt="" />}
            <AvatarFallback className="bg-white/10 text-white">{initials}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight truncate">{name}</h1>
              <Badge className="bg-white/12 text-white border-transparent gap-1">
                <BadgeCheck size={12} /> {isOwner ? 'Owner' : 'Team member'}
              </Badge>
            </div>
            <p className="text-sm text-white/60 flex items-center gap-1.5 mt-1.5">
              <MapPin size={13} />
              {city ?? 'Location not set'}
              {yearsInBusiness != null && ` · ${yearsInBusiness} years active`}
            </p>
            {certifications.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-3">
                {certifications.map((cert) => (
                  <Badge key={cert} className="bg-white/10 text-white/80 border-transparent">
                    {cert}
                  </Badge>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden sm:flex items-stretch gap-3 mr-1">
            <div className="rounded-2xl bg-white/[0.07] px-4 py-3 min-w-[92px]">
              <p className="text-[11px] uppercase tracking-wider text-white/50">Live</p>
              <p className="text-xl font-semibold mt-0.5 tabular-nums">{liveListings ?? '—'}</p>
            </div>
            <div className="rounded-2xl bg-white/[0.07] px-4 py-3 min-w-[92px]">
              <p className="text-[11px] uppercase tracking-wider text-white/50">Unread</p>
              <p className="text-xl font-semibold mt-0.5 tabular-nums">{openInquiries}</p>
            </div>
          </div>

          <Link
            to="/builder/inquiries"
            className="inline-flex items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-5 py-3 text-sm font-medium transition hover:bg-white/[0.12]"
          >
            <MessageSquare size={16} /> Inquiries
          </Link>
          <Link
            to="/builder/listings/new"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-medium text-dark transition hover:bg-white/90"
          >
            <Plus size={16} /> New listing Request
          </Link>
        </div>
      </div>
    </div>
  );
}
