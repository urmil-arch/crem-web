import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts';

import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '../ui/chart';

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const dayLabel = (isoDate: string): string => DAY_LABELS[new Date(`${isoDate}T00:00:00`).getDay()];

const chartConfig = {
  views: { label: 'Views', color: '#3a6fdb' },
} satisfies ChartConfig;

interface ViewsChartProps {
  data: { date: string; views: number }[];
  totalViews: number | undefined;
}

export function ViewsChart({ data, totalViews }: ViewsChartProps) {
  const chartData = data.map((d) => ({ ...d, day: dayLabel(d.date) }));

  return (
    <div>
      <ChartContainer config={chartConfig} className="aspect-auto h-[230px] w-full">
        <AreaChart data={chartData} margin={{ top: 12, left: -18, right: 8, bottom: 0 }}>
          <defs>
            <linearGradient id="views-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-views)" stopOpacity={0.26} />
              <stop offset="100%" stopColor="var(--color-views)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} strokeDasharray="0" />
          <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={10} />
          <YAxis tickLine={false} axisLine={false} width={44} tickMargin={4} allowDecimals={false} />
          <ChartTooltip
            cursor={{ stroke: '#3a6fdb', strokeWidth: 1, strokeOpacity: 0.3 }}
            content={(props) => <ChartTooltipContent {...props} indicator="line" />}
          />
          <Area
            type="monotone"
            dataKey="views"
            stroke="var(--color-views)"
            strokeWidth={2}
            fill="url(#views-fill)"
            dot={{ r: 3, fill: 'var(--color-views)', strokeWidth: 2, stroke: '#fff' }}
            activeDot={{ r: 5, strokeWidth: 2, stroke: '#fff' }}
          />
        </AreaChart>
      </ChartContainer>
      {totalViews === 0 && (
        <p className="text-sm text-secondary mt-4">
          No views recorded yet. Views are counted once per visitor per day, and your own visits to
          your listings are not counted.
        </p>
      )}
    </div>
  );
}
