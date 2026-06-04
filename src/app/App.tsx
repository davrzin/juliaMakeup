import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { ADMIN_SESSION_EXPIRED_EVENT, auth, type BookingStatus, type PaymentStatus } from '../utils/api';
import { publicRealtime } from '../utils/realtime';

// Landing Page Components (essenciais — carregam no bundle principal)
import { Hero } from './components/landing/Hero';
import { Services } from './components/landing/Services';
import { About } from './components/landing/About';
import { Testimonials } from './components/landing/Testimonials';
import { Portfolio } from './components/landing/Portfolio';
import { WhatsAppButton } from './components/landing/WhatsAppButton';
import { Toaster } from './components/ui/sonner';

// Componentes pesados / sob demanda — carregados via code-splitting (lazy).
// O visitante da landing NÃO baixa o código do painel admin.
// Usamos funções de loader nomeadas para poder PRÉ-CARREGAR os módulos do
// painel assim que ele abre — assim trocar de página não "pisca" o spinner.
const loadLegalModal = () =>
  import('./components/landing/LegalModal').then((m) => ({ default: m.LegalModal }));
const LegalModal = lazy(loadLegalModal);
const loadBookingWizard = () =>
  import('./components/booking/BookingWizard').then((m) => ({ default: m.BookingWizard }));
const BookingWizard = lazy(loadBookingWizard);
const loadConfirmBooking = () =>
  import('./components/booking/ConfirmBooking').then((m) => ({ default: m.ConfirmBooking }));
const ConfirmBooking = lazy(loadConfirmBooking);

// Admin (bloco separado da landing)
const loadLogin = () => import('./components/admin/Login').then((m) => ({ default: m.Login }));
const Login = lazy(loadLogin);
const loadAdminLayout = () => import('./components/admin/AdminLayout').then((m) => ({ default: m.AdminLayout }));
const AdminLayout = lazy(loadAdminLayout);
const loadDashboard = () => import('./components/admin/Dashboard').then((m) => ({ default: m.Dashboard }));
const Dashboard = lazy(loadDashboard);
const loadBookingsManager = () => import('./components/admin/BookingsManager').then((m) => ({ default: m.BookingsManager }));
const BookingsManager = lazy(loadBookingsManager);
const loadClientsManager = () => import('./components/admin/ClientsManager').then((m) => ({ default: m.ClientsManager }));
const ClientsManager = lazy(loadClientsManager);
const loadServicesManager = () => import('./components/admin/ServicesManager').then((m) => ({ default: m.ServicesManager }));
const ServicesManager = lazy(loadServicesManager);
const loadPortfolioManager = () => import('./components/admin/PortfolioManager').then((m) => ({ default: m.PortfolioManager }));
const PortfolioManager = lazy(loadPortfolioManager);
const loadTestimonialsManager = () => import('./components/admin/TestimonialsManager').then((m) => ({ default: m.TestimonialsManager }));
const TestimonialsManager = lazy(loadTestimonialsManager);
const loadScheduleSettingsManager = () => import('./components/admin/ScheduleSettingsManager').then((m) => ({ default: m.ScheduleSettingsManager }));
const ScheduleSettingsManager = lazy(loadScheduleSettingsManager);
const loadSiteSettingsManager = () => import('./components/admin/SiteSettingsManager').then((m) => ({ default: m.SiteSettingsManager }));
const SiteSettingsManager = lazy(loadSiteSettingsManager);
const loadAdminSessionsManager = () => import('./components/admin/AdminSessionsManager').then((m) => ({ default: m.AdminSessionsManager }));
const AdminSessionsManager = lazy(loadAdminSessionsManager);
const loadUsersManager = () => import('./components/admin/UsersManager').then((m) => ({ default: m.UsersManager }));
const UsersManager = lazy(loadUsersManager);

// Pré-carrega todos os módulos do painel de uma vez (chamado quando o admin abre).
// O import dinâmico é cacheado, então quando a página é renderizada ela já
// está pronta e o Suspense não precisa mostrar o spinner.
const preloadAdminModules = () => {
  void loadAdminLayout();
  void loadDashboard();
  void loadBookingsManager();
  void loadClientsManager();
  void loadServicesManager();
  void loadPortfolioManager();
  void loadTestimonialsManager();
  void loadScheduleSettingsManager();
  void loadSiteSettingsManager();
  void loadAdminSessionsManager();
  void loadUsersManager();
};

// Loader de tela cheia (usado só na entrada do painel/login, uma vez).
function SuspenseFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F9F1F5]">
      <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#9B4D6B]/30 border-t-[#9B4D6B]" />
    </div>
  );
}

// Loader pequeno, só na ÁREA DE CONTEÚDO do painel — o menu lateral continua
// visível, sem "piscar" a tela inteira ao trocar de página.
function AdminContentFallback() {
  return (
    <div className="flex min-h-[420px] items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#9B4D6B]/30 border-t-[#9B4D6B]" />
    </div>
  );
}

type AppMode = 'landing' | 'admin';

type AdminPage =
  | 'dashboard'
  | 'bookings'
  | 'clients'
  | 'services'
  | 'portfolio'
  | 'testimonials'
  | 'schedule'
  | 'settings'
  | 'sessions'
  | 'users';

type LegalModalType = 'privacy' | 'terms';

export interface BookingDashboardFilter {
  kind:
    | 'all'
    | 'today'
    | 'upcoming'
    | 'receivable'
    | 'total_paid'
    | 'month'
    | 'month_paid'
    | 'month_receivable'
    | 'month_status'
    | 'needs_action'
    | 'attendance_due';
  label: string;
  month?: number;
  year?: number;
  status?: BookingStatus;
  paymentStatus?: PaymentStatus;
}

const adminPages: AdminPage[] = [
  'dashboard',
  'bookings',
  'clients',
  'services',
  'portfolio',
  'testimonials',
  'schedule',
  'settings',
  'sessions',
  'users',
];

const navLinks = [
  { href: '#about', label: 'Sobre' },
  { href: '#services', label: 'Serviços' },
  { href: '#portfolio', label: 'Portfólio' },
  { href: '#testimonials', label: 'Depoimentos' },
];

interface PublicWorkingHour {
  id: string;
  weekday: number;
  active: boolean;
  startTime?: string | null;
  endTime?: string | null;
}

const weekdayFooterLabels = [
  'Segunda',
  'Terça',
  'Quarta',
  'Quinta',
  'Sexta',
  'Sábado',
  'Domingo',
];

const getApiBaseUrl = () => {
  const configuredUrl = import.meta.env.VITE_API_BASE_URL;

  if (configuredUrl) {
    return configuredUrl.replace(/\/$/, '');
  }

  const isLocalHost = ['localhost', '127.0.0.1'].includes(window.location.hostname);
  const apiHost = isLocalHost ? 'localhost' : window.location.hostname;

  return `${window.location.protocol}//${apiHost}:3002/api`;
};

const formatFooterTime = (time?: string | null) => {
  if (!time) return '--';

  const [hour, minute] = time.split(':');
  const hourNumber = Number(hour);

  if (Number.isNaN(hourNumber)) {
    return time;
  }

  if (minute === '00') {
    return `${hourNumber}h`;
  }

  return `${hourNumber}h${minute}`;
};

const getFooterDayRangeLabel = (startWeekday: number, endWeekday: number) => {
  const startLabel = weekdayFooterLabels[startWeekday] ?? `Dia ${startWeekday}`;
  const endLabel = weekdayFooterLabels[endWeekday] ?? `Dia ${endWeekday}`;

  if (startWeekday === endWeekday) {
    return startLabel;
  }

  return `${startLabel} a ${endLabel}`;
};

const buildFooterWorkingHourLines = (workingHours: PublicWorkingHour[]) => {
  const activeHours = [...workingHours]
    .filter((item) => item.active && item.startTime && item.endTime)
    .sort((a, b) => a.weekday - b.weekday);

  if (activeHours.length === 0) {
    return ['Nenhum horário fixo cadastrado.'];
  }

  const groups: Array<{
    startWeekday: number;
    endWeekday: number;
    startTime: string;
    endTime: string;
  }> = [];

  activeHours.forEach((item) => {
    const startTime = item.startTime ?? '';
    const endTime = item.endTime ?? '';
    const lastGroup = groups[groups.length - 1];

    if (
      lastGroup &&
      item.weekday === lastGroup.endWeekday + 1 &&
      item.startTime === lastGroup.startTime &&
      item.endTime === lastGroup.endTime
    ) {
      lastGroup.endWeekday = item.weekday;
      return;
    }

    groups.push({
      startWeekday: item.weekday,
      endWeekday: item.weekday,
      startTime,
      endTime,
    });
  });

  return groups.map((group) => {
    return `${getFooterDayRangeLabel(group.startWeekday, group.endWeekday)}: ${formatFooterTime(group.startTime)} às ${formatFooterTime(group.endTime)}`;
  });
};

const toPublicWorkingHour = (item: any): PublicWorkingHour => ({
  id: String(item.id),
  weekday: Number(item.weekday),
  active: Boolean(item.active),
  startTime: item.start_time ?? item.startTime ?? undefined,
  endTime: item.end_time ?? item.endTime ?? undefined,
});


const isAdminRoute = (pathname: string) => pathname === '/admin' || pathname.startsWith('/admin/');

const isConfirmRoute = (pathname: string) => pathname.startsWith('/confirmar/');
const getConfirmToken = (pathname: string) => decodeURIComponent(pathname.split('/')[2] || '');

const getAdminPageFromPath = (pathname: string): AdminPage => {
  const possiblePage = pathname.split('/')[2] as AdminPage | undefined;

  if (possiblePage && adminPages.includes(possiblePage)) {
    return possiblePage;
  }

  return 'dashboard';
};

const getAdminPath = (page: AdminPage) => {
  return page === 'dashboard' ? '/admin' : `/admin/${page}`;
};


const getAllowedAdminPage = (page: AdminPage): AdminPage => {
  const user = auth.getUser();

  if (user?.isAdmin) {
    return page;
  }

  const employeePages: AdminPage[] = ['bookings', 'schedule', 'clients', 'services'];

  if (employeePages.includes(page)) {
    return page;
  }

  return 'bookings';
};

export default function App() {
  const [pathName, setPathName] = useState(window.location.pathname);
  const [mode, setMode] = useState<AppMode>(() => (isAdminRoute(window.location.pathname) ? 'admin' : 'landing'));
  const [isAuthenticated, setIsAuthenticated] = useState(auth.isAuthenticated());
  const [showBookingWizard, setShowBookingWizard] = useState(false);
  const [preSelectedServiceId, setPreSelectedServiceId] = useState<string | undefined>();
  const [adminPage, setAdminPage] = useState<AdminPage>(() => getAdminPageFromPath(window.location.pathname));
  const [bookingFilter, setBookingFilter] = useState<BookingDashboardFilter | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [legalModal, setLegalModal] = useState<LegalModalType | null>(null);
  const [footerWorkingHours, setFooterWorkingHours] = useState<string[]>(['Carregando horários...']);
  const [renderedAdminPage, setRenderedAdminPage] = useState<AdminPage>(adminPage);
  const [adminPageTransitioning, setAdminPageTransitioning] = useState(false);

  const isAdminPath = useMemo(() => isAdminRoute(pathName), [pathName]);
  const shouldShowAdmin = isAdminPath || mode === 'admin';

  const confirmToken = useMemo(
    () => (isConfirmRoute(pathName) ? getConfirmToken(pathName) : null),
    [pathName],
  );

  useEffect(() => {
    const handlePopState = () => {
      const nextPath = window.location.pathname;

      setPathName(nextPath);

      if (isAdminRoute(nextPath)) {
        setMode('admin');
        setAdminPage(getAdminPageFromPath(nextPath));
        setBookingFilter(null);
        setMobileMenuOpen(false);
        return;
      }

      setMode('landing');
      setMobileMenuOpen(false);
    };

    window.addEventListener('popstate', handlePopState);

    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    const handleFocus = () => {
      setIsAuthenticated(auth.isAuthenticated());
    };

    window.addEventListener('focus', handleFocus);

    return () => window.removeEventListener('focus', handleFocus);
  }, []);

  useEffect(() => {
    if (shouldShowAdmin) {
      document.title = 'Painel Admin - JuMakeup';
      return;
    }

    document.title = 'JuMakeup';
  }, [shouldShowAdmin]);

  // Pré-carrega os módulos do painel assim que ele abre, para que trocar de
  // página seja instantâneo e o spinner de carregamento não "pisque".
  useEffect(() => {
    if (shouldShowAdmin && isAuthenticated) {
      preloadAdminModules();
    }
  }, [shouldShowAdmin, isAuthenticated]);

  useEffect(() => {
    if (!shouldShowAdmin) {
      setRenderedAdminPage(adminPage);
      setAdminPageTransitioning(false);
      return;
    }

    if (adminPage === renderedAdminPage) return;

    setAdminPageTransitioning(true);

    const swapTimer = window.setTimeout(() => {
      setRenderedAdminPage(adminPage);

      requestAnimationFrame(() => {
        setAdminPageTransitioning(false);
      });
    }, 130);

    return () => {
      window.clearTimeout(swapTimer);
    };
  }, [adminPage, renderedAdminPage, shouldShowAdmin]);


  useEffect(() => {
    if (!mobileMenuOpen) return;

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };

    const handleResize = () => {
      if (window.innerWidth >= 768) {
        setMobileMenuOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleResize);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleResize);
    };
  }, [mobileMenuOpen]);

  const pushPath = (path: string) => {
    window.history.pushState({}, '', path);
    setPathName(path);
  };

  useEffect(() => {
    const handleSessionExpired = () => {
      setIsAuthenticated(false);
      setMode('admin');
      setBookingFilter(null);
      setAdminPage('dashboard');

      if (window.location.pathname !== '/admin') {
        window.history.replaceState({}, '', '/admin');
      }

      setPathName('/admin');
    };

    window.addEventListener(ADMIN_SESSION_EXPIRED_EVENT, handleSessionExpired);

    return () => window.removeEventListener(ADMIN_SESSION_EXPIRED_EVENT, handleSessionExpired);
  }, []);

  const handleBookNow = (serviceId?: string) => {
    setPreSelectedServiceId(serviceId);
    setShowBookingWizard(true);
    setMobileMenuOpen(false);
  };

  const handleLoginSuccess = () => {
    setIsAuthenticated(true);
    setMode('admin');

    const nextPage = getAllowedAdminPage(getAdminPageFromPath(window.location.pathname));
    setAdminPage(nextPage);

    if (!isAdminRoute(window.location.pathname) || getAdminPath(nextPage) !== window.location.pathname) {
      pushPath(getAdminPath(nextPage));
    }
  };

  const handleLogout = () => {
    auth.logout();
    setIsAuthenticated(false);
    setMode('admin');
    setBookingFilter(null);
    setAdminPage('dashboard');
    pushPath('/admin');
  };

  const handleAdminNavigate = (page: string) => {
    const requestedPage = adminPages.includes(page as AdminPage) ? (page as AdminPage) : 'dashboard';
    const nextPage = getAllowedAdminPage(requestedPage);

    setBookingFilter(null);
    setAdminPage(nextPage);
    setMode('admin');
    pushPath(getAdminPath(nextPage));
  };

  const handleOpenBookingFilter = (filter: BookingDashboardFilter) => {
    setBookingFilter(filter);
    setAdminPage('bookings');
    setMode('admin');
    pushPath(getAdminPath('bookings'));
  };

  const openAdminArea = () => {
    setMode('admin');
    setMobileMenuOpen(false);
    setBookingFilter(null);
    setAdminPage(getAdminPageFromPath('/admin'));
    pushPath('/admin');
  };

  const openLegalModal = (type: LegalModalType) => {
    setLegalModal(type);
    setMobileMenuOpen(false);
  };


  const loadFooterWorkingHours = async () => {
    try {
      const response = await fetch(`${getApiBaseUrl()}/schedule/public/working-hours`, {
        headers: {
          Accept: 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('Erro ao carregar horários de atendimento.');
      }

      const data = await response.json();
      const workingHours = Array.isArray(data) ? data.map(toPublicWorkingHour) : [];

      setFooterWorkingHours(buildFooterWorkingHourLines(workingHours));
    } catch (error) {
      console.error('Erro ao carregar horários do rodapé:', error);
      setFooterWorkingHours(['Horários disponíveis no agendamento.']);
    }
  };

  useEffect(() => {
    if (shouldShowAdmin) return;

    loadFooterWorkingHours();
    publicRealtime.connect();

    const unsubscribe = publicRealtime.subscribe((event) => {
      if (event.type === 'schedule_updated') {
        loadFooterWorkingHours();
      }
    });

    return () => {
      unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldShowAdmin]);

  if (confirmToken) {
    return (
      <>
        <Toaster />
        <Suspense fallback={<SuspenseFallback />}>
          <ConfirmBooking token={confirmToken} />
        </Suspense>
      </>
    );
  }

  if (shouldShowAdmin) {
    if (!isAuthenticated) {
      return (
        <>
          <Toaster />
          <Suspense fallback={<SuspenseFallback />}>
            <Login onLogin={handleLoginSuccess} />
          </Suspense>
        </>
      );
    }

    return (
      <>
        <Toaster />

        <Suspense fallback={<SuspenseFallback />}>
          <AdminLayout
            currentPage={adminPage}
            onNavigate={handleAdminNavigate}
            onLogout={handleLogout}
          >
            <Suspense fallback={<AdminContentFallback />}>
            <div
              className={`min-h-0 bg-transparent transition-opacity duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                adminPageTransitioning ? 'opacity-0' : 'opacity-100'
              }`}
            >
              {renderedAdminPage === 'dashboard' && (
                <Dashboard
                  onNavigate={handleAdminNavigate}
                  onOpenBookingFilter={handleOpenBookingFilter}
                />
              )}

              {renderedAdminPage === 'bookings' && (
                <BookingsManager initialFilter={bookingFilter} />
              )}

              {renderedAdminPage === 'clients' && <ClientsManager />}
              {renderedAdminPage === 'services' && <ServicesManager />}
              {renderedAdminPage === 'portfolio' && <PortfolioManager />}
              {renderedAdminPage === 'testimonials' && <TestimonialsManager />}
              {renderedAdminPage === 'schedule' && <ScheduleSettingsManager />}
              {renderedAdminPage === 'settings' && <SiteSettingsManager />}
              {renderedAdminPage === 'sessions' && <AdminSessionsManager />}
              {renderedAdminPage === 'users' && <UsersManager />}
            </div>
            </Suspense>
          </AdminLayout>
        </Suspense>
      </>
    );
  }

  return (
    <>
      <Toaster />

      <div className="relative w-full overflow-x-hidden">
        <nav className="fixed top-0 left-0 right-0 z-40 bg-white/92 backdrop-blur-md border-b border-[#E8D5C4]/50">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12">
            <div className="flex items-center justify-between h-16">
              <a
                href="#"
                className="flex flex-col leading-none"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Ir para o início"
              >
                <span className="font-serif italic text-xl sm:text-2xl font-normal text-[#2D1A1A] tracking-wide">
                  JuMakeup
                </span>

                <span className="text-[8px] sm:text-[9px] tracking-[0.25em] sm:tracking-[0.35em] uppercase text-[#C9A84C] font-light -mt-0.5">
                  Studio de Beleza
                </span>
              </a>

              <div className="hidden md:flex items-center gap-9">
                {navLinks.map((link) => (
                  <a
                    key={link.href}
                    href={link.href}
                    className="text-sm text-[#5C3A3A]/80 hover:text-[#9B4D6B] transition-colors duration-200 font-light tracking-wide"
                  >
                    {link.label}
                  </a>
                ))}

                <button
                  onClick={() => handleBookNow()}
                  className="px-6 py-2.5 bg-[#9B4D6B] hover:bg-[#7C3254] text-white text-sm font-medium tracking-[0.05em] rounded-full transition-all duration-300 shadow-sm hover:shadow-md hover:shadow-[#9B4D6B]/25"
                >
                  Agendar Horário
                </button>
              </div>

              <div className="md:hidden flex items-center gap-3">
                <button
                  onClick={() => handleBookNow()}
                  className="px-4 sm:px-5 py-2 bg-[#9B4D6B] text-white text-xs sm:text-sm font-medium rounded-full"
                >
                  Agendar
                </button>

                <button
                  onClick={() => setMobileMenuOpen((current) => !current)}
                  className="p-2 text-[#5C3A3A] rounded-lg hover:bg-[#F9F1F5]"
                  aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
                  aria-expanded={mobileMenuOpen}
                >
                  {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
                </button>
              </div>
            </div>
          </div>

          {mobileMenuOpen && (
            <div className="md:hidden bg-white border-t border-[#E8D5C4]/50 px-4 py-4 shadow-lg">
              {navLinks.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="block py-3 text-[#5C3A3A]/80 text-sm font-light border-b border-[#E8D5C4]/40 last:border-0"
                >
                  {link.label}
                </a>
              ))}

              <button
                type="button"
                onClick={() => openLegalModal('terms')}
                className="block w-full text-left py-3 text-[#5C3A3A]/80 text-sm font-light border-b border-[#E8D5C4]/40"
              >
                Termos de agendamento
              </button>

              <button
                type="button"
                onClick={() => openLegalModal('privacy')}
                className="block w-full text-left py-3 text-[#5C3A3A]/80 text-sm font-light"
              >
                Privacidade
              </button>
            </div>
          )}
        </nav>

        <main className="pt-16">
          <Hero onBookNow={() => handleBookNow()} />
          <About />
          <Services onBookService={(serviceId) => handleBookNow(serviceId)} />
          <Portfolio />
          <Testimonials />

          <footer className="bg-[#1A0D12] text-white">
            <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 pt-12 md:pt-16 pb-8 md:pb-10">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6 mb-8 md:mb-12">
                <div className="rounded-3xl border border-white/10 bg-white/[0.035] p-6 text-center sm:col-span-2 lg:col-span-1 lg:text-left">
                  <div className="mb-4 flex flex-col items-center lg:items-start">
                    <div className="font-serif italic text-3xl sm:text-2xl font-normal text-white tracking-wide">
                      JuMakeup
                    </div>

                    <div className="text-[9px] tracking-[0.35em] uppercase text-[#C9A84C] font-light mt-0.5">
                      Studio de Beleza
                    </div>
                  </div>

                  <p className="mx-auto lg:mx-0 max-w-[260px] text-white/55 text-sm font-light leading-relaxed">
                    Realçando sua beleza com leveza, elegância e personalidade.
                  </p>
                </div>

                <div className="rounded-3xl border border-white/10 bg-white/[0.035] p-6 text-center lg:text-left">
                  <h4 className="text-xs tracking-[0.2em] uppercase text-[#C9A84C] font-medium mb-5">
                    Contato
                  </h4>

                  <div className="space-y-3">
                    <p className="text-white/60 text-sm font-light">
                      WhatsApp: (83) 98830-8259
                    </p>

                    <p className="text-white/60 text-sm font-light break-words">
                      Email: rjulia1188@gmail.com
                    </p>

                    <p className="text-white/60 text-sm font-light">
                      Instagram: @juumakup_
                    </p>
                  </div>
                </div>

                <div className="rounded-3xl border border-white/10 bg-white/[0.035] p-6 text-center lg:text-left">
                  <h4 className="text-xs tracking-[0.2em] uppercase text-[#C9A84C] font-medium mb-5">
                    Horário de Atendimento
                  </h4>

                  <div className="space-y-3">
                    {footerWorkingHours.map((line) => (
                      <p key={line} className="text-white/60 text-sm font-light">
                        {line}
                      </p>
                    ))}
                  </div>
                </div>

                <div className="rounded-3xl border border-white/10 bg-white/[0.035] p-6 text-center lg:text-left">
                  <h4 className="text-xs tracking-[0.2em] uppercase text-[#C9A84C] font-medium mb-5">
                    Informações
                  </h4>

                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={() => openLegalModal('terms')}
                      className="block w-full text-center lg:text-left text-white/60 hover:text-white text-sm font-light transition-colors"
                    >
                      Termos de agendamento
                    </button>

                    <button
                      type="button"
                      onClick={() => openLegalModal('privacy')}
                      className="block w-full text-center lg:text-left text-white/60 hover:text-white text-sm font-light transition-colors"
                    >
                      Política de privacidade
                    </button>

                    <button
                      type="button"
                      onClick={() => handleBookNow()}
                      className="block w-full text-center lg:text-left text-white/60 hover:text-white text-sm font-light transition-colors"
                    >
                      Fazer agendamento
                    </button>
                  </div>
                </div>
              </div>

              <div className="rounded-3xl border border-[#C9A84C]/20 bg-white/5 px-5 py-4 mb-8 text-center md:text-left">
                <p className="text-white/55 text-xs sm:text-sm font-light leading-relaxed">
                  Ao realizar um agendamento pelo site, você confirma que leu as
                  informações sobre confirmação, cancelamento, atrasos e uso dos
                  seus dados para contato e lembretes de atendimento.
                </p>
              </div>

              <div className="h-px bg-gradient-to-r from-transparent via-[#C9A84C]/40 to-transparent" />
            </div>

            <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 pb-8">
              <div className="flex flex-col items-center justify-center gap-4 text-center md:flex-row md:justify-between md:text-left">
                <p className="text-white/35 text-xs font-light tracking-wide">
                  © 2026 JuMakeup. Todos os direitos reservados.
                </p>

                <div className="flex flex-wrap items-center justify-center gap-4">
                  <button
                    type="button"
                    onClick={() => openLegalModal('privacy')}
                    className="text-white/30 hover:text-white/55 text-xs font-light transition-colors"
                  >
                    Privacidade
                  </button>

                  <button
                    type="button"
                    onClick={() => openLegalModal('terms')}
                    className="text-white/30 hover:text-white/55 text-xs font-light transition-colors"
                  >
                    Termos
                  </button>

                  <button
                    type="button"
                    onClick={openAdminArea}
                    className="text-white/25 hover:text-white/50 text-xs font-light transition-colors"
                  >
                    Área Administrativa
                  </button>
                </div>
              </div>
            </div>
          </footer>
        </main>

        <WhatsAppButton />

        {showBookingWizard && (
          <Suspense fallback={null}>
            <BookingWizard
              onClose={() => {
                setShowBookingWizard(false);
                setPreSelectedServiceId(undefined);
              }}
              preSelectedServiceId={preSelectedServiceId}
            />
          </Suspense>
        )}

        {legalModal && (
          <Suspense fallback={null}>
            <LegalModal
              type={legalModal}
              onClose={() => setLegalModal(null)}
            />
          </Suspense>
        )}
      </div>
    </>
  );
}
