import { useEffect, useRef, useState } from 'react';
import { Area, AreaChart, CartesianGrid, Tooltip, XAxis } from 'recharts';
import { ChartContainer, type ChartConfig } from '../ui/chart';
import { cn } from '../../lib/utils';

export interface TrendPoint {
  label: string;
  value: number;
}

/**
 * A single-series area chart for a project's price/sales history — same mark
 * spec as RevenueChart (thin stroke, gradient fill, rounded active dot,
 * recessive grid), but parametrized by color and value formatting instead of
 * being hardcoded to "Revenue" in rupees. Kept separate from RevenueChart
 * rather than generalizing it, since that component is also used by the
 * admin dashboard and shouldn't change shape underneath it.
 *
 * One series, so no legend — the section heading above this chart already
 * names what it is. The tooltip is a small local renderer rather than the
 * shared ChartTooltipContent, which only ever shows a raw `.toLocaleString()`
 * number with no way to pass a value formatter (a rupee figure needs
 * formatRupeesCompact, not a plain integer).
 */
export function TrendChart({
  data,
  color,
  formatValue,
  className,
}: {
  data: TrendPoint[];
  color: string;
  formatValue: (value: number) => string;
  className?: string;
}) {
  const [started, setStarted] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const gradientId = useRef(`trend-fill-${Math.random().toString(36).slice(2)}`).current;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setStarted(true);
          observer.disconnect();
        }
      },
      { threshold: 0.3 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const chartConfig: ChartConfig = { value: { label: 'Value', color } };

  return (
    <div ref={containerRef} className={cn(className)}>
      <ChartContainer config={chartConfig} className="aspect-auto h-40 w-full">
        <AreaChart data={started ? data : []} margin={{ left: 0, right: 0, top: 8, bottom: 0 }}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.25} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="currentColor" className="text-black/[0.05]" />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tickMargin={10}
            className="text-xs"
            tick={{ fill: '#a8a8ad' }}
          />
          <Tooltip
            cursor={{ stroke: color, strokeOpacity: 0.2 }}
            content={({ active, payload, label }) => {
              if (!active || !payload?.length) return null;
              const value = payload[0]?.value;
              return (
                <div className="border-black/[0.06] bg-white rounded-xl border px-3 py-2 text-xs shadow-lg">
                  <div className="text-secondary">{label}</div>
                  <div className="text-dark font-medium mt-0.5">
                    {typeof value === 'number' ? formatValue(value) : String(value)}
                  </div>
                </div>
              );
            }}
          />
          <Area
            dataKey="value"
            type="monotone"
            fill={`url(#${gradientId})`}
            stroke={color}
            strokeWidth={2}
            activeDot={{ r: 5, stroke: 'white', strokeWidth: 2 }}
            isAnimationActive={started}
            animationDuration={1100}
            animationEasing="ease-out"
          />
        </AreaChart>
      </ChartContainer>
    </div>
  );
}
