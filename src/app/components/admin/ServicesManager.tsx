import { useEffect, useMemo, useRef, useState, type Dispatch, type FormEvent, type ReactNode, type SetStateAction } from 'react';
import {
  AlertCircle,
  Clock,
  DollarSign,
  Edit,
  Eye,
  EyeOff,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmActionDialog } from '../ui/ConfirmActionDialog';
import { SegmentedTabs } from '../ui/SegmentedTabs';
import { AdminModalOverlay } from '../ui/AdminModalOverlay';
import { LoadingButton } from '../ui/LoadingButton';
import { EmptyState } from './EmptyState';
import { toast } from 'sonner';
import { auth, panelUsers, services, type EmployeeRecord, type ServiceInput, type ServiceRecord } from '../../../utils/api';
import { adminRealtime } from '../../../utils/realtime';

type ServiceFilter = 'all' | 'active' | 'inactive' | 'unassigned';

const getErrorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

const toMoneyNumber = (value: number | string | null | undefined) => {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }

  const rawValue = String(value ?? '').trim();

  if (!rawValue) {
    return 0;
  }

  const normalizedValue = rawValue.includes(',')
    ? rawValue.replace(/\./g, '').replace(',', '.')
    : rawValue;

  const parsedValue = Number(normalizedValue);

  return Number.isFinite(parsedValue) ? parsedValue : 0;
};

const formatCurrency = (value: number | string | null | undefined) => {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(toMoneyNumber(value));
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

const createEmptyForm = (): ServiceInput => ({
  name: '',
  description: '',
  duration: 60,
  price: 0,
  image: undefined,
  active: true,
  employeeIds: [],
});

export function ServicesManager() {
  const [allServices, setAllServices] = useState<ServiceRecord[]>([]);
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const currentUser = auth.getUser();
  const isAdminUser = Boolean(currentUser?.isAdmin);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);
  const [loadError, setLoadError] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [editingService, setEditingService] = useState<ServiceRecord | null>(null);
  const [deleteServiceId, setDeleteServiceId] = useState<string | null>(null);
  const [savingService, setSavingService] = useState(false);

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<ServiceFilter>('all');

  const [formData, setFormData] = useState<ServiceInput>(createEmptyForm);
  const realtimeRefreshTimer = useRef<number | null>(null);

  useEffect(() => {
    loadServices();
  }, []);

  useEffect(() => {
    adminRealtime.connect();

    const unsubscribe = adminRealtime.subscribe((event) => {
      const shouldReload = [
        'service_created',
        'service_updated',
        'service_deleted',
        'schedule_updated',
      ].includes(event.type);

      if (!shouldReload) return;

      if (realtimeRefreshTimer.current) {
        window.clearTimeout(realtimeRefreshTimer.current);
      }

      realtimeRefreshTimer.current = window.setTimeout(() => {
        loadServices({ silent: true, forceRefresh: true });
      }, 350);
    });

    return () => {
      unsubscribe();

      if (realtimeRefreshTimer.current) {
        window.clearTimeout(realtimeRefreshTimer.current);
        realtimeRefreshTimer.current = null;
      }
    };
  }, []);

  const loadServices = async (options?: { silent?: boolean; forceRefresh?: boolean }) => {
    const silent = options?.silent ?? false;
    const forceRefresh = options?.forceRefresh ?? false;

    const shouldUseBackgroundRefresh = silent || allServices.length > 0;

    if (shouldUseBackgroundRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setLoadError('');

    try {
      const [data, employeeData] = await Promise.all([
        services.admin.list({ forceRefresh }),
        isAdminUser ? panelUsers.employees({ forceRefresh }) : Promise.resolve([]),
      ]);

      setAllServices(data);
      setEmployees(employeeData);
      setLastUpdatedAt(new Date().toISOString());
    } catch (error: unknown) {
      console.error('Erro ao carregar serviços:', error);
      setLoadError(getErrorMessage(error, 'Erro ao carregar serviços.'));

      if (!silent) {
        setAllServices([]);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const filteredServices = useMemo(() => {
    const searchValue = normalizeText(search.trim());

    let result = [...allServices];

    if (searchValue) {
      result = result.filter((service) => {
        const searchable = normalizeText(
          `${service.name} ${service.description} ${service.duration} ${toMoneyNumber(service.price)}`,
        );

        return searchable.includes(searchValue);
      });
    }

    if (filter === 'active') {
      result = result.filter((service) => service.active);
    }

    if (filter === 'inactive') {
      result = result.filter((service) => !service.active);
    }

    if (filter === 'unassigned') {
      result = result.filter((service) => (service.employees ?? []).length === 0);
    }

    result.sort((a, b) => {
      if (a.active !== b.active) {
        return a.active ? -1 : 1;
      }

      return a.name.localeCompare(b.name, 'pt-BR');
    });

    return result;
  }, [allServices, search, filter]);

  const summary = useMemo(() => {
    const total = allServices.length;
    const active = allServices.filter((service) => service.active).length;
    const inactive = allServices.filter((service) => !service.active).length;
    const unassigned = allServices.filter((service) => (service.employees ?? []).length === 0).length;
    const averagePrice =
      total > 0
        ? allServices.reduce((sum, service) => sum + toMoneyNumber(service.price), 0) / total
        : 0;

    return {
      total,
      active,
      inactive,
      unassigned,
      averagePrice,
    };
  }, [allServices]);

  const resetForm = () => {
    setFormData(createEmptyForm());
  };

  const handleNewService = () => {
    if (!isAdminUser) {
      toast.error('Apenas administradores podem criar serviços.');
      return;
    }

    resetForm();
    setEditingService(null);
    setShowForm(true);
  };

  const handleEdit = (service: ServiceRecord) => {
    if (!isAdminUser) {
      toast.error('Apenas administradores podem editar serviços.');
      return;
    }

    setEditingService(service);

    setFormData({
      name: service.name,
      description: service.description,
      duration: service.duration,
      price: toMoneyNumber(service.price),
      image: undefined,
      active: service.active,
      employeeIds: service.employeeIds ?? [],
    });

    setShowForm(true);
  };

  const handleCancel = () => {
    setShowForm(false);
    setEditingService(null);
    setSavingService(false);
    resetForm();
  };

  const buildPayload = (): ServiceInput => {
    return {
      name: formData.name.trim(),
      description: formData.description.trim(),
      duration: Number(formData.duration),
      price: toMoneyNumber(formData.price),
      image: undefined,
      active: Boolean(formData.active),
      employeeIds: formData.employeeIds ?? [],
    };
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!formData.name.trim()) {
      toast.error('Informe o nome do serviço.');
      return;
    }

    if (!formData.description.trim()) {
      toast.error('Informe a descrição do serviço.');
      return;
    }

    if (Number(formData.duration) <= 0) {
      toast.error('A duração precisa ser maior que zero.');
      return;
    }

    if (Number(formData.price) < 0) {
      toast.error('O valor do serviço não pode ser negativo.');
      return;
    }

    if (!isAdminUser) {
      toast.error('Apenas administradores podem salvar serviços.');
      return;
    }

    const payload = buildPayload();

    setSavingService(true);

    try {
      if (editingService) {
        await services.admin.update(editingService.id, payload);
      } else {
        await services.admin.create(payload);
      }

      handleCancel();
      toast.success(editingService ? 'Serviço atualizado com sucesso.' : 'Serviço criado com sucesso.');
      await loadServices({ silent: true, forceRefresh: true });
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, 'Erro ao salvar serviço'));
    } finally {
      setSavingService(false);
    }
  };

  const serviceToDelete = useMemo(() => {
    if (!deleteServiceId) return null;
    return allServices.find((service) => service.id === deleteServiceId) ?? null;
  }, [allServices, deleteServiceId]);

  const handleDelete = (serviceId: string) => {
    if (!isAdminUser) {
      toast.error('Apenas administradores podem excluir serviços.');
      return;
    }

    setDeleteServiceId(serviceId);
  };

  const handleConfirmDelete = async () => {
    if (!deleteServiceId) return;

    try {
      await services.admin.delete(deleteServiceId);
      toast.success('Serviço excluído com sucesso.');
      setDeleteServiceId(null);
      await loadServices({ silent: true, forceRefresh: true });
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, 'Erro ao excluir serviço'));
    }
  };

  const clearFilters = () => {
    setSearch('');
    setFilter('all');
  };

  const hasFilters = search.trim() || filter !== 'all';

  return (
    <div className="w-full max-w-full overflow-hidden">
      <div className="mb-6 sm:mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="h-px w-8 bg-[#C9A84C]" />

            <span className="text-[#C9A84C] text-xs tracking-[0.22em] uppercase font-medium">
              Serviços JuMakeup
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold text-[#2D1A1A] mb-2">
            Gerenciar Serviços
          </h1>

          <p className="text-sm sm:text-base text-[#5C3A3A]/70">
            Admins cadastram serviços e definem quais profissionais atendem. Funcionários visualizam apenas os serviços vinculados a eles.
          </p>

          {refreshing && (
            <div className="inline-flex items-center gap-2 mt-3 px-3 py-1.5 rounded-full bg-[#F9F1F5] border border-[#E8D5C4] text-[#9B4D6B] text-xs font-semibold">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              Atualizando dados...
            </div>
          )}
        </div>

        {isAdminUser && (
        <button
          onClick={handleNewService}
          className="w-full sm:w-auto px-4 sm:px-6 py-2.5 sm:py-3 bg-[#9B4D6B] text-white text-sm sm:text-base font-semibold rounded-xl hover:bg-[#7C3254] transition-colors flex items-center justify-center gap-2 shadow-sm"
        >
          <Plus className="w-5 h-5" />
          Novo Serviço
        </button>
        )}
      </div>

      {loadError && (
        <div className="mb-5 rounded-2xl border border-[#FECACA] bg-[#FFF1F2] p-4 text-[#BE123C]">
          <p className="text-sm font-semibold">
            {loadError}
          </p>

          <button
            type="button"
            onClick={() => loadServices({ forceRefresh: true })}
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
                Catálogo de serviços
              </p>
              <h2 className="mt-1 text-lg font-bold text-[#2D1A1A]">
                Controle o que aparece no agendamento e quem pode atender cada serviço.
              </h2>
              <p className="mt-1 text-sm text-[#5C3A3A]/65">
                Serviços sem profissional vinculado podem aparecer como problema no fluxo de agenda. Use o filtro rápido para revisar.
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
            {isAdminUser && (
              <button
                type="button"
                onClick={handleNewService}
                className="rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-[#9B4D6B] transition hover:bg-[#F9F1F5]"
              >
                + Novo serviço
              </button>
            )}
            <button
              type="button"
              onClick={() => loadServices({ silent: true, forceRefresh: true })}
              className="rounded-xl border border-white/20 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
            >
              Atualizar catálogo
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <SummaryCard
          title="Total de serviços"
          value={summary.total}
          icon={<Sparkles className="w-5 h-5" />}
          className="bg-[#F9F1F5] text-[#9B4D6B] border-[#E8D5C4]"
          loading={loading}
          onClick={() => setFilter('all')}
        />

        <SummaryCard
          title="Serviços ativos"
          value={summary.active}
          icon={<Eye className="w-5 h-5" />}
          className="bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]"
          loading={loading}
          onClick={() => setFilter('active')}
        />

        <SummaryCard
          title="Sem profissional"
          value={summary.unassigned}
          icon={<AlertCircle className="w-5 h-5" />}
          className="bg-[#FFF8E6] text-[#8A6517] border-[#EFD991]"
          loading={loading}
          onClick={() => setFilter('unassigned')}
        />

        <SummaryCard
          title="Valor médio"
          value={formatCurrency(summary.averagePrice)}
          icon={<DollarSign className="w-5 h-5" />}
          className="bg-[#FFFDFB] text-[#2D1A1A] border-[#E8D5C4]"
          loading={loading}
          onClick={() => setFilter('all')}
        />
      </div>

      <div className="mb-5 bg-white rounded-2xl border border-[#E8D5C4] shadow-sm p-4">
        <div className="mb-4">
          <SegmentedTabs
            value={filter}
            onChange={(v) => setFilter(v as ServiceFilter)}
            options={[
              { value: 'all', label: `Todos (${summary.total})` },
              { value: 'active', label: `Ativos (${summary.active})` },
              { value: 'inactive', label: `Inativos (${summary.inactive})` },
              { value: 'unassigned', label: `Sem profissional (${summary.unassigned})` },
            ]}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9B4D6B]/55 w-4 h-4" />

            <input
              name="serviceSearch"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nome, descrição, duração ou valor..."
              className="w-full pl-10 pr-3 py-2.5 border border-[#E8D5C4] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 text-[#2D1A1A] placeholder:text-[#5C3A3A]/35"
            />
          </div>

          <button
            type="button"
            onClick={clearFilters}
            className="w-full md:w-auto px-4 py-2.5 border border-[#E8D5C4] rounded-xl text-sm font-semibold text-[#5C3A3A] hover:bg-[#F9F1F5]"
          >
            Limpar
          </button>
        </div>

        <div className="mt-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <p className="text-xs text-[#5C3A3A]/55">
            Exibindo {filteredServices.length} de {allServices.length} serviço(s) · {hasFilters ? 'filtros ativos' : 'sem filtros aplicados'}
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

      {loading && allServices.length === 0 ? (
        <ServicesSkeleton />
      ) : allServices.length === 0 ? (
        <EmptyState
          title="Nenhum serviço cadastrado."
          description="Cadastre os serviços que a cliente poderá escolher no agendamento."
          actionLabel="Criar serviço"
          onAction={handleNewService}
          icon={<Sparkles className="w-6 h-6" />}
        />
      ) : filteredServices.length === 0 ? (
        <EmptyState
          title="Nenhum serviço encontrado."
          description="Tente limpar os filtros ou buscar por outro nome."
          actionLabel="Limpar filtros"
          onAction={clearFilters}
          icon={<Sparkles className="w-6 h-6" />}
        />
      ) : (
        <div className="space-y-3">
          {filteredServices.map((service) => (
            <div
              key={service.id}
              className="bg-white rounded-2xl shadow-sm hover:shadow-md transition-shadow border border-[#E8D5C4] p-4 sm:p-5"
            >
              <div className="flex flex-col lg:flex-row lg:items-center gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <h3 className="text-lg font-bold break-words text-[#2D1A1A]">
                      {service.name}
                    </h3>

                    <span
                      className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-semibold border ${
                        service.active
                          ? 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]'
                          : 'bg-[#F3F4F6] text-[#4B5563] border-[#E5E7EB]'
                      }`}
                    >
                      {service.active ? 'Ativo' : 'Inativo'}
                    </span>
                  </div>

                  <p className="text-[#5C3A3A]/70 text-sm leading-relaxed break-words line-clamp-2">
                    {service.description}
                  </p>
                </div>

                <div className="flex-1 min-w-[180px]">
                  <p className="text-xs font-semibold text-[#5C3A3A]/55 mb-2">Profissionais</p>
                  <div className="flex flex-wrap gap-2">
                    {(service.employees ?? []).length > 0 ? (
                      service.employees.map((employee) => (
                        <span key={employee.id} className="px-2.5 py-1 rounded-full bg-[#F9F1F5] border border-[#E8D5C4] text-xs font-bold text-[#9B4D6B]">
                          {employee.name}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-[#BE123C] font-semibold">Nenhum profissional vinculado</span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 lg:w-64">
                  <InfoBox
                    icon={<Clock className="w-4 h-4" />}
                    label="Duração"
                    value={`${service.duration} min`}
                  />

                  <InfoBox
                    icon={<DollarSign className="w-4 h-4" />}
                    label="Valor"
                    value={formatCurrency(service.price)}
                  />
                </div>

                {isAdminUser && (
                <div className="grid grid-cols-2 gap-2 lg:w-56">
                  <button
                    type="button"
                    onClick={() => handleEdit(service)}
                    className="w-full py-2.5 bg-[#F9F1F5] text-[#9B4D6B] rounded-xl hover:bg-[#F0DEE7] flex items-center justify-center gap-2 text-sm font-semibold"
                  >
                    <Edit className="w-4 h-4" />
                    Editar
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(service.id)}
                    className="w-full py-2.5 bg-[#FFF1F2] text-[#BE123C] rounded-xl hover:bg-[#FFE4E6] flex items-center justify-center gap-2 text-sm font-semibold"
                  >
                    <Trash2 className="w-4 h-4" />
                    Excluir
                  </button>
                </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}


      <ConfirmActionDialog
        open={Boolean(deleteServiceId)}
        title="Excluir serviço?"
        description={
          <span>
            Essa ação remove o serviço <strong>{serviceToDelete?.name ?? ''}</strong> do painel.
          </span>
        }
        confirmLabel="Excluir serviço"
        cancelLabel="Voltar"
        tone="danger"
        onClose={() => setDeleteServiceId(null)}
        onConfirm={handleConfirmDelete}
      />

      {showForm && (
        <ServiceFormModal
          editingService={editingService}
          formData={formData}
          setFormData={setFormData}
          savingService={savingService}
          employees={employees}
          onClose={handleCancel}
          onSubmit={handleSubmit}
        />
      )}
    </div>
  );
}

interface ServiceFormModalProps {
  editingService: ServiceRecord | null;
  formData: ServiceInput;
  setFormData: Dispatch<SetStateAction<ServiceInput>>;
  savingService: boolean;
  employees: EmployeeRecord[];
  onClose: () => void;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
}

function ServiceFormModal({
  editingService,
  formData,
  setFormData,
  savingService,
  employees,
  onClose,
  onSubmit,
}: ServiceFormModalProps) {
  return (
    <AdminModalOverlay onClose={onClose} zIndex="z-[85]" labelledBy="service-form-modal-title">
      {({ requestClose }) => (
        <div className="w-full max-w-2xl max-h-[90svh] bg-white rounded-2xl shadow-2xl border border-[#E8D5C4] overflow-hidden flex flex-col">
        <div className="shrink-0 px-5 sm:px-6 py-4 border-b border-[#E8D5C4] flex items-center justify-between gap-3">
          <div>
            <h3 id="service-form-modal-title" className="text-lg sm:text-xl font-bold text-[#2D1A1A]">
              {editingService ? 'Editar Serviço' : 'Novo Serviço'}
            </h3>

            <p className="text-sm text-[#5C3A3A]/60">
              Defina nome, duração, valor e disponibilidade do serviço.
            </p>
          </div>

          <button
            type="button"
            onClick={requestClose}
            disabled={savingService}
            className="p-2 hover:bg-[#F9F1F5] rounded-lg text-[#5C3A3A] disabled:opacity-60"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="flex-1 overflow-y-auto px-5 sm:px-6 py-5">
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField label="Nome do serviço">
                <input
                  name="serviceName"
                  type="text"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  placeholder="Ex: Maquiagem Social"
                  className="w-full px-3 sm:px-4 py-2.5 text-sm sm:text-base border border-[#E8D5C4] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 text-[#2D1A1A] placeholder:text-[#5C3A3A]/35"
                  required
                />
              </FormField>

              <FormField label="Duração em minutos">
                <input
                  name="serviceDuration"
                  type="number"
                  min={1}
                  value={formData.duration}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      duration: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 sm:px-4 py-2.5 text-sm sm:text-base border border-[#E8D5C4] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 text-[#2D1A1A]"
                  required
                />
              </FormField>
            </div>

            <FormField label="Descrição">
              <textarea
                name="serviceDescription"
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
                rows={3}
                placeholder="Descreva o serviço, ocasião indicada e detalhes importantes..."
                className="w-full px-3 sm:px-4 py-2.5 text-sm sm:text-base border border-[#E8D5C4] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 resize-none text-[#2D1A1A] placeholder:text-[#5C3A3A]/35"
                required
              />
            </FormField>

            <FormField label="Preço">
              <input
                name="servicePrice"
                type="number"
                min={0}
                step="0.01"
                value={formData.price}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    price: Number(e.target.value),
                  })
                }
                className="w-full px-3 sm:px-4 py-2.5 text-sm sm:text-base border border-[#E8D5C4] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 text-[#2D1A1A]"
                required
              />
            </FormField>

            <FormField label="Profissionais que fazem esse serviço">
              <div className="rounded-xl border border-[#E8D5C4] p-3 space-y-2 bg-[#FFFDFB]">
                {employees.length === 0 ? (
                  <p className="text-sm text-[#BE123C] font-semibold">
                    Cadastre ou marque usuários como funcionários antes de vincular serviços.
                  </p>
                ) : (
                  employees.map((employee) => {
                    const checked = (formData.employeeIds ?? []).includes(employee.id);

                    return (
                      <label key={employee.id} className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-[#F9F1F5] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(event) =>
                            setFormData((current) => {
                              const currentIds = current.employeeIds ?? [];
                              return {
                                ...current,
                                employeeIds: event.target.checked
                                  ? Array.from(new Set([...currentIds, employee.id]))
                                  : currentIds.filter((id) => id !== employee.id),
                              };
                            })
                          }
                          className="w-4 h-4 accent-[#9B4D6B]"
                        />
                        <div>
                          <p className="text-sm font-bold text-[#2D1A1A]">{employee.name}</p>
                          <p className="text-xs text-[#5C3A3A]/55">{employee.email}</p>
                        </div>
                      </label>
                    );
                  })
                )}
              </div>
            </FormField>

            <label className="flex items-center gap-3 p-3 border border-[#E8D5C4] rounded-xl cursor-pointer hover:bg-[#F9F1F5]">
              <input
                name="serviceActive"
                type="checkbox"
                checked={Boolean(formData.active)}
                onChange={(e) =>
                  setFormData({ ...formData, active: e.target.checked })
                }
                className="w-4 h-4 accent-[#9B4D6B]"
              />

              <div>
                <span className="text-sm font-semibold text-[#2D1A1A]">
                  Serviço ativo
                </span>

                <p className="text-xs text-[#5C3A3A]/55">
                  Serviços ativos aparecem para a cliente no agendamento.
                </p>
              </div>
            </label>
          </div>

          <div className="shrink-0 mt-6 flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={requestClose}
              disabled={savingService}
              className="w-full sm:flex-1 py-2.5 sm:py-3 border border-[#E8D5C4] rounded-xl hover:bg-[#F9F1F5] text-sm sm:text-base text-[#5C3A3A] font-semibold disabled:opacity-60"
            >
              Cancelar
            </button>

            <LoadingButton
              type="submit"
              loading={savingService}
              loadingLabel="Salvando serviço..."
              className="w-full rounded-xl bg-[#9B4D6B] py-2.5 text-sm font-semibold text-white hover:bg-[#7C3254] sm:flex-1 sm:py-3 sm:text-base"
            >
              {editingService ? 'Salvar alterações' : 'Criar serviço'}
            </LoadingButton>
          </div>
        </form>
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
  value: string | number;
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
            <div className="h-8 w-20 rounded-lg bg-white/70 animate-pulse mt-2" />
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
  variant?: 'default' | 'success' | 'warning';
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

interface InfoBoxProps {
  icon: ReactNode;
  label: string;
  value: string;
}

function InfoBox({ icon, label, value }: InfoBoxProps) {
  return (
    <div className="p-3 rounded-xl bg-[#FFFDFB] border border-[#E8D5C4]">
      <div className="flex items-center gap-1 text-xs text-[#5C3A3A]/55 mb-1">
        <span className="text-[#9B4D6B]/60">
          {icon}
        </span>
        {label}
      </div>

      <p className="font-bold text-[#2D1A1A]">
        {value}
      </p>
    </div>
  );
}

function ServicesSkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 6 }).map((_, index) => (
        <div
          key={index}
          className="bg-white rounded-2xl shadow-sm border border-[#E8D5C4] p-5"
        >
          <div className="flex flex-col lg:flex-row lg:items-center gap-4">
            <div className="flex-1">
              <div className="h-5 w-40 rounded bg-[#F9F1F5] animate-pulse mb-3" />
              <div className="h-3 w-full rounded bg-[#F9F1F5] animate-pulse mb-2" />
              <div className="h-3 w-4/5 rounded bg-[#F9F1F5] animate-pulse" />
            </div>

            <div className="grid grid-cols-2 gap-3 lg:w-64">
              <div className="h-16 rounded-xl bg-[#F9F1F5] animate-pulse" />
              <div className="h-16 rounded-xl bg-[#F9F1F5] animate-pulse" />
            </div>

            <div className="grid grid-cols-2 gap-2 lg:w-56">
              <div className="h-11 rounded-xl bg-[#F9F1F5] animate-pulse" />
              <div className="h-11 rounded-xl bg-[#F9F1F5] animate-pulse" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
