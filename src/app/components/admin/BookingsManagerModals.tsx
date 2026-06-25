import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  CheckCircle,
  ChevronRight,
  Clock,
  DollarSign,
  Edit,
  Mail,
  MailCheck,
  MailWarning,
  MessageCircle,
  Phone,
  RefreshCw,
  Search,
  Sparkles,
  UserCheck,
  UserRound,
  X,
  XCircle,
} from 'lucide-react';
import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { type AttendanceConfirmationStatus, type BookingRecord, type BookingStatus, type PaymentStatus, type ServiceRecord, type ClientRecord, type EmployeeRecord } from '../../../utils/api';
import { FormField } from './BookingsManagerParts';
import { AdminModalOverlay } from '../ui/AdminModalOverlay';

export interface NewBookingDraft {
  clientId: string;
  serviceId: string;
  employeeId: string;
  date: string;
  time: string;
  notes: string;
}

export interface ScheduleBookingDraft {
  date: string;
  time: string;
  endTime: string;
}

export interface BookingStatusBadge {
  label: string;
  className: string;
}

interface CreateBookingModalProps {
  open: boolean;
  loadingFormOptions: boolean;
  creatingBooking: boolean;
  loadingTimes: boolean;
  newBooking: NewBookingDraft;
  allClients: ClientRecord[];
  allServices: ServiceRecord[];
  allEmployees: EmployeeRecord[];
  isAdminUser: boolean;
  currentEmployeeId: string;
  availableTimes: string[];
  selectedNewBookingService: ServiceRecord | null;
  onNewBookingChange: Dispatch<SetStateAction<NewBookingDraft>>;
  onClose: () => void;
  onSubmit: () => void;
  formatCurrency: (value: number) => string;
  getTimeRangeFromStart: (time: string, durationMinutes: number) => string;
}

type CreateBookingStep = 'client' | 'service' | 'employee' | 'schedule' | 'confirm';

const normalizeCreateBookingSearch = (value: string) =>
  value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const formatCreateBookingDateLabel = (date: string) => {
  if (!date) return '';

  const parsedDate = new Date(`${date}T00:00:00`);

  if (Number.isNaN(parsedDate.getTime())) {
    return date;
  }

  return new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(parsedDate);
};

export function CreateBookingModal({
  open,
  loadingFormOptions,
  creatingBooking,
  loadingTimes,
  newBooking,
  allClients,
  allServices,
  allEmployees,
  isAdminUser,
  currentEmployeeId,
  availableTimes,
  selectedNewBookingService,
  onNewBookingChange,
  onClose,
  onSubmit,
  formatCurrency,
  getTimeRangeFromStart,
}: CreateBookingModalProps) {
  const [step, setStep] = useState<CreateBookingStep>('client');
  const [clientSearch, setClientSearch] = useState('');
  const [serviceSearch, setServiceSearch] = useState('');

  useEffect(() => {
    if (!open) return;

    setStep('client');
    setClientSearch('');
    setServiceSearch('');
  }, [open]);

  const selectedClient = allClients.find((client) => client.id === newBooking.clientId) ?? null;
  const selectedService = selectedNewBookingService;
  const selectedServiceEmployees = selectedService?.employees ?? [];
  const employeeOptions = selectedServiceEmployees.length > 0 ? selectedServiceEmployees : allEmployees;
  const fixedEmployee = !isAdminUser
    ? employeeOptions.find((employee) => employee.id === currentEmployeeId) ?? null
    : null;
  const selectedEmployee = isAdminUser
    ? employeeOptions.find((employee) => employee.id === newBooking.employeeId) ?? null
    : fixedEmployee;

  const clientQuery = normalizeCreateBookingSearch(clientSearch.trim());
  const serviceQuery = normalizeCreateBookingSearch(serviceSearch.trim());

  const filteredClients = clientQuery
    ? allClients.filter((client) =>
        normalizeCreateBookingSearch(`${client.name} ${client.phone} ${client.email ?? ''}`).includes(clientQuery),
      )
    : allClients;

  const filteredServices = serviceQuery
    ? allServices.filter((service) =>
        normalizeCreateBookingSearch(`${service.name} ${service.description ?? ''} ${service.duration} ${service.price}`).includes(serviceQuery),
      )
    : allServices;

  const steps = isAdminUser
    ? [
        { id: 'client', label: 'Cliente' },
        { id: 'service', label: 'Serviço' },
        { id: 'employee', label: 'Profissional' },
        { id: 'schedule', label: 'Horário' },
        { id: 'confirm', label: 'Confirmar' },
      ]
    : [
        { id: 'client', label: 'Cliente' },
        { id: 'service', label: 'Serviço' },
        { id: 'schedule', label: 'Horário' },
        { id: 'confirm', label: 'Confirmar' },
      ];

  const currentStepIndex = steps.findIndex((item) => item.id === step);

  const goBack = () => {
    const previousStep = steps[Math.max(currentStepIndex - 1, 0)]?.id as CreateBookingStep | undefined;

    if (previousStep) {
      setStep(previousStep);
    }
  };

  const selectClient = (clientId: string) => {
    onNewBookingChange((current) => ({
      ...current,
      clientId,
    }));
    setStep('service');
  };

  const selectService = (serviceId: string) => {
    onNewBookingChange((current) => ({
      ...current,
      serviceId,
      employeeId: isAdminUser ? '' : currentEmployeeId,
      date: current.date,
      time: '',
    }));
    setStep(isAdminUser ? 'employee' : 'schedule');
  };

  const selectEmployee = (employeeId: string) => {
    onNewBookingChange((current) => ({
      ...current,
      employeeId,
      time: '',
    }));
    setStep('schedule');
  };

  const selectTime = (time: string) => {
    onNewBookingChange((current) => ({
      ...current,
      time,
    }));
    setStep('confirm');
  };

  const canSubmit = Boolean(newBooking.clientId && newBooking.serviceId && (newBooking.employeeId || !isAdminUser) && newBooking.date && newBooking.time);

  const stepTitle = {
    client: 'Escolha o cliente',
    service: 'Escolha o serviço',
    employee: 'Escolha o profissional',
    schedule: 'Escolha o horário',
    confirm: 'Confirme o agendamento',
  }[step];

  const stepSubtitle = {
    client: 'Selecione a cliente que já está cadastrada no sistema.',
    service: 'Escolha qual serviço será agendado para essa cliente.',
    employee: 'Aparecem apenas profissionais vinculados ao serviço escolhido.',
    schedule: 'Escolha a data e depois selecione um horário disponível.',
    confirm: 'Confira os dados antes de criar o agendamento.',
  }[step];

  if (!open) return null;

  return (
    <AdminModalOverlay onClose={onClose} zIndex="z-[80]" labelledBy="create-booking-modal-title">
      {({ requestClose }) => (
        <div className="flex h-[86svh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#E8D5C4] bg-white shadow-2xl">
          <div className="shrink-0 border-b border-[#E8D5C4] px-5 py-4 sm:px-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 id="create-booking-modal-title" className="text-xl font-bold text-[#2D1A1A] sm:text-2xl">Novo Agendamento</h3>
                <p className="mt-1 text-sm text-[#5C3A3A]/60">
                  {isAdminUser
                    ? 'Cliente → serviço → profissional → horário → confirmação.'
                    : 'Cliente → serviço → seu horário disponível → confirmação.'}
                </p>
              </div>

              <button
                onClick={requestClose}
                className="rounded-lg p-2 text-[#5C3A3A] hover:bg-[#F9F1F5]"
                aria-label="Fechar"
                type="button"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-7">
            {loadingFormOptions && (
              <div className="mb-4 flex items-center gap-3 rounded-2xl border border-[#E8D5C4] bg-[#F9F1F5] p-4 text-[#9B4D6B]">
                <RefreshCw className="h-4 w-4 animate-spin" />
                <p className="text-sm font-semibold">Carregando clientes e serviços...</p>
              </div>
            )}

            <div className="mb-5 rounded-3xl bg-[#1A0D12] p-5 text-white shadow-sm">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#C9A84C]">Etapa {currentStepIndex + 1} de {steps.length}</p>
                  <h4 className="mt-2 text-2xl font-bold">{stepTitle}</h4>
                  <p className="mt-1 text-sm text-white/65">{stepSubtitle}</p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {steps.map((item, index) => {
                    const active = item.id === step;
                    const done = index < currentStepIndex;

                    return (
                      <span
                        key={item.id}
                        className={`rounded-full px-3 py-1.5 text-xs font-bold ${
                          active
                            ? 'bg-[#C9A84C] text-[#1A0D12]'
                            : done
                              ? 'bg-white/15 text-white'
                              : 'bg-white/8 text-white/45'
                        }`}
                      >
                        {item.label}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>

            {(selectedClient || selectedService || selectedEmployee) && (
              <div className="mb-5 flex flex-wrap gap-2 text-xs">
                {selectedClient && (
                  <button type="button" onClick={() => setStep('client')} className="rounded-full border border-[#E8D5C4] bg-[#FFFDFB] px-3 py-1.5 font-semibold text-[#5C3A3A] hover:bg-[#F9F1F5]">
                    Cliente: {selectedClient.name}
                  </button>
                )}
                {selectedService && (
                  <button type="button" onClick={() => setStep('service')} className="rounded-full border border-[#E8D5C4] bg-[#FFFDFB] px-3 py-1.5 font-semibold text-[#5C3A3A] hover:bg-[#F9F1F5]">
                    Serviço: {selectedService.name}
                  </button>
                )}
                {selectedEmployee && (
                  <button type="button" onClick={() => isAdminUser && setStep('employee')} className="rounded-full border border-[#E8D5C4] bg-[#FFFDFB] px-3 py-1.5 font-semibold text-[#5C3A3A] hover:bg-[#F9F1F5]">
                    Profissional: {selectedEmployee.name}
                  </button>
                )}
              </div>
            )}

            {step === 'client' && (
              <div>
                <SearchInput value={clientSearch} onChange={setClientSearch} placeholder="Procurar cliente por nome, telefone ou e-mail..." />

                {!loadingFormOptions && allClients.length === 0 ? (
                  <EmptyStepMessage title="Nenhum cliente cadastrado" description="Cadastre um cliente antes de criar um agendamento pelo painel." />
                ) : (
                  <div className="mt-4 divide-y divide-[#E8D5C4] rounded-3xl border border-[#E8D5C4] bg-white">
                    {filteredClients.map((client) => (
                      <button
                        key={client.id}
                        type="button"
                        onClick={() => selectClient(client.id)}
                        className="flex w-full items-center gap-4 px-4 py-4 text-left transition hover:bg-[#F9F1F5]"
                      >
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#F9F1F5] font-bold text-[#9B4D6B]">
                          {client.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-[#2D1A1A]">{client.name}</p>
                          <p className="mt-1 text-sm text-[#5C3A3A]/60">{client.phone} {client.email ? `• ${client.email}` : ''}</p>
                        </div>
                        <ChevronRight className="h-5 w-5 shrink-0 text-[#5C3A3A]/45" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {step === 'service' && (
              <div>
                <SearchInput value={serviceSearch} onChange={setServiceSearch} placeholder="Procurar serviço..." />

                {!loadingFormOptions && allServices.length === 0 ? (
                  <EmptyStepMessage title="Nenhum serviço ativo" description="Cadastre um serviço ativo antes de criar o agendamento." />
                ) : (
                  <div className="mt-4 divide-y divide-[#E8D5C4] rounded-3xl border border-[#E8D5C4] bg-white">
                    {filteredServices.map((service) => (
                      <button
                        key={service.id}
                        type="button"
                        onClick={() => selectService(service.id)}
                        className="flex w-full items-center gap-4 px-4 py-4 text-left transition hover:bg-[#F9F1F5]"
                      >
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#F9F1F5] font-bold text-[#9B4D6B]">
                          {service.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-[#2D1A1A]">{service.name}</p>
                          <p className="mt-1 text-sm text-[#5C3A3A]/60">
                            {service.duration} min • {formatCurrency(service.price)}
                          </p>
                          {service.description && (
                            <p className="mt-1 line-clamp-2 text-sm text-[#5C3A3A]/50">{service.description}</p>
                          )}
                        </div>
                        <ChevronRight className="h-5 w-5 shrink-0 text-[#5C3A3A]/45" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {step === 'employee' && (
              <div>
                {employeeOptions.length === 0 ? (
                  <EmptyStepMessage title="Nenhum profissional vinculado" description="Esse serviço ainda não tem profissional vinculado. Vá em Serviços e atribua um funcionário." />
                ) : (
                  <div className="divide-y divide-[#E8D5C4] rounded-3xl border border-[#E8D5C4] bg-white">
                    {employeeOptions.map((employee) => (
                      <button
                        key={employee.id}
                        type="button"
                        onClick={() => selectEmployee(employee.id)}
                        className="flex w-full items-center gap-4 px-4 py-4 text-left transition hover:bg-[#F9F1F5]"
                      >
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#F9F1F5] text-[#9B4D6B]">
                          <UserRound className="h-5 w-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-[#2D1A1A]">{employee.name}</p>
                          <p className="mt-1 text-sm text-[#5C3A3A]/60">{employee.email}</p>
                        </div>
                        <ChevronRight className="h-5 w-5 shrink-0 text-[#5C3A3A]/45" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {step === 'schedule' && (
              <div className="space-y-5">
                <div className="rounded-3xl border border-[#E8D5C4] bg-[#FFFDFB] p-4">
                  <label className="block text-sm font-bold text-[#2D1A1A]">Data do atendimento</label>
                  <input
                    name="newBookingDate"
                    type="date"
                    value={newBooking.date}
                    onChange={(event) =>
                      onNewBookingChange((current) => ({
                        ...current,
                        date: event.target.value,
                        time: '',
                      }))
                    }
                    className="mt-2 w-full rounded-xl border border-[#E8D5C4] px-4 py-3 text-sm text-[#2D1A1A] focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 sm:max-w-xs"
                  />
                  {newBooking.date && (
                    <p className="mt-2 text-sm font-semibold capitalize text-[#5C3A3A]/65">{formatCreateBookingDateLabel(newBooking.date)}</p>
                  )}
                </div>

                <div>
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <div>
                      <h5 className="font-bold text-[#2D1A1A]">Horários disponíveis</h5>
                      <p className="text-sm text-[#5C3A3A]/60">
                        {selectedService && selectedEmployee
                          ? `${selectedService.name} com ${selectedEmployee.name}`
                          : 'Escolha serviço e profissional para ver horários.'}
                      </p>
                    </div>
                    {loadingTimes && <RefreshCw className="h-4 w-4 animate-spin text-[#9B4D6B]" />}
                  </div>

                  {!newBooking.date ? (
                    <EmptyStepMessage title="Escolha uma data" description="Depois de escolher a data, os horários disponíveis aparecem aqui." compact />
                  ) : loadingTimes ? (
                    <div className="rounded-3xl border border-[#E8D5C4] bg-white p-6 text-center text-sm font-semibold text-[#9B4D6B]">Carregando horários...</div>
                  ) : availableTimes.length === 0 ? (
                    <EmptyStepMessage title="Nenhum horário disponível" description="Tente outra data ou revise a agenda desse profissional." compact />
                  ) : (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {availableTimes.map((time) => (
                        <button
                          key={time}
                          type="button"
                          onClick={() => selectTime(time)}
                          className="rounded-2xl border border-[#E8D5C4] bg-white px-4 py-4 text-center transition hover:border-[#9B4D6B]/45 hover:bg-[#F9F1F5]"
                        >
                          <Clock className="mx-auto mb-1 h-4 w-4 text-[#9B4D6B]/55" />
                          <p className="font-extrabold text-[#2D1A1A]">{time}</p>
                          {selectedService && (
                            <p className="mt-1 text-xs text-[#5C3A3A]/55">até {getTimeRangeFromStart(time, selectedService.duration).split(' às ')[1]}</p>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {step === 'confirm' && (
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_0.8fr]">
                <div className="rounded-3xl border border-[#E8D5C4] bg-white p-5">
                  <h5 className="text-lg font-bold text-[#2D1A1A]">Resumo do agendamento</h5>

                  <div className="mt-4 space-y-3 text-sm">
                    <SummaryRow label="Cliente" value={selectedClient?.name ?? '-'} />
                    <SummaryRow label="Serviço" value={selectedService?.name ?? '-'} />
                    <SummaryRow label="Profissional" value={selectedEmployee?.name ?? '-'} />
                    <SummaryRow label="Data" value={newBooking.date ? formatCreateBookingDateLabel(newBooking.date) : '-'} />
                    <SummaryRow
                      label="Horário"
                      value={selectedService && newBooking.time ? getTimeRangeFromStart(newBooking.time, selectedService.duration) : '-'}
                    />
                    <SummaryRow label="Valor" value={selectedService ? formatCurrency(selectedService.price) : '-'} highlight />
                  </div>
                </div>

                <div className="rounded-3xl border border-[#E8D5C4] bg-[#FFFDFB] p-5">
                  <FormField label="Observações">
                    <textarea
                      name="newBookingNotes"
                      value={newBooking.notes}
                      onChange={(event) =>
                        onNewBookingChange((current) => ({
                          ...current,
                          notes: event.target.value,
                        }))
                      }
                      rows={7}
                      placeholder="Observações internas do agendamento"
                      className="w-full resize-none rounded-xl border border-[#E8D5C4] px-4 py-3 text-sm text-[#2D1A1A] placeholder:text-[#5C3A3A]/35 focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30"
                    />
                  </FormField>
                </div>
              </div>
            )}
          </div>

          <div className="shrink-0 border-t border-[#E8D5C4] bg-[#FFFDFB] px-5 py-4 sm:px-7">
            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={currentStepIndex === 0 ? requestClose : goBack}
                disabled={creatingBooking}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#E8D5C4] py-3 text-sm font-semibold text-[#5C3A3A] hover:bg-[#F9F1F5] disabled:opacity-60 sm:flex-1"
              >
                {currentStepIndex > 0 && <ArrowLeft className="h-4 w-4" />}
                {currentStepIndex === 0 ? 'Cancelar' : 'Voltar'}
              </button>

              {step === 'confirm' ? (
                <button
                  type="button"
                  onClick={onSubmit}
                  disabled={creatingBooking || loadingFormOptions || !canSubmit}
                  className="w-full rounded-xl bg-[#9B4D6B] py-3 text-sm font-semibold text-white hover:bg-[#7C3254] disabled:bg-[#9B4D6B]/45 sm:flex-1"
                >
                  {creatingBooking ? 'Criando...' : 'Confirmar agendamento'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled
                  className="hidden w-full rounded-xl bg-[#9B4D6B]/25 py-3 text-sm font-semibold text-white sm:block sm:flex-1"
                >
                  Escolha uma opção para continuar
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </AdminModalOverlay>
  );
}

function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  return (
    <div className="relative">
      <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C3A3A]/45" />
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="w-full rounded-2xl border border-[#E8D5C4] bg-white py-3 pl-11 pr-4 text-sm text-[#2D1A1A] placeholder:text-[#5C3A3A]/35 focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/25"
      />
    </div>
  );
}

function EmptyStepMessage({ title, description, compact = false }: { title: string; description: string; compact?: boolean }) {
  return (
    <div className={`rounded-3xl border border-[#E8D5C4] bg-[#FFFDFB] text-center ${compact ? 'p-5' : 'mt-4 p-8'}`}>
      <p className="font-bold text-[#2D1A1A]">{title}</p>
      <p className="mt-1 text-sm text-[#5C3A3A]/60">{description}</p>
    </div>
  );
}

function SummaryRow({ label, value, highlight = false }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-2xl border border-[#E8D5C4] bg-[#FFFDFB] px-4 py-3">
      <span className="text-[#5C3A3A]/60">{label}</span>
      <strong className={`text-right ${highlight ? 'text-lg text-[#15803D]' : 'text-[#2D1A1A]'}`}>{value}</strong>
    </div>
  );
}

interface CompleteBookingModalProps {
  booking: BookingRecord | null;
  discountValue: string;
  onDiscountChange: (value: string) => void;
  onClose: () => void;
  onSubmit: () => void;
  formatCurrency: (value: number) => string;
}

export function CompleteBookingModal({
  booking,
  discountValue,
  onDiscountChange,
  onClose,
  onSubmit,
  formatCurrency,
}: CompleteBookingModalProps) {
  if (!booking) return null;

  return (
    <AdminModalOverlay onClose={onClose} zIndex="z-[80]" labelledBy="complete-booking-modal-title">
      {({ requestClose }) => (
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-5 sm:p-6 border border-[#E8D5C4]">
        <div className="flex items-center justify-between mb-4">
          <h3 id="complete-booking-modal-title" className="text-lg font-bold text-[#2D1A1A]">
            Concluir agendamento
          </h3>

          <button
            type="button"
            onClick={requestClose}
            className="p-2 hover:bg-[#F9F1F5] rounded-lg text-[#5C3A3A]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-2 text-sm mb-4 text-[#5C3A3A]">
          <p>
            Cliente: <strong className="text-[#2D1A1A]">{booking.clientName}</strong>
          </p>

          <p>
            Serviço: <strong className="text-[#2D1A1A]">{booking.serviceName}</strong>
          </p>

          <p>
            Valor: <strong className="text-[#2D1A1A]">{formatCurrency(booking.paymentAmount)}</strong>
          </p>
        </div>

        <FormField label="Desconto">
          <input
            name="bookingDiscountValue"
            type="number"
            min={0}
            max={booking.paymentAmount}
            value={discountValue}
            onChange={(e) => onDiscountChange(e.target.value)}
            className="w-full px-3 py-2.5 border border-[#E8D5C4] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 text-[#2D1A1A]"
          />

          <p className="text-xs text-[#5C3A3A]/55 mt-1">
            Se não houve desconto, deixe 0.
          </p>
        </FormField>

        <div className="bg-[#F0FDF4] border border-[#BBF7D0] rounded-xl p-3 mb-5 mt-4">
          <p className="text-sm text-[#15803D]">
            Total recebido:
            <strong className="ml-1">
              {formatCurrency(Math.max(booking.paymentAmount - Number(discountValue || 0), 0))}
            </strong>
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={requestClose}
            className="w-full py-2.5 border border-[#E8D5C4] rounded-xl hover:bg-[#F9F1F5] text-sm font-semibold text-[#5C3A3A]"
          >
            Cancelar
          </button>

          <button
            type="button"
            onClick={onSubmit}
            className="w-full py-2.5 bg-[#15803D] text-white rounded-xl hover:bg-[#166534] text-sm font-semibold"
          >
            Confirmar conclusão
          </button>
        </div>
      </div>
      )}
    </AdminModalOverlay>
  );
}

interface ResolveBookingModalProps {
  booking: BookingRecord | null;
  resolveStatus: 'cancelled' | 'no_show';
  onResolveStatusChange: (value: 'cancelled' | 'no_show') => void;
  isFutureBooking: boolean;
  onClose: () => void;
  onSubmit: () => void;
  formatBookingDate: (date: string) => string;
  getBookingTimeRange: (booking: BookingRecord) => string;
}

export function ResolveBookingModal({
  booking,
  resolveStatus,
  onResolveStatusChange,
  isFutureBooking,
  onClose,
  onSubmit,
  formatBookingDate,
  getBookingTimeRange,
}: ResolveBookingModalProps) {
  if (!booking) return null;

  return (
    <AdminModalOverlay onClose={onClose} zIndex="z-[80]" labelledBy="resolve-booking-modal-title">
      {({ requestClose }) => (
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-5 sm:p-6 border border-[#E8D5C4]">
        <div className="flex items-center justify-between mb-4">
          <h3 id="resolve-booking-modal-title" className="text-lg font-bold text-[#2D1A1A]">
            Resolver agendamento
          </h3>

          <button
            type="button"
            onClick={requestClose}
            className="p-2 hover:bg-[#F9F1F5] rounded-lg text-[#5C3A3A]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-2 text-sm mb-4 text-[#5C3A3A]">
          <p>
            Cliente: <strong className="text-[#2D1A1A]">{booking.clientName}</strong>
          </p>

          <p>
            Serviço: <strong className="text-[#2D1A1A]">{booking.serviceName}</strong>
          </p>

          <p>
            Horário:{' '}
            <strong className="text-[#2D1A1A]">
              {formatBookingDate(booking.date)} • {getBookingTimeRange(booking)}
            </strong>
          </p>
        </div>

        {isFutureBooking ? (
          <div className="bg-[#FFF8E6] border border-[#EFD991] rounded-xl p-3 mb-4 text-sm text-[#8A6517]">
            Como o horário ainda não chegou, essa ação será registrada como cancelamento.
          </div>
        ) : (
          <div className="bg-[#FFF1F2] border border-[#FECACA] rounded-xl p-3 mb-4 text-sm text-[#BE123C]">
            O horário já chegou ou passou. Escolha se foi cancelamento ou se a cliente não compareceu.
          </div>
        )}

        <div className="space-y-2 mb-5">
          <label className="flex items-center gap-2 p-3 border border-[#E8D5C4] rounded-xl cursor-pointer hover:bg-[#F9F1F5] text-[#2D1A1A]">
            <input
              name="bookingResolveStatus"
              type="radio"
              checked={resolveStatus === 'cancelled'}
              onChange={() => onResolveStatusChange('cancelled')}
            />
            <span className="text-sm font-medium">Cancelado</span>
          </label>

          {!isFutureBooking && (
            <label className="flex items-center gap-2 p-3 border border-[#E8D5C4] rounded-xl cursor-pointer hover:bg-[#F9F1F5] text-[#2D1A1A]">
              <input
                name="bookingResolveStatus"
                type="radio"
                checked={resolveStatus === 'no_show'}
                onChange={() => onResolveStatusChange('no_show')}
              />
              <span className="text-sm font-medium">Não compareceu</span>
            </label>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={requestClose}
            className="w-full py-2.5 border border-[#E8D5C4] rounded-xl hover:bg-[#F9F1F5] text-sm font-semibold text-[#5C3A3A]"
          >
            Voltar
          </button>

          <button
            type="button"
            onClick={onSubmit}
            className="w-full py-2.5 bg-[#BE123C] text-white rounded-xl hover:bg-[#9F1239] text-sm font-semibold"
          >
            Confirmar
          </button>
        </div>
      </div>
      )}
    </AdminModalOverlay>
  );
}

interface ScheduleBookingModalProps {
  booking: BookingRecord | null;
  scheduleForm: ScheduleBookingDraft;
  onScheduleFormChange: Dispatch<SetStateAction<ScheduleBookingDraft>>;
  updatingSchedule: boolean;
  onClose: () => void;
  onSubmit: () => void;
  formatBookingDate: (date: string) => string;
  getBookingTimeRange: (booking: BookingRecord) => string;
  timeToMinutesValue: (time: string) => number;
}

export function ScheduleBookingModal({
  booking,
  scheduleForm,
  onScheduleFormChange,
  updatingSchedule,
  onClose,
  onSubmit,
  formatBookingDate,
  getBookingTimeRange,
  timeToMinutesValue,
}: ScheduleBookingModalProps) {
  if (!booking) return null;

  return (
    <AdminModalOverlay onClose={onClose} zIndex="z-[80]" labelledBy="schedule-booking-modal-title">
      {({ requestClose }) => (
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-5 sm:p-6 border border-[#E8D5C4]">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 id="schedule-booking-modal-title" className="text-lg font-bold text-[#2D1A1A]">
              Ajustar horário
            </h3>

            <p className="text-sm text-[#5C3A3A]/60">
              Altere o início e o fim do atendimento.
            </p>
          </div>

          <button
            type="button"
            onClick={requestClose}
            disabled={updatingSchedule}
            className="p-2 hover:bg-[#F9F1F5] rounded-lg text-[#5C3A3A] disabled:opacity-60"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="rounded-2xl border border-[#E8D5C4] bg-[#FFFDFB] p-4 mb-4">
          <p className="text-sm text-[#5C3A3A]">
            Cliente: <strong className="text-[#2D1A1A]">{booking.clientName}</strong>
          </p>

          <p className="text-sm text-[#5C3A3A] mt-1">
            Serviço: <strong className="text-[#2D1A1A]">{booking.serviceName}</strong>
          </p>

          <p className="text-xs text-[#5C3A3A]/55 mt-2">
            Horário atual: {formatBookingDate(booking.date)} • {getBookingTimeRange(booking)}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Data">
            <input
              name="bookingScheduleDate"
              type="date"
              value={scheduleForm.date}
              onChange={(e) =>
                onScheduleFormChange((current) => ({ ...current, date: e.target.value }))
              }
              className="w-full px-3 py-2.5 border border-[#E8D5C4] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 text-[#2D1A1A]"
            />
          </FormField>

          <FormField label="Horário inicial">
            <input
              name="bookingScheduleStartTime"
              type="time"
              step={300}
              value={scheduleForm.time}
              onChange={(e) =>
                onScheduleFormChange((current) => ({ ...current, time: e.target.value }))
              }
              className="w-full px-3 py-2.5 border border-[#E8D5C4] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 text-[#2D1A1A]"
            />
          </FormField>

          <FormField label="Horário final">
            <input
              name="bookingScheduleEndTime"
              type="time"
              step={300}
              value={scheduleForm.endTime}
              onChange={(e) =>
                onScheduleFormChange((current) => ({ ...current, endTime: e.target.value }))
              }
              className="w-full px-3 py-2.5 border border-[#E8D5C4] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 text-[#2D1A1A]"
            />
          </FormField>

          <div className="rounded-xl border border-[#EFD991] bg-[#FFF8E6] p-3">
            <p className="text-xs font-bold text-[#8A6517]">
              Duração prevista
            </p>

            <p className="text-lg font-bold text-[#2D1A1A]">
              {Math.max(timeToMinutesValue(scheduleForm.endTime) - timeToMinutesValue(scheduleForm.time), 0)} min
            </p>

            <p className="text-[11px] text-[#8A6517]/80">
              Ajuste de 5 em 5 minutos.
            </p>
          </div>
        </div>

        <div className="mt-4 rounded-2xl border border-[#E8D5C4] bg-[#F9F1F5] p-3">
          <p className="text-xs text-[#5C3A3A]/70 leading-relaxed">
            O sistema só salva se esse novo intervalo estiver livre. Se bater com outro agendamento,
            primeiro ajuste o outro horário e tente novamente.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 mt-5">
          <button
            type="button"
            onClick={requestClose}
            disabled={updatingSchedule}
            className="w-full py-2.5 border border-[#E8D5C4] rounded-xl hover:bg-[#F9F1F5] text-sm font-semibold text-[#5C3A3A] disabled:opacity-60"
          >
            Cancelar
          </button>

          <button
            type="button"
            onClick={onSubmit}
            disabled={updatingSchedule}
            className="w-full py-2.5 bg-[#9B4D6B] text-white rounded-xl hover:bg-[#7C3254] text-sm font-semibold disabled:bg-[#9B4D6B]/45"
          >
            {updatingSchedule ? 'Salvando...' : 'Salvar horário'}
          </button>
        </div>
      </div>
      )}
    </AdminModalOverlay>
  );
}

interface BookingDetailsModalProps {
  booking: BookingRecord | null;
  statusLabels: Record<BookingStatus, string>;
  attendanceLabels: Record<AttendanceConfirmationStatus, string>;
  paymentLabels: Record<PaymentStatus, string>;
  onClose: () => void;
  onOpenAttendanceWhatsApp: (booking: BookingRecord) => void;
  onAttendanceChange: (booking: BookingRecord, status: AttendanceConfirmationStatus) => void;
  onRequestComplete: (booking: BookingRecord) => void;
  onRequestResolve: (booking: BookingRecord) => void;
  onRequestSchedule: (booking: BookingRecord) => void;
  getStatusBadge: (booking: BookingRecord) => BookingStatusBadge;
  getAttendanceBadge: (status: AttendanceConfirmationStatus) => string;
  getReminderLabel: (booking: BookingRecord) => string;
  formatDateTime: (value?: string) => string;
  formatBookingDate: (date: string) => string;
  getBookingTimeRange: (booking: BookingRecord) => string;
  getBookingDurationMinutes: (booking: BookingRecord) => number;
  formatCurrency: (value: number) => string;
}

const getBookingStartDateFromDetails = (booking: BookingRecord) => {
  return new Date(`${booking.date}T${booking.time}:00`);
};

const getHumanNextStep = (booking: BookingRecord) => {
  if (booking.status === 'completed') {
    return {
      title: 'Atendimento concluído',
      description: 'Esse agendamento já foi finalizado. Use os detalhes apenas para conferência.',
      tone: 'success' as const,
    };
  }

  if (booking.status === 'cancelled') {
    return {
      title: 'Agendamento cancelado',
      description: 'Esse atendimento foi encerrado como cancelado.',
      tone: 'neutral' as const,
    };
  }

  if (booking.status === 'no_show') {
    return {
      title: 'Cliente não compareceu',
      description: 'Esse atendimento foi encerrado porque a cliente não veio.',
      tone: 'danger' as const,
    };
  }

  if (getBookingStartDateFromDetails(booking) <= new Date()) {
    return {
      title: 'Finalizar ou resolver agora',
      description: 'O horário já chegou. Conclua o atendimento se ele aconteceu, ou resolva a pendência.',
      tone: 'danger' as const,
    };
  }

  if (booking.attendanceConfirmationStatus === 'confirmed') {
    return {
      title: 'Aguardar atendimento',
      description: 'A cliente confirmou presença. Agora é só acompanhar o horário.',
      tone: 'success' as const,
    };
  }

  if (booking.attendanceConfirmationStatus === 'no_response') {
    return {
      title: 'Tentar falar com a cliente',
      description: 'A cliente não respondeu. O caminho mais rápido é chamar no WhatsApp.',
      tone: 'warning' as const,
    };
  }

  return {
    title: 'Confirmar presença da cliente',
    description: 'Antes do atendimento, confirme se a cliente realmente vai comparecer.',
    tone: 'warning' as const,
  };
};

const getNextStepClasses = (tone: 'success' | 'warning' | 'danger' | 'neutral') => {
  if (tone === 'success') return 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]';
  if (tone === 'danger') return 'bg-[#FFF1F2] border-[#FECACA] text-[#BE123C]';
  if (tone === 'neutral') return 'bg-[#F3F4F6] border-[#E5E7EB] text-[#4B5563]';
  return 'bg-[#FFF8E6] border-[#EFD991] text-[#8A6517]';
};

export function BookingDetailsModal({
  booking,
  statusLabels,
  attendanceLabels,
  paymentLabels,
  onClose,
  onOpenAttendanceWhatsApp,
  onAttendanceChange,
  onRequestComplete,
  onRequestResolve,
  onRequestSchedule,
  getStatusBadge,
  getAttendanceBadge,
  getReminderLabel,
  formatDateTime,
  formatBookingDate,
  getBookingTimeRange,
  getBookingDurationMinutes,
  formatCurrency,
}: BookingDetailsModalProps) {
  if (!booking) return null;

  const statusBadge = getStatusBadge(booking);
  const nextStep = getHumanNextStep(booking);
  const isPending = booking.status === 'pending';
  const isPastOrNow = getBookingStartDateFromDetails(booking) <= new Date();
  const showAttendanceShortcut = isPending && booking.attendanceConfirmationStatus !== 'confirmed' && !isPastOrNow;

  return (
    <AdminModalOverlay onClose={onClose} zIndex="z-[80]" labelledBy="booking-details-modal-title">
      {({ requestClose }) => (
      <div className="bg-white rounded-[1.75rem] shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden border border-[#E8D5C4] flex flex-col">
        <div className="shrink-0 px-5 sm:px-6 py-4 border-b border-[#E8D5C4] bg-[#FFFDFB] flex items-start justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] font-bold text-[#C9A84C]">
              Agendamento
            </p>
            <h3 id="booking-details-modal-title" className="text-xl sm:text-2xl font-extrabold text-[#2D1A1A] mt-1">
              {booking.clientName}
            </h3>
            <p className="text-sm font-semibold text-[#5C3A3A]/70 mt-1">
              {booking.serviceName}
            </p>
          </div>

          <button
            type="button"
            onClick={requestClose}
            className="p-2 hover:bg-[#F9F1F5] rounded-xl text-[#5C3A3A]"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`px-3 py-1.5 rounded-full text-xs font-bold border ${statusBadge.className}`}>
              {statusBadge.label}
            </span>

            <span className={`px-3 py-1.5 rounded-full text-xs font-bold border ${getAttendanceBadge(booking.attendanceConfirmationStatus)}`}>
              {attendanceLabels[booking.attendanceConfirmationStatus]}
            </span>
          </div>

          <section className={`rounded-3xl border p-4 sm:p-5 ${getNextStepClasses(nextStep.tone)}`}>
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-white/70 flex items-center justify-center shrink-0">
                {nextStep.tone === 'success' ? (
                  <CheckCircle className="w-5 h-5" />
                ) : nextStep.tone === 'danger' ? (
                  <AlertTriangle className="w-5 h-5" />
                ) : (
                  <Sparkles className="w-5 h-5" />
                )}
              </div>

              <div>
                <p className="text-xs uppercase tracking-[0.16em] font-extrabold opacity-80">
                  O que fazer agora
                </p>
                <h4 className="text-lg font-extrabold text-[#2D1A1A] mt-1">
                  {nextStep.title}
                </h4>
                <p className="text-sm font-medium opacity-90 mt-1 leading-relaxed">
                  {nextStep.description}
                </p>
              </div>
            </div>
          </section>

          <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-2xl border border-[#E8D5C4] bg-[#FFFDFB] p-4">
              <div className="flex items-center gap-2 text-[#9B4D6B] mb-2">
                <CalendarDays className="w-4 h-4" />
                <p className="text-xs font-bold uppercase tracking-[0.12em]">Data</p>
              </div>
              <p className="text-lg font-extrabold text-[#2D1A1A]">
                {formatBookingDate(booking.date)}
              </p>
            </div>

            <div className="rounded-2xl border border-[#E8D5C4] bg-[#FFFDFB] p-4">
              <div className="flex items-center gap-2 text-[#9B4D6B] mb-2">
                <Clock className="w-4 h-4" />
                <p className="text-xs font-bold uppercase tracking-[0.12em]">Horário</p>
              </div>
              <p className="text-base font-extrabold text-[#2D1A1A]">
                {getBookingTimeRange(booking)}
              </p>
              <p className="text-xs text-[#5C3A3A]/60 mt-1">
                {getBookingDurationMinutes(booking)} min
              </p>
            </div>

            <div className="rounded-2xl border border-[#BBF7D0] bg-[#F0FDF4] p-4">
              <div className="flex items-center gap-2 text-[#15803D] mb-2">
                <DollarSign className="w-4 h-4" />
                <p className="text-xs font-bold uppercase tracking-[0.12em]">Total</p>
              </div>
              <p className="text-lg font-extrabold text-[#15803D]">
                {formatCurrency(booking.finalAmount)}
              </p>
              <p className="text-xs text-[#15803D]/75 mt-1">
                {paymentLabels[booking.paymentStatus]}
              </p>
            </div>
          </section>

          <section className="rounded-3xl border border-[#E8D5C4] bg-white p-4 sm:p-5">
            <h4 className="text-sm font-extrabold text-[#2D1A1A] mb-4">
              Situação do atendimento
            </h4>

            <div className="space-y-3">
              <div className="flex items-start justify-between gap-4 border-b border-[#F0E2D7] pb-3">
                <div>
                  <p className="text-xs text-[#5C3A3A]/55">Status</p>
                  <p className="font-bold text-[#2D1A1A]">{statusLabels[booking.status]}</p>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-bold border ${statusBadge.className}`}>
                  {statusBadge.label}
                </span>
              </div>

              <div className="flex items-start justify-between gap-4 border-b border-[#F0E2D7] pb-3">
                <div>
                  <p className="text-xs text-[#5C3A3A]/55">Presença</p>
                  <p className="font-bold text-[#2D1A1A]">
                    {attendanceLabels[booking.attendanceConfirmationStatus]}
                  </p>
                </div>
                {booking.attendanceConfirmedAt && (
                  <p className="text-xs font-semibold text-[#15803D] text-right">
                    Confirmou em {formatDateTime(booking.attendanceConfirmedAt)}
                  </p>
                )}
              </div>

              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-[#5C3A3A]/55">Pagamento</p>
                  <p className="font-bold text-[#2D1A1A]">
                    {paymentLabels[booking.paymentStatus]}
                  </p>
                </div>
                <div className="text-right text-sm">
                  <p className="font-bold text-[#2D1A1A]">
                    Valor: {formatCurrency(booking.paymentAmount)}
                  </p>
                  {booking.discountAmount > 0 && (
                    <p className="font-semibold text-[#C2410C]">
                      Desconto: {formatCurrency(booking.discountAmount)}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </section>

          <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-2xl border border-[#E8D5C4] bg-[#FFFDFB] p-4">
              <div className="flex items-center gap-2 text-[#9B4D6B] mb-2">
                <Phone className="w-4 h-4" />
                <p className="text-xs font-bold uppercase tracking-[0.12em]">Telefone</p>
              </div>
              <p className="font-bold text-[#2D1A1A] break-words">{booking.clientPhone}</p>
            </div>

            {booking.clientEmail && (
              <div className="rounded-2xl border border-[#E8D5C4] bg-[#FFFDFB] p-4">
                <div className="flex items-center gap-2 text-[#9B4D6B] mb-2">
                  <Mail className="w-4 h-4" />
                  <p className="text-xs font-bold uppercase tracking-[0.12em]">E-mail</p>
                </div>
                <p className="font-bold text-[#2D1A1A] break-words">{booking.clientEmail}</p>
              </div>
            )}
          </section>

          <section
            className={`rounded-2xl border p-4 ${
              booking.reminderEmailSentAt
                ? 'bg-[#F0FDF4] border-[#BBF7D0]'
                : 'bg-[#FFF8E6] border-[#EFD991]'
            }`}
          >
            <div className="flex items-start gap-3">
              {booking.reminderEmailSentAt ? (
                <MailCheck className="w-5 h-5 text-[#15803D] shrink-0 mt-0.5" />
              ) : (
                <MailWarning className="w-5 h-5 text-[#8A6517] shrink-0 mt-0.5" />
              )}

              <div>
                <p
                  className={`text-xs font-extrabold uppercase tracking-[0.12em] ${
                    booking.reminderEmailSentAt ? 'text-[#15803D]' : 'text-[#8A6517]'
                  }`}
                >
                  Lembrete por e-mail
                </p>
                <p className="font-bold text-[#2D1A1A] mt-1">
                  {getReminderLabel(booking)}
                </p>
              </div>
            </div>
          </section>

          {(booking.attendanceConfirmationSentAt || booking.notes) && (
            <section className="rounded-3xl border border-[#E8D5C4] bg-[#FFFDFB] p-4 sm:p-5 space-y-3">
              <h4 className="text-sm font-extrabold text-[#2D1A1A]">
                Informações extras
              </h4>

              {booking.attendanceConfirmationSentAt && (
                <div>
                  <p className="text-xs text-[#5C3A3A]/55">Mensagem de confirmação enviada</p>
                  <p className="font-bold text-[#2D1A1A]">
                    {formatDateTime(booking.attendanceConfirmationSentAt)}
                  </p>
                </div>
              )}

              {booking.notes && (
                <div>
                  <p className="text-xs text-[#5C3A3A]/55">Observações</p>
                  <p className="font-medium whitespace-pre-wrap text-[#2D1A1A]">{booking.notes}</p>
                </div>
              )}
            </section>
          )}

          {isPending && (
            <section className="rounded-3xl border border-[#E8D5C4] bg-[#FFFDFB] p-4 sm:p-5">
              <h4 className="text-sm font-extrabold text-[#2D1A1A] mb-2">
                Ações do agendamento
              </h4>
              <p className="text-xs text-[#5C3A3A]/60 mb-4">
                O botão maior é a ação mais indicada para esse momento.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {isPastOrNow ? (
                  <button
                    type="button"
                    onClick={() => onRequestComplete(booking)}
                    className="sm:col-span-2 py-3 px-4 rounded-2xl bg-[#15803D] text-white hover:bg-[#166534] text-sm font-bold flex items-center justify-center gap-2"
                  >
                    <CheckCircle className="w-4 h-4" />
                    Concluir atendimento
                  </button>
                ) : showAttendanceShortcut ? (
                  <button
                    type="button"
                    onClick={() => onOpenAttendanceWhatsApp(booking)}
                    className="sm:col-span-2 py-3 px-4 rounded-2xl bg-[#9B4D6B] text-white hover:bg-[#7C3254] text-sm font-bold flex items-center justify-center gap-2"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Enviar lembrete (WhatsApp)
                  </button>
                ) : null}

                <button
                  type="button"
                  onClick={() => onOpenAttendanceWhatsApp(booking)}
                  className="py-2.5 px-3 rounded-2xl bg-[#F0FDF4] text-[#15803D] hover:bg-[#DCFCE7] text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp
                </button>

                <button
                  type="button"
                  onClick={() => onRequestSchedule(booking)}
                  className="py-2.5 px-3 rounded-2xl bg-[#FFF8E6] text-[#8A6517] hover:bg-[#FFEFBD] text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Edit className="w-4 h-4" />
                  Reagendar
                </button>

                <button
                  type="button"
                  onClick={() => onRequestResolve(booking)}
                  className="py-2.5 px-3 rounded-2xl bg-[#FFF1F2] text-[#BE123C] hover:bg-[#FFE4E6] text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <XCircle className="w-4 h-4" />
                  Resolver pendência
                </button>
              </div>
            </section>
          )}
        </div>

        <div className="shrink-0 border-t border-[#E8D5C4] bg-white px-5 sm:px-6 py-4">
          <button
            type="button"
            onClick={requestClose}
            className="w-full py-3 bg-[#2D1A1A] text-white rounded-2xl hover:bg-[#1A0D12] text-sm font-bold"
          >
            Fechar detalhes
          </button>
        </div>
      </div>
      )}
    </AdminModalOverlay>
  );
}
