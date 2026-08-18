import { PolarAngleAxis, RadialBar, RadialBarChart } from 'recharts';

import { ChartContainer, type ChartConfig } from '../ui/chart';

const chartConfig = {
  sold: { label: 'Sold', color: '#3a6fdb' },
} satisfies ChartConfig;

interface UnitsDonutProps {
  sold: number;
  total: number;
  reraRegistered: number;
  reraTotal: number;
}

export function UnitsDonut({ sold, total, reraRegistered, reraTotal }: UnitsDonutProps) {
  const pct = total > 0 ? Math.round((sold / total) * 100) : 0;
  const reraPct = reraTotal > 0 ? Math.round((reraRegistered / reraTotal) * 100) : 0;

  return (
    <div className="rounded-2xl bg-white border border-black/[0.06] p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
      <h3 className="text-base font-semibold text-dark">Sales progress</h3>
      <p className="text-xs text-secondary mt-0.5">Across your live portfolio</p>

      <div className="relative flex items-center justify-center mt-2">
        <ChartContainer config={chartConfig} className="aspect-square h-44 w-44">
          <RadialBarChart
            data={[{ name: 'sold', value: pct, fill: 'var(--color-sold)' }]}
            startAngle={210}
            endAngle={-30}
            innerRadius="72%"
            outerRadius="100%"
          >
            <PolarAngleAxis type="number" domain={[0, 100]} angleAxisId={0} tick={false} />
            <RadialBar
              background={{ fill: '#eeeef2' }}
              dataKey="value"
              cornerRadius={8}
              angleAxisId={0}
            />
          </RadialBarChart>
        </ChartContainer>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-3xl font-semibold text-dark tracking-tight">{pct}%</span>
          <span className="text-[11px] text-label uppercase tracking-wider mt-0.5">Units sold</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 mt-2">
        <div className="rounded-xl bg-light p-3">
          <p className="text-[11px] text-label uppercase tracking-wider">Sold</p>
          <p className="text-base font-semibold text-dark mt-1 tabular-nums">
            {sold.toLocaleString('en-IN')}
          </p>
        </div>
        <div className="rounded-xl bg-light p-3">
          <p className="text-[11px] text-label uppercase tracking-wider">Available</p>
          <p className="text-base font-semibold text-dark mt-1 tabular-nums">
            {Math.max(0, total - sold).toLocaleString('en-IN')}
          </p>
        </div>
      </div>

      <div className="mt-4 pt-4 border-t border-black/[0.06]">
        <div className="flex items-center justify-between text-xs mb-2">
          <span className="text-secondary">RERA registered</span>
          <span className="font-medium text-dark tabular-nums">
            {reraRegistered}/{reraTotal}
          </span>
        </div>
        <div className="h-1.5 rounded-full bg-black/[0.06] overflow-hidden">
          <div
            className={reraPct === 100 ? 'h-full rounded-full bg-green' : 'h-full rounded-full bg-star'}
            style={{ width: `${reraPct}%` }}
          />
        </div>
      </div>
    </div>
  );
}
