import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Home,
  LayoutDashboard,
  Building2,
  Building,
  HardHat,
  Users,
  ShieldCheck,
  Receipt,
  FileText,
  LogOut,
  Search,
  Bell,
  Settings,
  ArrowRight,
} from 'lucide-react';
import { logout } from '../../services/auth';
import { RoleGuard } from './RoleGuard';

const ALL_ITEMS = [
  { label: 'Dashboard', to: '/admin', icon: LayoutDashboard },
  { label: 'Projects', to: '/admin/projects', icon: Building2 },
  { label: 'Companies', to: '/admin/companies', icon: Building },
  { label: 'Builders', to: '/admin/builders', icon: HardHat },
  { label: 'Users', to: '/admin/users', icon: Users },
  // Only shown to an admin whose permissions include ADMINS_MANAGE — the
  // backend rejects every /admins/staff call otherwise anyway, but there is
  // no reason to dangle a link that always 403s in front of a STAFF admin.
  { label: 'Staff', to: '/admin/staff', icon: ShieldCheck, permission: 'ADMINS_MANAGE' },
  { label: 'Purchases', to: '/admin/purchases', icon: Receipt },
  { label: 'Reports', to: '/admin/reports', icon: FileText },
  { label: 'Site home', to: '/', icon: Home },
];

export function AdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();

  async function handleSignOut() {
    await logout();
    navigate('/login', { replace: true });
  }

  const currentPage =
    [...ALL_ITEMS].reverse().find((item) => item.to !== '/' && location.pathname.startsWith(item.to))?.label ??
    'Dashboard';

  return (
    <RoleGuard role="admin">
      {(user) => {
        const visibleItems = ALL_ITEMS.filter(
          (item) => !item.permission || user.permissions?.includes(item.permission),
        );

        return (
        <div className="h-screen w-screen bg-white flex overflow-hidden">
            <aside className="w-64 shrink-0 border-r border-black/[0.06] flex flex-col h-full overflow-y-auto">
              <div className="px-6 py-6 flex items-center gap-2">
                <span className="w-8 h-8 rounded-lg bg-dark flex items-center justify-center shrink-0">
                  <Building2 size={16} className="text-white" />
                </span>
                <span className="font-semibold text-lg tracking-display text-dark">CREM Admin</span>
              </div>

              <div className="px-4 mb-6">
                <div className="flex items-center gap-2 bg-black/[0.03] rounded-xl px-3 py-2.5">
                  <Search size={15} className="text-label shrink-0" />
                  <input
                    placeholder="Search"
                    className="bg-transparent outline-none text-sm text-dark placeholder:text-label w-full"
                  />
                </div>
              </div>

              <nav className="flex-1 px-3">
                <div className="space-y-1">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.to === '/admin' || item.to === '/'}
                        className={({ isActive }) =>
                          `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                            isActive ? 'bg-black/[0.06] text-dark' : 'text-secondary hover:bg-black/[0.03] hover:text-dark'
                          }`
                        }
                      >
                        <Icon size={17} />
                        {item.label}
                      </NavLink>
                    );
                  })}
                </div>
              </nav>

              <div className="px-4 pb-4">
                <div className="rounded-2xl bg-gradient-to-br from-dark to-[#3a3a3d] text-white p-4">
                  <p className="text-sm font-medium">Platform status</p>
                  <p className="text-xs text-white/70 mt-1">All systems operational.</p>
                  <NavLink
                    to="/admin/projects"
                    className="mt-3 inline-flex items-center gap-1 text-xs font-medium bg-white/15 rounded-full px-3 py-1.5 hover:bg-white/25"
                  >
                    View projects <ArrowRight size={12} />
                  </NavLink>
                </div>
              </div>

              <div className="px-3 py-4 border-t border-black/[0.06]">
                <div className="flex items-center gap-3 px-3 pb-3">
                  <span className="w-8 h-8 rounded-full bg-black/[0.06] text-dark text-sm font-semibold flex items-center justify-center shrink-0">
                    {user.name.charAt(0)}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm text-dark truncate">{user.name}</p>
                    <p className="text-xs text-label capitalize">{user.role}</p>
                  </div>
                </div>
                <button
                  onClick={handleSignOut}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-secondary hover:bg-black/[0.03] hover:text-dark w-full"
                >
                  <LogOut size={17} />
                  Sign out
                </button>
              </div>
            </aside>

            <div className="flex-1 flex flex-col h-full overflow-hidden">
              <header className="h-16 shrink-0 border-b border-black/[0.06] flex items-center justify-between px-8">
                <p className="text-sm text-secondary">
                  CREM Admin <span className="text-label mx-1">/</span>{' '}
                  <span className="text-dark font-medium">{currentPage}</span>
                </p>
                <div className="flex items-center gap-3">
                  <button
                    aria-label="Settings"
                    className="w-9 h-9 rounded-full border border-black/10 flex items-center justify-center text-secondary hover:text-dark"
                  >
                    <Settings size={16} />
                  </button>
                  <button
                    aria-label="Notifications"
                    className="w-9 h-9 rounded-full border border-black/10 flex items-center justify-center text-secondary hover:text-dark relative"
                  >
                    <Bell size={16} />
                    <span className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-dark" />
                  </button>
                  <span className="w-9 h-9 rounded-full bg-black/[0.06] text-dark text-sm font-semibold flex items-center justify-center">
                    {user.name.charAt(0)}
                  </span>
                </div>
              </header>

              <main className="flex-1 overflow-y-auto p-8">
                <Outlet />
              </main>
            </div>
        </div>
        );
      }}
    </RoleGuard>
  );
}
