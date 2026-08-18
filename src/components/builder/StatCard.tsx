import type { LucideIcon } from 'lucide-react';
import { Area, AreaChart, ResponsiveContainer } from 'recharts';

import { cn } from '../../lib/utils';

export type StatTone = 'primary' | 'green' | 'star' | 'violet';

const TONES: Record<StatTone, { tint: string; icon: string; stroke: string }> = {
  primary: { tint: 'bg-primary/10', icon: 'text-primary', stroke: '#3a6fdb' },
  green: { tint: 'bg-green/10', icon: 'text-green', stroke: '#1d8a5b' },
  star: { tint: 'bg-star/10', icon: 'text-star', stroke: '#c9a23a' },
  violet: { tint: 'bg-[#6b4fd8]/10', icon: 'text-[#6b4fd8]', stroke: '#6b4fd8' },
};

interface StatCardProps {
  label: string;
  value: string;
  hint?: string;
  icon: LucideIcon;
  tone?: StatTone;
  /** Optional 7-point series; renders a sparkline in the tone's hue. */
  spark?: number[];
}

export function StatCard({ label, value, hint, icon: Icon, tone = 'primary', spark }: StatCardProps) {
  const t = TONES[tone];
  const sparkData = spark?.map((v, i) => ({ i, v }));
  const gradientId = `spark-${tone}`;

  return (
    <div className="group relative overflow-hidden rounded-2xl bg-white border border-black/[0.06] p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition hover:shadow-[0_8px_24px_rgba(0,0,0,0.07)] hover:-translate-y-0.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] text-label uppercase tracking-wider font-medium">{label}</p>
          <p className="text-[28px] leading-none font-semibold text-dark mt-2.5 tracking-tight">{value}</p>
          {hint && <p className="text-xs text-secondary mt-2 truncate">{hint}</p>}
        </div>
        <span className={cn('w-9 h-9 rounded-xl flex items-center justify-center shrink-0', t.tint)}>
          <Icon size={16} className={t.icon} />
        </span>
      </div>

      {sparkData && sparkData.length > 1 && (
        <div className="h-10 -mx-1 mt-3">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={sparkData} margin={{ top: 2, bottom: 0, left: 0, right: 0 }}>
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={t.stroke} stopOpacity={0.22} />
                  <stop offset="100%" stopColor={t.stroke} stopOpacity={0} />
                </linearGradient>
              </defs>
              <Area
                type="monotone"
                dataKey="v"
                stroke={t.stroke}
                strokeWidth={2}
                fill={`url(#${gradientId})`}
                dot={false}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
