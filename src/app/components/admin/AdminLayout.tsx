import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Briefcase,
  Calendar,
  CalendarClock,
  Images,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  ShieldCheck,
  Users,
  UserCog,
  X,
} from 'lucide-react';
import { auth } from '../../../utils/api';
import { AdminNotifications } from './AdminNotifications';

interface AdminLayoutProps {
  children: ReactNode;
  currentPage: string;
  onNavigate: (page: string) => void;
  onLogout: () => void;
}

const menuItems = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'bookings', label: 'Agendamentos', icon: Calendar },
  { id: 'schedule', label: 'Agenda', icon: CalendarClock },
  { id: 'clients', label: 'Clientes', icon: Users },
  { id: 'services', label: 'Serviços', icon: Briefcase },
  { id: 'portfolio', label: 'Portfólio', icon: Images },
  { id: 'testimonials', label: 'Depoimentos', icon: MessageSquare },
  { id: 'settings', label: 'Aparência', icon: Settings },
  { id: 'sessions', label: 'Segurança', icon: ShieldCheck },
  { id: 'users', label: 'Usuários', icon: UserCog },
];

export function AdminLayout({ children, currentPage, onNavigate, onLogout }: AdminLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [renderedChildren, setRenderedChildren] = useState(children);
  const [renderedPage, setRenderedPage] = useState(currentPage);
  const [pageTransitionState, setPageTransitionState] = useState<'enter' | 'exit'>('enter');
  const transitionTimerRef = useRef<number | null>(null);
  const user = auth.getUser();

  useEffect(() => {
    if (currentPage === renderedPage) {
      setRenderedChildren(children);
      return;
    }

    if (transitionTimerRef.current) {
      window.clearTimeout(transitionTimerRef.current);
    }

    setPageTransitionState('exit');

    transitionTimerRef.current = window.setTimeout(() => {
      setRenderedChildren(children);
      setRenderedPage(currentPage);

      requestAnimationFrame(() => {
        setPageTransitionState('enter');
      });
    }, 180);

    return () => {
      if (transitionTimerRef.current) {
        window.clearTimeout(transitionTimerRef.current);
      }
    };
  }, [children, currentPage, renderedPage]);

  const currentPageLabel = useMemo(() => {
    return menuItems.find((item) => item.id === renderedPage)?.label ?? 'Painel';
  }, [renderedPage]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSidebarOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (!sidebarOpen) return;

    const originalOverflow = document.body.style.overflow;
    const originalTouchAction = document.body.style.touchAction;

    document.body.style.overflow = 'hidden';
    document.body.style.touchAction = 'none';

    return () => {
      document.body.style.overflow = originalOverflow;
      document.body.style.touchAction = originalTouchAction;
    };
  }, [sidebarOpen]);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 1024) {
        setSidebarOpen(false);
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleLogout = () => {
    auth.logout();
    setSidebarOpen(false);
    onLogout();
  };

  const handleNavigate = (page: string) => {
    onNavigate(page);
    setSidebarOpen(false);
  };

  const visibleMenuItems = useMemo(() => {
    if (user?.isAdmin) return menuItems;
    return menuItems.filter((item) => ['bookings', 'schedule', 'clients', 'services'].includes(item.id));
  }, [user?.isAdmin]);

  const userInitial = (user?.name || user?.email || 'A').charAt(0).toUpperCase();

  return (
    <div className="min-h-screen bg-[#F9F1F5] overflow-x-hidden">
      <button
        type="button"
        aria-label="Fechar menu"
        onClick={() => setSidebarOpen(false)}
        className={`fixed inset-0 z-40 bg-[#1A0D12]/45 lg:hidden transition-opacity duration-250 ease-out ${
          sidebarOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      />

      <aside
        id="admin-sidebar"
        className={`fixed inset-y-0 left-0 top-0 z-50 h-[100svh] w-[272px] max-w-[86vw] bg-[#17090F] text-white border-r border-[#C9A84C]/15 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-full flex-col overflow-hidden px-4 pb-3 pt-4 sm:px-5 sm:pt-5">
          <div className="mb-3 flex items-start justify-between gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleNavigate('dashboard')}
              className="rounded-xl text-left focus:outline-none focus:ring-2 focus:ring-[#C9A84C]/60"
            >
              <div className="font-serif italic text-[1.65rem] leading-none text-white tracking-wide">JuMakeup</div>
              <div className="mt-1 text-[10px] uppercase tracking-[0.32em] text-[#C9A84C]">Painel Admin</div>
            </button>

            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="rounded-lg p-2 text-white/75 transition-colors hover:bg-white/10 hover:text-white lg:hidden"
              aria-label="Fechar menu"
            >
              <X size={20} />
            </button>
          </div>

          <div className="mb-3 shrink-0 rounded-[18px] border border-white/10 bg-white/[0.07] p-3 shadow-[0_10px_22px_rgba(0,0,0,0.16)]">
            <p className="mb-1 text-xs text-white/45">Logado como</p>
            <p className="truncate text-[15px] font-semibold text-white">{user?.name || user?.email || 'Admin'}</p>
            {user?.email && <p className="mt-1 truncate text-xs text-white/40">{user.email}</p>}

            <div className="mt-2 flex flex-wrap gap-2">
              {user?.isAdmin && (
                <span className="rounded-full bg-[#C9A84C]/20 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#F7D97A]">Admin</span>
              )}
              {user?.isEmployee && (
                <span className="rounded-full bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-white/75">Funcionário</span>
              )}
            </div>
          </div>

          <nav aria-label="Menu administrativo" className="flex-1 min-h-0 overflow-hidden">
            <div className="grid grid-cols-1 gap-1">
              {visibleMenuItems.map((item) => {
                const isActive = currentPage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`group mx-auto w-[90%] rounded-[18px] border text-sm font-semibold outline-none transition-all duration-200 focus:ring-2 focus:ring-[#C9A84C]/50 ${
                      isActive
                        ? 'border-[#C9A84C]/70 bg-gradient-to-r from-[#B25B7E] to-[#9B4D6B] text-white shadow-[0_10px_18px_rgba(155,77,107,0.22)]'
                        : 'border-transparent text-white/78 hover:border-white/6 hover:bg-white/[0.05] hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 rounded-[15px] px-2.5 py-1.5">
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] transition-all duration-200 ${
                          isActive
                            ? 'bg-white/16 text-[#FFF0C2]'
                            : 'bg-[#C9A84C]/10 text-[#D9B64F] group-hover:bg-[#C9A84C]/14 group-hover:text-[#F2D36D]'
                        }`}
                      >
                        <item.icon size={16} strokeWidth={2.1} />
                      </span>
                      <span className="truncate text-left">{item.label}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </nav>

          <div className="mt-2 shrink-0 border-t border-white/10 pt-2">
            <button
              type="button"
              onClick={handleLogout}
              className="group mx-auto w-[90%] rounded-[15px] border border-transparent text-[13px] font-semibold text-white/70 outline-none transition-all duration-200 hover:bg-white/[0.05] hover:text-white focus:ring-2 focus:ring-[#C9A84C]/50"
            >
              <span className="flex items-center gap-2.5 rounded-[15px] px-2.5 py-1.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[12px] bg-white/6 text-white/60 transition-all duration-200 group-hover:bg-white/10 group-hover:text-white">
                  <LogOut size={16} strokeWidth={2.1} />
                </span>
                <span>Sair</span>
              </span>
            </button>
          </div>
        </div>
      </aside>

      <div className="min-h-screen w-full min-w-0 lg:pl-[272px]">
        <div className="flex min-h-screen flex-col">
          <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#E8D5C4] bg-white/85 px-4 py-3 backdrop-blur-md sm:px-6 sm:py-4">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="rounded-lg p-2 text-[#2D1A1A] transition-colors hover:bg-[#F9F1F5] lg:hidden"
                aria-label="Abrir menu"
                aria-expanded={sidebarOpen}
                aria-controls="admin-sidebar"
              >
                <Menu size={24} />
              </button>

              <div className="min-w-0">
                <p className="truncate text-[10px] font-medium uppercase tracking-[0.22em] text-[#C9A84C] sm:text-xs">JuMakeup</p>
                <h1 className="truncate text-base font-semibold text-[#2D1A1A] sm:text-xl">{currentPageLabel}</h1>
              </div>
            </div>

            <div className="ml-auto flex items-center gap-3">
              <AdminNotifications
                onNavigateToBookings={() => handleNavigate('bookings')}
                onNavigateToClients={() => handleNavigate('clients')}
                onNavigateToTestimonials={() => handleNavigate('testimonials')}
              />

              <div className="hidden text-right sm:block">
                <p className="text-sm font-medium text-[#2D1A1A]">Bem-vindo de volta!</p>
                <p className="text-xs text-[#5C3A3A]/60">Gerencie seus atendimentos</p>
              </div>

              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#E8D5C4] bg-[#F9F1F5] font-bold text-[#9B4D6B]">{userInitial}</div>
            </div>
          </header>

          <main className="flex-1 overflow-x-hidden p-4 sm:p-6">
            <div className="mx-auto max-w-[1500px]">
              <div
                key={renderedPage}
                className={`transition-opacity duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${pageTransitionState === 'enter' ? 'opacity-100' : 'opacity-0'}`}
              >
                {renderedChildren}
              </div>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
