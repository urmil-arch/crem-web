import { useMemo, useState } from 'react';

import { formatRupeesCompact } from '../../lib/format';

/**
 * EMI estimate for the "stone" project page — a tenure pill picker plus a
 * stat grid, matching the mockup, instead of the previous version's
 * interactive down-payment/rate sliders. Down payment (20%) and the interest
 * rate (8.5% p.a.) are fixed to the mockup's own figures rather than exposed
 * as controls; the amortising-loan math itself
 * (E = P·r·(1+r)^n / ((1+r)^n − 1), monthly rate `r`, term `n` in months,
 * zero-rate case guarded) is carried over unchanged from the previous version
 * of this file, which already computed this correctly.
 *
 * This component renders ONLY its inner content — no outer background or
 * margin/width tricks. `ProjectDetail.tsx` wraps it in the same full-bleed
 * band + `mx-6 md:mx-14` content-width pattern every other section uses. It
 * used to carry its own `-mx-6 md:-mx-10` breakout, written back when it was
 * a direct child of the page's outer padded container — after the
 * section-banding rebuild it sits one level deeper (inside that container's
 * OWN `-mx-6 md:-mx-10` cancellation), so the second cancellation pushed it
 * past the real viewport edge instead of aligning with the other sections,
 * which is why it rendered wider than everything else on the page. Found and
 * fixed 2026-08-11.
 */

const TERMS = [10, 15, 20, 25, 30];
const DOWN_PERCENT = 20;
const RATE = 8.5;

function monthlyPayment(principal: number, annualRatePercent: number, years: number): number {
  const n = years * 12;
  if (n <= 0) return 0;
  const r = annualRatePercent / 100 / 12;
  if (r === 0) return principal / n;
  const growth = Math.pow(1 + r, n);
  return (principal * r * growth) / (growth - 1);
}

export function EmiCalculator({ price }: { price: number }) {
  const [years, setYears] = useState(20);

  const { emi, principal, totalInterest, downPayment } = useMemo(() => {
    const down = price * (DOWN_PERCENT / 100);
    const loan = price - down;
    const payment = monthlyPayment(loan, RATE, years);
    return {
      emi: payment,
      principal: loan,
      totalInterest: payment * years * 12 - loan,
      downPayment: down,
    };
  }, [price, years]);

  return (
    <div className="py-12">
      <div className="flex items-baseline justify-between mb-7">
        <h2 className="text-2xl font-semibold tracking-tight text-stone-ink">EMI estimate</h2>
        <div className="text-sm text-stone-muted">
          On {formatRupeesCompact(price)} &middot; {DOWN_PERCENT}% down &middot; {RATE}% p.a.
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[340px_1fr] gap-16 items-start">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-widest text-stone-label">Monthly payment</div>
          <div className="font-mono text-[52px] font-semibold tracking-tight text-stone-ink mt-2 tabular-nums">
            {formatRupeesCompact(Math.round(emi))}
          </div>
          <div className="mt-[18px] text-[13px] text-stone-muted mb-2">Tenure</div>
          <div className="flex gap-2 flex-wrap">
            {TERMS.map((term) => {
              const on = term === years;
              return (
                <button
                  key={term}
                  type="button"
                  onClick={() => setYears(term)}
                  className={`px-4 py-2.5 text-sm border transition ${
                    on
                      ? 'font-semibold border-accent-blue bg-accent-blue text-white'
                      : 'font-normal border-stone-border bg-stone-card text-stone-ink-soft'
                  }`}
                >
                  {term}y
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-8">
            <Stat label="Loan amount" value={formatRupeesCompact(Math.round(principal))} />
            <Stat label="Total interest" value={formatRupeesCompact(Math.round(totalInterest))} />
            <Stat label="Total payable" value={formatRupeesCompact(Math.round(principal + totalInterest))} />
            <Stat
              label="Down payment"
              value={formatRupeesCompact(Math.round(downPayment))}
              hint={`${DOWN_PERCENT}% · booking ${formatRupeesCompact(5000)}`}
            />
          </div>
          <p className="mt-7 text-[13px] leading-relaxed text-stone-faint max-w-[520px]">
            An indicative estimate only. Actual EMI depends on your lender, eligibility and charges.
          </p>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div>
      <div className="text-[13px] text-stone-muted mb-1.5">{label}</div>
      <div className="font-mono text-xl tabular-nums text-stone-ink">{value}</div>
      {hint && <div className="text-[13px] text-stone-faint mt-1">{hint}</div>}
    </div>
  );
}
