import { ChevronRight } from 'lucide-react';
import { getAdminBreadcrumb, type AdminPageId } from '../../../utils/adminNavigation';

interface AdminBreadcrumbProps {
  currentPage: AdminPageId;
}

export function AdminBreadcrumb({ currentPage }: AdminBreadcrumbProps) {
  const items = getAdminBreadcrumb(currentPage);

  return (
    <nav aria-label="Localização no painel" className="hidden min-w-0 items-center gap-1 text-xs text-[#7A5A5A]/70 sm:flex">
      {items.map((item, index) => {
        const isLast = index === items.length - 1;

        return (
          <span key={`${item}-${index}`} className="inline-flex min-w-0 items-center gap-1">
            <span className={isLast ? 'truncate font-semibold text-[#2D1A1A]' : 'truncate'}>{item}</span>
            {!isLast && <ChevronRight size={13} className="shrink-0 text-[#C9A84C]/80" />}
          </span>
        );
      })}
    </nav>
  );
}
