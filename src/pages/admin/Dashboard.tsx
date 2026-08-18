import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  HardHat,
  Users,
  Receipt,
  ArrowUpRight,
  ArrowUp,
  ArrowDown,
  ArrowRight,
  Star,
  ChevronDown,
  Download,
  CheckCircle2,
  Circle,
  Loader2,
} from 'lucide-react';
import { Reveal } from '../../components/Reveal';
import { RevenueChart } from '../../components/RevenueChart';
import { DonutChart } from '../../components/DonutChart';
import { ApiError } from '../../lib/api';
import { formatPossessionDate } from '../../lib/format';
import { listProjects, displayProjectStatus, type ApiProject } from '../../services/projectsApi';
import { listUsers, type ApiUser } from '../../services/usersApi';
import { listCompanies, type ApiCompany } from '../../services/companiesApi';
import { PURCHASES, REPORT_PRICE } from './purchaseStats';

/**
 * Admin overview — projects, users and builders are real; purchases stay
 * mock because the commerce service (Razorpay, entitlements, subscriptions)
 * has not been built yet. See ../../../crem-stud/CLAUDE.md for phase status.
 */

const PERIODS = ['7 days', '30 days', '3 months'] as const;
type Period = typeof PERIODS[number];

const STATUS_COLORS: Record<string, string> = {
  'New Launch': '#d9a440',
  'Under Construction': '#3a6fdb',
  'Ready to Move': '#2fa97c',
  Upcoming: '#9ca3af',
};

function buildRevenueSeries(period: Period, total: number) {
  if (period === '3 months') {
    const ramp = [0.3, 0.42, 0.5, 0.62, 0.74, 0.85, 1];
    const labels = ['Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug'];
    return ramp.map((m, i) => ({ label: labels[i], value: Math.round(total * m) }));
  }
  if (period === '30 days') {
    const ramp = [0.15, 0.3, 0.42, 0.58, 0.7, 0.82, 0.9, 1];
    const labels = ['D1', 'D5', 'D9', 'D13', 'D17', 'D21', 'D25', 'D30'];
    return ramp.map((m, i) => ({ label: labels[i], value: Math.round(total * m) }));
  }
  const ramp = [0.55, 0.62, 0.7, 0.78, 0.85, 0.93, 1];
  const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  return ramp.map((m, i) => ({ label: labels[i], value: Math.round(total * m) }));
}

/** One row per builder with at least one project, aggregated from real project data. */
interface BuilderAgg {
  id: string;
  name: string;
  avgRating: number;
  projectCount: number;
  totalUnits: number;
  soldUnits: number;
}

export function AdminDashboard() {
  const [period, setPeriod] = useState<Period>('3 months');
  const [doneTasks, setDoneTasks] = useState<Set<string>>(new Set());

  const [projects, setProjects] = useState<ApiProject[]>([]);
  const [users, setUsers] = useState<ApiUser[]>([]);
  const [companies, setCompanies] = useState<ApiCompany[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const [projectsRes, usersRes, companiesRes] = await Promise.all([
          listProjects({ limit: 100 }),
          listUsers({ limit: 100 }),
          listCompanies({ limit: 100 }),
        ]);
        if (cancelled) return;
        setProjects(projectsRes.data);
        setUsers(usersRes.data);
        setCompanies(companiesRes.data);
      } catch (err) {
        if (!cancelled) setLoadError(err instanceof ApiError ? err.message : 'Could not load dashboard data');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, []);

  const builderAgg = useMemo<BuilderAgg[]>(() => {
    const map = new Map<string, Omit<BuilderAgg, 'name' | 'avgRating'>>();
    for (const p of projects) {
      if (!p.builderId) continue;
      const cur = map.get(p.builderId) ?? { id: p.builderId, projectCount: 0, totalUnits: 0, soldUnits: 0 };
      cur.projectCount += 1;
      cur.totalUnits += p.totalUnits;
      cur.soldUnits += p.soldUnits;
      map.set(p.builderId, cur);
    }
    return Array.from(map.values()).map((agg) => {
      const company = companies.find((c) => c._id === agg.id);
      return { ...agg, name: company?.name ?? 'Unassigned', avgRating: company?.rating.average ?? 0 };
    });
  }, [projects, companies]);

  const totalProjects = projects.length;
  const totalRevenue = PURCHASES.length * REPORT_PRICE;

  const STATS = [
    {
      label: 'Total projects',
      value: String(totalProjects),
      icon: Building2,
      delta: '+2 vs last month',
      up: true,
      to: '/admin/projects',
    },
    {
      label: 'Active builders',
      value: String(builderAgg.length),
      icon: HardHat,
      delta: '+1 vs last month',
      up: true,
      // This counts companies (builderAgg is derived from listCompanies),
      // not individual logins, so it points at Companies, not Builders.
      to: '/admin/companies',
    },
    {
      label: 'Registered users',
      value: String(users.length),
      icon: Users,
      delta: '+3 vs last month',
      up: true,
      to: '/admin/users',
    },
    {
      label: 'Reports purchased',
      value: String(PURCHASES.length),
      icon: Receipt,
      delta: '-1 vs last month',
      up: false,
      to: '/admin/purchases',
    },
  ];

  // Projects are returned newest-first by default, so no re-sort is needed here.
  const topBuilders = [...builderAgg].sort((a, b) => b.soldUnits - a.soldUnits).slice(0, 4);
  const recentProjects = projects.slice(0, 3);
  const recentUsers = users.slice(0, 2);
  const recentPurchases = [...PURCHASES].slice(-5).reverse();

  const revenueData = buildRevenueSeries(period, totalRevenue);

  const statusCounts = projects.reduce<Record<string, number>>((acc, p) => {
    const label = displayProjectStatus(p);
    acc[label] = (acc[label] ?? 0) + 1;
    return acc;
  }, {});
  const statusSegments = Object.entries(statusCounts).map(([label, value]) => ({
    label,
    value,
    color: STATUS_COLORS[label] ?? '#a8a8ad',
  }));

  const avgBuilderRating = builderAgg.length
    ? (builderAgg.reduce((sum, b) => sum + b.avgRating, 0) / builderAgg.length).toFixed(1)
    : '—';
  const platformUnitsSold = builderAgg.reduce((sum, b) => sum + b.soldUnits, 0);
  const avatarStack = users.slice(0, 5);

  const pendingRera = projects.filter((p) => p.rera.status === 'PENDING');
  const newLaunches = projects.filter((p) => p.isNewLaunch).slice(0, 2);
  const nearlySoldOut = projects.filter((p) => p.totalUnits > 0 && p.soldUnits / p.totalUnits > 0.9).slice(0, 1);

  const TASKS = [
    ...pendingRera.map((p) => ({ id: `rera-${p._id}`, label: `Verify RERA status for ${p.name}`, priority: 'High' as const })),
    ...newLaunches.map((p) => ({ id: `new-${p._id}`, label: `Review new listing: ${p.name}`, priority: 'Medium' as const })),
    ...nearlySoldOut.map((p) => ({ id: `sold-${p._id}`, label: `${p.name} is nearly sold out — notify builder`, priority: 'Low' as const })),
  ];
  const PRIORITY_STYLES = {
    High: 'bg-red-500',
    Medium: 'bg-star',
    Low: 'bg-green',
  };

  const yearCounts = projects.reduce<Record<string, number>>((acc, p) => {
    const key = p.possessionDate ? String(new Date(p.possessionDate).getFullYear()) : 'Ready now';
    acc[key] = (acc[key] ?? 0) + 1;
    return acc;
  }, {});
  const yearEntries = Object.entries(yearCounts).sort(([a], [b]) => a.localeCompare(b));
  const maxYearCount = Math.max(1, ...yearEntries.map(([, count]) => count));

  function toggleTask(id: string) {
    setDoneTasks((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-secondary text-sm py-16">
        <Loader2 size={16} className="animate-spin" /> Loading dashboard…
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="py-16 text-sm">
        <p className="text-red-600">{loadError}</p>
      </div>
    );
  }

  return (
    <div className="pb-8">
      <Reveal className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-dark">Analytics Activity — This month</h1>
          <p className="text-sm text-secondary mt-1">Stay updated with the platform's latest performance.</p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button className="flex items-center gap-1.5 text-sm font-medium text-secondary border border-black/10 rounded-full px-4 py-2 hover:text-dark">
            Month <ChevronDown size={14} />
          </button>
          <button className="flex items-center gap-2 text-sm font-medium bg-dark text-white rounded-full px-4 py-2 hover:bg-dark/90">
            <Download size={14} /> Download report
          </button>
        </div>
      </Reveal>

      <Reveal delay={0.05} className="grid grid-cols-2 md:grid-cols-4 gap-5 mb-16">
        {STATS.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="rounded-2xl border border-black/[0.06] bg-gradient-to-br from-black/[0.03] to-transparent p-5"
            >
              <div className="flex items-start justify-between">
                <p className="text-xs text-label uppercase tracking-wide">{stat.label}</p>
                <span className="w-8 h-8 rounded-lg bg-white border border-black/[0.06] flex items-center justify-center shrink-0">
                  <Icon size={14} className="text-dark" />
                </span>
              </div>
              <p className="text-2xl font-semibold text-dark mt-2">{stat.value}</p>
              <p className={`text-xs mt-2 flex items-center gap-1 ${stat.up ? 'text-green' : 'text-red-600'}`}>
                {stat.up ? <ArrowUp size={12} /> : <ArrowDown size={12} />}
                {stat.delta}
              </p>
              <Link
                to={stat.to}
                className="text-xs font-medium text-secondary hover:text-dark flex items-center gap-1 mt-4 pt-4 border-t border-black/[0.06]"
              >
                View details <ArrowRight size={12} />
              </Link>
            </div>
          );
        })}
      </Reveal>

      <section className="border-t border-black/[0.06] pt-14">
        <div className="grid grid-cols-1 md:grid-cols-[1.5fr_1fr] gap-6">
          <Reveal>
            <div className="rounded-[28px] border border-black/[0.06] p-6">
              <div className="flex items-center justify-between mb-1">
                <h2 className="text-lg font-semibold text-dark">Performance Overview</h2>
                <div className="flex items-center gap-1.5 bg-black/[0.03] rounded-full p-1">
                  {PERIODS.map((p) => (
                    <button
                      key={p}
                      onClick={() => setPeriod(p)}
                      className={`text-xs font-medium px-3 py-1.5 rounded-full transition whitespace-nowrap ${
                        period === p ? 'bg-white text-dark shadow-sm' : 'text-secondary hover:text-dark'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
              <p className="text-2xl font-bold text-dark mt-2">₹{totalRevenue.toLocaleString('en-IN')}</p>
              <p className="text-xs text-secondary mb-4">Total revenue from report sales · {period}</p>
              <RevenueChart data={revenueData} />
            </div>
          </Reveal>

          <Reveal delay={0.1}>
            <div className="rounded-[28px] border border-black/[0.06] p-6 h-full flex flex-col">
              <h2 className="text-lg font-semibold text-dark mb-4">Project Status</h2>
              <div className="flex-1 flex items-center justify-center">
                <DonutChart segments={statusSegments} centerLabel="Listings" centerValue={String(totalProjects)} />
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="mt-16 pt-14 border-t border-black/[0.06]">
        <div className="grid grid-cols-1 md:grid-cols-[1fr_1fr] gap-6">
          <Reveal>
            <h2 className="text-2xl font-bold tracking-tight text-dark mb-6">Platform team</h2>
            <div className="rounded-[28px] border border-black/[0.06] p-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center -space-x-2">
                  {avatarStack.map((user) => (
                    <span
                      key={user._id}
                      className="w-9 h-9 rounded-full bg-dark text-white text-xs font-semibold flex items-center justify-center border-2 border-white"
                      title={user.name ?? user.phone}
                    >
                      {(user.name ?? user.phone).charAt(0)}
                    </span>
                  ))}
                  <span className="w-9 h-9 rounded-full bg-black/[0.06] text-secondary text-xs font-semibold flex items-center justify-center border-2 border-white">
                    +{Math.max(users.length - avatarStack.length, 0)}
                  </span>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold text-dark">{users.length}</p>
                  <p className="text-xs text-secondary">Total accounts</p>
                </div>
              </div>

              <div className="mt-6 pt-6 border-t border-black/[0.06] space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-secondary">Avg. builder rating</p>
                  <span className="flex items-center gap-1 text-sm font-medium text-dark">
                    <Star size={13} className="text-star" fill="currentColor" />
                    {avgBuilderRating}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <p className="text-sm text-secondary">Units sold platform-wide</p>
                  <span className="text-sm font-medium text-dark">{platformUnitsSold}</span>
                </div>
                <div className="flex items-center justify-between">
                  <p className="text-sm text-secondary">Report price</p>
                  <span className="text-sm font-medium text-dark">₹{REPORT_PRICE}</span>
                </div>
              </div>
            </div>
          </Reveal>

          <Reveal delay={0.1}>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold tracking-tight text-dark">Action items</h2>
              <span className="text-xs text-secondary">
                {doneTasks.size}/{TASKS.length} done
              </span>
            </div>
            <div className="rounded-[28px] border border-black/[0.06] p-6 space-y-3">
              {TASKS.map((task) => {
                const done = doneTasks.has(task.id);
                return (
                  <button
                    key={task.id}
                    onClick={() => toggleTask(task.id)}
                    className="flex items-center gap-3 w-full text-left group"
                  >
                    {done ? (
                      <CheckCircle2 size={18} className="text-green shrink-0" />
                    ) : (
                      <Circle size={18} className="text-black/15 group-hover:text-black/30 shrink-0" />
                    )}
                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${PRIORITY_STYLES[task.priority]}`} />
                    <span className={`text-sm flex-1 ${done ? 'text-label line-through' : 'text-dark'}`}>
                      {task.label}
                    </span>
                    <span className="text-xs text-label shrink-0">{task.priority}</span>
                  </button>
                );
              })}
              {TASKS.length === 0 && <p className="text-secondary text-sm">Nothing needs attention right now.</p>}
            </div>
          </Reveal>
        </div>
      </section>

      <section className="mt-16 pt-14 border-t border-black/[0.06]">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Reveal>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold tracking-tight text-dark">Top builders</h2>
              <Link to="/admin/companies" className="text-sm font-medium text-dark inline-flex items-center gap-1">
                View all <ArrowUpRight size={14} />
              </Link>
            </div>
            <div className="rounded-[28px] border border-black/[0.06] p-6 space-y-4">
              {topBuilders.map((builder, i) => (
                <div key={builder.id} className="flex items-center gap-3">
                  <span className="w-6 h-6 rounded-full bg-black/[0.04] text-xs font-medium text-secondary flex items-center justify-center shrink-0">
                    {i + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-dark truncate">{builder.name}</p>
                    <p className="text-xs text-secondary">
                      {builder.projectCount} projects · {builder.soldUnits}/{builder.totalUnits} sold
                    </p>
                  </div>
                  <span className="flex items-center gap-1 text-xs text-secondary shrink-0">
                    <Star size={12} className="text-star" fill="currentColor" />
                    {builder.avgRating}
                  </span>
                </div>
              ))}
              {topBuilders.length === 0 && <p className="text-secondary text-sm">No builders with listings yet.</p>}
            </div>
          </Reveal>

          <Reveal delay={0.1}>
            <h2 className="text-2xl font-bold tracking-tight text-dark mb-6">Recent activity</h2>
            <div className="rounded-[28px] border border-black/[0.06] p-6 space-y-4">
              {recentProjects.map((project) => (
                <div key={project._id} className="flex items-start justify-between gap-3">
                  <p className="text-sm text-dark">
                    <span className="font-medium">{project.builderName}</span> listed{' '}
                    <span className="font-medium">{project.name}</span>
                  </p>
                  <span className="text-xs text-label whitespace-nowrap shrink-0">
                    {formatPossessionDate(project.possessionDate)}
                  </span>
                </div>
              ))}
              {recentUsers.map((user) => (
                <div key={user._id} className="flex items-start justify-between gap-3">
                  <p className="text-sm text-dark">
                    <span className="font-medium">{user.name ?? user.phone}</span> joined as a buyer
                  </p>
                  <span className="text-xs text-label whitespace-nowrap shrink-0">
                    {new Date(user.createdAt).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}
                  </span>
                </div>
              ))}
            </div>
          </Reveal>

          <Reveal delay={0.15}>
            <h2 className="text-2xl font-bold tracking-tight text-dark mb-6">Projects by possession year</h2>
            <div className="rounded-[28px] border border-black/[0.06] p-6 space-y-3">
              {yearEntries.map(([year, count]) => (
                <div key={year}>
                  <div className="flex items-center justify-between text-sm mb-1.5">
                    <span className="text-dark">{year}</span>
                    <span className="text-secondary">{count}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-black/[0.06] overflow-hidden">
                    <div
                      className="h-full bg-dark rounded-full"
                      style={{ width: `${(count / maxYearCount) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      <section className="mt-16 pt-14 border-t border-black/[0.06]">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-dark">Recent purchases</h2>
            <p className="text-sm text-secondary mt-1">{PURCHASES.length} verification reports sold to date</p>
          </div>
          <Link to="/admin/purchases" className="text-sm font-medium text-dark inline-flex items-center gap-1">
            View all <ArrowUpRight size={14} />
          </Link>
        </div>
        <Reveal>
          <div className="rounded-[28px] border border-black/[0.06] overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-black/[0.03] text-left text-label uppercase text-xs">
                <tr>
                  <th className="px-5 py-3">Buyer</th>
                  <th className="px-5 py-3">Project</th>
                  <th className="px-5 py-3">Builder</th>
                  <th className="px-5 py-3">Amount</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {recentPurchases.map((p, i) => (
                  <tr key={`${p.userId}-${p.projectId}-${i}`} className="border-t border-black/[0.06] hover:bg-black/[0.02]">
                    <td className="px-5 py-3 font-medium text-dark">{p.userName}</td>
                    <td className="px-5 py-3 text-secondary">{p.projectName}</td>
                    <td className="px-5 py-3 text-secondary">{p.builderName}</td>
                    <td className="px-5 py-3 text-secondary">₹{REPORT_PRICE}</td>
                    <td className="px-5 py-3">
                      <span className="text-xs font-medium rounded-full px-3 py-1 bg-green/10 text-green">Paid</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {recentPurchases.length === 0 && <p className="text-secondary text-sm p-5">No purchases yet.</p>}
          </div>
        </Reveal>
      </section>
    </div>
  );
}
