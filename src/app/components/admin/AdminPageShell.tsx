import type { ReactNode } from 'react';

interface AdminPageShellProps {
  children: ReactNode;
}

export function AdminPageShell({ children }: AdminPageShellProps) {
  return <section className="admin-page-shell min-w-0">{children}</section>;
}
