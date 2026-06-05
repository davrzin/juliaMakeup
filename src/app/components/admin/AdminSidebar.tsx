import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  Briefcase,
  Calendar,
  CalendarClock,
  ChevronDown,
  ExternalLink,
  Images,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Settings,
  ShieldCheck,
  Users,
  UserCog,
  X,
  type LucideIcon,
} from "lucide-react";
import type { AdminUser } from "../../../utils/api";
import {
  getAdminPageMeta,
  getVisibleAdminGroups,
  type AdminPageId,
} from "../../../utils/adminNavigation";

interface AdminSidebarProps {
  user: AdminUser | null;
  currentPage: AdminPageId;
  sidebarOpen: boolean;
  onClose: () => void;
  onNavigate: (page: AdminPageId) => void;
  onLogout: () => void;
}

const ADMIN_SIDEBAR_GROUPS_STORAGE_KEY = "jumakeup:admin-sidebar-open-groups";

const iconsByPage: Record<AdminPageId, LucideIcon> = {
  dashboard: LayoutDashboard,
  bookings: Calendar,
  schedule: CalendarClock,
  clients: Users,
  users: UserCog,
  services: Briefcase,
  portfolio: Images,
  testimonials: MessageSquare,
  settings: Settings,
  sessions: ShieldCheck,
};

const defaultOpenGroups = ["overview", "attendance", "people"];


function getStoredOpenGroups() {
  if (typeof window === "undefined") return defaultOpenGroups;

  try {
    const stored = window.localStorage.getItem(
      ADMIN_SIDEBAR_GROUPS_STORAGE_KEY,
    );
    if (!stored) return defaultOpenGroups;

    const parsed = JSON.parse(stored);
    if (!Array.isArray(parsed)) return defaultOpenGroups;

    return parsed.filter((item): item is string => typeof item === "string");
  } catch {
    return defaultOpenGroups;
  }
}

export function AdminSidebar({
  user,
  currentPage,
  sidebarOpen,
  onClose,
  onNavigate,
  onLogout,
}: AdminSidebarProps) {
  const groups = getVisibleAdminGroups(user);
  const activeGroupId = useMemo(() => {
    return groups.find((group) => group.items.includes(currentPage))?.id;
  }, [groups, currentPage]);

  const [openGroups, setOpenGroups] = useState<string[]>(() => {
    const initialGroups = new Set(getStoredOpenGroups());

    if (activeGroupId) {
      initialGroups.add(activeGroupId);
    }

    return Array.from(initialGroups);
  });

  useEffect(() => {
    if (!activeGroupId) return;

    setOpenGroups((current) => {
      if (current.includes(activeGroupId)) return current;
      return [...current, activeGroupId];
    });
  }, [activeGroupId]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    window.localStorage.setItem(
      ADMIN_SIDEBAR_GROUPS_STORAGE_KEY,
      JSON.stringify(openGroups),
    );
  }, [openGroups]);

  const toggleGroup = (groupId: string) => {
    setOpenGroups((current) => {
      if (current.includes(groupId)) {
        return current.filter((item) => item !== groupId);
      }

      return [...current, groupId];
    });
  };

  const handleNavigatePage = (page: AdminPageId) => {
    onNavigate(page);
  };

  return (
    <>
      <button
        type="button"
        aria-label="Fechar menu"
        onClick={onClose}
        className={`fixed inset-0 z-40 bg-[#1A0D12]/45 backdrop-blur-[2px] transition-opacity duration-200 ease-out lg:hidden ${
          sidebarOpen
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none"
        }`}
      />

      <aside
        id="admin-sidebar"
        className={`fixed inset-y-0 left-0 top-0 z-50 h-[100svh] w-[300px] max-w-[91vw] border-r border-[#C9A84C]/15 bg-[#17090F] text-white shadow-[24px_0_60px_rgba(23,9,15,0.28)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform lg:w-[288px] lg:translate-x-0 lg:shadow-none ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-full flex-col overflow-hidden px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] sm:px-5 sm:pt-5">
          <div className="mb-3 flex items-start justify-between gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleNavigatePage("dashboard")}
              className="rounded-xl text-left focus:outline-none focus:ring-2 focus:ring-[#C9A84C]/60"
            >
              <div className="font-serif italic text-[1.65rem] leading-none tracking-wide text-white">
                JuMakeup
              </div>
              <div className="mt-1 text-[10px] uppercase tracking-[0.32em] text-[#C9A84C]">
                Painel Admin
              </div>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-2.5 text-white/75 transition-colors hover:bg-white/10 hover:text-white focus:outline-none focus:ring-2 focus:ring-[#C9A84C]/55 lg:hidden"
              aria-label="Fechar menu"
            >
              <X size={20} />
            </button>
          </div>

          <div className="mb-3 shrink-0 rounded-[20px] border border-white/10 bg-white/[0.07] p-3 shadow-[0_10px_22px_rgba(0,0,0,0.16)]">
            <p className="mb-1 text-xs text-white/45">Logado como</p>
            <p className="truncate text-[15px] font-semibold text-white">
              {user?.name || user?.email || "Admin"}
            </p>
            {user?.email && (
              <p className="mt-1 truncate text-xs text-white/40">
                {user.email}
              </p>
            )}

            <div className="mt-2 flex flex-wrap gap-2">
              {user?.isAdmin && (
                <span className="rounded-full bg-[#C9A84C]/20 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#F7D97A]">
                  Admin
                </span>
              )}
              {user?.isEmployee && (
                <span className="rounded-full bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-white/75">
                  Funcionário
                </span>
              )}
            </div>
          </div>

          <nav
            aria-label="Menu administrativo"
            className="admin-sidebar-scroll flex-1 min-h-0 overflow-y-auto overscroll-contain pr-1 touch-pan-y"
          >
            <div className="relative space-y-3 pb-3">
              {groups.map((group) => {
                const isGroupOpen = openGroups.includes(group.id);
                const isActiveGroup = group.items.includes(currentPage);

                return (
                  <section
                    key={group.id}
                    className="relative z-10 rounded-[20px] border border-white/[0.04] bg-white/[0.02] p-1.5"
                  >
                    <button
                      type="button"
                      onClick={() => toggleGroup(group.id)}
                      aria-expanded={isGroupOpen}
                      className={`group flex min-h-[38px] w-full items-center justify-between gap-3 rounded-[15px] px-3 text-left outline-none transition-all duration-200 focus:ring-2 focus:ring-[#C9A84C]/50 ${
                        isActiveGroup
                          ? "bg-white/[0.055] text-[#F5D46C]"
                          : "text-white/45 hover:bg-white/[0.04] hover:text-white/75"
                      }`}
                    >
                      <span className="text-[10px] font-bold uppercase tracking-[0.22em]">
                        {group.label}
                      </span>
                      <span
                        className={`flex h-7 w-7 items-center justify-center rounded-full transition-all duration-200 ${
                          isGroupOpen
                            ? "rotate-180 bg-white/[0.06] text-white/70"
                            : "text-white/35 group-hover:text-white/65"
                        }`}
                      >
                        <ChevronDown size={15} />
                      </span>
                    </button>

                    <div
                      className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                        isGroupOpen
                          ? "grid-rows-[1fr] opacity-100"
                          : "grid-rows-[0fr] opacity-0"
                      }`}
                    >
                      <div className="min-h-0 overflow-hidden">
                        <div className="grid grid-cols-1 gap-1 pt-1.5">
                          {group.items.map((page) => {
                            const meta = getAdminPageMeta(page);
                            const Icon = iconsByPage[page];
                            const isActive = currentPage === page;

                            return (
                              <button
                                key={page}
                                type="button"
                                onClick={() => handleNavigatePage(page)}
                                aria-current={isActive ? "page" : undefined}
                                className={`group relative w-full overflow-hidden rounded-[17px] border text-sm font-semibold outline-none transition-[border-color,color,box-shadow] duration-200 focus:ring-2 focus:ring-[#C9A84C]/50 ${
                                  isActive
                                    ? "border-[#C9A84C]/70 text-white shadow-[0_10px_18px_rgba(155,77,107,0.22)]"
                                    : "border-transparent text-white/78 hover:border-white/6 hover:bg-white/[0.06] hover:text-white"
                                }`}
                              >
                                {isActive ? (
                                  <motion.span
                                    aria-hidden="true"
                                    layoutId="admin-sidebar-active-pill"
                                    className="pointer-events-none absolute inset-0 rounded-[17px] bg-[linear-gradient(135deg,#C96E96_0%,#A94F75_58%,#8E3E62_100%)] shadow-[0_12px_24px_rgba(155,77,107,0.22)]"
                                    transition={{
                                      type: "spring",
                                      stiffness: 460,
                                      damping: 40,
                                      mass: 0.78,
                                    }}
                                  />
                                ) : null}
                                <span className="relative z-10 flex min-h-[48px] items-center gap-2.5 rounded-[14px] px-2.5 py-2">
                                  <span
                                    className={`relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-[14px] transition-all duration-200 ${
                                      isActive
                                        ? "text-[#FFF0C2]"
                                        : "bg-[#C9A84C]/10 text-[#D9B64F] group-hover:bg-[#C9A84C]/14 group-hover:text-[#F2D36D]"
                                    }`}
                                  >
                                    {isActive ? (
                                      <span className="pointer-events-none absolute inset-0 rounded-[14px] bg-white/10" />
                                    ) : null}
                                    <span className="relative z-10">
                                      <Icon size={16} strokeWidth={2.1} />
                                    </span>
                                  </span>
                                  <span className="min-w-0 flex-1 truncate text-left">
                                    {meta.label}
                                  </span>
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </section>
                );
              })}
            </div>
          </nav>

          <div className="mt-2 shrink-0 border-t border-white/10 pt-2">
            <a
              href="/"
              className="group mb-1 flex min-h-[44px] w-full items-center gap-2.5 rounded-[15px] px-2.5 py-2 text-[13px] font-semibold text-white/70 outline-none transition-all duration-200 hover:bg-white/[0.05] hover:text-white focus:ring-2 focus:ring-[#C9A84C]/50"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[12px] bg-white/6 text-white/60 transition-all duration-200 group-hover:bg-white/10 group-hover:text-white">
                <ExternalLink size={15} strokeWidth={2.1} />
              </span>
              <span>Voltar ao site</span>
            </a>

            <button
              type="button"
              onClick={onLogout}
              className="group flex min-h-[44px] w-full items-center gap-2.5 rounded-[15px] px-2.5 py-2 text-[13px] font-semibold text-white/70 outline-none transition-all duration-200 hover:bg-white/[0.05] hover:text-white focus:ring-2 focus:ring-[#C9A84C]/50"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[12px] bg-white/6 text-white/60 transition-all duration-200 group-hover:bg-white/10 group-hover:text-white">
                <LogOut size={16} strokeWidth={2.1} />
              </span>
              <span>Sair</span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
