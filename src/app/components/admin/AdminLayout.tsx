import { useEffect, useState, type ReactNode } from 'react';
import { auth } from '../../../utils/api';
import type { AdminPageId } from '../../../utils/adminNavigation';
import { AdminSidebar } from './AdminSidebar';
import { AdminTopbar } from './AdminTopbar';
import { useAdminPrefetch } from '../../hooks/useAdminPrefetch';

interface AdminLayoutProps {
  children: ReactNode;
  currentPage: AdminPageId;
  onNavigate: (page: AdminPageId) => void;
  onLogout: () => void;
}

function prefersReducedMotion() {
  if (typeof window === 'undefined') {
    return false;
  }

  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function AdminLayout({ children, currentPage, onNavigate, onLogout }: AdminLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [initialReveal, setInitialReveal] = useState(false);
  const user = auth.getUser();

  useAdminPrefetch(Boolean(user));

  useEffect(() => {
    if (prefersReducedMotion()) {
      setInitialReveal(true);
      return;
    }

    const frame = window.requestAnimationFrame(() => {
      setInitialReveal(true);
    });

    return () => window.cancelAnimationFrame(frame);
  }, []);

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

  const handleNavigate = (page: AdminPageId) => {
    onNavigate(page);
    setSidebarOpen(false);
  };

  const handleLogout = () => {
    auth.logout();
    setSidebarOpen(false);
    onLogout();
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#F9F1F5] antialiased">
      <div
        className="min-h-screen transition-opacity"
        style={{
          opacity: initialReveal ? 1 : 0,
          transitionDuration: prefersReducedMotion() ? '0ms' : '520ms',
          transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <AdminSidebar
          user={user}
          currentPage={currentPage}
          sidebarOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          onNavigate={handleNavigate}
          onLogout={handleLogout}
        />

        <div className="min-h-screen w-full min-w-0 lg:pl-[288px]">
          <div className="flex min-h-screen flex-col">
            <AdminTopbar
              user={user}
              currentPage={currentPage}
              sidebarOpen={sidebarOpen}
              onOpenSidebar={() => setSidebarOpen(true)}
              onNavigate={handleNavigate}
            />

            <main className="flex-1 overflow-x-hidden px-3 py-4 sm:px-6 sm:py-6">
              <div className="mx-auto max-w-[1500px]">{children}</div>
            </main>
          </div>
        </div>
      </div>
    </div>
  );
}
