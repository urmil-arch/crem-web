import { useMemo, useState } from 'react';
import { Search, Receipt, Users, IndianRupee } from 'lucide-react';
import { Reveal } from '../../components/Reveal';
import { PURCHASES, REPORT_PRICE } from './purchaseStats';

export function AdminPurchases() {
  const [query, setQuery] = useState('');

  const filtered = useMemo(
    () =>
      PURCHASES.filter(
        (p) =>
          !query ||
          p.userName.toLowerCase().includes(query.toLowerCase()) ||
          p.projectName.toLowerCase().includes(query.toLowerCase())
      ),
    [query]
  );

  const uniqueBuyers = new Set(PURCHASES.map((p) => p.userId)).size;
  const revenue = PURCHASES.length * REPORT_PRICE;

  const STATS = [
    { label: 'Reports purchased', value: String(PURCHASES.length), icon: Receipt },
    { label: 'Unique buyers', value: String(uniqueBuyers), icon: Users },
    { label: 'Revenue (est.)', value: `₹${revenue.toLocaleString('en-IN')}`, icon: IndianRupee },
  ];

  return (
    <div className="pb-8">
      <Reveal className="mb-8">
        <h1 className="text-4xl font-bold tracking-tight text-dark">Purchases</h1>
        <p className="text-sm text-secondary mt-2">Verification reports bought by buyers, across all projects.</p>
      </Reveal>

      <Reveal delay={0.05} className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-8">
        {STATS.map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="rounded-2xl border border-black/[0.06] p-5">
              <div className="w-9 h-9 rounded-lg bg-dark/10 flex items-center justify-center mb-3">
                <Icon size={16} className="text-dark" />
              </div>
              <p className="text-xs text-label uppercase tracking-wide">{stat.label}</p>
              <p className="text-2xl font-semibold text-dark mt-1">{stat.value}</p>
            </div>
          );
        })}
      </Reveal>

      <Reveal delay={0.1} className="flex items-center gap-3 border border-black/10 rounded-full px-4 py-2.5 mb-6">
        <Search size={16} className="text-label shrink-0" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by buyer or project"
          className="bg-transparent outline-none text-sm text-dark placeholder:text-label w-full"
        />
      </Reveal>

      <Reveal delay={0.15}>
        <div className="rounded-[28px] border border-black/[0.06] overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-black/[0.03] text-left text-label uppercase text-xs">
              <tr>
                <th className="px-5 py-3">Buyer</th>
                <th className="px-5 py-3">Phone</th>
                <th className="px-5 py-3">Project</th>
                <th className="px-5 py-3">Builder</th>
                <th className="px-5 py-3">City</th>
                <th className="px-5 py-3">Report fee</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p, i) => (
                <tr
                  key={`${p.userId}-${p.projectId}-${i}`}
                  className="border-t border-black/[0.06] hover:bg-black/[0.02]"
                >
                  <td className="px-5 py-3 font-medium text-dark">{p.userName}</td>
                  <td className="px-5 py-3 text-secondary">{p.userPhone}</td>
                  <td className="px-5 py-3 text-secondary">{p.projectName}</td>
                  <td className="px-5 py-3 text-secondary">{p.builderName}</td>
                  <td className="px-5 py-3 text-secondary">{p.city}</td>
                  <td className="px-5 py-3 text-secondary">₹{REPORT_PRICE}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && <p className="text-secondary text-sm p-5">No purchases match your search.</p>}
        </div>
      </Reveal>
    </div>
  );
}
