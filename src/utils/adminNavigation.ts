import type { BookingStatus, PaymentStatus, AdminUser } from './api';

export type AdminPageId =
  | 'dashboard'
  | 'bookings'
  | 'schedule'
  | 'clients'
  | 'services'
  | 'portfolio'
  | 'testimonials'
  | 'settings'
  | 'sessions'
  | 'users';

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

export interface AdminNavigationItem {
  id: AdminPageId;
  label: string;
  description: string;
  path: string;
  legacyPaths?: string[];
  group: string;
  groupLabel: string;
  adminOnly?: boolean;
}

export interface AdminNavigationGroup {
  id: string;
  label: string;
  items: AdminPageId[];
  adminOnly?: boolean;
}

export const adminNavigationItems: AdminNavigationItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    description: 'Visão geral do dia, atalhos e indicadores principais.',
    path: '/admin/dashboard',
    legacyPaths: ['/admin'],
    group: 'overview',
    groupLabel: 'Painel',
  },
  {
    id: 'bookings',
    label: 'Agendamentos',
    description: 'Gerencie horários, confirmações, pagamentos e status dos atendimentos.',
    path: '/admin/agendamentos',
    legacyPaths: ['/admin/bookings'],
    group: 'attendance',
    groupLabel: 'Atendimento',
  },
  {
    id: 'schedule',
    label: 'Agenda',
    description: 'Visualize horários, disponibilidade e bloqueios por profissional.',
    path: '/admin/agenda',
    legacyPaths: ['/admin/schedule'],
    group: 'attendance',
    groupLabel: 'Atendimento',
  },
  {
    id: 'clients',
    label: 'Clientes',
    description: 'Consulte dados, histórico e solicitações de alteração.',
    path: '/admin/clientes',
    legacyPaths: ['/admin/clients'],
    group: 'people',
    groupLabel: 'Pessoas',
  },
  {
    id: 'users',
    label: 'Usuários / Funcionários',
    description: 'Controle acessos, permissões e profissionais disponíveis no sistema.',
    path: '/admin/configuracoes/usuarios',
    legacyPaths: ['/admin/users'],
    group: 'people',
    groupLabel: 'Pessoas',
    adminOnly: true,
  },
  {
    id: 'services',
    label: 'Serviços',
    description: 'Configure serviços, preços, duração e profissionais.',
    path: '/admin/servicos',
    legacyPaths: ['/admin/services'],
    group: 'catalog',
    groupLabel: 'Catálogo',
  },
  {
    id: 'portfolio',
    label: 'Portfólio',
    description: 'Gerencie imagens e trabalhos exibidos no site.',
    path: '/admin/site/portfolio',
    legacyPaths: ['/admin/portfolio'],
    group: 'site',
    groupLabel: 'Site',
    adminOnly: true,
  },
  {
    id: 'testimonials',
    label: 'Depoimentos',
    description: 'Aprove, destaque e organize depoimentos de clientes.',
    path: '/admin/site/depoimentos',
    legacyPaths: ['/admin/testimonials'],
    group: 'site',
    groupLabel: 'Site',
    adminOnly: true,
  },
  {
    id: 'settings',
    label: 'Aparência do site',
    description: 'Ajuste imagem principal, posicionamento e dados visuais do site.',
    path: '/admin/site/aparencia',
    legacyPaths: ['/admin/settings'],
    group: 'site',
    groupLabel: 'Site',
    adminOnly: true,
  },
  {
    id: 'sessions',
    label: 'Sessões ativas',
    description: 'Veja dispositivos logados e encerre acessos quando necessário.',
    path: '/admin/seguranca/sessoes',
    legacyPaths: ['/admin/sessions'],
    group: 'security',
    groupLabel: 'Segurança',
    adminOnly: true,
  },
];

export const adminNavigationGroups: AdminNavigationGroup[] = [
  { id: 'overview', label: 'Painel', items: ['dashboard'] },
  { id: 'attendance', label: 'Atendimento', items: ['bookings', 'schedule'] },
  { id: 'people', label: 'Pessoas', items: ['clients', 'users'] },
  { id: 'catalog', label: 'Catálogo', items: ['services'] },
  { id: 'site', label: 'Site', items: ['portfolio', 'testimonials', 'settings'], adminOnly: true },
  { id: 'security', label: 'Segurança', items: ['sessions'], adminOnly: true },
];

const normalizePath = (pathname: string) => {
  const normalized = pathname.replace(/\/+$/, '');
  return normalized || '/';
};

export const adminPageIds = adminNavigationItems.map((item) => item.id);

export const getAdminPageMeta = (page: AdminPageId) => {
  return adminNavigationItems.find((item) => item.id === page) ?? adminNavigationItems[0];
};

export const getAdminPath = (page: AdminPageId) => {
  return getAdminPageMeta(page).path;
};

export const getAdminPageFromPath = (pathname: string): AdminPageId => {
  const currentPath = normalizePath(pathname);

  const match = adminNavigationItems.find((item) => {
    const paths = [item.path, ...(item.legacyPaths ?? [])].map(normalizePath);
    return paths.includes(currentPath);
  });

  return match?.id ?? 'dashboard';
};

export const canAccessAdminPage = (page: AdminPageId, user: AdminUser | null) => {
  if (user?.isAdmin) return true;

  const employeePages: AdminPageId[] = ['bookings', 'schedule', 'clients', 'services'];
  return employeePages.includes(page);
};

export const getDefaultAdminPage = (user: AdminUser | null): AdminPageId => {
  return user?.isAdmin ? 'dashboard' : 'bookings';
};

export const getAllowedAdminPage = (page: AdminPageId, user: AdminUser | null): AdminPageId => {
  if (canAccessAdminPage(page, user)) {
    return page;
  }

  return getDefaultAdminPage(user);
};

export const getVisibleAdminGroups = (user: AdminUser | null) => {
  return adminNavigationGroups
    .map((group) => {
      const visibleItems = group.items.filter((page) => canAccessAdminPage(page, user));

      return {
        ...group,
        items: visibleItems,
      };
    })
    .filter((group) => group.items.length > 0);
};

export const getAdminBreadcrumb = (page: AdminPageId) => {
  const meta = getAdminPageMeta(page);

  if (meta.id === 'dashboard') {
    return ['Painel', 'Dashboard'];
  }

  return ['Painel', meta.groupLabel, meta.label];
};
