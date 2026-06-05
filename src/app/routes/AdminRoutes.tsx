import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router';
import { ShieldAlert } from 'lucide-react';
import { auth } from '../../utils/api';
import {
  adminPageIds,
  canAccessAdminPage,
  getAdminPageFromPath,
  getAdminPath,
  getDefaultAdminPage,
  type AdminPageId,
  type BookingDashboardFilter,
} from '../../utils/adminNavigation';
import { AdminLayout } from '../components/admin/AdminLayout';
import { AdminPageShell } from '../components/admin/AdminPageShell';
import { AdminSessionsManager } from '../components/admin/AdminSessionsManager';
import { BookingsManager } from '../components/admin/BookingsManager';
import { ClientsManager } from '../components/admin/ClientsManager';
import { Dashboard } from '../components/admin/Dashboard';
import { PortfolioManager } from '../components/admin/PortfolioManager';
import { ScheduleSettingsManager } from '../components/admin/ScheduleSettingsManager';
import { ServicesManager } from '../components/admin/ServicesManager';
import { SiteSettingsManager } from '../components/admin/SiteSettingsManager';
import { TestimonialsManager } from '../components/admin/TestimonialsManager';
import { UsersManager } from '../components/admin/UsersManager';
import { PageTransition } from '../components/ui/PageTransition';
import { useAdminRoutePolish } from '../hooks/useAdminRoutePolish';

interface AdminRoutesProps {
  onLogout: () => void;
}

interface ProtectedAdminPageProps {
  page: AdminPageId;
  children: ReactNode;
}

function ProtectedAdminPage({ page, children }: ProtectedAdminPageProps) {
  const user = auth.getUser();

  if (!canAccessAdminPage(page, user)) {
    return <Navigate to={getAdminPath(getDefaultAdminPage(user))} replace />;
  }

  return <AdminPageShell>{children}</AdminPageShell>;
}

function UnknownAdminPage() {
  const user = auth.getUser();

  return (
    <AdminPageShell>
      <div className="rounded-[2rem] border border-[#E8D5C4]/70 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#F9F1F5] text-[#9B4D6B]">
              <ShieldAlert size={22} />
            </div>

            <div>
              <p className="text-xs font-medium uppercase tracking-[0.22em] text-[#9B4D6B]">
                Página não encontrada
              </p>

              <h1 className="mt-2 text-2xl font-semibold text-[#2D1A1A] sm:text-3xl">
                Essa área do painel não existe ou não está disponível
              </h1>

              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#5C3A3A]/70">
                Verifique o endereço acessado ou volte para uma área disponível do painel.
              </p>
            </div>
          </div>

          <Navigate to={getAdminPath(getDefaultAdminPage(user))} replace />
        </div>
      </div>
    </AdminPageShell>
  );
}

const legacyRouteMap: Array<[string, AdminPageId]> = [
  ['/admin/bookings', 'bookings'],
  ['/admin/schedule', 'schedule'],
  ['/admin/clients', 'clients'],
  ['/admin/services', 'services'],
  ['/admin/portfolio', 'portfolio'],
  ['/admin/testimonials', 'testimonials'],
  ['/admin/settings', 'settings'],
  ['/admin/sessions', 'sessions'],
  ['/admin/users', 'users'],
];

export function AdminRoutes({ onLogout }: AdminRoutesProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const user = auth.getUser();
  const currentPage = useMemo(() => getAdminPageFromPath(location.pathname), [location.pathname]);
  const [bookingFilter, setBookingFilter] = useState<BookingDashboardFilter | null>(null);

  useAdminRoutePolish(currentPage, location.pathname);

  useEffect(() => {
    if (currentPage !== 'bookings' && bookingFilter) {
      setBookingFilter(null);
    }
  }, [bookingFilter, currentPage]);

  const handleNavigate = (page: AdminPageId | string) => {
    const pageId = adminPageIds.includes(page as AdminPageId) ? (page as AdminPageId) : getDefaultAdminPage(user);

    if (!canAccessAdminPage(pageId, user)) {
      navigate(getAdminPath(getDefaultAdminPage(user)));
      return;
    }

    if (pageId !== 'bookings') {
      setBookingFilter(null);
    }

    navigate(getAdminPath(pageId));
  };

  const handleOpenBookingFilter = (filter: BookingDashboardFilter) => {
    setBookingFilter(filter);
    navigate(getAdminPath('bookings'));
  };

  const defaultPage = getDefaultAdminPage(user);

  return (
    <AdminLayout currentPage={currentPage} onNavigate={handleNavigate} onLogout={onLogout}>
      <PageTransition transitionKey={location.pathname}>
        <Routes location={location} key={location.pathname}>
          <Route path="/admin" element={<Navigate to={getAdminPath(defaultPage)} replace />} />

          <Route
            path="/admin/dashboard"
            element={(
              <ProtectedAdminPage page="dashboard">
                <Dashboard onNavigate={handleNavigate} onOpenBookingFilter={handleOpenBookingFilter} />
              </ProtectedAdminPage>
            )}
          />

          <Route
            path="/admin/agendamentos"
            element={(
              <ProtectedAdminPage page="bookings">
                <BookingsManager initialFilter={bookingFilter} />
              </ProtectedAdminPage>
            )}
          />

          <Route
            path="/admin/agenda"
            element={(
              <ProtectedAdminPage page="schedule">
                <ScheduleSettingsManager />
              </ProtectedAdminPage>
            )}
          />

          <Route
            path="/admin/clientes"
            element={(
              <ProtectedAdminPage page="clients">
                <ClientsManager />
              </ProtectedAdminPage>
            )}
          />

          <Route
            path="/admin/servicos"
            element={(
              <ProtectedAdminPage page="services">
                <ServicesManager />
              </ProtectedAdminPage>
            )}
          />

          <Route
            path="/admin/site/portfolio"
            element={(
              <ProtectedAdminPage page="portfolio">
                <PortfolioManager />
              </ProtectedAdminPage>
            )}
          />

          <Route
            path="/admin/site/depoimentos"
            element={(
              <ProtectedAdminPage page="testimonials">
                <TestimonialsManager />
              </ProtectedAdminPage>
            )}
          />

          <Route
            path="/admin/site/aparencia"
            element={(
              <ProtectedAdminPage page="settings">
                <SiteSettingsManager />
              </ProtectedAdminPage>
            )}
          />

          <Route
            path="/admin/seguranca/sessoes"
            element={(
              <ProtectedAdminPage page="sessions">
                <AdminSessionsManager />
              </ProtectedAdminPage>
            )}
          />

          <Route
            path="/admin/configuracoes/usuarios"
            element={(
              <ProtectedAdminPage page="users">
                <UsersManager />
              </ProtectedAdminPage>
            )}
          />

          {legacyRouteMap.map(([legacyPath, page]) => (
            <Route
              key={legacyPath}
              path={legacyPath}
              element={<Navigate to={getAdminPath(page)} replace />}
            />
          ))}

          <Route path="/admin/*" element={<UnknownAdminPage />} />
        </Routes>
      </PageTransition>
    </AdminLayout>
  );
}
