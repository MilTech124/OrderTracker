import { useMemo, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Package, Route as RouteIcon, ClipboardList, Truck, UserRound, Users, ShieldCheck,
  Settings as SettingsIcon, LogOut, MoreHorizontal, BookOpen,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { LogoMark, Wordmark } from '../ui/Logo.jsx';
import { ThemeToggle } from '../ui/ThemeToggle.jsx';
import { Modal } from '../ui/Modal.jsx';

const ROLE_LABEL = { superadmin: 'Super Admin', admin: 'Administrator', user: 'Użytkownik' };

// Pozycje menu wg roli. `tab` = skrócona etykieta dla dolnego paska na telefonie.
function buildNav(role) {
  const isAdmin = role === 'admin' || role === 'superadmin';
  const groups = [];

  if (role === 'superadmin') {
    groups.push({ label: null, items: [{ to: '/superadmin', label: 'Super Admin', tab: 'Super', icon: ShieldCheck }] });
  }

  if (isAdmin) {
    groups.push({
      label: 'Praca',
      items: [
        { to: '/admin', end: true, label: 'Zamówienia', tab: 'Zamówienia', icon: Package },
        { to: '/admin/routes', label: 'Planowanie tras', tab: 'Planowanie', icon: RouteIcon },
        { to: '/admin/planned-routes', label: 'Zaplanowane trasy', tab: 'Trasy', icon: ClipboardList },
      ],
    });
    groups.push({
      label: 'Zasoby',
      items: [
        { to: '/admin/drivers', label: 'Kierowcy', tab: 'Kierowcy', icon: UserRound },
        { to: '/admin/vehicles', label: 'Pojazdy', tab: 'Pojazdy', icon: Truck },
        { to: '/admin/users', label: 'Użytkownicy', tab: 'Użytkownicy', icon: Users },
      ],
    });
  } else {
    groups.push({
      label: null,
      items: [{ to: '/', end: true, label: 'Moje zamówienia', tab: 'Zamówienia', icon: Package }],
    });
  }

  groups.push({
    label: null,
    items: [
      { to: '/settings', label: 'Ustawienia', tab: 'Ustawienia', icon: SettingsIcon },
      { to: '/integracja', label: 'Integracja API', tab: 'API', icon: BookOpen, hidden: !isAdmin },
    ].filter((i) => !i.hidden),
  });

  return groups;
}

// Dla dolnego paska: pięć miejsc, ostatnie to „Więcej".
const TAB_TARGETS_ADMIN = ['/admin', '/admin/routes', '/admin/planned-routes', '/admin/drivers'];

function useLogout() {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  return () => {
    signOut();
    setTimeout(() => navigate('/login', { replace: true }), 0);
  };
}

function UserBlock({ user, onLogout, compact = false }) {
  const initial = (user.email || '?').charAt(0).toUpperCase();
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-signal text-[15px] font-extrabold text-[#121212]">
        {initial}
      </span>
      <div className="min-w-0 flex-1">
        <p className={`truncate text-[13px] font-bold ${compact ? 'text-ink' : 'text-white'}`}>{user.email}</p>
        <p className={`text-xs ${compact ? 'text-slate-500' : 'text-white/60'}`}>{ROLE_LABEL[user.role] || user.role}</p>
      </div>
      {onLogout && !compact && (
        <button
          onClick={onLogout}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-md text-white/70 transition-colors hover:bg-white/10 hover:text-white"
          aria-label="Wyloguj"
          title="Wyloguj"
        >
          <LogOut size={18} />
        </button>
      )}
    </div>
  );
}

function Rail({ groups, user, onLogout }) {
  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] flex-col bg-rail text-white lg:flex">
      <div className="px-5 pb-4 pt-5">
        <Wordmark size={36} />
      </div>

      <nav className="min-h-0 flex-1 overflow-y-auto px-3 pb-3" aria-label="Główna nawigacja">
        {groups.map((g, gi) => (
          <div key={gi} className={gi > 0 ? 'mt-5' : 'mt-1'}>
            {g.label && <p className="col-head mb-1.5 px-3 text-white/60">{g.label}</p>}
            <ul className="space-y-0.5">
              {g.items.map(({ to, end, label, icon: Icon }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    end={end}
                    className={({ isActive }) =>
                      `flex h-10 items-center gap-3 rounded-lg px-3 text-[14px] font-bold transition-colors ${
                        isActive ? 'bg-signal text-[#121212]' : 'text-white/75 hover:bg-white/10 hover:text-white'
                      }`
                    }
                  >
                    <Icon size={18} strokeWidth={2.2} />
                    {label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-xs font-semibold text-white/70">Motyw</span>
          <ThemeToggle className="grid h-9 w-9 place-items-center rounded-md text-white/75 transition-colors hover:bg-white/10 hover:text-white" />
        </div>
        <UserBlock user={user} onLogout={onLogout} />
      </div>
    </aside>
  );
}

function TopBar({ title }) {
  return (
    <header className="fixed inset-x-0 top-0 z-40 flex h-14 items-center gap-3 bg-rail px-4 text-white lg:hidden">
      <LogoMark size={30} />
      <p className="min-w-0 flex-1 truncate text-[17px] font-extrabold [font-stretch:85%]">{title}</p>
      <ThemeToggle className="grid h-10 w-10 place-items-center rounded-md text-white/80 hover:bg-white/10" />
    </header>
  );
}

function TabBar({ tabs, moreActive, onMore }) {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 flex border-t border-slate-200 bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
      aria-label="Nawigacja mobilna"
    >
      {tabs.map(({ to, end, tab, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className="flex h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-bold"
        >
          {({ isActive }) => (
            <>
              <span
                className={`grid h-[30px] w-14 place-items-center rounded-full transition-colors ${
                  isActive ? 'bg-signal text-[#121212]' : 'text-slate-600'
                }`}
              >
                <Icon size={20} strokeWidth={2.2} />
              </span>
              <span className={`max-w-full truncate px-1 ${isActive ? 'text-ink' : 'text-slate-500'}`}>{tab}</span>
            </>
          )}
        </NavLink>
      ))}
      <button
        type="button"
        onClick={onMore}
        className="flex h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-bold"
      >
        <span
          className={`grid h-[30px] w-14 place-items-center rounded-full ${
            moreActive ? 'bg-signal text-[#121212]' : 'text-slate-600'
          }`}
        >
          <MoreHorizontal size={20} strokeWidth={2.2} />
        </span>
        <span className={moreActive ? 'text-ink' : 'text-slate-500'}>Więcej</span>
      </button>
    </nav>
  );
}

export default function AppShell({ children }) {
  const { user } = useAuth();
  const location = useLocation();
  const logout = useLogout();
  const [moreOpen, setMoreOpen] = useState(false);

  const groups = useMemo(() => (user ? buildNav(user.role) : []), [user]);
  const flat = useMemo(() => groups.flatMap((g) => g.items), [groups]);

  if (!user) return <>{children}</>;

  const isAdmin = user.role === 'admin' || user.role === 'superadmin';
  const tabs = isAdmin
    ? TAB_TARGETS_ADMIN.map((to) => flat.find((i) => i.to === to)).filter(Boolean)
    : flat.filter((i) => i.to === '/' || i.to === '/settings');
  const moreItems = flat.filter((i) => !tabs.includes(i));

  const current =
    [...flat]
      .sort((a, b) => b.to.length - a.to.length)
      .find((i) => (i.end ? location.pathname === i.to : location.pathname.startsWith(i.to)))
    || null;
  const moreActive = !!current && !tabs.includes(current);

  return (
    <div className="min-h-dvh">
      <Rail groups={groups} user={user} onLogout={logout} />
      <TopBar title={current?.label || 'Order Tracker'} />

      <main className="relative z-0 pb-[var(--chrome-bottom)] pt-[var(--chrome-top)] lg:pl-[248px]">{children}</main>

      <TabBar tabs={tabs} moreActive={moreActive} onMore={() => setMoreOpen(true)} />

      {moreOpen && (
        <Modal onClose={() => setMoreOpen(false)} title="Menu" size="sm">
          <div className="p-3">
            <ul className="space-y-1">
              {moreItems.map(({ to, end, label, icon: Icon }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    end={end}
                    onClick={() => setMoreOpen(false)}
                    className={({ isActive }) =>
                      `flex h-12 items-center gap-3 rounded-lg px-3 text-[15px] font-bold ${
                        isActive ? 'bg-signal text-[#121212]' : 'text-ink hover:bg-slate-100'
                      }`
                    }
                  >
                    <Icon size={20} strokeWidth={2.2} />
                    {label}
                  </NavLink>
                </li>
              ))}
            </ul>
            <div className="mt-3 border-t border-slate-200 pt-3">
              <UserBlock user={user} compact />
              <button
                onClick={() => { setMoreOpen(false); logout(); }}
                className="btn btn-secondary mt-3 w-full"
              >
                <LogOut size={17} /> Wyloguj
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
