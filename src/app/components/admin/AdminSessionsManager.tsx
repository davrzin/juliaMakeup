import { useEffect, useMemo, useState } from 'react';
import { MonitorSmartphone, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { auth, type AdminSessionRecord } from '../../../utils/api';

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

export function AdminSessionsManager() {
  const [sessions, setSessions] = useState<AdminSessionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState('');

  const activeSessions = useMemo(() => {
    return sessions.filter((session) => !session.revokedAt);
  }, [sessions]);

  const loadSessions = async (options?: { silent?: boolean }) => {
    if (options?.silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setLoadError('');

    try {
      const data = await auth.getSessions();
      setSessions(data);
    } catch (error) {
      setLoadError(getErrorMessage(error, 'Não foi possível carregar as sessões.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void loadSessions();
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
    return (
      <div className="bg-white rounded-3xl border border-[#E8D5C4] p-8 shadow-sm">
        <div className="flex items-center gap-3 text-[#5C3A3A]/70">
          <RefreshCw className="w-5 h-5 animate-spin text-[#9B4D6B]" />
          Carregando sessões...
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-[#C9A84C] font-semibold">
            Segurança
          </p>

          <h2 className="text-2xl sm:text-3xl font-semibold text-[#2D1A1A] mt-1">
            Dispositivos logados
          </h2>

          <p className="text-sm text-[#5C3A3A]/65 mt-2 max-w-2xl">
            Veja onde o painel admin está aberto e encerre acessos que não devem continuar ativos.
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadSessions({ silent: true })}
          disabled={refreshing}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#E8D5C4] bg-white text-[#5C3A3A] text-sm font-semibold hover:bg-[#F9F1F5] disabled:opacity-60 transition"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          Atualizar
        </button>
      </div>

      {loadError && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {loadError}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-3xl border border-[#E8D5C4] p-5 shadow-sm">
          <p className="text-xs uppercase tracking-[0.18em] text-[#C9A84C] font-semibold">Ativas</p>
          <p className="text-3xl font-bold text-[#2D1A1A] mt-2">{activeSessions.length}</p>
        </div>

        <div className="bg-white rounded-3xl border border-[#E8D5C4] p-5 shadow-sm sm:col-span-2">
          <p className="text-xs uppercase tracking-[0.18em] text-[#C9A84C] font-semibold">Dica</p>
          <p className="text-sm text-[#5C3A3A]/70 mt-2">
            Se aparecer um navegador ou computador desconhecido, encerre a sessão e altere a senha do admin.
          </p>
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-[#E8D5C4] shadow-sm overflow-hidden">
        {sessions.length === 0 ? (
          <div className="p-8 text-center text-[#5C3A3A]/65">
            Nenhuma sessão encontrada.
          </div>
        ) : (
          <div className="divide-y divide-[#E8D5C4]">
            {sessions.map((session) => {
              const revoked = Boolean(session.revokedAt);

              return (
                <div key={session.id} className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-[#F9F1F5] text-[#9B4D6B] flex items-center justify-center shrink-0">
                    <MonitorSmartphone className="w-6 h-6" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-[#2D1A1A]">
                        {session.deviceLabel}
                      </h3>

                      {session.current && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#F0FDF4] border border-[#BBF7D0] px-2.5 py-1 text-xs font-semibold text-[#15803D]">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Sessão atual
                        </span>
                      )}

                      {revoked && (
                        <span className="rounded-full bg-red-50 border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700">
                          Encerrada
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2 mt-3 text-xs text-[#5C3A3A]/65">
                      <p><strong>IP:</strong> {session.ipAddress || 'Não informado'}</p>
                      <p><strong>Login:</strong> {formatDateTime(session.createdAt)}</p>
                      <p><strong>Último acesso:</strong> {formatDateTime(session.lastSeenAt)}</p>
                      <p><strong>Expira:</strong> {formatDateTime(session.expiresAt)}</p>
                    </div>

                    {session.userAgent && (
                      <p className="text-[11px] text-[#5C3A3A]/45 mt-2 truncate">
                        {session.userAgent}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRevoke(session)}
                    disabled={revoked || revokingId === session.id}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-red-200 text-red-700 text-sm font-semibold hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed transition"
                  >
                    <Trash2 className="w-4 h-4" />
                    {revokingId === session.id ? 'Encerrando...' : 'Encerrar'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
