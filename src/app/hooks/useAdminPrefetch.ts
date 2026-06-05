import { useEffect } from 'react';
import {
  adminNotifications,
  auth,
  bookings,
  clients,
  content,
  dashboard,
  panelUsers,
  services,
} from '../../utils/api';

type IdleWindow = Window &
  typeof globalThis & {
    requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number;
    cancelIdleCallback?: (handle: number) => void;
  };

type PrefetchState = {
  running: boolean;
  lastRunAt: number;
  timers: number[];
  idleHandle: number | null;
  usedIdleCallback: boolean;
};

const PREFETCH_COOLDOWN_MS = 2 * 60 * 1000;

const prefetchState: PrefetchState = {
  running: false,
  lastRunAt: 0,
  timers: [],
  idleHandle: null,
  usedIdleCallback: false,
};

const getTodayParts = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const day = String(now.getDate()).padStart(2, '0');
  const monthText = String(month).padStart(2, '0');

  return {
    month,
    year,
    isoDate: `${year}-${monthText}-${day}`,
  };
};

const preloadAdminChunks = () => {
  void import('../components/admin/Dashboard').catch(() => undefined);
  void import('../components/admin/BookingsManager').catch(() => undefined);
  void import('../components/admin/ScheduleSettingsManager').catch(() => undefined);
  void import('../components/admin/ClientsManager').catch(() => undefined);
  void import('../components/admin/ServicesManager').catch(() => undefined);
  void import('../components/admin/PortfolioManager').catch(() => undefined);
  void import('../components/admin/TestimonialsManager').catch(() => undefined);
  void import('../components/admin/SiteSettingsManager').catch(() => undefined);
  void import('../components/admin/AdminSessionsManager').catch(() => undefined);
  void import('../components/admin/UsersManager').catch(() => undefined);
};

const runQuietly = async (task: () => Promise<unknown>) => {
  try {
    await task();
  } catch {
    // Prefetch não pode quebrar a tela nem mostrar erro para o usuário.
  }
};

const clearScheduledPrefetch = () => {
  prefetchState.timers.forEach((timerId) => window.clearTimeout(timerId));
  prefetchState.timers = [];

  if (prefetchState.idleHandle !== null) {
    const idleWindow = window as IdleWindow;

    if (prefetchState.usedIdleCallback && idleWindow.cancelIdleCallback) {
      idleWindow.cancelIdleCallback(prefetchState.idleHandle);
    } else {
      window.clearTimeout(prefetchState.idleHandle);
    }
  }

  prefetchState.idleHandle = null;
  prefetchState.usedIdleCallback = false;
  prefetchState.running = false;
};

const shouldSkipPrefetch = () => {
  if (prefetchState.running) {
    return true;
  }

  return Date.now() - prefetchState.lastRunAt < PREFETCH_COOLDOWN_MS;
};

export function useAdminPrefetch(enabled = true) {
  useEffect(() => {
    if (!enabled || !auth.isAuthenticated() || shouldSkipPrefetch()) {
      return undefined;
    }

    prefetchState.running = true;
    prefetchState.lastRunAt = Date.now();

    const idleWindow = window as IdleWindow;
    const { month, year, isoDate } = getTodayParts();
    const user = auth.getUser();
    const isAdmin = Boolean(user?.isAdmin);

    const tasks: Array<() => Promise<unknown>> = [
      () => dashboard.getStats(month, year),
      () => bookings.admin.list({ date: isoDate }),
      () => bookings.admin.list(),
      () => services.admin.list(),
      () => clients.list(),
      () => adminNotifications.getUnreadCount(),
      () => content.admin.getSiteSettings(),
      () => content.admin.portfolio.list(),
      () => content.admin.testimonials.list(),
    ];

    if (isAdmin) {
      tasks.push(() => panelUsers.employees());
      tasks.push(() => panelUsers.list());
      tasks.push(() => auth.getSessions());
    }

    const startPrefetch = () => {
      preloadAdminChunks();

      tasks.forEach((task, index) => {
        const delay = 180 + index * 110;
        const timerId = window.setTimeout(() => {
          void runQuietly(task);
        }, delay);

        prefetchState.timers.push(timerId);
      });

      const finishTimer = window.setTimeout(() => {
        prefetchState.running = false;
      }, 180 + tasks.length * 140 + 1200);

      prefetchState.timers.push(finishTimer);
    };

    if (idleWindow.requestIdleCallback) {
      prefetchState.usedIdleCallback = true;
      prefetchState.idleHandle = idleWindow.requestIdleCallback(startPrefetch, { timeout: 1800 });
    } else {
      prefetchState.idleHandle = window.setTimeout(startPrefetch, 500);
    }

    return () => {
      // Não limpa o cache já aquecido, só evita timers órfãos se o layout desmontar.
      clearScheduledPrefetch();
    };
  }, [enabled]);
}
