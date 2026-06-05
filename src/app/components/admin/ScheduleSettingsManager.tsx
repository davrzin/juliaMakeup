import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { CalendarClock, CalendarX, CheckCircle2, Clock, Lock, RefreshCw, Save, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmActionDialog } from '../ui/ConfirmActionDialog';
import {
  auth,
  panelUsers,
  schedule,
  type EmployeeRecord,
  type ScheduleBlockInput,
  type ScheduleBlockRecord,
  type ScheduleDaySummaryRecord,
  type WorkingHourRecord,
  type WorkingHourUpdate,
} from '../../../utils/api';

const weekdayLabels = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
const slotIntervalOptions = [15, 30, 45, 60, 90, 120];

const getErrorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

const getTodayIso = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
};

const timeToMinutes = (value?: string | null) => {
  if (!value) return 0;

  const [hour, minute] = value.split(':').map(Number);

  if (Number.isNaN(hour) || Number.isNaN(minute)) {
    return 0;
  }

  return hour * 60 + minute;
};

const getCurrentMinutes = () => {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
};

const isPastAvailableSlot = (slot: ScheduleDaySummaryRecord['slots'][number], selectedDate: string) => {
  if (!slot.available) {
    return false;
  }

  const today = getTodayIso();

  if (selectedDate < today) {
    return true;
  }

  if (selectedDate > today) {
    return false;
  }

  return timeToMinutes(slot.time) <= getCurrentMinutes();
};

const formatDate = (value: string) => {
  const [year, month, day] = value.split('-');
  return year && month && day ? `${day}/${month}/${year}` : value;
};

const createDefaultBlockForm = (employeeId?: string): ScheduleBlockInput => ({
  employeeId,
  date: getTodayIso(),
  startTime: '09:00',
  endTime: '10:00',
  allDay: true,
  reason: '',
  active: true,
});

export function ScheduleSettingsManager() {
  const currentUser = auth.getUser();
  const isAdminUser = Boolean(currentUser?.isAdmin);
  const currentEmployeeId = currentUser?.isEmployee ? String(currentUser.id) : '';

  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState(currentEmployeeId);
  const [selectedDate, setSelectedDate] = useState(getTodayIso());
  const [workingHours, setWorkingHours] = useState<WorkingHourRecord[]>([]);
  const [blocks, setBlocks] = useState<ScheduleBlockRecord[]>([]);
  const [daySummary, setDaySummary] = useState<ScheduleDaySummaryRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [savingWorkingHours, setSavingWorkingHours] = useState(false);
  const [savingBlock, setSavingBlock] = useState(false);
  const [blockToDelete, setBlockToDelete] = useState<ScheduleBlockRecord | null>(null);
  const [loadError, setLoadError] = useState('');

  const [settingsForm, setSettingsForm] = useState({
    agendaOpen: true,
    closedMessage: '',
    maintenanceMode: false,
    maintenanceMessage: '',
    slotIntervalMinutes: 30,
  });

  const [blockForm, setBlockForm] = useState<ScheduleBlockInput>(createDefaultBlockForm());

  const targetEmployeeId = selectedEmployeeId || undefined;
  const sortedWorkingHours = useMemo(() => [...workingHours].sort((a, b) => a.weekday - b.weekday), [workingHours]);
  const activeBlocks = useMemo(() => blocks.filter((block) => block.active), [blocks]);
  const visibleDaySlots = useMemo(() => {
    if (!daySummary) return [];

    return daySummary.slots.filter((slot) => !isPastAvailableSlot(slot, selectedDate));
  }, [daySummary, selectedDate]);
  const hiddenPastAvailableCount = useMemo(() => {
    if (!daySummary) return 0;

    return daySummary.slots.filter((slot) => isPastAvailableSlot(slot, selectedDate)).length;
  }, [daySummary, selectedDate]);

  const bookedDaySlots = useMemo(() => visibleDaySlots.filter((slot) => !slot.available), [visibleDaySlots]);
  const freeDaySlots = useMemo(() => visibleDaySlots.filter((slot) => slot.available), [visibleDaySlots]);
  const shouldChooseEmployee = isAdminUser && !targetEmployeeId;

  useEffect(() => {
    void loadInitialData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (isAdminUser && !selectedEmployeeId && employees.length > 0) {
      setSelectedEmployeeId(String(employees[0].id));
    }
  }, [employees, isAdminUser, selectedEmployeeId]);

  useEffect(() => {
    void loadConfig({ silent: true, forceRefresh: true });
    void loadDaySummary({ silent: true, forceRefresh: true });
    setBlockForm(createDefaultBlockForm(targetEmployeeId));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedEmployeeId]);

  useEffect(() => {
    void loadDaySummary({ silent: true, forceRefresh: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate]);

  const loadInitialData = async () => {
    setLoading(true);
    setLoadError('');

    try {
      if (isAdminUser) {
        const data = await panelUsers.employees({ forceRefresh: true });
        setEmployees(data);

        if (!currentEmployeeId && data.length > 0) {
          setSelectedEmployeeId(String(data[0].id));
        }
      }

      await Promise.all([
        loadConfig({ silent: true, forceRefresh: true }),
        loadDaySummary({ silent: true, forceRefresh: true }),
      ]);
    } catch (error: unknown) {
      console.error('Erro ao carregar agenda:', error);
      setLoadError(getErrorMessage(error, 'Erro ao carregar agenda.'));
    } finally {
      setLoading(false);
    }
  };

  const loadConfig = async (options?: { silent?: boolean; forceRefresh?: boolean }) => {
    if (options?.silent) setRefreshing(true);

    try {
      const config = await schedule.admin.getConfig({
        forceRefresh: options?.forceRefresh,
        employeeId: targetEmployeeId,
      });

      setWorkingHours(config.workingHours);
      setBlocks(config.blocks);
      setSettingsForm({
        agendaOpen: config.settings.maintenanceMode ? false : config.settings.agendaOpen,
        closedMessage: config.settings.closedMessage,
        maintenanceMode: config.settings.maintenanceMode,
        maintenanceMessage: config.settings.maintenanceMessage,
        slotIntervalMinutes: config.settings.slotIntervalMinutes,
      });
    } catch (error: unknown) {
      console.error('Erro ao carregar configurações:', error);
      setLoadError(getErrorMessage(error, 'Erro ao carregar configurações da agenda.'));
    } finally {
      setRefreshing(false);
    }
  };

  const loadDaySummary = async (options?: { silent?: boolean; forceRefresh?: boolean }) => {
    try {
      const summary = await schedule.admin.getDaySummary(selectedDate, {
        forceRefresh: options?.forceRefresh,
        employeeId: targetEmployeeId,
      });
      setDaySummary(summary);
    } catch (error: unknown) {
      console.error('Erro ao carregar resumo do dia:', error);
      setDaySummary(null);
    }
  };

  const updateWorkingHour = (weekday: number, updates: Partial<WorkingHourRecord>) => {
    if (!isAdminUser) return;
    setWorkingHours((current) =>
      current.map((item) => (item.weekday === weekday ? { ...item, ...updates } : item)),
    );
  };

  const handleSaveSettings = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isAdminUser) return;

    setSavingSettings(true);
    try {
      await schedule.admin.updateSettings({
        agendaOpen: settingsForm.maintenanceMode ? false : settingsForm.agendaOpen,
        closedMessage: settingsForm.closedMessage,
        maintenanceMode: settingsForm.maintenanceMode,
        maintenanceMessage: settingsForm.maintenanceMessage,
        slotIntervalMinutes: settingsForm.slotIntervalMinutes,
      });
      toast.success('Configurações salvas.');
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, 'Erro ao salvar configurações.'));
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveWorkingHours = async () => {
    if (!isAdminUser) return;

    const payload: WorkingHourUpdate[] = sortedWorkingHours.map((item) => ({
      weekday: item.weekday,
      active: item.active,
      startTime: item.startTime || '09:00',
      endTime: item.endTime || '18:00',
    }));

    setSavingWorkingHours(true);
    try {
      const updated = await schedule.admin.updateWorkingHours(payload, targetEmployeeId);
      setWorkingHours(updated);
      toast.success('Horários salvos.');
      await loadDaySummary({ silent: true, forceRefresh: true });
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, 'Erro ao salvar horários.'));
    } finally {
      setSavingWorkingHours(false);
    }
  };

  const handleCreateBlock = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isAdminUser) return;

    setSavingBlock(true);
    try {
      const created = await schedule.admin.blocks.create({
        ...blockForm,
        employeeId: targetEmployeeId,
        startTime: blockForm.allDay ? undefined : blockForm.startTime,
        endTime: blockForm.allDay ? undefined : blockForm.endTime,
        reason: blockForm.reason?.trim() || undefined,
      });
      setBlocks((current) => [created, ...current]);
      setBlockForm(createDefaultBlockForm(targetEmployeeId));
      toast.success('Bloqueio criado.');
      await loadDaySummary({ silent: true, forceRefresh: true });
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, 'Erro ao criar bloqueio.'));
    } finally {
      setSavingBlock(false);
    }
  };

  const handleDeleteBlock = async () => {
    if (!blockToDelete || !isAdminUser) return;

    try {
      await schedule.admin.blocks.delete(blockToDelete.id);
      setBlocks((current) => current.filter((item) => item.id !== blockToDelete.id));
      setBlockToDelete(null);
      toast.success('Bloqueio removido.');
      await loadDaySummary({ silent: true, forceRefresh: true });
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, 'Erro ao remover bloqueio.'));
    }
  };

  const handleOpenBooking = (bookingId?: string) => {
    if (!bookingId) return;
    const params = new URLSearchParams({ bookingId, date: selectedDate });
    if (targetEmployeeId) params.set('employeeId', targetEmployeeId);
    window.history.pushState({}, '', `/admin/bookings?${params.toString()}`);
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  if (loading) {
    return <div className="rounded-2xl border border-[#E8D5C4] bg-white p-8 text-center text-[#5C3A3A]/70">Carregando agenda...</div>;
  }

  const isMaintenance = settingsForm.maintenanceMode;
  const isClosed = !settingsForm.agendaOpen && !settingsForm.maintenanceMode;

  return (
    <div className="w-full max-w-full overflow-hidden">
      <section className="admin-hero-panel mb-5 sm:mb-6">
        <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#E8D5C4] bg-white/70 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#9B4D6B]">
              Agenda por profissional
            </div>

            <h2 className="max-w-3xl text-2xl font-bold leading-tight text-[#2D1A1A] sm:text-3xl">
              Visualize um dia de trabalho sem poluição visual.
            </h2>

            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#5C3A3A]/70 sm:text-base">
              Escolha o profissional, veja o resumo do dia e altere disponibilidade apenas quando tiver permissão.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:min-w-[520px]">
            <div className="admin-quick-tile cursor-default justify-center">
              Agendados <span className="text-[#9B4D6B]">{bookedDaySlots.length}</span>
            </div>
            <div className="admin-quick-tile cursor-default justify-center">
              Livres <span className="text-[#15803D]">{freeDaySlots.length}</span>
            </div>
            <div className="admin-quick-tile cursor-default justify-center">
              Bloqueios <span className="text-[#A0761B]">{activeBlocks.length}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                void loadConfig({ silent: true, forceRefresh: true });
                void loadDaySummary({ silent: true, forceRefresh: true });
              }}
              disabled={refreshing}
              className="admin-quick-tile justify-center disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 text-[#9B4D6B] ${refreshing ? 'animate-spin' : ''}`} />
              Atualizar
            </button>
          </div>
        </div>
      </section>

      {loadError && <div className="mb-5 rounded-2xl border border-[#FECACA] bg-[#FFF1F2] p-4 text-[#BE123C] text-sm font-semibold">{loadError}</div>}

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className={`inline-flex w-fit items-center gap-2 rounded-full border px-3 py-2 text-sm font-bold ${isMaintenance ? 'bg-[#FFF1F2] text-[#BE123C] border-[#FECACA]' : isClosed ? 'bg-[#FFF8E6] text-[#8A6517] border-[#EFD991]' : 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]'}`}>
          {isMaintenance ? <Lock className="w-4 h-4" /> : isClosed ? <CalendarX className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
          {isMaintenance ? 'Manutenção ativa' : isClosed ? 'Agenda fechada' : 'Agenda aberta'}
        </div>

        {isAdminUser && (
          <div className="flex w-full flex-col gap-1 sm:w-auto sm:min-w-[280px]">
            <label className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#C9A84C]">Profissional</label>
            <select
              value={selectedEmployeeId}
              onChange={(event) => setSelectedEmployeeId(event.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#E8D5C4] bg-white text-sm font-semibold text-[#2D1A1A] focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30"
            >
              <option value="" disabled>Escolha um profissional</option>
              {employees.map((employee) => (
                <option key={employee.id} value={employee.id}>{employee.name}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,0.95fr)_minmax(380px,0.85fr)] gap-4">
        <div className="space-y-6">
          <section className="rounded-2xl border border-[#E8D5C4] bg-white p-4 shadow-sm">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <SectionHeader icon={<CalendarClock className="w-4 h-4" />} title="Resumo do dia" description="Resumo simples do profissional selecionado." />
              <input
                type="date"
                value={selectedDate}
                onChange={(event) => setSelectedDate(event.target.value)}
                className="w-full rounded-xl border border-[#E8D5C4] px-3 py-2 text-sm text-[#2D1A1A] focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 sm:w-48"
              />
            </div>

            {hiddenPastAvailableCount > 0 && (
              <p className="mt-3 rounded-xl bg-[#FFF8E6] px-3 py-2 text-xs font-semibold text-[#8A6517]">
                {hiddenPastAvailableCount} horário(s) livre(s) que já passaram foram ocultados.
              </p>
            )}

            {shouldChooseEmployee ? (
              <div className="mt-4">
                <EmptyMessage text="Escolha um profissional para ver a agenda do dia." />
              </div>
            ) : !daySummary || visibleDaySlots.length === 0 ? (
              <div className="mt-4">
                <EmptyMessage text="Nenhum horário disponível ou agendado para mostrar nesse dia." />
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                {bookedDaySlots.length > 0 && (
                  <div>
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#9B4D6B]">Agendados</p>
                      <span className="rounded-full bg-[#FFF8E6] px-2.5 py-1 text-[11px] font-bold text-[#8A6517]">{bookedDaySlots.length}</span>
                    </div>
                    <div className="space-y-2">
                      {bookedDaySlots.map((slot) => (
                        <div key={`${slot.time}-${slot.bookingId ?? 'booked'}`} className="flex flex-col gap-2 rounded-xl border border-[#EFD991] bg-[#FFF8E6] px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="shrink-0 rounded-xl bg-white px-3 py-2 text-center">
                              <p className="text-sm font-extrabold text-[#2D1A1A]">{slot.time}</p>
                              <p className="text-[10px] font-semibold text-[#5C3A3A]/55">até {slot.endTime}</p>
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold text-[#2D1A1A]">{slot.clientName ?? 'Cliente'}</p>
                              <p className="truncate text-xs text-[#5C3A3A]/65">{slot.serviceName ?? 'Serviço agendado'}</p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleOpenBooking(slot.bookingId)}
                            className="rounded-lg bg-[#9B4D6B] px-3 py-2 text-xs font-bold text-white hover:bg-[#7C3254]"
                          >
                            Ver detalhes
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#15803D]">Horários livres</p>
                    <span className="rounded-full bg-[#F0FDF4] px-2.5 py-1 text-[11px] font-bold text-[#15803D]">{freeDaySlots.length}</span>
                  </div>

                  {freeDaySlots.length === 0 ? (
                    <EmptyMessage text="Nenhum horário livre restante para esse dia." />
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {freeDaySlots.map((slot) => (
                        <div key={`${slot.time}-free`} className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2">
                          <p className="text-sm font-extrabold leading-tight text-[#2D1A1A]">{slot.time}</p>
                          <p className="text-[10px] font-semibold text-[#15803D]/75">até {slot.endTime}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>

          {isAdminUser && (
            <form onSubmit={handleSaveSettings} className="rounded-2xl border border-[#E8D5C4] bg-white p-4 shadow-sm">
              <SectionHeader icon={<Save className="w-5 h-5" />} title="Funcionamento geral" description="Configuração global do agendamento público." />
              <div className="mt-4 space-y-4">
                <label className="flex items-center gap-3 rounded-xl border border-[#E8D5C4] p-3 cursor-pointer">
                  <input type="checkbox" checked={settingsForm.maintenanceMode} onChange={(e) => setSettingsForm((c) => ({ ...c, maintenanceMode: e.target.checked, agendaOpen: e.target.checked ? false : c.agendaOpen }))} className="w-4 h-4 accent-[#9B4D6B]" />
                  <span className="font-semibold text-[#2D1A1A]">Modo manutenção</span>
                </label>
                <label className="flex items-center gap-3 rounded-xl border border-[#E8D5C4] p-3 cursor-pointer">
                  <input type="checkbox" checked={!settingsForm.agendaOpen && !settingsForm.maintenanceMode} onChange={(e) => setSettingsForm((c) => ({ ...c, maintenanceMode: false, agendaOpen: !e.target.checked }))} className="w-4 h-4 accent-[#9B4D6B]" />
                  <span className="font-semibold text-[#2D1A1A]">Agenda fechada temporariamente</span>
                </label>
                <label className="block">
                  <span className="block text-sm font-bold text-[#2D1A1A] mb-2">Intervalo de horários</span>
                  <select value={settingsForm.slotIntervalMinutes} onChange={(e) => setSettingsForm((c) => ({ ...c, slotIntervalMinutes: Number(e.target.value) }))} className="w-full px-4 py-2.5 rounded-xl border border-[#E8D5C4] bg-white">
                    {slotIntervalOptions.map((minutes) => <option key={minutes} value={minutes}>{minutes} minutos</option>)}
                  </select>
                </label>
                <button type="submit" disabled={savingSettings} className="w-full rounded-xl bg-[#9B4D6B] px-4 py-3 font-bold text-white disabled:opacity-60">{savingSettings ? 'Salvando...' : 'Salvar funcionamento'}</button>
              </div>
            </form>
          )}
        </div>

        <div className="space-y-6">
          <section className="rounded-2xl border border-[#E8D5C4] bg-white p-4 shadow-sm">
            <SectionHeader icon={<Clock className="w-5 h-5" />} title="Horários da semana" description={isAdminUser ? 'Ajuste a disponibilidade do profissional selecionado.' : 'Você pode visualizar seus horários, mas não alterar.'} />
            <div className="mt-3 space-y-2">
              {sortedWorkingHours.map((item) => (
                <div key={item.id} className="grid grid-cols-1 md:grid-cols-[1.1fr_0.75fr_0.75fr_auto] gap-2 rounded-xl border border-[#E8D5C4] p-2.5 items-center">
                  <label className="flex items-center gap-3 font-bold text-[#2D1A1A]">
                    <input type="checkbox" disabled={!isAdminUser} checked={item.active} onChange={(e) => updateWorkingHour(item.weekday, { active: e.target.checked })} className="w-4 h-4 accent-[#9B4D6B]" />
                    {weekdayLabels[item.weekday] ?? item.weekday}
                  </label>
                  <input type="time" disabled={!isAdminUser || !item.active} value={item.startTime ?? ''} onChange={(e) => updateWorkingHour(item.weekday, { startTime: e.target.value })} className="px-3 py-1.5 text-sm rounded-xl border border-[#E8D5C4] disabled:bg-[#F9F1F5]" />
                  <input type="time" disabled={!isAdminUser || !item.active} value={item.endTime ?? ''} onChange={(e) => updateWorkingHour(item.weekday, { endTime: e.target.value })} className="px-3 py-1.5 text-sm rounded-xl border border-[#E8D5C4] disabled:bg-[#F9F1F5]" />
                  <span className={`text-xs font-bold ${item.active ? 'text-[#15803D]' : 'text-[#BE123C]'}`}>{item.active ? 'Ativo' : 'Fechado'}</span>
                </div>
              ))}
            </div>
            {isAdminUser && <button type="button" onClick={handleSaveWorkingHours} disabled={savingWorkingHours} className="mt-3 w-full rounded-xl bg-[#9B4D6B] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">{savingWorkingHours ? 'Salvando...' : 'Salvar horários'}</button>}
          </section>

          {isAdminUser && (
            <form onSubmit={handleCreateBlock} className="rounded-2xl border border-[#E8D5C4] bg-white p-4 shadow-sm">
              <SectionHeader icon={<CalendarX className="w-5 h-5" />} title="Bloquear data ou horário" description="Bloqueios valem para o profissional selecionado." />
              <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
                <input type="date" value={blockForm.date} onChange={(e) => setBlockForm((c) => ({ ...c, date: e.target.value }))} className="px-4 py-2.5 rounded-xl border border-[#E8D5C4]" />
                <label className="flex items-center gap-3 rounded-xl border border-[#E8D5C4] px-4 py-2.5">
                  <input type="checkbox" checked={blockForm.allDay} onChange={(e) => setBlockForm((c) => ({ ...c, allDay: e.target.checked }))} className="w-4 h-4 accent-[#9B4D6B]" /> Dia inteiro
                </label>
                {!blockForm.allDay && (
                  <>
                    <input type="time" value={blockForm.startTime ?? ''} onChange={(e) => setBlockForm((c) => ({ ...c, startTime: e.target.value }))} className="px-4 py-2.5 rounded-xl border border-[#E8D5C4]" />
                    <input type="time" value={blockForm.endTime ?? ''} onChange={(e) => setBlockForm((c) => ({ ...c, endTime: e.target.value }))} className="px-4 py-2.5 rounded-xl border border-[#E8D5C4]" />
                  </>
                )}
                <input value={blockForm.reason ?? ''} onChange={(e) => setBlockForm((c) => ({ ...c, reason: e.target.value }))} placeholder="Motivo do bloqueio" className="md:col-span-2 px-4 py-2.5 rounded-xl border border-[#E8D5C4]" />
              </div>
              <button type="submit" disabled={savingBlock} className="mt-3 w-full rounded-xl bg-[#9B4D6B] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">{savingBlock ? 'Criando...' : 'Criar bloqueio'}</button>
            </form>
          )}

          <section className="rounded-2xl border border-[#E8D5C4] bg-white p-4 shadow-sm">
            <SectionHeader icon={<CalendarX className="w-5 h-5" />} title="Bloqueios ativos" description="Folgas e horários indisponíveis." />
            <div className="mt-3 space-y-2">
              {activeBlocks.length === 0 ? <EmptyMessage text="Nenhum bloqueio ativo." /> : activeBlocks.map((block) => (
                <div key={block.id} className="flex items-center justify-between gap-3 rounded-xl border border-[#E8D5C4] p-3">
                  <div>
                    <p className="font-bold text-[#2D1A1A]">{formatDate(block.date)}</p>
                    <p className="text-xs text-[#5C3A3A]/60">{block.allDay ? 'Dia inteiro' : `${block.startTime} às ${block.endTime}`} {block.reason ? `• ${block.reason}` : ''}</p>
                  </div>
                  {isAdminUser && <button type="button" onClick={() => setBlockToDelete(block)} className="rounded-xl bg-[#FFF1F2] p-2 text-[#BE123C] hover:bg-[#FFE4E6]"><Trash2 className="w-4 h-4" /></button>}
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      <ConfirmActionDialog
        open={Boolean(blockToDelete)}
        title="Remover bloqueio?"
        description={<span>O bloqueio de <strong>{blockToDelete ? formatDate(blockToDelete.date) : ''}</strong> será removido.</span>}
        confirmLabel="Remover"
        cancelLabel="Voltar"
        tone="danger"
        onClose={() => setBlockToDelete(null)}
        onConfirm={handleDeleteBlock}
      />
    </div>
  );
}

function SectionHeader({ icon, title, description }: { icon: ReactNode; title: string; description: string }) {
  return (
    <div className="flex items-start gap-3">
      <div className="w-9 h-9 rounded-xl bg-[#F9F1F5] text-[#9B4D6B] flex items-center justify-center shrink-0">{icon}</div>
      <div>
        <h2 className="text-base font-bold text-[#2D1A1A]">{title}</h2>
        <p className="text-xs text-[#5C3A3A]/60">{description}</p>
      </div>
    </div>
  );
}

function EmptyMessage({ text }: { text: string }) {
  return <div className="rounded-xl border border-dashed border-[#E8D5C4] bg-[#FFFDFB] p-4 text-center text-sm font-semibold text-[#5C3A3A]/60">{text}</div>;
}
