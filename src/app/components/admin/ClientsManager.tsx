import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  BadgeCheck,
  CalendarDays,
  CheckCircle,
  Clock,
  DollarSign,
  Edit,
  Filter,
  Mail,
  MapPin,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  ShieldX,
  User,
  X,
} from 'lucide-react';
import { ConfirmActionDialog } from '../ui/ConfirmActionDialog';
import { SegmentedTabs } from '../ui/SegmentedTabs';
import { EmptyState } from './EmptyState';
import { toast } from 'sonner';
import { clients, type ClientRecord } from '../../../utils/api';
import { adminRealtime } from '../../../utils/realtime';
import { AdminModalOverlay } from '../ui/AdminModalOverlay';
import { LoadingButton } from '../ui/LoadingButton';

type ClientFilter = 'all' | 'verified' | 'not_verified' | 'phone_change' | 'attention' | 'active' | 'new';
type ClientSort = 'recent' | 'name' | 'spent' | 'bookings';

const getErrorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
};

const formatDate = (date?: string) => {
  if (!date) return '';

  const cleanDate = date.split('T')[0];
  const [year, month, day] = cleanDate.split('-');

  if (!year || !month || !day) return date;

  return `${day}/${month}/${year}`;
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

const normalizeText = (value: string) => {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
};

const CLIENT_FORM_ID = 'client-form-modal';

export function ClientsManager() {
  const [allClients, setAllClients] = useState<ClientRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);
  const [loadError, setLoadError] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [editingClient, setEditingClient] = useState<ClientRecord | null>(null);
  const [updatingPhoneVerifiedId, setUpdatingPhoneVerifiedId] = useState<string | null>(null);
  const [updatingPhoneChangeId, setUpdatingPhoneChangeId] = useState<string | null>(null);
  const [phoneChangeModalClient, setPhoneChangeModalClient] = useState<ClientRecord | null>(null);
  const [phoneVerifyClient, setPhoneVerifyClient] = useState<ClientRecord | null>(null);
  const [savingClient, setSavingClient] = useState(false);

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<ClientFilter>('all');
  const [sortBy, setSortBy] = useState<ClientSort>('recent');

  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    birthDate: '',
    cpf: '',
    street: '',
    notes: '',
  });

  useEffect(() => {
    loadClients();
  }, []);

  useEffect(() => {
    adminRealtime.connect();

    const unsubscribe = adminRealtime.subscribe((event) => {
      if (
        [
          'client_phone_change_requested',
          'client_updated',
          'admin_notification_created',
        ].includes(event.type)
      ) {
        loadClients({ silent: true, forceRefresh: true });
      }
    });

    return () => unsubscribe();
  }, []);

  const loadClients = async (options?: { silent?: boolean; forceRefresh?: boolean }) => {
    const silent = options?.silent ?? false;

    const shouldUseBackgroundRefresh = silent || allClients.length > 0;

    if (shouldUseBackgroundRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setLoadError('');

    try {
      const data = await clients.list({
        forceRefresh: options?.forceRefresh ?? false,
      });

      setAllClients(data);
      setLastUpdatedAt(new Date().toISOString());
    } catch (error: unknown) {
      console.error('Erro ao carregar clientes:', error);
      setLoadError(getErrorMessage(error, 'Erro ao carregar clientes.'));

      if (!silent) {
        setAllClients([]);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const filteredClients = useMemo(() => {
    const searchValue = normalizeText(search.trim());

    let result = [...allClients];

    if (searchValue) {
      result = result.filter((client) => {
        const searchable = normalizeText(
          [
            client.name,
            client.phone,
            client.pendingPhone ?? '',
            client.email,
            client.cpf ?? '',
            client.street ?? '',
            client.notes ?? '',
          ].join(' '),
        );

        return searchable.includes(searchValue);
      });
    }

    if (filter === 'verified') {
      result = result.filter((client) => client.phoneVerified && client.emailVerified);
    }

    if (filter === 'not_verified') {
      result = result.filter((client) => !client.phoneVerified || !client.emailVerified);
    }

    if (filter === 'phone_change') {
      result = result.filter((client) => Boolean(client.pendingPhone));
    }

    if (filter === 'attention') {
      result = result.filter((client) => client.noShowBookings >= 2);
    }

    if (filter === 'active') {
      result = result.filter((client) => client.completedBookings > 0);
    }

    if (filter === 'new') {
      result = result.filter(
        (client) => client.totalBookings > 0 && client.completedBookings === 0,
      );
    }

    result.sort((a, b) => {
      if (sortBy === 'name') {
        return a.name.localeCompare(b.name, 'pt-BR');
      }

      if (sortBy === 'spent') {
        return b.totalSpent - a.totalSpent;
      }

      if (sortBy === 'bookings') {
        return b.totalBookings - a.totalBookings;
      }

      const aDate = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const bDate = b.createdAt ? new Date(b.createdAt).getTime() : 0;

      return bDate - aDate;
    });

    return result;
  }, [allClients, search, filter, sortBy]);

  const summary = useMemo(() => {
    return {
      total: allClients.length,
      verified: allClients.filter((client) => client.phoneVerified && client.emailVerified).length,
      phoneVerified: allClients.filter((client) => client.phoneVerified).length,
      phonePending: allClients.filter((client) => !client.phoneVerified).length,
      phoneChangeRequests: allClients.filter((client) => Boolean(client.pendingPhone)).length,
      attention: allClients.filter((client) => client.noShowBookings >= 2).length,
      active: allClients.filter((client) => client.completedBookings > 0).length,
      newClients: allClients.filter(
        (client) => client.totalBookings > 0 && client.completedBookings === 0,
      ).length,
    };
  }, [allClients]);

  const resetForm = () => {
    setFormData({
      name: '',
      phone: '',
      email: '',
      birthDate: '',
      cpf: '',
      street: '',
      notes: '',
    });
  };

  const handleNewClient = () => {
    resetForm();
    setEditingClient(null);
    setShowForm(true);
  };

  const handleEditClient = (client: ClientRecord) => {
    setEditingClient(client);

    setFormData({
      name: client.name || '',
      phone: client.phone || '',
      email: client.email || '',
      birthDate: client.birthDate || '',
      cpf: client.cpf || '',
      street: client.street || '',
      notes: client.notes || '',
    });

    setShowForm(true);
  };

  const handleCancelForm = () => {
    resetForm();
    setEditingClient(null);
    setShowForm(false);
    setSavingClient(false);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!formData.name.trim()) {
      toast.error('Informe o nome do cliente.');
      return;
    }

    if (!editingClient && !formData.email.trim()) {
      toast.error('Informe o e-mail do cliente.');
      return;
    }

    if (!editingClient && formData.phone.replace(/\D/g, '').length < 10) {
      toast.error('Informe um telefone válido.');
      return;
    }

    setSavingClient(true);

    try {
      if (editingClient) {
        await clients.update(editingClient.id, {
          name: formData.name.trim(),
          email: editingClient.email,
          birthDate: formData.birthDate || undefined,
          cpf: formData.cpf.trim() || undefined,
          street: formData.street.trim() || undefined,
          notes: formData.notes.trim() || undefined,
        });
      } else {
        await clients.create({
          name: formData.name.trim(),
          phone: formData.phone.replace(/\D/g, ''),
          phoneVerified: false,
          email: formData.email.trim().toLowerCase(),
          emailVerified: false,
          birthDate: formData.birthDate || undefined,
          cpf: formData.cpf.trim() || undefined,
          street: formData.street.trim() || undefined,
          notes: formData.notes.trim() || undefined,
        });
      }

      await loadClients({ silent: true, forceRefresh: true });
      toast.success(editingClient ? 'Cliente atualizado com sucesso.' : 'Cliente cadastrado com sucesso.');
      handleCancelForm();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, 'Erro ao salvar cliente'));
    } finally {
      setSavingClient(false);
    }
  };

  const handleTogglePhoneVerified = (client: ClientRecord) => {
    setPhoneVerifyClient(client);
  };

  const handleConfirmPhoneVerified = async () => {
    if (!phoneVerifyClient) return;

    setUpdatingPhoneVerifiedId(phoneVerifyClient.id);

    try {
      await clients.updatePhoneVerified(phoneVerifyClient.id, !phoneVerifyClient.phoneVerified);
      await loadClients({ silent: true, forceRefresh: true });
      toast.success(
        phoneVerifyClient.phoneVerified
          ? 'Telefone marcado como não verificado.'
          : 'Telefone confirmado com sucesso.',
      );
      setPhoneVerifyClient(null);
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, 'Erro ao atualizar verificação do telefone'));
    } finally {
      setUpdatingPhoneVerifiedId(null);
    }
  };

  const handleApprovePhoneChange = async (client: ClientRecord) => {
    if (!client.pendingPhone) return;

    setUpdatingPhoneChangeId(client.id);

    try {
      await clients.approvePhoneChange(client.id);
      await loadClients({ silent: true, forceRefresh: true });
      toast.success('Alteração de telefone aprovada.');
      setPhoneChangeModalClient(null);
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, 'Erro ao aprovar alteração do telefone'));
    } finally {
      setUpdatingPhoneChangeId(null);
    }
  };

  const handleRejectPhoneChange = async (client: ClientRecord) => {
    if (!client.pendingPhone) return;

    setUpdatingPhoneChangeId(client.id);

    try {
      await clients.rejectPhoneChange(client.id);
      await loadClients({ silent: true, forceRefresh: true });
      toast.success('Solicitação de telefone recusada.');
      setPhoneChangeModalClient(null);
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, 'Erro ao recusar alteração do telefone'));
    } finally {
      setUpdatingPhoneChangeId(null);
    }
  };

  const getClientStatus = (client: ClientRecord) => {
    if (client.noShowBookings >= 2) {
      return {
        label: 'Atenção',
        className: 'bg-[#FFF1F2] text-[#BE123C] border-[#FECACA]',
      };
    }

    if (client.completedBookings > 0) {
      return {
        label: 'Ativo',
        className: 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]',
      };
    }

    if (client.totalBookings > 0) {
      return {
        label: 'Novo',
        className: 'bg-[#F9F1F5] text-[#9B4D6B] border-[#E8D5C4]',
      };
    }

    return {
      label: 'Sem agendamentos',
      className: 'bg-[#F3F4F6] text-[#4B5563] border-[#E5E7EB]',
    };
  };

  const setQuickFilter = (nextFilter: ClientFilter) => {
    setFilter(nextFilter);
  };

  const clearFilters = () => {
    setSearch('');
    setFilter('all');
    setSortBy('recent');
  };

  const hasFilters = search.trim() || filter !== 'all' || sortBy !== 'recent';

  return (
    <div className="w-full max-w-full overflow-hidden">
      <div className="mb-6 sm:mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="h-px w-8 bg-[#C9A84C]" />

            <span className="text-[#C9A84C] text-xs tracking-[0.22em] uppercase font-medium">
              Clientes JuMakeup
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold text-[#2D1A1A] mb-2">
            Clientes
          </h1>

          <p className="text-sm sm:text-base text-[#5C3A3A]/70">
            Gerencie cadastros, contatos, histórico e confirmação de telefone.
          </p>

          {refreshing && (
            <div className="inline-flex items-center gap-2 mt-3 px-3 py-1.5 rounded-full bg-[#F9F1F5] border border-[#E8D5C4] text-[#9B4D6B] text-xs font-semibold">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              Atualizando dados...
            </div>
          )}
        </div>

        <button
          onClick={handleNewClient}
          className="w-full sm:w-auto px-4 sm:px-6 py-2.5 sm:py-3 bg-[#9B4D6B] text-white text-sm sm:text-base font-semibold rounded-xl hover:bg-[#7C3254] transition-colors flex items-center justify-center gap-2 shadow-sm"
        >
          <Plus className="w-5 h-5" />
          Novo Cliente
        </button>
      </div>

      {loadError && (
        <div className="mb-5 rounded-2xl border border-[#FECACA] bg-[#FFF1F2] p-4 text-[#BE123C]">
          <p className="text-sm font-semibold">
            {loadError}
          </p>

          <button
            type="button"
            onClick={() => loadClients()}
            className="mt-2 text-sm underline font-semibold"
          >
            Tentar novamente
          </button>
        </div>
      )}

      <div className="mb-5 grid grid-cols-1 xl:grid-cols-[1.35fr_0.65fr] gap-4">
        <div className="rounded-2xl border border-[#E8D5C4] bg-white p-4 sm:p-5 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#C9A84C]">
                Central de clientes
              </p>
              <h2 className="mt-1 text-lg font-bold text-[#2D1A1A]">
                Encontre, acompanhe e resolva pendências sem perder contexto.
              </h2>
              <p className="mt-1 text-sm text-[#5C3A3A]/65">
                Use os filtros rápidos para localizar clientes com telefone pendente, troca solicitada ou histórico que exige atenção.
              </p>
            </div>

            <div className="rounded-xl border border-[#E8D5C4] bg-[#FFFDFB] px-3 py-2 text-xs text-[#5C3A3A]/70">
              Atualizado em
              <strong className="block text-[#2D1A1A]">{formatUpdatedAt(lastUpdatedAt)}</strong>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8D5C4] bg-[#2D1A1A] p-4 sm:p-5 text-white shadow-sm">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#E8D5C4]">
            Ações rápidas
          </p>
          <div className="mt-4 grid grid-cols-1 gap-2">
            <button
              type="button"
              onClick={handleNewClient}
              className="rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-[#9B4D6B] transition hover:bg-[#F9F1F5]"
            >
              + Cadastrar cliente
            </button>
            <button
              type="button"
              onClick={() => loadClients({ silent: true, forceRefresh: true })}
              className="rounded-xl border border-white/20 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
            >
              Atualizar lista
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <SummaryCard
          title="Total de clientes"
          value={summary.total}
          icon={<User className="w-5 h-5" />}
          className="bg-[#F9F1F5] text-[#9B4D6B] border-[#E8D5C4]"
          loading={loading}
          onClick={() => setQuickFilter('all')}
        />

        <SummaryCard
          title="Telefones verificados"
          value={summary.phoneVerified}
          icon={<ShieldCheck className="w-5 h-5" />}
          className="bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]"
          loading={loading}
          onClick={() => setQuickFilter('verified')}
        />

        <SummaryCard
          title="Pendentes"
          value={summary.phonePending}
          icon={<ShieldX className="w-5 h-5" />}
          className="bg-[#FFF8E6] text-[#8A6517] border-[#EFD991]"
          loading={loading}
          onClick={() => setQuickFilter('not_verified')}
        />

        <SummaryCard
          title="Trocas de telefone"
          value={summary.phoneChangeRequests}
          icon={<Phone className="w-5 h-5" />}
          className="bg-[#FFF1F2] text-[#BE123C] border-[#FECACA]"
          loading={loading}
          onClick={() => setQuickFilter('phone_change')}
        />
      </div>

      <div className="mb-5 bg-white rounded-2xl border border-[#E8D5C4] shadow-sm p-4">
        <div className="mb-4">
          <SegmentedTabs
            value={filter}
            onChange={(v) => setQuickFilter(v as ClientFilter)}
            options={[
              { value: 'all', label: `Todos (${summary.total})` },
              { value: 'verified', label: `Verificados (${summary.verified})` },
              { value: 'not_verified', label: `Pendentes (${summary.phonePending})` },
              { value: 'phone_change', label: `Troca de telefone (${summary.phoneChangeRequests})` },
              { value: 'active', label: `Ativos (${summary.active})` },
              { value: 'new', label: `Novos (${summary.newClients})` },
              { value: 'attention', label: `Atenção (${summary.attention})` },
            ]}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_auto] gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9B4D6B]/55 w-4 h-4" />

            <input
                  name="clientSearch"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nome, telefone, e-mail, CPF ou observação..."
              className="w-full pl-10 pr-3 py-2.5 border border-[#E8D5C4] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 text-[#2D1A1A] placeholder:text-[#5C3A3A]/35"
            />
          </div>

          <div className="relative">
            <Filter className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9B4D6B]/55 w-4 h-4" />

            <select
                  name="clientFilter"
              value={filter}
              onChange={(e) => setFilter(e.target.value as ClientFilter)}
              className="w-full lg:w-56 pl-10 pr-3 py-2.5 border border-[#E8D5C4] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 bg-white text-[#2D1A1A]"
            >
              <option value="all">Todos os clientes</option>
              <option value="verified">Verificados</option>
              <option value="not_verified">Não verificados</option>
              <option value="phone_change">Troca de telefone</option>
              <option value="attention">Em atenção</option>
              <option value="active">Ativos</option>
              <option value="new">Novos</option>
            </select>
          </div>

          <select
                  name="clientSortBy"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as ClientSort)}
            className="w-full lg:w-48 px-3 py-2.5 border border-[#E8D5C4] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 bg-white text-[#2D1A1A]"
          >
            <option value="recent">Mais recentes</option>
            <option value="name">Nome A-Z</option>
            <option value="spent">Maior gasto</option>
            <option value="bookings">Mais agendamentos</option>
          </select>
        </div>

        <div className="mt-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <p className="text-xs text-[#5C3A3A]/55">
            Exibindo {filteredClients.length} de {allClients.length} cliente(s) · {hasFilters ? 'filtros ativos' : 'sem filtros aplicados'}
          </p>

          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="w-fit text-xs text-[#9B4D6B] hover:text-[#7C3254] font-semibold"
            >
              Limpar filtros
            </button>
          )}
        </div>
      </div>

      {loading && allClients.length === 0 ? (
        <ClientsSkeleton />
      ) : allClients.length === 0 ? (
        <EmptyState
          title="Nenhum cliente cadastrado ainda."
          description="Quando uma cliente fizer agendamento pelo site, ela aparecerá aqui. Você também pode cadastrar manualmente."
          actionLabel="Cadastrar cliente"
          onAction={handleNewClient}
          icon={<User className="w-6 h-6" />}
        />
      ) : filteredClients.length === 0 ? (
        <EmptyState
          title="Nenhum cliente encontrado."
          description="Tente limpar os filtros ou buscar por outro nome, telefone ou e-mail."
          actionLabel="Limpar filtros"
          onAction={clearFilters}
          icon={<User className="w-6 h-6" />}
        />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-6">
          <AnimatePresence mode="popLayout">
          {filteredClients.map((client) => {
            const clientStatus = getClientStatus(client);
            const isUpdatingPhone = updatingPhoneVerifiedId === client.id;
            const isUpdatingPhoneChange = updatingPhoneChangeId === client.id;

            return (
              <motion.div
                key={client.id}
                layout
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{
                  layout: { duration: 0.2, ease: [0.22, 1, 0.36, 1] },
                  opacity: { duration: 0.16 },
                  y: { duration: 0.16 },
                }}
                className="bg-white rounded-2xl shadow-sm hover:shadow-md transition-shadow border border-[#E8D5C4] p-5 sm:p-6 min-w-0"
              >
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-5">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-full bg-[#F9F1F5] text-[#9B4D6B] border border-[#E8D5C4] flex items-center justify-center shrink-0">
                      <User className="w-5 h-5" />
                    </div>

                    <div className="min-w-0">
                      <h3 className="font-bold text-[#2D1A1A] break-words">
                        {client.name}
                      </h3>

                      <p className="text-xs text-[#5C3A3A]/50">
                        Cliente #{client.id}
                      </p>

                      <div className="flex flex-wrap gap-2 mt-2">
                        <Badge className={clientStatus.className}>
                          {clientStatus.label}
                        </Badge>

                        <Badge
                          className={
                            client.emailVerified
                              ? 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]'
                              : 'bg-[#FFF8E6] text-[#8A6517] border-[#EFD991]'
                          }
                        >
                          {client.emailVerified ? 'E-mail verificado' : 'E-mail não verificado'}
                        </Badge>

                        <Badge
                          className={
                            client.phoneVerified
                              ? 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]'
                              : 'bg-[#FFF8E6] text-[#8A6517] border-[#EFD991]'
                          }
                        >
                          {client.phoneVerified ? 'Telefone verificado' : 'Telefone não verificado'}
                        </Badge>

                        {client.pendingPhone && (
                          <Badge className="bg-[#FFF1F2] text-[#BE123C] border-[#FECACA]">
                            Troca de telefone pendente
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 w-full sm:w-auto">
                    <button
                      onClick={() => handleEditClient(client)}
                      className="w-full sm:w-auto px-4 py-2 bg-[#F9F1F5] text-[#9B4D6B] rounded-xl hover:bg-[#F0DEE7] flex items-center justify-center gap-2 text-sm font-semibold"
                    >
                      <Edit className="w-4 h-4" />
                      Editar
                    </button>

                    {client.pendingPhone && (
                      <button
                        type="button"
                        onClick={() => setPhoneChangeModalClient(client)}
                        className="w-full sm:w-auto px-4 py-2 bg-[#FFF1F2] text-[#BE123C] rounded-xl hover:bg-[#FFE4E6] flex items-center justify-center gap-2 text-sm font-semibold"
                      >
                        <Phone className="w-4 h-4" />
                        Ver troca
                      </button>
                    )}

                    <button
                      onClick={() => handleTogglePhoneVerified(client)}
                      disabled={isUpdatingPhone}
                      className={`w-full sm:w-auto px-4 py-2 rounded-xl flex items-center justify-center gap-2 text-sm font-semibold disabled:opacity-60 ${
                        client.phoneVerified
                          ? 'bg-[#FFF8E6] text-[#8A6517] hover:bg-[#F4E7BD]'
                          : 'bg-[#F0FDF4] text-[#15803D] hover:bg-[#DCFCE7]'
                      }`}
                    >
                      {client.phoneVerified ? (
                        <>
                          <ShieldX className="w-4 h-4" />
                          Desconfirmar telefone
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="w-4 h-4" />
                          Confirmar telefone
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-5">
                  <InfoRow icon={<Phone className="w-4 h-4" />} value={client.phone} />
                  <InfoRow icon={<Mail className="w-4 h-4" />} value={client.email} />

                  {client.birthDate && (
                    <InfoRow icon={<CalendarDays className="w-4 h-4" />} value={formatDate(client.birthDate)} />
                  )}

                  {client.cpf && (
                    <InfoRow icon={<BadgeCheck className="w-4 h-4" />} value={`CPF: ${client.cpf}`} />
                  )}

                  {client.street && (
                    <InfoRow
                      icon={<MapPin className="w-4 h-4" />}
                      value={client.street}
                      className="md:col-span-2"
                    />
                  )}
                </div>



                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
                  <SmallStat
                    icon={<Clock className="w-3 h-3" />}
                    label="Agend."
                    value={client.totalBookings}
                    className="bg-[#F9F1F5] text-[#9B4D6B]"
                  />

                  <SmallStat
                    icon={<CheckCircle className="w-3 h-3" />}
                    label="Concl."
                    value={client.completedBookings}
                    className="bg-[#F0FDF4] text-[#15803D]"
                  />

                  <SmallStat
                    icon={<AlertTriangle className="w-3 h-3" />}
                    label="Faltas"
                    value={client.noShowBookings}
                    className="bg-[#FFF1F2] text-[#BE123C]"
                  />

                  <SmallStat
                    icon={<DollarSign className="w-3 h-3" />}
                    label="Gasto"
                    value={formatCurrency(client.totalSpent)}
                    className="bg-[#FFF8E6] text-[#8A6517]"
                  />
                </div>

                <div className="text-xs text-[#5C3A3A]/55 space-y-1">
                  {client.createdAt && (
                    <p>
                      Cliente desde: {formatDate(client.createdAt)}
                    </p>
                  )}

                  {client.lastBookingDate ? (
                    <p>
                      Último agendamento: {formatDate(client.lastBookingDate)}
                    </p>
                  ) : (
                    <p>
                      Cliente ainda não possui agendamentos.
                    </p>
                  )}

                  {client.notes && (
                    <p className="text-[#5C3A3A]/75">
                      Observação: {client.notes}
                    </p>
                  )}
                </div>
              </motion.div>
            );
          })}
          </AnimatePresence>
        </div>
      )}


      <ConfirmActionDialog
        open={Boolean(phoneVerifyClient)}
        title={phoneVerifyClient?.phoneVerified ? 'Marcar telefone como não verificado?' : 'Confirmar telefone da cliente?'}
        description={
          phoneVerifyClient ? (
            <span>
              Cliente: <strong>{phoneVerifyClient.name}</strong><br />
              Telefone: <strong>{phoneVerifyClient.phone}</strong>
            </span>
          ) : null
        }
        confirmLabel={phoneVerifyClient?.phoneVerified ? 'Marcar como não verificado' : 'Confirmar telefone'}
        cancelLabel="Voltar"
        tone={phoneVerifyClient?.phoneVerified ? 'warning' : 'success'}
        loading={Boolean(updatingPhoneVerifiedId)}
        onClose={() => {
          if (updatingPhoneVerifiedId) return;
          setPhoneVerifyClient(null);
        }}
        onConfirm={handleConfirmPhoneVerified}
      />

      {showForm && (
        <ClientFormModal
          editingClient={editingClient}
          formData={formData}
          savingClient={savingClient}
          setFormData={setFormData}
          onClose={handleCancelForm}
          onSubmit={handleSubmit}
        />
      )}

      {phoneChangeModalClient && (
        <PhoneChangeRequestModal
          client={phoneChangeModalClient}
          loading={updatingPhoneChangeId === phoneChangeModalClient.id}
          onClose={() => setPhoneChangeModalClient(null)}
          onApprove={() => handleApprovePhoneChange(phoneChangeModalClient)}
          onReject={() => handleRejectPhoneChange(phoneChangeModalClient)}
        />
      )}
    </div>
  );
}


interface PhoneChangeRequestModalProps {
  client: ClientRecord;
  loading: boolean;
  onClose: () => void;
  onApprove: () => void;
  onReject: () => void;
}

function PhoneChangeRequestModal({
  client,
  loading,
  onClose,
  onApprove,
  onReject,
}: PhoneChangeRequestModalProps) {
  return (
    <AdminModalOverlay onClose={onClose} zIndex="z-[85]" labelledBy="phone-change-request-modal-title">
      {({ requestClose }) => (
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-[#E8D5C4] overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-[#E8D5C4] flex items-start justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[#C9A84C] font-semibold mb-1">
              Troca de telefone
            </p>

            <h3 id="phone-change-request-modal-title" className="text-lg sm:text-xl font-bold text-[#2D1A1A]">
              Solicitação pendente
            </h3>

            <p className="text-sm text-[#5C3A3A]/60 mt-1">
              Confira antes de aprovar a alteração do cadastro.
            </p>
          </div>

          <button
            type="button"
            onClick={requestClose}
            disabled={loading}
            className="p-2 hover:bg-[#F9F1F5] rounded-lg text-[#5C3A3A] disabled:opacity-60"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 sm:px-6 py-5 space-y-4">
          <div className="rounded-2xl border border-[#E8D5C4] bg-[#FFFDFB] p-4">
            <p className="text-sm font-bold text-[#2D1A1A]">
              {client.name}
            </p>

            <p className="text-xs text-[#5C3A3A]/55 mt-1">
              Cliente #{client.id} • {client.email}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-2xl border border-[#E8D5C4] bg-[#F9F1F5] p-4">
              <p className="text-xs text-[#5C3A3A]/55 mb-1">
                Telefone atual
              </p>

              <p className="font-bold text-[#2D1A1A] break-words">
                {client.phone}
              </p>
            </div>

            <div className="rounded-2xl border border-[#BBF7D0] bg-[#F0FDF4] p-4">
              <p className="text-xs text-[#15803D]/75 mb-1">
                Novo telefone solicitado
              </p>

              <p className="font-bold text-[#15803D] break-words">
                {client.pendingPhone}
              </p>
            </div>
          </div>

          {client.phoneChangeRequestedAt && (
            <p className="text-xs text-[#5C3A3A]/55">
              Solicitado em: {formatDate(client.phoneChangeRequestedAt)}
            </p>
          )}

          <div className="rounded-2xl border border-[#EFD991] bg-[#FFF8E6] p-4 text-[#8A6517] text-sm leading-relaxed">
            Ao aprovar, o número antigo será substituído e o telefone ficará como não verificado até confirmação manual.
          </div>
        </div>

        <div className="px-5 sm:px-6 py-4 border-t border-[#E8D5C4] bg-[#FFFDFB] grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onReject}
            disabled={loading}
            className="w-full py-2.5 rounded-xl bg-white text-[#BE123C] border border-[#FECACA] hover:bg-[#FFE4E6] font-semibold disabled:opacity-60"
          >
            {loading ? 'Processando...' : 'Recusar'}
          </button>

          <button
            type="button"
            onClick={onApprove}
            disabled={loading}
            className="w-full py-2.5 rounded-xl bg-[#15803D] text-white hover:bg-[#166534] font-semibold disabled:opacity-60"
          >
            {loading ? 'Processando...' : 'Aprovar'}
          </button>
        </div>
      </div>
      )}
    </AdminModalOverlay>
  );
}

interface ClientFormModalProps {
  editingClient: ClientRecord | null;
  formData: {
    name: string;
    phone: string;
    email: string;
    birthDate: string;
    cpf: string;
    street: string;
    notes: string;
  };
  savingClient: boolean;
  setFormData: React.Dispatch<
    React.SetStateAction<{
      name: string;
      phone: string;
      email: string;
      birthDate: string;
      cpf: string;
      street: string;
      notes: string;
    }>
  >;
  onClose: () => void;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
}

function ClientFormModal({
  editingClient,
  formData,
  savingClient,
  setFormData,
  onClose,
  onSubmit,
}: ClientFormModalProps) {
  return (
    <AdminModalOverlay onClose={onClose} zIndex="z-[80]" labelledBy="client-form-modal-title">
      {({ requestClose }) => (
      <div className="w-full max-w-3xl max-h-[90svh] bg-white rounded-2xl shadow-2xl border border-[#E8D5C4] overflow-hidden flex flex-col">
        <div className="shrink-0 px-5 sm:px-6 py-4 border-b border-[#E8D5C4] flex items-center justify-between gap-3">
          <div>
            <h3 id="client-form-modal-title" className="text-lg sm:text-xl font-bold text-[#2D1A1A]">
              {editingClient ? 'Editar Cliente' : 'Novo Cliente'}
            </h3>

            <p className="text-sm text-[#5C3A3A]/60">
              {editingClient
                ? 'Atualize os dados cadastrais do cliente.'
                : 'Clientes criados manualmente ficam com telefone não verificado até confirmação.'}
            </p>
          </div>

          <button
            onClick={requestClose}
            className="p-2 hover:bg-[#F9F1F5] rounded-lg text-[#5C3A3A]"
            aria-label="Fechar"
            type="button"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          id={CLIENT_FORM_ID}
          onSubmit={onSubmit}
          className="flex-1 overflow-y-auto px-5 sm:px-6 py-5"
        >
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField label="Nome completo">
                <input
                  name="clientName"
                  type="text"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  className="w-full px-3 sm:px-4 py-2.5 text-sm sm:text-base border border-[#E8D5C4] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 text-[#2D1A1A]"
                  required
                />
              </FormField>

              <FormField label="Telefone / WhatsApp">
                <input
                  name="clientPhone"
                  type="tel"
                  value={formData.phone}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      phone: e.target.value.replace(/\D/g, ''),
                    })
                  }
                  disabled={!!editingClient}
                  placeholder="83999999999"
                  className="w-full px-3 sm:px-4 py-2.5 text-sm sm:text-base border border-[#E8D5C4] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 disabled:bg-[#F9F1F5] disabled:text-[#5C3A3A]/60 text-[#2D1A1A]"
                  required={!editingClient}
                />

                <p className="text-xs text-[#5C3A3A]/55 mt-1">
                  {editingClient
                    ? 'O telefone não pode ser alterado depois do cadastro.'
                    : 'Cliente criado manualmente ficará com telefone não verificado.'}
                </p>
              </FormField>

              <FormField label="E-mail">
                <input
                  name="clientEmail"
                  type="email"
                  value={formData.email}
                  onChange={(e) =>
                    setFormData({ ...formData, email: e.target.value })
                  }
                  disabled={!!editingClient}
                  placeholder="email@exemplo.com"
                  className="w-full px-3 sm:px-4 py-2.5 text-sm sm:text-base border border-[#E8D5C4] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 disabled:bg-[#F9F1F5] disabled:text-[#5C3A3A]/60 text-[#2D1A1A]"
                  required={!editingClient}
                />

                <p className="text-xs text-[#5C3A3A]/55 mt-1">
                  {editingClient
                    ? 'O e-mail é usado para login e verificação.'
                    : 'Cliente criado manualmente ficará com e-mail não verificado.'}
                </p>
              </FormField>

              <FormField label="Data de nascimento">
                <input
                  name="clientBirthDate"
                  type="date"
                  value={formData.birthDate}
                  onChange={(e) =>
                    setFormData({ ...formData, birthDate: e.target.value })
                  }
                  className="w-full px-3 sm:px-4 py-2.5 text-sm sm:text-base border border-[#E8D5C4] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 text-[#2D1A1A]"
                />
              </FormField>

              <FormField label="CPF">
                <input
                  name="clientCpf"
                  type="text"
                  value={formData.cpf}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      cpf: e.target.value.replace(/\D/g, '').slice(0, 11),
                    })
                  }
                  placeholder="Somente números"
                  className="w-full px-3 sm:px-4 py-2.5 text-sm sm:text-base border border-[#E8D5C4] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 text-[#2D1A1A] placeholder:text-[#5C3A3A]/35"
                />
              </FormField>

              <FormField label="Rua / Logradouro">
                <input
                  name="clientStreet"
                  type="text"
                  value={formData.street}
                  onChange={(e) =>
                    setFormData({ ...formData, street: e.target.value })
                  }
                  placeholder="Rua, número, bairro..."
                  className="w-full px-3 sm:px-4 py-2.5 text-sm sm:text-base border border-[#E8D5C4] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 text-[#2D1A1A] placeholder:text-[#5C3A3A]/35"
                />
              </FormField>
            </div>

            <FormField label="Observações internas">
              <textarea
                  name="clientNotes"
                value={formData.notes}
                onChange={(e) =>
                  setFormData({ ...formData, notes: e.target.value })
                }
                rows={3}
                placeholder="Preferências, cuidados, observações internas..."
                className="w-full px-3 sm:px-4 py-2.5 text-sm sm:text-base border border-[#E8D5C4] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 resize-none text-[#2D1A1A] placeholder:text-[#5C3A3A]/35"
              />
            </FormField>
          </div>
        </form>

        <div className="shrink-0 px-5 sm:px-6 py-4 border-t border-[#E8D5C4] bg-[#FFFDFB] flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={requestClose}
            disabled={savingClient}
            className="w-full sm:flex-1 py-2.5 sm:py-3 border border-[#E8D5C4] rounded-xl hover:bg-[#F9F1F5] text-sm sm:text-base text-[#5C3A3A] font-semibold disabled:opacity-60"
          >
            Cancelar
          </button>

          <LoadingButton
            type="submit"
            form={CLIENT_FORM_ID}
            loading={savingClient}
            loadingLabel="Salvando cliente..."
            className="w-full rounded-xl bg-[#9B4D6B] py-2.5 text-sm font-semibold text-white hover:bg-[#7C3254] sm:flex-1 sm:py-3 sm:text-base"
          >
            {editingClient ? 'Salvar alterações' : 'Criar cliente'}
          </LoadingButton>
        </div>
      </div>
      )}
    </AdminModalOverlay>
  );
}

interface FormFieldProps {
  label: string;
  children: ReactNode;
}

function FormField({ label, children }: FormFieldProps) {
  return (
    <div>
      <label className="block text-sm font-medium mb-2 text-[#2D1A1A]">
        {label}
      </label>

      {children}
    </div>
  );
}

interface SummaryCardProps {
  title: string;
  value: number;
  icon: ReactNode;
  className: string;
  loading: boolean;
  onClick: () => void;
}

function SummaryCard({ title, value, icon, className, loading, onClick }: SummaryCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`text-left bg-white rounded-2xl shadow-sm hover:shadow-md transition-shadow border p-4 ${className}`}
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold opacity-80">
            {title}
          </p>

          {loading ? (
            <div className="h-8 w-14 rounded-lg bg-white/70 animate-pulse mt-2" />
          ) : (
            <p className="text-2xl font-bold mt-1">
              {value}
            </p>
          )}
        </div>

        <div className="w-10 h-10 rounded-xl bg-white/65 flex items-center justify-center">
          {icon}
        </div>
      </div>
    </button>
  );
}

interface QuickFilterButtonProps {
  label: string;
  active: boolean;
  onClick: () => void;
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'purple';
}

function QuickFilterButton({
  label,
  active,
  onClick,
  variant = 'default',
}: QuickFilterButtonProps) {
  const activeClass = {
    default: 'bg-[#9B4D6B] text-white border-[#9B4D6B]',
    success: 'bg-[#15803D] text-white border-[#15803D]',
    warning: 'bg-[#A0761B] text-white border-[#A0761B]',
    danger: 'bg-[#BE123C] text-white border-[#BE123C]',
    purple: 'bg-[#7C3AED] text-white border-[#7C3AED]',
  }[variant];

  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors ${
        active
          ? activeClass
          : 'bg-white border-[#E8D5C4] text-[#5C3A3A] hover:bg-[#F9F1F5]'
      }`}
    >
      {label}
    </button>
  );
}

function Badge({ children, className }: { children: ReactNode; className: string }) {
  return (
    <span className={`px-2 py-1 rounded-full text-xs font-medium border ${className}`}>
      {children}
    </span>
  );
}

function InfoRow({
  icon,
  value,
  className = '',
}: {
  icon: ReactNode;
  value: string;
  className?: string;
}) {
  return (
    <div className={`flex items-start gap-2 text-sm text-[#5C3A3A] ${className}`}>
      <span className="text-[#9B4D6B]/55 shrink-0 mt-0.5">
        {icon}
      </span>

      <span className="break-words leading-relaxed">
        {value}
      </span>
    </div>
  );
}

function SmallStat({
  icon,
  label,
  value,
  className,
}: {
  icon: ReactNode;
  label: string;
  value: string | number;
  className: string;
}) {
  return (
    <div className={`p-3 rounded-xl ${className}`}>
      <div className="flex items-center gap-1 text-xs mb-1 opacity-85">
        {icon}
        {label}
      </div>

      <p className="font-bold break-words">
        {value}
      </p>
    </div>
  );
}

function ClientsSkeleton() {
  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-6">
      {Array.from({ length: 4 }).map((_, index) => (
        <div
          key={index}
          className="bg-white rounded-2xl shadow-sm border border-[#E8D5C4] p-5 sm:p-6"
        >
          <div className="flex items-start gap-3 mb-5">
            <div className="w-11 h-11 rounded-full bg-[#F9F1F5] animate-pulse" />

            <div className="flex-1">
              <div className="h-4 w-40 rounded bg-[#F9F1F5] animate-pulse mb-2" />
              <div className="h-3 w-24 rounded bg-[#F9F1F5] animate-pulse" />
            </div>
          </div>

          <div className="space-y-3">
            <div className="h-3 w-full rounded bg-[#F9F1F5] animate-pulse" />
            <div className="h-3 w-4/5 rounded bg-[#F9F1F5] animate-pulse" />
            <div className="h-16 w-full rounded-xl bg-[#F9F1F5] animate-pulse" />
          </div>
        </div>
      ))}
    </div>
  );
}
