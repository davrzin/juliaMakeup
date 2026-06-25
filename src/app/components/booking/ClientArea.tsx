import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  BadgeCheck,
  CalendarDays,
  Check,
  CheckCircle,
  ChevronRight,
  Clock,
  CreditCard,
  Info,
  ListChecks,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Save,
  Search,
  Star,
  User,
  X,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { addDays, format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  bookings,
  clients,
  content,
  services,
  type BookingRecord,
  type ClientRecord,
  type EmployeeRecord,
  type ServiceRecord,
} from '../../../utils/api';
import { publicRealtime } from '../../../utils/realtime';

interface ClientAreaProps {
  client: ClientRecord;
  preSelectedServiceId?: string;
  onClientUpdated: (client: ClientRecord) => void;
}

type ClientTab = 'schedule' | 'appointments' | 'profile' | 'confirmation';
type BookingStep = 'services' | 'employee' | 'datetime' | 'checkout';
type ScreenDirection = 'forward' | 'back' | 'fade';

interface SuggestedDay {
  date: string;
  times: string[];
}

const WHATSAPP_NUMBER = '5583988308259';
const SUGGESTED_DAYS_COUNT = 14;

const getErrorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
};

const formatBookingDate = (date: string) => {
  return format(new Date(`${date}T00:00:00`), 'dd/MM/yyyy', { locale: ptBR });
};

const formatLongDate = (date: string) => {
  return format(new Date(`${date}T00:00:00`), "EEEE, dd 'de' MMMM 'de' yyyy", {
    locale: ptBR,
  });
};

const formatProfileDate = (date?: string) => {
  if (!date) return '';

  const [year, month, day] = date.split('-');

  if (!year || !month || !day) return date;

  return `${day}/${month}/${year}`;
};

const timeToMinutes = (time: string) => {
  const [hour, minute] = time.split(':').map(Number);

  if (Number.isNaN(hour) || Number.isNaN(minute)) {
    return 0;
  }

  return hour * 60 + minute;
};

const minutesToTime = (minutes: number) => {
  const normalizedMinutes = Math.max(minutes, 0);
  const hour = Math.floor(normalizedMinutes / 60);
  const minute = normalizedMinutes % 60;

  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
};

const getDefaultEndTime = (startTime: string, duration: number) => {
  return minutesToTime(timeToMinutes(startTime) + duration);
};

const getBookingEndTime = (booking: BookingRecord) => {
  return booking.endTime || getDefaultEndTime(booking.time, booking.serviceDuration);
};

const getBookingTimeRange = (booking: BookingRecord) => {
  return `${booking.time} às ${getBookingEndTime(booking)}`;
};

const statusLabels: Record<string, string> = {
  pending: 'Pendente',
  completed: 'Concluído',
  cancelled: 'Cancelado',
  no_show: 'Não compareceu',
};

const paymentLabels: Record<string, string> = {
  pending: 'Pagar no dia',
  paid: 'Pago',
  refunded: 'Reembolsado',
};

const attendanceLabels: Record<string, string> = {
  pending: 'Aguardando confirmação',
  confirmed: 'Confirmou presença',
  no_response: 'Não respondeu',
};

const getServiceInitials = (name: string) => {
  const words = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) return 'JM';

  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }

  return `${words[0][0]}${words[1][0]}`.toUpperCase();
};

const buildNextDates = () => {
  return Array.from({ length: SUGGESTED_DAYS_COUNT }).map((_, index) => {
    return format(addDays(new Date(), index), 'yyyy-MM-dd');
  });
};

export function ClientArea({ client, preSelectedServiceId, onClientUpdated }: ClientAreaProps) {
  const [activeTab, setActiveTab] = useState<ClientTab>('schedule');
  const [bookingStep, setBookingStep] = useState<BookingStep>('services');
  const [screenDirection, setScreenDirection] = useState<ScreenDirection>('fade');
  const [clientData, setClientData] = useState<ClientRecord>(client);
  const [servicesList, setServicesList] = useState<ServiceRecord[]>([]);
  const [appointments, setAppointments] = useState<BookingRecord[]>([]);
  const [selectedService, setSelectedService] = useState<ServiceRecord | null>(null);
  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeRecord | null>(null);
  const [selectedDateKey, setSelectedDateKey] = useState('');
  const [selectedTime, setSelectedTime] = useState('');
  const [notes, setNotes] = useState('');
  const [showNotes, setShowNotes] = useState(false);
  const [recentlyCreatedBooking, setRecentlyCreatedBooking] = useState<BookingRecord | null>(null);

  const [suggestedDays, setSuggestedDays] = useState<SuggestedDay[]>([]);
  const [specificDate, setSpecificDate] = useState('');
  const [specificTimes, setSpecificTimes] = useState<string[]>([]);
  const [serviceSearch, setServiceSearch] = useState('');

  const [loadingServices, setLoadingServices] = useState(true);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [loadingSpecificTimes, setLoadingSpecificTimes] = useState(false);
  const [loadingAppointments, setLoadingAppointments] = useState(true);
  const [creatingBooking, setCreatingBooking] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [showPhoneChangeForm, setShowPhoneChangeForm] = useState(false);
  const [pendingPhoneValue, setPendingPhoneValue] = useState('');
  const [submittingPhoneChange, setSubmittingPhoneChange] = useState(false);
  const [reviewBooking, setReviewBooking] = useState<BookingRecord | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [bookingToCancel, setBookingToCancel] = useState<BookingRecord | null>(null);
  const [cancelingBooking, setCancelingBooking] = useState(false);

  const [profileForm, setProfileForm] = useState({
    name: client.name || '',
    email: client.email || '',
    birthDate: client.birthDate || '',
    cpf: client.cpf || '',
    street: client.street || '',
    notes: client.notes || '',
  });

  useEffect(() => {
    loadServices();
    loadAppointments();
  }, []);

  useEffect(() => {
    publicRealtime.connect();

    const unsubscribe = publicRealtime.subscribe((event) => {
      if (
        [
          'booking_created',
          'booking_updated',
          'booking_cancelled',
          'schedule_updated',
          'service_updated',
          'client_updated',
        ].includes(event.type)
      ) {
        const payload = event.payload as { clientId?: string | number } | undefined;

        if (event.type === 'client_updated' && String(payload?.clientId) === String(clientData.id)) {
          clients.get(clientData.id, { forceRefresh: true })
            .then((updatedClient) => {
              setClientData(updatedClient);
              onClientUpdated(updatedClient);
            })
            .catch((error: unknown) => {
              console.error('Erro ao atualizar dados da cliente:', error);
            });
        }

        loadServices({ silent: true });
        loadAppointments({ silent: true });

        if (selectedService && selectedEmployee) {
          loadSuggestedAvailability(selectedService, selectedEmployee, { silent: true });

          if (specificDate) {
            loadSpecificDateTimes(selectedService, selectedEmployee, specificDate, { silent: true });
          }
        }
      }
    });

    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedService, selectedEmployee, specificDate]);

  useEffect(() => {
    if (!selectedService || !selectedEmployee) return;

    loadSuggestedAvailability(selectedService, selectedEmployee);

    if (specificDate) {
      loadSpecificDateTimes(selectedService, selectedEmployee, specificDate);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedService?.id, selectedEmployee?.id]);

  const selectedEndTime = selectedService && selectedTime
    ? getDefaultEndTime(selectedTime, selectedService.duration)
    : '';
  const selectedTimeRange = selectedTime && selectedEndTime
    ? `${selectedTime} às ${selectedEndTime}`
    : '';

  const activeScreenKey = `${activeTab}-${activeTab === 'schedule' ? bookingStep : 'main'}`;

  const filteredServices = useMemo(() => {
    const searchValue = serviceSearch.trim().toLowerCase();

    if (!searchValue) return servicesList;

    return servicesList.filter((service) => {
      return `${service.name} ${service.description}`.toLowerCase().includes(searchValue);
    });
  }, [servicesList, serviceSearch]);

  const loadServices = async (options?: { silent?: boolean }) => {
    const silent = options?.silent ?? false;

    if (!silent) {
      setLoadingServices(true);
    }

    try {
      const data = await services.list();
      const activeServices = data.filter((service) => service.active);

      setServicesList(activeServices);

      if (preSelectedServiceId && !selectedService) {
        const service = activeServices.find((item) => item.id === String(preSelectedServiceId));

        if (service) {
          setSelectedService(service);
          setBookingStep('employee');
        }
      }
    } catch (error: unknown) {
      console.error('Erro ao carregar serviços:', error);
      setServicesList([]);
    } finally {
      setLoadingServices(false);
    }
  };

  const loadAppointments = async (options?: { silent?: boolean }) => {
    const silent = options?.silent ?? false;

    if (!silent) {
      setLoadingAppointments(true);
    }

    try {
      const data = await bookings.getClientBookings(clientData.id, { forceRefresh: true });
      setAppointments(data);
    } catch (error: unknown) {
      console.error('Erro ao carregar agendamentos:', error);
      setAppointments([]);
    } finally {
      setLoadingAppointments(false);
    }
  };

  const loadSuggestedAvailability = async (
    service: ServiceRecord,
    employee: EmployeeRecord,
    options?: { silent?: boolean },
  ) => {
    const silent = options?.silent ?? false;

    if (!silent) {
      setLoadingSuggestions(true);
    }


    try {
      const dates = buildNextDates();
      const responses = await Promise.all(
        dates.map(async (date) => {
          try {
            const response = await bookings.getAvailable(date, service.id, employee.id);
            return {
              date,
              times: response.availableTimes ?? [],
            };
          } catch {
            return {
              date,
              times: [],
            };
          }
        }),
      );

      setSuggestedDays(responses.filter((item) => item.times.length > 0));
    } catch (error: unknown) {
      console.error('Erro ao carregar horários sugeridos:', error);
      setSuggestedDays([]);
    } finally {
      setLoadingSuggestions(false);
    }
  };

  const loadSpecificDateTimes = async (
    service: ServiceRecord,
    employee: EmployeeRecord,
    date: string,
    options?: { silent?: boolean },
  ) => {
    const silent = options?.silent ?? false;

    if (!silent) {
      setLoadingSpecificTimes(true);
    }


    try {
      const response = await bookings.getAvailable(date, service.id, employee.id);
      setSpecificTimes(response.availableTimes ?? []);
    } catch (error: unknown) {
      console.error('Erro ao carregar horários da data:', error);
      setSpecificTimes([]);
    } finally {
      setLoadingSpecificTimes(false);
    }
  };

  const resetScheduleForm = () => {
    setScreenDirection('back');
    setSelectedService(null);
    setSelectedEmployee(null);
    setSelectedDateKey('');
    setSelectedTime('');
    setSpecificDate('');
    setSpecificTimes([]);
    setSuggestedDays([]);
    setNotes('');
    setShowNotes(false);
    setBookingStep('services');
  };

  const selectService = (service: ServiceRecord) => {
    setScreenDirection('forward');
    setSelectedService(service);
    setSelectedEmployee(null);
    setSelectedDateKey('');
    setSelectedTime('');
    setSpecificDate('');
    setSpecificTimes([]);
    setBookingStep('employee');
  };

  const selectEmployee = (employee: EmployeeRecord) => {
    setScreenDirection('forward');
    setSelectedEmployee(employee);
    setSelectedDateKey('');
    setSelectedTime('');
    setSpecificDate('');
    setSpecificTimes([]);
    setSuggestedDays([]);
    setBookingStep('datetime');
  };

  const selectDateTime = (date: string, time: string) => {
    setScreenDirection('forward');
    setSelectedDateKey(date);
    setSelectedTime(time);
    setBookingStep('checkout');
  };

  const openWhatsAppConfirmation = (booking: BookingRecord) => {
    const message = `Olá! Acabei de fazer um agendamento pelo site.

Nome: ${clientData.name}
Telefone informado: ${clientData.phone}
E-mail: ${clientData.email}

Serviço: ${booking.serviceName}
Profissional: ${booking.employeeName ?? selectedEmployee?.name ?? 'JuMakeup'}
Data: ${formatBookingDate(booking.date)}
Horário: ${getBookingTimeRange(booking)}

Gostaria de confirmar meu atendimento.`;

    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`, '_blank');
  };

  const openWhatsApp = (booking?: BookingRecord) => {
    const message = booking
      ? `Olá! Gostaria de falar sobre meu agendamento.

Nome: ${clientData.name}
Serviço: ${booking.serviceName}
Profissional: ${booking.employeeName ?? selectedEmployee?.name ?? 'JuMakeup'}
Data: ${formatBookingDate(booking.date)}
Horário: ${getBookingTimeRange(booking)}`
      : `Olá! Gostaria de falar sobre meu agendamento.

Nome: ${clientData.name}
Telefone informado: ${clientData.phone}
E-mail: ${clientData.email}`;

    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`, '_blank');
  };

  const handlePhoneChangeRequest = async () => {
    const normalizedPhone = pendingPhoneValue.replace(/\D/g, '');

    if (normalizedPhone.length < 10) {
      toast.error('Informe um telefone válido.');
      return;
    }

    if (normalizedPhone === clientData.phone) {
      toast.error('O novo telefone é igual ao telefone atual.');
      return;
    }

    setSubmittingPhoneChange(true);

    try {
      const updatedClient = await clients.requestPhoneChange(clientData.id, normalizedPhone);

      setClientData(updatedClient);
      onClientUpdated(updatedClient);
      setPendingPhoneValue('');
      setShowPhoneChangeForm(false);

      toast.success('Solicitação enviada. A JuMakeup vai analisar a alteração do telefone.');
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, 'Erro ao solicitar alteração do telefone'));
    } finally {
      setSubmittingPhoneChange(false);
    }
  };


  const openReviewModal = (booking: BookingRecord) => {
    setReviewBooking(booking);
    setReviewRating(5);
    setReviewComment('');
  };

  const handleSubmitReview = async () => {
    if (!reviewBooking) return;

    if (!reviewComment.trim()) {
      toast.error('Escreva um comentário para enviar sua avaliação.');
      return;
    }

    setSubmittingReview(true);

    try {
      await content.testimonials.submitClient({
        clientId: clientData.id,
        bookingId: reviewBooking.id,
        rating: reviewRating,
        comment: reviewComment.trim(),
      });

      await loadAppointments({ silent: true });
      setReviewBooking(null);
      setReviewComment('');
      setReviewRating(5);
      toast.success('Avaliação enviada com sucesso. Obrigado pelo feedback!');
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, 'Erro ao enviar avaliação'));
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleCreateBooking = async () => {
    if (!selectedService || !selectedEmployee || !selectedDateKey || !selectedTime) {
      toast.error('Selecione serviço, profissional, data e horário.');
      return;
    }

    setCreatingBooking(true);

    try {
      const created = await bookings.create({
        clientId: clientData.id,
        clientName: clientData.name,
        clientPhone: clientData.phone,
        serviceId: selectedService.id,
        employeeId: selectedEmployee.id,
        date: selectedDateKey,
        time: selectedTime,
        notes,
      });

      const updatedAppointments = await bookings.getClientBookings(clientData.id, { forceRefresh: true });
      setAppointments(updatedAppointments);

      const createdBooking = updatedAppointments.find((booking) => {
        return String(booking.id) === String((created as BookingRecord).id);
      });

      const fallbackBooking: BookingRecord = {
        id: 'novo',
        clientId: clientData.id,
        clientName: clientData.name,
        clientPhone: clientData.phone,
        clientEmail: clientData.email,
        serviceId: selectedService.id,
        serviceName: selectedService.name,
        employeeId: selectedEmployee.id,
        employeeName: selectedEmployee.name,
        serviceDuration: selectedService.duration,
        date: selectedDateKey,
        time: selectedTime,
        endTime: selectedEndTime,
        notes: notes || undefined,
        status: 'pending',
        paymentStatus: 'pending',
        paymentAmount: selectedService.price,
        discountAmount: 0,
        finalAmount: selectedService.price,
        attendanceConfirmationStatus: 'pending',
        isOverdue: false,
        needsAction: false,
        attendanceConfirmationDue: false,
        testimonialSubmitted: false,
      };

      setRecentlyCreatedBooking(createdBooking ?? fallbackBooking);
      resetScheduleForm();
      setScreenDirection('forward');
      setActiveTab('confirmation');
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, 'Erro ao criar agendamento'));

      if (selectedService && selectedEmployee) {
        loadSuggestedAvailability(selectedService, selectedEmployee, { silent: true });

        if (specificDate) {
          loadSpecificDateTimes(selectedService, selectedEmployee, specificDate, { silent: true });
        }
      }
    } finally {
      setCreatingBooking(false);
    }
  };

  const handleCancelBooking = (booking: BookingRecord) => {
    setBookingToCancel(booking);
  };

  const confirmCancelBooking = async () => {
    if (!bookingToCancel) return;

    setCancelingBooking(true);

    try {
      await bookings.cancelClientBooking(clientData.id, bookingToCancel.id);
      await loadAppointments();
      toast.success('Agendamento cancelado com sucesso. Se ainda não avisou pelo WhatsApp, recomendamos avisar também.');
      setBookingToCancel(null);
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, 'Erro ao cancelar agendamento'));
    } finally {
      setCancelingBooking(false);
    }
  };

  const handleProfileSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!profileForm.name.trim()) {
      toast.error('O nome é obrigatório.');
      return;
    }

    setSavingProfile(true);

    try {
      const updatedClient = await clients.update(clientData.id, {
        name: profileForm.name.trim(),
        email: clientData.email,
        birthDate: profileForm.birthDate || undefined,
        cpf: profileForm.cpf.trim() || undefined,
        street: profileForm.street.trim() || undefined,
        notes: profileForm.notes.trim() || undefined,
      });

      setClientData(updatedClient);
      onClientUpdated(updatedClient);
      toast.success('Perfil atualizado com sucesso.');
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, 'Erro ao salvar perfil'));
    } finally {
      setSavingProfile(false);
    }
  };

  const canCancel = (booking: BookingRecord) => {
    return booking.status === 'pending';
  };

  const getStatusBadgeClass = (status: string) => {
    if (status === 'completed') {
      return 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]';
    }

    if (status === 'cancelled') {
      return 'bg-[#F3F4F6] text-[#4B5563] border-[#E5E7EB]';
    }

    if (status === 'no_show') {
      return 'bg-[#FFF1F2] text-[#BE123C] border-[#FECACA]';
    }

    return 'bg-[#F9F1F5] text-[#9B4D6B] border-[#E8D5C4]';
  };

  const getAttendanceBadgeClass = (status: string) => {
    if (status === 'confirmed') {
      return 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]';
    }

    if (status === 'no_response') {
      return 'bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]';
    }

    return 'bg-[#FFF8E6] text-[#8A6517] border-[#EFD991]';
  };

  return (
    <div className="relative h-full min-h-0 w-full bg-white flex flex-col">
      <ClientAreaAnimations />
      <div className="flex-1 min-h-0 overflow-y-auto pr-1">
        <ScreenTransition screenKey={activeScreenKey} direction={screenDirection}>
        {activeTab === 'schedule' && (
        <div>
          {bookingStep === 'services' && (
            <div>
              <AppHeader title="Agendamento" subtitle="Escolha uma opção" />

              <div className="px-4 pb-4">
                <div className="mb-5 rounded-xl border border-[#E5E5E5] bg-white px-4 py-3 flex items-center gap-3">
                  <Search className="w-5 h-5 text-[#8A8A8A]" />

                  <input
                    name="serviceSearch"
                    value={serviceSearch}
                    onChange={(event) => setServiceSearch(event.target.value)}
                    placeholder="Procurar..."
                    className="w-full bg-transparent text-base text-[#1F1F1F] placeholder:text-[#9CA3AF] outline-none"
                  />
                </div>

                {loadingServices ? (
                  <LoadingText text="Carregando serviços..." />
                ) : filteredServices.length === 0 ? (
                  <EmptyBox text="Nenhum serviço disponível para agendamento no momento." />
                ) : (
                  <div className="divide-y divide-[#E5E5E5]">
                    {filteredServices.map((service) => (
                      <button
                        key={service.id}
                        type="button"
                        onClick={() => selectService(service)}
                        className="w-full py-4 flex items-center gap-4 text-left hover:bg-[#FAFAFA] transition-colors"
                      >
                        <div className="w-14 h-14 rounded-full bg-[#F4E7EF] text-[#9B4D6B] flex items-center justify-center text-lg font-bold shrink-0">
                          {getServiceInitials(service.name)}
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="text-base font-semibold text-[#1F1F1F] leading-snug">
                            {service.name}
                          </p>

                          <p className="text-sm text-[#8A8A8A] mt-0.5">
                            {service.duration} min
                          </p>

                          <p className="text-sm text-[#8A8A8A] mt-0.5">
                            {formatCurrency(service.price)}
                          </p>

                          {service.description && (
                            <p className="text-sm text-[#A0A0A0] mt-1 line-clamp-2">
                              {service.description}
                            </p>
                          )}
                        </div>

                        <ChevronRight className="w-6 h-6 text-[#111111] shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {bookingStep === 'employee' && selectedService && (
            <div>
              <AppHeader
                title="Escolher profissional"
                subtitle={selectedService.name}
                showBack
                onBack={() => {
                  setScreenDirection('back');
                  setBookingStep('services');
                  setSelectedService(null);
                  setSelectedEmployee(null);
                }}
              />

              <div className="px-4 pb-5">
                {(selectedService.employees ?? []).length === 0 ? (
                  <EmptyBox text="Esse serviço ainda não tem profissional disponível para agendamento." />
                ) : (
                  <div className="divide-y divide-[#E5E5E5] rounded-xl border border-[#E5E5E5] bg-white overflow-hidden">
                    {(selectedService.employees ?? []).map((employee) => (
                      <button
                        key={employee.id}
                        type="button"
                        onClick={() => selectEmployee(employee)}
                        className="w-full py-4 px-3 flex items-center gap-4 text-left hover:bg-[#FAFAFA] transition-colors"
                      >
                        <div className="w-14 h-14 rounded-full bg-[#F4E7EF] text-[#9B4D6B] flex items-center justify-center text-lg font-bold shrink-0">
                          {employee.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-base font-semibold text-[#1F1F1F] leading-snug">{employee.name}</p>
                          <p className="text-sm text-[#8A8A8A] mt-0.5">Profissional disponível para esse serviço</p>
                        </div>
                        <ChevronRight className="w-6 h-6 text-[#111111] shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {bookingStep === 'datetime' && selectedService && selectedEmployee && (
            <div>
              <AppHeader
                title="Escolher Data"
                subtitle={`${selectedService.name} • ${selectedEmployee.name}`}
                showBack
                onBack={() => {
                  setScreenDirection('back');
                  setBookingStep('employee');
                  setSelectedDateKey('');
                  setSelectedTime('');
                  setSuggestedDays([]);
                }}
              />

              <div className="px-4 pb-5">
                <label className="block border border-[#D9D9D9] rounded-lg px-4 py-3 mb-5 bg-white">
                  <span className="block text-xs text-[#8A8A8A] mb-1">
                    Data
                  </span>

                  <div className="flex items-center justify-between gap-3">
                    <input
                      name="specificDate"
                      type="date"
                      value={specificDate}
                      min={format(new Date(), 'yyyy-MM-dd')}
                      onChange={(event) => {
                        const date = event.target.value;
                        setSpecificDate(date);
                        setSelectedDateKey('');
                        setSelectedTime('');

                        if (date) {
                          loadSpecificDateTimes(selectedService, selectedEmployee, date);
                        } else {
                          setSpecificTimes([]);
                        }
                      }}
                      className="w-full text-[#2F80C8] bg-transparent outline-none"
                    />

                    <CalendarDays className="w-5 h-5 text-[#8A8A8A] shrink-0" />
                  </div>
                </label>


                {specificDate ? (
                  <div className="mb-6">
                    <div className="mb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <h4 className="text-center sm:text-left text-lg font-bold text-[#1F1F1F]">
                        Horários disponíveis
                      </h4>

                      <button
                        type="button"
                        onClick={() => {
                          setSpecificDate('');
                          setSpecificTimes([]);
                          setSelectedDateKey('');
                          setSelectedTime('');
                        }}
                        className="text-sm font-semibold text-[#9B4D6B] hover:text-[#7C3254]"
                      >
                        Limpar data e voltar às sugestões
                      </button>
                    </div>

                    <ScheduleDayGroup
                      date={specificDate}
                      times={specificTimes}
                      loading={loadingSpecificTimes}
                      service={selectedService}
                      onSelect={selectDateTime}
                    />
                  </div>
                ) : (
                  <>
                    <h4 className="text-center text-xl font-bold text-[#1F1F1F] mb-4">
                      Datas sugeridas
                    </h4>

                    {loadingSuggestions ? (
                      <LoadingText text="Buscando horários disponíveis..." />
                    ) : suggestedDays.length === 0 ? (
                      <EmptyBox text="Nenhum horário disponível nos próximos dias." />
                    ) : (
                      <div className="space-y-6">
                        {suggestedDays.map((day) => (
                          <ScheduleDayGroup
                            key={day.date}
                            date={day.date}
                            times={day.times}
                            service={selectedService}
                            onSelect={selectDateTime}
                          />
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {bookingStep === 'checkout' && selectedService && selectedEmployee && selectedDateKey && selectedTime && (
            <div>
              <AppHeader
                title="Pedido"
                subtitle="Revise seu agendamento"
                showBack
                onBack={() => {
                  setScreenDirection('back');
                  setBookingStep('employee');
                }}
              />

              <div className="px-4 pb-5">
                <CheckoutSteps />

                <div className="rounded-lg border border-[#D9D9D9] bg-white p-4 mb-6">
                  <div className="flex items-center gap-4">
                    <div className="w-20 shrink-0 border-r border-[#D9D9D9] pr-4 text-center">
                      <p className="text-sm font-bold text-[#1F1F1F] capitalize">
                        {format(new Date(`${selectedDateKey}T00:00:00`), 'MMM', { locale: ptBR }).replace('.', '')}.
                      </p>

                      <p className="text-3xl font-bold text-[#1F1F1F] leading-tight">
                        {format(new Date(`${selectedDateKey}T00:00:00`), 'dd')}
                      </p>

                      <p className="text-base text-[#1F1F1F]">
                        {selectedTime}
                      </p>
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="text-lg font-semibold text-[#1F1F1F]">
                        {selectedService.name}
                      </p>

                      <p className="text-sm text-[#8A8A8A] mt-1">
                        Profissional: {selectedEmployee.name}
                      </p>

                      <p className="text-base text-[#A0A0A0] mt-1">
                        {formatCurrency(selectedService.price)}
                      </p>

                      <p className="text-xs text-[#8A8A8A] mt-1">
                        {selectedTimeRange}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setScreenDirection('back');
                        setBookingStep('employee');
                      }}
                      className="text-[#1F1F1F] text-sm font-medium"
                    >
                      Remover
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowNotes((current) => !current)}
                  className="mx-auto mb-6 px-5 py-3 border-2 border-[#1F1F1F] rounded-md text-[#1F1F1F] font-semibold flex items-center gap-2"
                >
                  <Plus className="w-5 h-5" />
                  {showNotes ? 'REMOVER OBSERVAÇÃO' : 'ADICIONAR OBSERVAÇÃO'}
                </button>

                {showNotes && (
                  <div className="mb-6">
                    <label className="block font-semibold mb-2 text-[#1F1F1F]">
                      Observação
                    </label>

                    <textarea
                      name="bookingNotes"
                      value={notes}
                      onChange={(event) => setNotes(event.target.value)}
                      rows={4}
                      placeholder="Ex: ocasião, preferência de maquiagem, dúvidas..."
                      className="w-full px-4 py-3 border border-[#D9D9D9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 resize-none text-[#1F1F1F] placeholder:text-[#9CA3AF]"
                    />
                  </div>
                )}

                <p className="text-center text-sm text-[#1F1F1F] mb-6">
                  *Você pode combinar detalhes do atendimento pelo WhatsApp.
                </p>

                <div className="border-t border-[#E5E5E5] pt-6 mb-6">
                  <h4 className="text-xl font-semibold text-[#1F1F1F] mb-4">
                    Formas de pagamento
                  </h4>

                  <div className="flex items-center gap-3 py-4 border-y border-[#E5E5E5]">
                    <div className="w-7 h-7 rounded-full bg-[#111111] text-white flex items-center justify-center">
                      <Check className="w-5 h-5" />
                    </div>

                    <CreditCard className="w-6 h-6 text-[#111111]" />

                    <p className="font-semibold text-[#1F1F1F]">
                      Pagar no dia / Presencial
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-5 mb-5">
                  <p className="text-xl font-bold text-[#1F1F1F]">
                    Total
                  </p>

                  <p className="text-xl font-bold text-[#1F1F1F]">
                    {formatCurrency(selectedService.price)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleCreateBooking}
                  disabled={creatingBooking}
                  className="w-full py-4 bg-[#15803D] text-white rounded-md hover:bg-[#166534] disabled:bg-[#9CA3AF] text-base font-bold uppercase shadow-md"
                >
                  {creatingBooking ? 'Concluindo...' : 'Concluir agendamento'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'confirmation' && recentlyCreatedBooking && (
        <div>
          <AppHeader title="Finalizado" subtitle="Agendamento criado" />

          <div className="px-4 pb-5">
            <div className="rounded-2xl border border-[#BBF7D0] bg-[#F0FDF4] p-6 text-center mb-5">
              <div className="w-16 h-16 rounded-full bg-white text-[#15803D] flex items-center justify-center mx-auto mb-4 shadow-sm">
                <CheckCircle size={34} />
              </div>

              <h4 className="text-2xl font-bold text-[#1F1F1F] mb-2">
                Seu horário foi reservado
              </h4>

              <p className="text-sm text-[#5C3A3A]/70 leading-relaxed">
                Agora confirme pelo WhatsApp para facilitar o contato com a JuMakeup.
              </p>
            </div>

            <div className="rounded-lg border border-[#D9D9D9] bg-white p-4 mb-5">
              <SummaryRow label="Serviço" value={recentlyCreatedBooking.serviceName} />
              <SummaryRow label="Profissional" value={recentlyCreatedBooking.employeeName ?? 'JuMakeup'} />
              <SummaryRow label="Data" value={formatBookingDate(recentlyCreatedBooking.date)} />
              <SummaryRow label="Horário" value={getBookingTimeRange(recentlyCreatedBooking)} />
              <SummaryRow label="Valor" value={formatCurrency(recentlyCreatedBooking.finalAmount)} />

              {recentlyCreatedBooking.notes && (
                <SummaryRow label="Observação" value={recentlyCreatedBooking.notes} />
              )}
            </div>

            <button
              type="button"
              onClick={() => openWhatsAppConfirmation(recentlyCreatedBooking)}
              className="w-full py-4 bg-[#15803D] text-white rounded-md hover:bg-[#166534] font-bold flex items-center justify-center gap-2 mb-3"
            >
              <MessageCircle size={18} />
              Confirmar pelo WhatsApp
            </button>

            <button
              type="button"
              onClick={() => {
                setScreenDirection('fade');
                setActiveTab('appointments');
                loadAppointments();
              }}
              className="w-full py-3 border border-[#D9D9D9] text-[#1F1F1F] rounded-md hover:bg-[#F5F5F5] font-semibold mb-3"
            >
              Ver minhas reservas
            </button>

            <button
              type="button"
              onClick={() => {
                setRecentlyCreatedBooking(null);
                resetScheduleForm();
                setScreenDirection('back');
                setActiveTab('schedule');
              }}
              className="w-full py-2.5 text-[#9B4D6B] hover:text-[#7C3254] text-sm font-semibold"
            >
              Fazer outro agendamento
            </button>
          </div>
        </div>
      )}

      {activeTab === 'appointments' && (
        <div>
          <AppHeader title="Reservas" subtitle="Meus agendamentos" />

          <div className="px-4 pb-5">
            {loadingAppointments ? (
              <LoadingText text="Carregando reservas..." />
            ) : appointments.length === 0 ? (
              <div className="text-center bg-white border border-[#D9D9D9] rounded-lg p-6">
                <p className="text-[#5C3A3A]/70 mb-3">
                  Você ainda não possui agendamentos.
                </p>

                <button
                  type="button"
                  onClick={() => {
                    resetScheduleForm();
                    setScreenDirection('back');
                    setActiveTab('schedule');
                  }}
                  className="px-5 py-2.5 bg-[#9B4D6B] text-white rounded-md hover:bg-[#7C3254] font-semibold"
                >
                  Agendar agora
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {appointments.map((booking) => (
                  <div
                    key={booking.id}
                    className="border border-[#D9D9D9] rounded-lg p-4 bg-white"
                  >
                    <div className="flex items-start gap-4">
                      <div className="w-16 shrink-0 border-r border-[#D9D9D9] pr-3 text-center">
                        <p className="text-xs font-bold text-[#1F1F1F] capitalize">
                          {format(new Date(`${booking.date}T00:00:00`), 'MMM', { locale: ptBR }).replace('.', '')}.
                        </p>

                        <p className="text-2xl font-bold text-[#1F1F1F]">
                          {format(new Date(`${booking.date}T00:00:00`), 'dd')}
                        </p>

                        <p className="text-sm text-[#1F1F1F]">
                          {booking.time}
                        </p>
                      </div>

                      <div className="min-w-0 flex-1">
                        <h5 className="font-semibold text-[#1F1F1F]">
                          {booking.serviceName}
                        </h5>

                        <p className="text-sm text-[#8A8A8A] mt-1">
                          {getBookingTimeRange(booking)}
                        </p>

                        <p className="text-sm text-[#8A8A8A] mt-1">
                          {formatCurrency(booking.finalAmount)} • {paymentLabels[booking.paymentStatus] || booking.paymentStatus}
                        </p>

                        <div className="mt-3 flex flex-wrap gap-2">
                          <span className={`inline-flex w-fit px-3 py-1 rounded-full text-xs font-medium border ${getStatusBadgeClass(booking.status)}`}>
                            {statusLabels[booking.status] || booking.status}
                          </span>

                          <span className={`inline-flex w-fit px-3 py-1 rounded-full text-xs font-medium border ${getAttendanceBadgeClass(booking.attendanceConfirmationStatus)}`}>
                            {attendanceLabels[booking.attendanceConfirmationStatus] || booking.attendanceConfirmationStatus}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-col sm:flex-row gap-2">
                      {canCancel(booking) && (
                        <button
                          type="button"
                          onClick={() => handleCancelBooking(booking)}
                          className="w-full py-2 bg-[#FFF1F2] text-[#BE123C] rounded-md hover:bg-[#FFE4E6] flex items-center justify-center gap-2 text-sm font-semibold"
                        >
                          <XCircle size={16} />
                          Cancelar
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => openWhatsApp(booking)}
                        className="w-full py-2 bg-[#F0FDF4] text-[#15803D] rounded-md hover:bg-[#DCFCE7] flex items-center justify-center gap-2 text-sm font-semibold"
                      >
                        <MessageCircle size={16} />
                        WhatsApp
                      </button>

                      {booking.status === 'completed' && !booking.testimonialSubmitted && (
                        <button
                          type="button"
                          onClick={() => openReviewModal(booking)}
                          className="w-full py-2 bg-[#FFF8E6] text-[#8A6517] rounded-md hover:bg-[#FEF3C7] flex items-center justify-center gap-2 text-sm font-semibold"
                        >
                          <Star size={16} />
                          Avaliar atendimento
                        </button>
                      )}

                      {booking.testimonialSubmitted && (
                        <span className="w-full py-2 bg-[#F0FDF4] text-[#15803D] rounded-md flex items-center justify-center gap-2 text-sm font-semibold">
                          <CheckCircle size={16} />
                          Avaliação enviada
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'profile' && (
        <form onSubmit={handleProfileSubmit}>
          <AppHeader title="Mais" subtitle="Informações pessoais" />

          <div className="px-4 pb-5 space-y-4">
            <NoticeBox
              type="info"
              icon={<Info size={18} />}
              title="Dados usados no agendamento"
            >
              Seus dados são usados para identificar seu cadastro, enviar códigos por e-mail, lembretes de horário e facilitar o contato sobre seus atendimentos.
            </NoticeBox>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label="Nome completo">
                <IconInput icon={<User size={18} />}>
                  <input
                    name="profileName"
                    type="text"
                    value={profileForm.name}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, name: e.target.value })
                    }
                    className="w-full pl-10 pr-3 py-2.5 border border-[#D9D9D9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 text-[#1F1F1F]"
                    required
                  />
                </IconInput>
              </FormField>

              <FormField label="Telefone / WhatsApp">
                <IconInput icon={<Phone size={18} />}>
                  <input
                    name="profilePhone"
                    type="tel"
                    value={clientData.phone}
                    disabled
                    className="w-full pl-10 pr-3 py-2.5 border border-[#D9D9D9] rounded-lg bg-[#F5F5F5] text-[#5C3A3A]/65"
                  />
                </IconInput>

                <button
                  type="button"
                  onClick={() => {
                    setPendingPhoneValue(clientData.pendingPhone || '');
                    setShowPhoneChangeForm(true);
                  }}
                  className="mt-2 w-fit text-sm font-semibold text-[#9B4D6B] hover:text-[#7C3254]"
                >
                  {clientData.pendingPhone ? 'Ver solicitação de telefone' : 'Solicitar alteração do telefone'}
                </button>
              </FormField>

              <FormField label="E-mail">
                <IconInput icon={<Mail size={18} />}>
                  <input
                    name="profileEmail"
                    type="email"
                    value={clientData.email}
                    disabled
                    className="w-full pl-10 pr-3 py-2.5 border border-[#D9D9D9] rounded-lg bg-[#F5F5F5] text-[#5C3A3A]/65"
                  />
                </IconInput>
              </FormField>

              <FormField label="Data de nascimento">
                <input
                  name="profileBirthDate"
                  type="date"
                  value={profileForm.birthDate}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, birthDate: e.target.value })
                  }
                  className="w-full px-3 py-2.5 border border-[#D9D9D9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 text-[#1F1F1F]"
                />

                {profileForm.birthDate && (
                  <p className="text-xs text-[#5C3A3A]/55 mt-1">
                    {formatProfileDate(profileForm.birthDate)}
                  </p>
                )}
              </FormField>

              <FormField label="CPF">
                <IconInput icon={<BadgeCheck size={18} />}>
                  <input
                    name="profileCpf"
                    type="text"
                    value={profileForm.cpf}
                    onChange={(e) =>
                      setProfileForm({
                        ...profileForm,
                        cpf: e.target.value.replace(/\D/g, '').slice(0, 11),
                      })
                    }
                    placeholder="Somente números"
                    className="w-full pl-10 pr-3 py-2.5 border border-[#D9D9D9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 text-[#1F1F1F] placeholder:text-[#9CA3AF]"
                  />
                </IconInput>
              </FormField>

              <FormField label="Rua / Logradouro">
                <IconInput icon={<MapPin size={18} />}>
                  <input
                    name="profileStreet"
                    type="text"
                    value={profileForm.street}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, street: e.target.value })
                    }
                    placeholder="Rua, número, bairro..."
                    className="w-full pl-10 pr-3 py-2.5 border border-[#D9D9D9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 text-[#1F1F1F] placeholder:text-[#9CA3AF]"
                  />
                </IconInput>
              </FormField>
            </div>

            <FormField label="Observações">
              <textarea
                name="profileNotes"
                value={profileForm.notes}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, notes: e.target.value })
                }
                rows={3}
                placeholder="Preferências, cuidados, informações importantes..."
                className="w-full px-3 py-2.5 border border-[#D9D9D9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 resize-none text-[#1F1F1F] placeholder:text-[#9CA3AF]"
              />
            </FormField>

            <button
              type="submit"
              disabled={savingProfile}
              className="w-full py-3 bg-[#9B4D6B] text-white rounded-md hover:bg-[#7C3254] disabled:bg-[#9CA3AF] font-semibold flex items-center justify-center gap-2"
            >
              <Save size={18} />
              {savingProfile ? 'Salvando...' : 'Salvar perfil'}
            </button>
          </div>
        </form>
      )}

        </ScreenTransition>
      </div>

      <div className="shrink-0 pt-3 bg-gradient-to-t from-white via-white to-white/70">
        <BottomNavigation
          activeTab={activeTab}
          onChange={(tab) => {
            setScreenDirection('fade');

            if (tab === 'schedule') {
              setRecentlyCreatedBooking(null);
            }

            if (tab === 'appointments') {
              loadAppointments();
            }

            setActiveTab(tab);
          }}
        />
      </div>

      {bookingToCancel && (
        <CancelBookingModal
          booking={bookingToCancel}
          submitting={cancelingBooking}
          onClose={() => {
            if (cancelingBooking) return;
            setBookingToCancel(null);
          }}
          onConfirm={confirmCancelBooking}
        />
      )}

      {showPhoneChangeForm && (
        <PhoneChangeModal
          currentPhone={clientData.phone}
          pendingPhone={clientData.pendingPhone}
          value={pendingPhoneValue}
          submitting={submittingPhoneChange}
          onChange={(value) => setPendingPhoneValue(value.replace(/\D/g, '').slice(0, 15))}
          onClose={() => {
            if (submittingPhoneChange) return;
            setShowPhoneChangeForm(false);
            setPendingPhoneValue('');
          }}
          onSubmit={handlePhoneChangeRequest}
        />
      )}

      {reviewBooking && (
        <ReviewModal
          booking={reviewBooking}
          rating={reviewRating}
          comment={reviewComment}
          submitting={submittingReview}
          onRatingChange={setReviewRating}
          onCommentChange={setReviewComment}
          onClose={() => {
            if (submittingReview) return;
            setReviewBooking(null);
            setReviewComment('');
            setReviewRating(5);
          }}
          onSubmit={handleSubmitReview}
        />
      )}
    </div>
  );
}



interface CancelBookingModalProps {
  booking: BookingRecord;
  submitting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

interface ClientAreaDialogOverlayProps {
  children: ReactNode;
  labelledBy: string;
  onClose: () => void;
  maxWidthClass?: string;
}

function ClientAreaDialogOverlay({
  children,
  labelledBy,
  onClose,
  maxWidthClass = 'max-w-md',
}: ClientAreaDialogOverlayProps) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;

      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      onClose();
    };

    window.addEventListener('keydown', handleKeyDown, true);

    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [onClose]);

  return (
    <div
      className="absolute inset-0 z-50 flex items-center justify-center bg-[#1A0D12]/42 px-4 py-5 backdrop-blur-[2px] animate-[jmDialogBackdrop_260ms_ease-out_both]"
      onWheel={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
      onTouchMove={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className={`flex max-h-[min(86svh,760px)] w-full ${maxWidthClass} flex-col overflow-hidden rounded-2xl border border-white/55 bg-white shadow-[0_24px_70px_rgba(26,13,18,0.35)] animate-[jmDialogBubble_360ms_cubic-bezier(0.16,1,0.3,1)_both]`}
        onClick={(event) => event.stopPropagation()}
        onWheel={(event) => event.stopPropagation()}
        onTouchMove={(event) => event.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

function CancelBookingModal({
  booking,
  submitting,
  onClose,
  onConfirm,
}: CancelBookingModalProps) {
  return (
    <ClientAreaDialogOverlay labelledBy="cancel-booking-title" onClose={onClose}>
        <div className="px-5 py-4 border-b border-[#E8D5C4]">
          <h3 id="cancel-booking-title" className="text-lg font-bold text-[#2D1A1A]">
            Cancelar agendamento?
          </h3>

          <p className="text-sm text-[#5C3A3A]/65 mt-1">
            Essa ação vai cancelar sua reserva. Se possível, avise também pelo WhatsApp.
          </p>
        </div>

        <div className="p-5">
          <div className="rounded-xl bg-[#F9F1F5] border border-[#E8D5C4] px-4 py-3 text-sm text-[#5C3A3A] mb-5">
            <p>
              <strong className="text-[#2D1A1A]">Serviço:</strong> {booking.serviceName}
            </p>

            <p className="mt-1">
              <strong className="text-[#2D1A1A]">Data:</strong> {formatBookingDate(booking.date)}
            </p>

            <p className="mt-1">
              <strong className="text-[#2D1A1A]">Horário:</strong> {getBookingTimeRange(booking)}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="w-full py-3 border border-[#D9D9D9] text-[#1F1F1F] rounded-xl hover:bg-[#F5F5F5] text-sm font-semibold disabled:opacity-60"
            >
              Voltar
            </button>

            <button
              type="button"
              onClick={onConfirm}
              disabled={submitting}
              className="w-full py-3 bg-[#BE123C] text-white rounded-xl hover:bg-[#9F1239] text-sm font-semibold disabled:bg-[#BE123C]/45"
            >
              {submitting ? 'Cancelando...' : 'Cancelar'}
            </button>
          </div>
        </div>
    </ClientAreaDialogOverlay>
  );
}

interface ReviewModalProps {
  booking: BookingRecord;
  rating: number;
  comment: string;
  submitting: boolean;
  onRatingChange: (rating: number) => void;
  onCommentChange: (comment: string) => void;
  onClose: () => void;
  onSubmit: () => void;
}

function ReviewModal({
  booking,
  rating,
  comment,
  submitting,
  onRatingChange,
  onCommentChange,
  onClose,
  onSubmit,
}: ReviewModalProps) {
  return (
    <ClientAreaDialogOverlay labelledBy="review-booking-title" onClose={onClose} maxWidthClass="max-w-lg">
        <div className="px-5 py-4 border-b border-[#E8D5C4] flex items-start justify-between gap-3">
          <div>
            <h3 id="review-booking-title" className="text-lg font-bold text-[#2D1A1A]">
              Avaliar atendimento
            </h3>

            <p className="text-sm text-[#5C3A3A]/65 mt-1">
              {booking.serviceName} • {formatBookingDate(booking.date)} • {getBookingTimeRange(booking)}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="p-2 rounded-lg text-[#5C3A3A] hover:bg-[#F9F1F5] disabled:opacity-60"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          <div>
            <p className="text-sm font-semibold text-[#1F1F1F] mb-3">
              Como foi sua experiência?
            </p>

            <div className="grid grid-cols-5 gap-2">
              {[1, 2, 3, 4, 5].map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => onRatingChange(item)}
                  disabled={submitting}
                  className={`py-3 rounded-xl border flex flex-col items-center justify-center gap-1 transition-colors ${
                    rating === item
                      ? 'bg-[#FFF8E6] border-[#C9A84C] text-[#8A6517]'
                      : 'bg-white border-[#E8D5C4] text-[#5C3A3A] hover:bg-[#F9F1F5]'
                  }`}
                >
                  <Star className={`w-5 h-5 ${item <= rating ? 'fill-[#C9A84C] text-[#C9A84C]' : 'text-[#E8D5C4]'}`} />
                  <span className="text-xs font-bold">{item}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold mb-2 text-[#1F1F1F]">
              Comentário
            </label>

            <textarea
              name="testimonialComment"
              value={comment}
              onChange={(event) => onCommentChange(event.target.value)}
              disabled={submitting}
              rows={5}
              placeholder="Conte rapidamente como foi sua experiência..."
              className="w-full px-4 py-3 border border-[#D9D9D9] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 resize-none text-[#1F1F1F] placeholder:text-[#9CA3AF] disabled:bg-[#F5F5F5]"
            />
          </div>

          <div className="rounded-xl border border-[#E8D5C4] bg-[#F9F1F5] p-3 text-xs text-[#5C3A3A]/70 leading-relaxed">
            Sua avaliação será enviada para análise. A JuMakeup decide se publica no site, mantém guardada ou exclui.
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="w-full py-3 border border-[#E8D5C4] rounded-xl text-[#5C3A3A] hover:bg-[#F9F1F5] font-semibold disabled:opacity-60"
            >
              Cancelar
            </button>

            <button
              type="button"
              onClick={onSubmit}
              disabled={submitting || !comment.trim()}
              className="w-full py-3 bg-[#9B4D6B] text-white rounded-xl hover:bg-[#7C3254] disabled:bg-[#9B4D6B]/45 disabled:cursor-not-allowed font-semibold"
            >
              {submitting ? 'Enviando...' : 'Enviar avaliação'}
            </button>
          </div>
        </div>
    </ClientAreaDialogOverlay>
  );
}

interface PhoneChangeModalProps {
  currentPhone: string;
  pendingPhone?: string;
  value: string;
  submitting: boolean;
  onChange: (value: string) => void;
  onClose: () => void;
  onSubmit: () => void;
}

function PhoneChangeModal({
  currentPhone,
  pendingPhone,
  value,
  submitting,
  onChange,
  onClose,
  onSubmit,
}: PhoneChangeModalProps) {
  return (
    <ClientAreaDialogOverlay labelledBy="phone-change-title" onClose={onClose}>
        <div className="px-5 py-4 border-b border-[#E8D5C4] flex items-start justify-between gap-3">
          <div>
            <h3 id="phone-change-title" className="text-lg font-bold text-[#2D1A1A]">
              Solicitar troca de telefone
            </h3>

            <p className="text-sm text-[#5C3A3A]/65 mt-1">
              Informe o novo WhatsApp. A alteração fica pendente até aprovação da JuMakeup.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="p-2 -mr-2 -mt-2 rounded-lg hover:bg-[#F9F1F5] text-[#5C3A3A] disabled:opacity-50"
            aria-label="Fechar solicitação de telefone"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5">
          <div className="mb-4 rounded-xl bg-[#F9F1F5] border border-[#E8D5C4] px-4 py-3 text-sm text-[#5C3A3A]">
            <p>
              Telefone atual: <strong className="text-[#2D1A1A]">{currentPhone}</strong>
            </p>

            {pendingPhone && (
              <p className="mt-1">
                Solicitação atual: <strong className="text-[#2D1A1A]">{pendingPhone}</strong>
              </p>
            )}
          </div>

          <label className="block text-sm font-semibold text-[#2D1A1A] mb-2">
            Novo telefone
          </label>

          <input
            name="pendingPhone"
            type="tel"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder="Somente números"
            className="w-full px-4 py-3 border border-[#D9D9D9] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 text-[#1F1F1F] placeholder:text-[#9CA3AF]"
            autoFocus
          />

          <div className="mt-5 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="w-full py-3 border border-[#D9D9D9] text-[#1F1F1F] rounded-xl hover:bg-[#F5F5F5] text-sm font-semibold disabled:opacity-60"
            >
              Cancelar
            </button>

            <button
              type="button"
              onClick={onSubmit}
              disabled={submitting}
              className="w-full py-3 bg-[#9B4D6B] text-white rounded-xl hover:bg-[#7C3254] text-sm font-semibold disabled:bg-[#9CA3AF]"
            >
              {submitting ? 'Enviando...' : 'Enviar'}
            </button>
          </div>
        </div>
    </ClientAreaDialogOverlay>
  );
}


interface ScreenTransitionProps {
  screenKey: string;
  direction: ScreenDirection;
  children: ReactNode;
}

function ClientAreaAnimations() {
  return (
    <style>
      {`
        @keyframes jmDialogBackdrop {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        @keyframes jmDialogBubble {
          0% { opacity: 0; transform: translateY(18px) scale(0.96); }
          65% { opacity: 1; transform: translateY(-3px) scale(1.005); }
          100% { opacity: 1; transform: translateY(0) scale(1); }
        }

        .jm-dialog-backdrop {
          animation: jmDialogBackdrop 340ms ease-out both;
        }

        .jm-dialog-panel {
          animation: jmDialogBubble 460ms cubic-bezier(0.16, 1, 0.3, 1) both;
          transform-origin: center;
        }
      `}
    </style>
  );
}

function ScreenTransition({ screenKey, direction, children }: ScreenTransitionProps) {
  const transition = {
    duration: 0.34,
    ease: [0.22, 1, 0.36, 1] as [number, number, number, number],
  };

  const getInitialX = () => {
    if (direction === 'forward') return 18;
    if (direction === 'back') return -18;
    return 0;
  };

  const getExitX = () => {
    if (direction === 'forward') return -10;
    if (direction === 'back') return 10;
    return 0;
  };

  return (
    <div className="relative min-h-full overflow-hidden bg-white">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={screenKey}
          initial={{ opacity: 0, x: getInitialX(), filter: 'blur(1px)' }}
          animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
          exit={{ opacity: 0, x: getExitX(), filter: 'blur(1px)' }}
          transition={transition}
          className="min-h-full bg-white will-change-transform"
        >
          {children}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

interface AppHeaderProps {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  onBack?: () => void;
}

function AppHeader({ title, subtitle, showBack = false, onBack }: AppHeaderProps) {
  return (
    <div className="sticky top-0 z-30 bg-[#1A0D12] text-white px-4 py-4 mb-5 rounded-2xl shadow-sm border border-[#C9A84C]/15">
      <div className="flex items-center gap-3">
        {showBack && (
          <button
            type="button"
            onClick={onBack}
            className="p-2 -ml-2 text-white hover:bg-white/10 rounded-xl transition-colors"
            aria-label="Voltar"
          >
            <ArrowLeft className="w-6 h-6" />
          </button>
        )}

        <div className="min-w-0">
          <h3 className="text-xl font-semibold leading-tight">
            {title}
          </h3>

          {subtitle && (
            <p className="text-sm text-white/55 truncate mt-1">
              {subtitle}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

interface ScheduleDayGroupProps {
  date: string;
  times: string[];
  service: ServiceRecord;
  loading?: boolean;
  onSelect: (date: string, time: string) => void;
}

function ScheduleDayGroup({ date, times, service, loading = false, onSelect }: ScheduleDayGroupProps) {
  if (loading) {
    return <LoadingText text="Carregando horários..." />;
  }

  return (
    <div className="border-b border-dashed border-[#E5E5E5] pb-5 last:border-0">
      <h5 className="text-lg font-bold text-[#1F1F1F] mb-4 capitalize">
        {formatLongDate(date)}
      </h5>

      {times.length === 0 ? (
        <p className="text-sm text-[#8A8A8A] text-center py-3">
          Nenhum horário disponível nesta data.
        </p>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
          {times.map((time) => {
            const endTime = getDefaultEndTime(time, service.duration);

            return (
              <button
                key={`${date}-${time}`}
                type="button"
                onClick={() => onSelect(date, time)}
                className="py-2.5 rounded-md border border-[#E5E5E5] bg-[#F7F7F7] text-[#1F1F1F] hover:bg-[#F4E7EF] hover:border-[#9B4D6B] transition-colors"
              >
                <span className="inline-flex items-center justify-center gap-1 text-sm font-semibold">
                  <Clock className="w-3.5 h-3.5 text-[#B9B9B9]" />
                  {time}
                </span>

                <span className="block text-[10px] text-[#8A8A8A] mt-0.5">
                  até {endTime}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function CheckoutSteps() {
  return (
    <div className="mb-6">
      <div className="flex items-center justify-center gap-3">
        <StepCircle active label="1" />
        <div className="h-1 w-16 bg-[#22C55E]" />
        <StepCircle active label="2" />
        <div className="h-1 w-16 bg-[#E5E5E5]" />
        <StepCircle label="3" />
      </div>

      <div className="mt-2 grid grid-cols-3 text-center text-sm text-[#5C3A3A]">
        <span>Serviço</span>
        <span>Pagamento</span>
        <span>Finalizado</span>
      </div>
    </div>
  );
}

function StepCircle({ active = false, label }: { active?: boolean; label: string }) {
  return (
    <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold ${active ? 'bg-[#22C55E] text-white' : 'bg-[#E5E5E5] text-[#555555]'}`}>
      {label}
    </div>
  );
}

interface BottomNavigationProps {
  activeTab: ClientTab;
  onChange: (tab: ClientTab) => void;
}

function BottomNavigation({ activeTab, onChange }: BottomNavigationProps) {
  const items: Array<{ id: ClientTab; label: string; icon: ReactNode }> = [
    { id: 'schedule', label: 'AGENDAR', icon: <Plus className="w-6 h-6" /> },
    { id: 'appointments', label: 'RESERVAS', icon: <ListChecks className="w-6 h-6" /> },
    { id: 'profile', label: 'MAIS', icon: <User className="w-6 h-6" /> },
  ];

  return (
    <div className="bg-white border border-[#E5E5E5] shadow-sm rounded-2xl overflow-hidden">
      <div className="grid grid-cols-3">
        {items.map((item) => {
          const isActive = activeTab === item.id || (activeTab === 'confirmation' && item.id === 'appointments');

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChange(item.id)}
              className={`py-3 flex flex-col items-center justify-center gap-1 text-xs font-bold ${
                isActive ? 'text-[#C9A84C]' : 'text-[#666666]'
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function LoadingText({ text }: { text: string }) {
  return (
    <p className="text-center text-[#5C3A3A]/60 py-6">
      {text}
    </p>
  );
}

function EmptyBox({ text }: { text: string }) {
  return (
    <div className="text-center bg-white border border-[#D9D9D9] rounded-lg p-6">
      <p className="text-[#5C3A3A]/70">
        {text}
      </p>
    </div>
  );
}

interface SummaryRowProps {
  label: string;
  value: string;
}

function SummaryRow({ label, value }: SummaryRowProps) {
  return (
    <div className="flex justify-between gap-4 border-b border-[#E5E5E5] py-3 first:pt-0 last:border-0 last:pb-0">
      <span className="text-[#8A8A8A]">{label}</span>
      <strong className="text-right text-[#1F1F1F]">{value}</strong>
    </div>
  );
}

interface FormFieldProps {
  label: string;
  children: ReactNode;
}

function FormField({ label, children }: FormFieldProps) {
  return (
    <div>
      <label className="block text-sm font-semibold mb-2 text-[#1F1F1F]">
        {label}
      </label>

      {children}
    </div>
  );
}

interface IconInputProps {
  icon: ReactNode;
  children: ReactNode;
}

function IconInput({ icon, children }: IconInputProps) {
  return (
    <div className="relative">
      <div className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9B4D6B]/55">
        {icon}
      </div>

      {children}
    </div>
  );
}

interface NoticeBoxProps {
  type: 'info' | 'warning';
  icon: ReactNode;
  title: string;
  children: ReactNode;
}

function NoticeBox({ type, icon, title, children }: NoticeBoxProps) {
  const className =
    type === 'warning'
      ? 'border-[#EFD991] bg-[#FFF8E6] text-[#8A6517]'
      : 'border-[#E8D5C4] bg-[#F9F1F5] text-[#5C3A3A]';

  const iconClassName =
    type === 'warning'
      ? 'text-[#8A6517] bg-white/60'
      : 'text-[#9B4D6B] bg-white';

  return (
    <div className={`mb-4 rounded-xl border p-4 ${className}`}>
      <div className="flex items-start gap-3">
        <div className={`shrink-0 w-9 h-9 rounded-xl flex items-center justify-center ${iconClassName}`}>
          {icon}
        </div>

        <div>
          <p className="font-bold text-sm mb-1">
            {title}
          </p>

          <p className="text-xs sm:text-sm leading-relaxed opacity-90">
            {children}
          </p>
        </div>
      </div>
    </div>
  );
}
