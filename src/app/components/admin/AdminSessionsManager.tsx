import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Clock,
  Laptop,
  MonitorSmartphone,
  RefreshCw,
  ShieldCheck,
  ShieldX,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { auth, type AdminSessionRecord } from '../../../utils/api';
import { SegmentedTabs } from '../ui/SegmentedTabs';
import { CompactEmptyState } from './EmptyState';

type SessionFilter = 'active' | 'all' | 'current' | 'revoked';

const getErrorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

const formatDateTime = (value?: string | null) => {
  if (!value) return 'Não informado';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date);
};

const formatUpdatedAt = (value: string | null) => {
  if (!value) return 'Ainda não atualizado';

  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
};

const getSessionStatusLabel = (session: AdminSessionRecord) => {
  if (session.revokedAt) return 'Encerrada';
  if (session.current) return 'Sessão atual';
  return 'Ativa';
};

const getSessionStatusClassName = (session: AdminSessionRecord) => {
  if (session.revokedAt) {
    return 'border-red-200 bg-red-50 text-red-700';
  }

  if (session.current) {
    return 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]';
  }

  return 'border-[#E8D5C4] bg-[#FFFDFB] text-[#5C3A3A]';
};

const sessionFilterOptions = [
  { value: 'active', label: 'Ativas' },
  { value: 'current', label: 'Atual' },
  { value: 'revoked', label: 'Encerradas' },
  { value: 'all', label: 'Todas' },
];

function SessionsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="admin-hero-panel">
        <div className="h-3 w-28 rounded-full bg-[#E8D5C4] animate-pulse" />
        <div className="mt-4 h-8 w-64 rounded-2xl bg-[#E8D5C4] animate-pulse" />
        <div className="mt-3 h-4 w-full max-w-xl rounded-full bg-[#F0E3D8] animate-pulse" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[0, 1, 2].map((item) => (
          <div key={item} className="rounded-3xl border border-[#E8D5C4] bg-white p-5 shadow-sm">
            <div className="h-3 w-24 rounded-full bg-[#E8D5C4] animate-pulse" />
            <div className="mt-4 h-8 w-16 rounded-xl bg-[#F0E3D8] animate-pulse" />
          </div>
        ))}
      </div>

      <div className="rounded-3xl border border-[#E8D5C4] bg-white p-5 shadow-sm space-y-4">
        {[0, 1, 2].map((item) => (
          <div key={item} className="flex items-center gap-4 rounded-2xl bg-[#FFF7FA] p-4">
            <div className="h-12 w-12 rounded-2xl bg-[#E8D5C4] animate-pulse" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-48 rounded-full bg-[#E8D5C4] animate-pulse" />
              <div className="h-3 w-full max-w-xl rounded-full bg-[#F0E3D8] animate-pulse" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminSessionsManager() {
  const [sessions, setSessions] = useState<AdminSessionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState('');
  const [filter, setFilter] = useState<SessionFilter>('active');
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);

  const activeSessions = useMemo(() => {
    return sessions.filter((session) => !session.revokedAt);
  }, [sessions]);

  const revokedSessions = useMemo(() => {
    return sessions.filter((session) => Boolean(session.revokedAt));
  }, [sessions]);

  const currentSession = useMemo(() => {
    return sessions.find((session) => session.current) ?? null;
  }, [sessions]);

  const filteredSessions = useMemo(() => {
    if (filter === 'all') return sessions;
    if (filter === 'current') return sessions.filter((session) => session.current);
    if (filter === 'revoked') return revokedSessions;
    return activeSessions;
  }, [activeSessions, filter, revokedSessions, sessions]);

  const loadSessions = async (options?: { silent?: boolean }) => {
    if (options?.silent || sessions.length > 0) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setLoadError('');

    try {
      const data = await auth.getSessions();
      setSessions(data);
      setLastUpdatedAt(new Date().toISOString());
    } catch (error) {
      setLoadError(getErrorMessage(error, 'Não foi possível carregar as sessões.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void loadSessions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleRevoke = async (session: AdminSessionRecord) => {
    setRevokingId(session.id);

    try {
      await auth.revokeSession(session.id);
      toast.success(session.current ? 'Sessão atual encerrada.' : 'Sessão encerrada com sucesso.');

      if (session.current) {
        auth.logout();
        window.location.href = '/admin';
        return;
      }

      await loadSessions({ silent: true });
    } catch (error) {
      toast.error(getErrorMessage(error, 'Erro ao encerrar sessão.'));
    } finally {
      setRevokingId(null);
    }
  };

  if (loading) {
    return <SessionsSkeleton />;
  }

  return (
    <div className="space-y-6">
      <section className="admin-hero-panel">
        <div className="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E8D5C4] bg-white/80 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.24em] text-[#C9A84C]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Segurança
            </div>

            <h2 className="mt-4 text-2xl sm:text-3xl font-semibold text-[#2D1A1A]">
              Dispositivos logados
            </h2>

            <p className="mt-2 max-w-2xl text-sm text-[#5C3A3A]/68">
              Acompanhe onde o painel admin está aberto e encerre sessões que não devem continuar ativas.
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              <span className="admin-status-pill">
                <Clock className="h-3.5 w-3.5" />
                Atualizado em {formatUpdatedAt(lastUpdatedAt)}
              </span>

              {currentSession && (
                <span className="admin-status-pill admin-status-pill--accent">
                  <MonitorSmartphone className="h-3.5 w-3.5" />
                  Você está em {currentSession.deviceLabel}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row xl:flex-col gap-2 xl:items-end">
            <button
              type="button"
              onClick={() => loadSessions({ silent: true })}
              disabled={refreshing}
              className="admin-quick-tile justify-center disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              Atualizar sessões
            </button>
          </div>
        </div>
      </section>

      {loadError && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{loadError}</span>
          </div>
        </div>
      )}

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => setFilter('active')}
          className="admin-metric-card border border-[#E8D5C4] text-left"
        >
          <p className="text-xs uppercase tracking-[0.18em] text-[#C9A84C] font-semibold">Sessões ativas</p>
          <p className="mt-2 text-3xl font-bold text-[#2D1A1A]">{activeSessions.length}</p>
          <p className="mt-1 text-xs text-[#5C3A3A]/55">Inclui a sessão atual e outros dispositivos conectados.</p>
        </button>

        <button
          type="button"
          onClick={() => setFilter('current')}
          className="admin-metric-card border border-[#E8D5C4] text-left"
        >
          <p className="text-xs uppercase tracking-[0.18em] text-[#C9A84C] font-semibold">Sessão atual</p>
          <p className="mt-2 text-3xl font-bold text-[#2D1A1A]">{currentSession ? 1 : 0}</p>
          <p className="mt-1 text-xs text-[#5C3A3A]/55">Este navegador usado agora no painel.</p>
        </button>

        <button
          type="button"
          onClick={() => setFilter('revoked')}
          className="admin-metric-card border border-[#E8D5C4] text-left"
        >
          <p className="text-xs uppercase tracking-[0.18em] text-[#C9A84C] font-semibold">Encerradas</p>
          <p className="mt-2 text-3xl font-bold text-[#2D1A1A]">{revokedSessions.length}</p>
          <p className="mt-1 text-xs text-[#5C3A3A]/55">Histórico de acessos encerrados.</p>
        </button>
      </section>

      <section className="rounded-3xl border border-[#E8D5C4] bg-white/90 p-4 sm:p-5 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="text-lg font-semibold text-[#2D1A1A]">Lista de sessões</h3>
            <p className="mt-1 text-sm text-[#5C3A3A]/60">
              Filtre os acessos e encerre dispositivos que não devem permanecer conectados.
            </p>
          </div>

          <SegmentedTabs
            options={sessionFilterOptions}
            value={filter}
            onChange={(value) => setFilter(value as SessionFilter)}
          />
        </div>
      </section>

      {filteredSessions.length === 0 ? (
        <CompactEmptyState
          icon={<ShieldX className="h-6 w-6" />}
          title="Nenhuma sessão encontrada"
          description="Não há sessões para o filtro selecionado. Tente visualizar todas as sessões ou atualize a lista."
          actionLabel={filter === 'all' ? 'Atualizar lista' : 'Ver todas'}
          onAction={filter === 'all' ? loadSessions : () => setFilter('all')}
          className="p-10"
        />
      ) : (
        <div className="overflow-hidden rounded-3xl border border-[#E8D5C4] bg-white shadow-sm">
          <div className="divide-y divide-[#E8D5C4]">
            {filteredSessions.map((session) => {
              const revoked = Boolean(session.revokedAt);
              const disablingAction = revoked || revokingId === session.id;

              return (
                <article
                  key={session.id}
                  className="group flex flex-col gap-4 p-5 transition-colors hover:bg-[#FFF7FA] sm:p-6 xl:flex-row xl:items-center"
                >
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#F9F1F5] text-[#9B4D6B] transition-transform group-hover:scale-[1.02]">
                    <Laptop className="h-6 w-6" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-[#2D1A1A]">
                        {session.deviceLabel}
                      </h3>

                      <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold ${getSessionStatusClassName(session)}`}>
                        {session.current ? <ShieldCheck className="h-3.5 w-3.5" /> : null}
                        {getSessionStatusLabel(session)}
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-2 text-xs text-[#5C3A3A]/65 sm:grid-cols-2 xl:grid-cols-4">
                      <p><strong>IP:</strong> {session.ipAddress || 'Não informado'}</p>
                      <p><strong>Login:</strong> {formatDateTime(session.createdAt)}</p>
                      <p><strong>Último acesso:</strong> {formatDateTime(session.lastSeenAt)}</p>
                      <p><strong>Expira:</strong> {formatDateTime(session.expiresAt)}</p>
                    </div>

                    {session.revokedAt && (
                      <p className="mt-2 text-xs text-red-700">
                        Encerrada em {formatDateTime(session.revokedAt)}
                      </p>
                    )}

                    {session.userAgent && (
                      <p className="mt-2 truncate text-[11px] text-[#5C3A3A]/42" title={session.userAgent}>
                        {session.userAgent}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRevoke(session)}
                    disabled={disablingAction}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" />
                    {revokingId === session.id ? 'Encerrando...' : 'Encerrar'}
                  </button>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
