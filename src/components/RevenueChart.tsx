import { useEffect, useRef, useState } from 'react';
import { Area, AreaChart, CartesianGrid, XAxis } from 'recharts';
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from './ui/chart';

interface RevenuePoint {
  label: string;
  value: number;
}

const chartConfig: ChartConfig = {
  value: {
    label: 'Revenue',
    color: '#3a6fdb',
  },
};

export function RevenueChart({ data }: { data: RevenuePoint[] }) {
  const [started, setStarted] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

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

  return (
    <div ref={containerRef}>
      <ChartContainer config={chartConfig} className="aspect-auto h-56 w-full">
        <AreaChart data={started ? data : []} margin={{ left: 0, right: 0, top: 8, bottom: 0 }}>
          <defs>
            <linearGradient id="revenue-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-value)" stopOpacity={0.25} />
              <stop offset="100%" stopColor="var(--color-value)" stopOpacity={0} />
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
          <ChartTooltip
            cursor={{ stroke: 'var(--color-value)', strokeOpacity: 0.2 }}
            content={(props) => <ChartTooltipContent {...props} />}
          />
          <Area
            dataKey="value"
            type="monotone"
            fill="url(#revenue-fill)"
            stroke="var(--color-value)"
            strokeWidth={2.5}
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
