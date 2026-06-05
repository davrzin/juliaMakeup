import { useEffect, useRef } from 'react';
import type { AdminPageId } from '../../utils/adminNavigation';
import { getAdminPageMeta } from '../../utils/adminNavigation';

const PAGE_TITLE_SUFFIX = 'Painel JuMakeup';

const isElementInsideModal = (element: Element | null) => {
  return Boolean(element?.closest('[data-admin-modal="true"], [role="dialog"]'));
};

const getScrollTarget = () => {
  const adminMain = document.querySelector<HTMLElement>('[data-admin-main="true"]');
  return adminMain ?? document.scrollingElement ?? document.documentElement;
};

export function useAdminRoutePolish(currentPage: AdminPageId, pathname: string) {
  const previousPathRef = useRef(pathname);

  useEffect(() => {
    const meta = getAdminPageMeta(currentPage);
    document.title = `${meta.label} | ${PAGE_TITLE_SUFFIX}`;
  }, [currentPage]);

  useEffect(() => {
    if (previousPathRef.current === pathname) {
      return;
    }

    previousPathRef.current = pathname;

    const activeElement = document.activeElement;

    if (activeElement instanceof HTMLElement && !isElementInsideModal(activeElement)) {
      activeElement.blur();
    }

    window.getSelection()?.removeAllRanges();

    window.requestAnimationFrame(() => {
      const scrollTarget = getScrollTarget();

      if ('scrollTo' in scrollTarget) {
        scrollTarget.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      }

      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    });
  }, [pathname]);
}
