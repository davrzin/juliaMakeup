import { CalendarClock, LayoutDashboard, Menu, Plus, Users } from 'lucide-react';
import type { AdminUser } from '../../../utils/api';
import {
  getAdminPageMeta,
  type AdminPageId,
} from '../../../utils/adminNavigation';
import { AdminBreadcrumb } from './AdminBreadcrumb';
import { AdminNotifications } from './AdminNotifications';

interface AdminTopbarProps {
  user: AdminUser | null;
  currentPage: AdminPageId;
  sidebarOpen: boolean;
  onOpenSidebar: () => void;
  onNavigate: (page: AdminPageId) => void;
}


const mobileQuickActions: Array<{
  label: string;
  page: AdminPageId;
  icon: typeof LayoutDashboard;
  primary?: boolean;
}> = [
  { label: 'Dashboard', page: 'dashboard', icon: LayoutDashboard },
  { label: 'Novo agendamento', page: 'bookings', icon: Plus, primary: true },
  { label: 'Agenda', page: 'schedule', icon: CalendarClock },
  { label: 'Clientes', page: 'clients', icon: Users },
];

export function AdminTopbar({
  user,
  currentPage,
  sidebarOpen,
  onOpenSidebar,
  onNavigate,
}: AdminTopbarProps) {
  const currentPageMeta = getAdminPageMeta(currentPage);
  const userInitial = (user?.name || user?.email || 'A').charAt(0).toUpperCase();


  const handleNavigatePage = (page: AdminPageId) => {
    onNavigate(page);
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[#E8D5C4] bg-white/92 px-3 py-3 backdrop-blur-md sm:px-6 sm:py-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={onOpenSidebar}
            className="admin-mobile-menu-button rounded-xl p-2.5 text-[#2D1A1A] transition-colors hover:bg-[#F9F1F5] focus:outline-none focus:ring-2 focus:ring-[#C9A84C]/50 lg:hidden"
            aria-label="Abrir menu"
            aria-expanded={sidebarOpen}
            aria-controls="admin-sidebar"
          >
            <Menu size={22} />
          </button>

          <div className="min-w-0 space-y-1">
            <div className="hidden sm:block">
              <AdminBreadcrumb currentPage={currentPage} />
            </div>

            <div>
              <p className="truncate text-[9px] font-bold uppercase tracking-[0.2em] text-[#C9A84C] sm:text-xs">JuMakeup</p>
              <h1 className="truncate text-[1.05rem] font-semibold leading-tight text-[#2D1A1A] sm:text-xl">{currentPageMeta.label}</h1>
              <p className="hidden max-w-[680px] truncate text-xs text-[#5C3A3A]/60 md:block">{currentPageMeta.description}</p>
            </div>
          </div>
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
          <div className="hidden items-center gap-2 xl:flex">
            <button
              type="button"
              onClick={() => handleNavigatePage('bookings')}
              className="inline-flex items-center gap-2 rounded-full border border-[#E8D5C4] bg-white px-4 py-2 text-xs font-semibold text-[#5C3A3A] shadow-sm transition-all hover:-translate-y-0.5 hover:border-[#C9A84C]/60 hover:text-[#9B4D6B]"
            >
              <Plus size={14} />
              Novo agendamento
            </button>

            <button
              type="button"
              onClick={() => handleNavigatePage('clients')}
              className="rounded-full border border-[#E8D5C4] bg-white px-4 py-2 text-xs font-semibold text-[#5C3A3A] shadow-sm transition-all hover:-translate-y-0.5 hover:border-[#C9A84C]/60 hover:text-[#9B4D6B]"
            >
              Clientes
            </button>
          </div>

          <AdminNotifications
            onNavigateToBookings={() => handleNavigatePage('bookings')}
            onNavigateToClients={() => handleNavigatePage('clients')}
            onNavigateToTestimonials={() => handleNavigatePage('testimonials')}
          />

          <div className="hidden text-right sm:block">
            <p className="text-sm font-medium text-[#2D1A1A]">Bem-vindo de volta!</p>
            <p className="text-xs text-[#5C3A3A]/60">Gerencie seus atendimentos</p>
          </div>

          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E8D5C4] bg-[#F9F1F5] text-sm font-bold text-[#9B4D6B] sm:h-10 sm:w-10">{userInitial}</div>
        </div>
      </div>

      <div className="admin-mobile-quick-actions mt-3 flex gap-2 overflow-x-auto pb-1 xl:hidden">
        {mobileQuickActions.map((action) => {
          const Icon = action.icon;
          const isActive = currentPage === action.page;

          return (
            <button
              key={action.page}
              type="button"
              onClick={() => handleNavigatePage(action.page)}
              className={`admin-mobile-action-chip ${action.primary ? 'admin-mobile-action-chip--primary' : ''} ${isActive ? 'admin-mobile-action-chip--active' : ''}`}
            >
              <Icon size={15} />
              <span>{action.label}</span>
            </button>
          );
        })}
      </div>
    </header>
  );
}
