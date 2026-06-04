import {
  ArrowUpDown,
  Filter,
  History,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { AdminSidePanelOverlay } from '../ui/AdminModalOverlay';

import {
  type AttendanceConfirmationStatus,
  type BookingStatus,
  type PaymentStatus,
} from '../../../utils/api';
import {
  FilterSection,
  FormField,
  MiniFilterButton,
  QuickFilterButton,
} from './BookingsManagerParts';

export type BookingPeriodFilter = 'all' | 'today' | 'upcoming' | 'customDate' | 'customMonth';
export type BookingStatusFilter = 'all' | BookingStatus;
export type BookingPaymentFilter = 'all' | PaymentStatus;
export type BookingAttendanceFilter = 'all' | AttendanceConfirmationStatus;
export type BookingBusinessFilter = 'all' | 'needs_action' | 'attendance_due';
export type BookingViewMode = 'active' | 'history' | 'all';
export type BookingSortBy = 'client' | 'service' | 'date' | 'status' | 'attendance' | 'value' | 'discount' | 'total';
export type BookingSortDirection = 'asc' | 'desc';
export type BookingQuickFilter =
  | 'active'
  | 'history'
  | 'all'
  | 'today'
  | 'upcoming'
  | 'needs_action'
  | 'attendance_due'
  | 'completed'
  | 'cancelled'
  | 'no_show';

export interface BookingFiltersState {
  search: string;
  viewMode: BookingViewMode;
  period: BookingPeriodFilter;
  customDate: string;
  month: number;
  year: number;
  status: BookingStatusFilter;
  paymentStatus: BookingPaymentFilter;
  attendanceStatus: BookingAttendanceFilter;
  businessFilter: BookingBusinessFilter;
  sortBy: BookingSortBy;
  sortDirection: BookingSortDirection;
}

export interface BookingFiltersSummary {
  active: number;
  today: number;
  upcoming: number;
  attendanceDue: number;
  needsAction: number;
  history: number;
}

export interface MonthOption {
  value: number;
  label: string;
}

interface BookingsManagerFiltersProps {
  summary: BookingFiltersSummary;
  advancedFilters: BookingFiltersState;
  monthOptions: MonthOption[];
  activeFilterCount: number;
  activeFilterLabel: string;
  filteredCount: number;
  totalCount: number;
  showFilterPanel: boolean;
  onOpenFilterPanel: () => void;
  onCloseFilterPanel: () => void;
  onQuickFilter: (type: BookingQuickFilter) => void;
  onClearFilters: () => void;
  onUpdateFilters: (updates: Partial<BookingFiltersState>) => void;
  onSortByColumn: (sortBy: BookingSortBy) => void;
  renderSummary?: boolean;
}

interface SortButtonProps {
  label: string;
  sortBy: BookingSortBy;
  activeSortBy: BookingSortBy;
  onSortByColumn: (sortBy: BookingSortBy) => void;
}

function SortButton({ label, sortBy, activeSortBy, onSortByColumn }: SortButtonProps) {
  return (
    <button
      type="button"
      onClick={() => onSortByColumn(sortBy)}
      className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
        activeSortBy === sortBy
          ? 'bg-[#F9F1F5] text-[#9B4D6B] border border-[#E8D5C4]'
          : 'bg-[#FFFDFB] text-[#5C3A3A] border border-[#E8D5C4]/70 hover:bg-[#F9F1F5]'
      }`}
    >
      {label}
      <ArrowUpDown className="w-3.5 h-3.5" />
    </button>
  );
}

export function BookingsManagerFilters({
  summary,
  advancedFilters,
  monthOptions,
  activeFilterCount,
  activeFilterLabel,
  filteredCount,
  totalCount,
  showFilterPanel,
  onOpenFilterPanel,
  onCloseFilterPanel,
  onQuickFilter,
  onClearFilters,
  onUpdateFilters,
  onSortByColumn,
  renderSummary = true,
}: BookingsManagerFiltersProps) {
  return (
    <>
      {renderSummary !== false && (
        <div className="mb-5 bg-white border border-[#E8D5C4] rounded-2xl shadow-sm p-4">
        <div className="flex flex-wrap gap-2 mb-4">
          <QuickFilterButton
            active={
              advancedFilters.viewMode === 'active' &&
              advancedFilters.businessFilter === 'all' &&
              advancedFilters.period === 'all' &&
              advancedFilters.status === 'all'
            }
            label={`Em aberto (${summary.active})`}
            onClick={() => onQuickFilter('active')}
          />

          <QuickFilterButton
            active={advancedFilters.period === 'today'}
            label={`Hoje (${summary.today})`}
            onClick={() => onQuickFilter('today')}
          />

          <QuickFilterButton
            active={advancedFilters.businessFilter === 'attendance_due'}
            label={`Confirmar (${summary.attendanceDue})`}
            variant="warning"
            onClick={() => onQuickFilter('attendance_due')}
          />

          <QuickFilterButton
            active={advancedFilters.businessFilter === 'needs_action'}
            label={`Ação (${summary.needsAction})`}
            variant="danger"
            onClick={() => onQuickFilter('needs_action')}
          />

          <QuickFilterButton
            active={advancedFilters.period === 'upcoming'}
            label={`Próximos (${summary.upcoming})`}
            variant="purple"
            onClick={() => onQuickFilter('upcoming')}
          />

          <QuickFilterButton
            active={advancedFilters.viewMode === 'history'}
            label={`Histórico (${summary.history})`}
            icon={<History className="w-4 h-4" />}
            variant="dark"
            onClick={() => onQuickFilter('history')}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_auto] gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9B4D6B]/55 w-4 h-4" />

            <input
              name="bookingSearch"
              type="text"
              value={advancedFilters.search}
              onChange={(e) => onUpdateFilters({ search: e.target.value })}
              placeholder="Buscar por cliente, telefone, e-mail ou serviço..."
              className="w-full pl-10 pr-3 py-2.5 border border-[#E8D5C4] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 text-[#2D1A1A] placeholder:text-[#5C3A3A]/35"
            />
          </div>

          <button
            type="button"
            onClick={onOpenFilterPanel}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#F9F1F5] border border-[#E8D5C4] rounded-xl hover:bg-[#F0DEE7] text-sm font-semibold text-[#9B4D6B]"
          >
            <SlidersHorizontal className="w-4 h-4" />
            Filtros avançados

            {activeFilterCount > 0 && (
              <span className="min-w-5 h-5 px-1.5 rounded-full bg-[#9B4D6B] text-white text-xs flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onClearFilters}
            className="px-4 py-2.5 rounded-xl border border-[#E8D5C4] text-[#5C3A3A] hover:bg-[#F9F1F5] text-sm font-semibold"
          >
            Limpar
          </button>
        </div>

        <div className="mt-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="inline-flex items-center gap-2 text-xs text-[#5C3A3A]/55">
            <Filter className="w-3.5 h-3.5 text-[#9B4D6B]" />
            <span className="line-clamp-1">{activeFilterLabel}</span>
          </div>

          <p className="text-xs text-[#5C3A3A]/55">
            Exibindo {filteredCount} de {totalCount} agendamento(s).
          </p>
        </div>
      </div>
      )}

      {showFilterPanel && (
        <AdminSidePanelOverlay onClose={onCloseFilterPanel} zIndex="z-[70]">
          {({ requestClose, panelClassName }) => (
            <>
              <button
                type="button"
                aria-label="Fechar filtros"
                onClick={requestClose}
                className="hidden sm:block flex-1"
              />

              <div className={`${panelClassName} h-full w-full sm:max-w-2xl bg-white shadow-2xl overflow-y-auto`}>
            <div className="sticky top-0 z-10 bg-white border-b border-[#E8D5C4] px-5 py-4 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-[#2D1A1A]">
                  Filtros avançados
                </h3>

                <p className="text-sm text-[#5C3A3A]/60">
                  Escolha exatamente quais agendamentos deseja visualizar.
                </p>
              </div>

              <button
                type="button"
                onClick={requestClose}
                className="p-2 hover:bg-[#F9F1F5] rounded-lg text-[#5C3A3A]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-5">
              <FilterSection
                title="Atalhos rápidos"
                description="Use estes botões para aplicar filtros comuns com um clique."
              >
                <div className="flex flex-wrap gap-2">
                  <MiniFilterButton label="Em aberto" onClick={() => onQuickFilter('active')} />
                  <MiniFilterButton label="Hoje" onClick={() => onQuickFilter('today')} />
                  <MiniFilterButton label="Próximos" onClick={() => onQuickFilter('upcoming')} />
                  <MiniFilterButton label="Histórico" onClick={() => onQuickFilter('history')} />
                  <MiniFilterButton label="Concluídos" onClick={() => onQuickFilter('completed')} />
                  <MiniFilterButton label="Cancelados" onClick={() => onQuickFilter('cancelled')} />
                  <MiniFilterButton label="Não compareceu" onClick={() => onQuickFilter('no_show')} />
                </div>
              </FilterSection>

              <FilterSection
                title="Busca"
                description="Procure por cliente, telefone, e-mail ou serviço."
              >
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9B4D6B]/50 w-4 h-4" />

                  <input
                    name="bookingAdvancedSearch"
                    type="text"
                    value={advancedFilters.search}
                    onChange={(e) => onUpdateFilters({ search: e.target.value })}
                    placeholder="Ex: Maria, 83999999999, maquiagem..."
                    className="w-full pl-10 pr-3 py-2.5 border border-[#E8D5C4] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 text-[#2D1A1A] placeholder:text-[#5C3A3A]/35"
                  />
                </div>
              </FilterSection>

              <FilterSection
                title="Visualização e período"
                description="Defina se deseja ver abertos, histórico, todos e o período desejado."
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField label="Visualização">
                    <select
                      name="bookingViewMode"
                      value={advancedFilters.viewMode}
                      onChange={(e) =>
                        onUpdateFilters({ viewMode: e.target.value as BookingViewMode })
                      }
                      className="w-full px-3 py-2.5 border border-[#E8D5C4] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 bg-white text-[#2D1A1A]"
                    >
                      <option value="active">Em aberto</option>
                      <option value="history">Histórico</option>
                      <option value="all">Todos</option>
                    </select>
                  </FormField>

                  <FormField label="Período">
                    <select
                      name="bookingPeriod"
                      value={advancedFilters.period}
                      onChange={(e) =>
                        onUpdateFilters({ period: e.target.value as BookingPeriodFilter })
                      }
                      className="w-full px-3 py-2.5 border border-[#E8D5C4] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 bg-white text-[#2D1A1A]"
                    >
                      <option value="all">Todos</option>
                      <option value="today">Hoje</option>
                      <option value="upcoming">Próximos</option>
                      <option value="customDate">Data específica</option>
                      <option value="customMonth">Mês específico</option>
                    </select>
                  </FormField>

                  {advancedFilters.period === 'customDate' && (
                    <FormField label="Data">
                      <input
                        name="bookingCustomDate"
                        type="date"
                        value={advancedFilters.customDate}
                        onChange={(e) => onUpdateFilters({ customDate: e.target.value })}
                        className="w-full px-3 py-2.5 border border-[#E8D5C4] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 text-[#2D1A1A]"
                      />
                    </FormField>
                  )}

                  {advancedFilters.period === 'customMonth' && (
                    <>
                      <FormField label="Mês">
                        <select
                          name="bookingMonth"
                          value={advancedFilters.month}
                          onChange={(e) => onUpdateFilters({ month: Number(e.target.value) })}
                          className="w-full px-3 py-2.5 border border-[#E8D5C4] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 bg-white text-[#2D1A1A]"
                        >
                          {monthOptions.map((month) => (
                            <option key={month.value} value={month.value}>
                              {month.label}
                            </option>
                          ))}
                        </select>
                      </FormField>

                      <FormField label="Ano">
                        <input
                          name="bookingYear"
                          type="number"
                          value={advancedFilters.year}
                          onChange={(e) => onUpdateFilters({ year: Number(e.target.value) })}
                          min={2020}
                          max={2100}
                          className="w-full px-3 py-2.5 border border-[#E8D5C4] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 text-[#2D1A1A]"
                        />
                      </FormField>
                    </>
                  )}
                </div>
              </FilterSection>

              <FilterSection
                title="Situação do agendamento"
                description="Filtre por status, pagamento e confirmação de presença."
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField label="Situação especial">
                    <select
                      name="bookingBusinessFilter"
                      value={advancedFilters.businessFilter}
                      onChange={(e) =>
                        onUpdateFilters({ businessFilter: e.target.value as BookingBusinessFilter })
                      }
                      className="w-full px-3 py-2.5 border border-[#E8D5C4] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 bg-white text-[#2D1A1A]"
                    >
                      <option value="all">Todas</option>
                      <option value="attendance_due">Confirmar presença</option>
                      <option value="needs_action">Pendentes de ação</option>
                    </select>
                  </FormField>

                  <FormField label="Status">
                    <select
                      name="bookingStatus"
                      value={advancedFilters.status}
                      onChange={(e) =>
                        onUpdateFilters({ status: e.target.value as BookingStatusFilter })
                      }
                      className="w-full px-3 py-2.5 border border-[#E8D5C4] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 bg-white text-[#2D1A1A]"
                    >
                      <option value="all">Todos</option>
                      <option value="pending">Pendente</option>
                      <option value="completed">Concluído</option>
                      <option value="cancelled">Cancelado</option>
                      <option value="no_show">Não compareceu</option>
                    </select>
                  </FormField>

                  <FormField label="Pagamento">
                    <select
                      name="bookingPaymentStatus"
                      value={advancedFilters.paymentStatus}
                      onChange={(e) =>
                        onUpdateFilters({ paymentStatus: e.target.value as BookingPaymentFilter })
                      }
                      className="w-full px-3 py-2.5 border border-[#E8D5C4] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 bg-white text-[#2D1A1A]"
                    >
                      <option value="all">Todos</option>
                      <option value="pending">Sem pagamento</option>
                      <option value="paid">Pago</option>
                      <option value="refunded">Reembolsado</option>
                    </select>
                  </FormField>

                  <FormField label="Presença">
                    <select
                      name="bookingAttendanceStatus"
                      value={advancedFilters.attendanceStatus}
                      onChange={(e) =>
                        onUpdateFilters({ attendanceStatus: e.target.value as BookingAttendanceFilter })
                      }
                      className="w-full px-3 py-2.5 border border-[#E8D5C4] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 bg-white text-[#2D1A1A]"
                    >
                      <option value="all">Todos</option>
                      <option value="pending">Aguardando confirmação</option>
                      <option value="confirmed">Confirmou presença</option>
                      <option value="no_response">Não respondeu</option>
                    </select>
                  </FormField>
                </div>
              </FilterSection>

              <FilterSection
                title="Ordenação"
                description="Escolha como a lista deve ser organizada."
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField label="Ordenar por">
                    <select
                      name="bookingSortBy"
                      value={advancedFilters.sortBy}
                      onChange={(e) =>
                        onUpdateFilters({ sortBy: e.target.value as BookingSortBy })
                      }
                      className="w-full px-3 py-2.5 border border-[#E8D5C4] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 bg-white text-[#2D1A1A]"
                    >
                      <option value="date">Data/Hora</option>
                      <option value="client">Cliente</option>
                      <option value="service">Serviço</option>
                      <option value="status">Status</option>
                      <option value="attendance">Presença</option>
                      <option value="value">Valor</option>
                      <option value="discount">Desconto</option>
                      <option value="total">Total</option>
                    </select>
                  </FormField>

                  <FormField label="Ordem">
                    <select
                      name="bookingSortDirection"
                      value={advancedFilters.sortDirection}
                      onChange={(e) =>
                        onUpdateFilters({ sortDirection: e.target.value as BookingSortDirection })
                      }
                      className="w-full px-3 py-2.5 border border-[#E8D5C4] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 bg-white text-[#2D1A1A]"
                    >
                      <option value="asc">Crescente / A-Z</option>
                      <option value="desc">Decrescente / Z-A</option>
                    </select>
                  </FormField>
                </div>

                <div className="flex flex-wrap gap-2 mt-3">
                  <SortButton label="Cliente" sortBy="client" activeSortBy={advancedFilters.sortBy} onSortByColumn={onSortByColumn} />
                  <SortButton label="Serviço" sortBy="service" activeSortBy={advancedFilters.sortBy} onSortByColumn={onSortByColumn} />
                  <SortButton label="Data/Hora" sortBy="date" activeSortBy={advancedFilters.sortBy} onSortByColumn={onSortByColumn} />
                  <SortButton label="Status" sortBy="status" activeSortBy={advancedFilters.sortBy} onSortByColumn={onSortByColumn} />
                  <SortButton label="Presença" sortBy="attendance" activeSortBy={advancedFilters.sortBy} onSortByColumn={onSortByColumn} />
                </div>
              </FilterSection>

              <div className="sticky bottom-0 bg-white pt-5 mt-6 flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={onClearFilters}
                  className="w-full sm:flex-1 py-2.5 border border-[#E8D5C4] rounded-xl hover:bg-[#F9F1F5] text-sm font-semibold text-[#5C3A3A]"
                >
                  Limpar filtros
                </button>

                <button
                  type="button"
                  onClick={requestClose}
                  className="w-full sm:flex-1 py-2.5 bg-[#9B4D6B] text-white rounded-xl hover:bg-[#7C3254] text-sm font-semibold"
                >
                  Aplicar filtros
                </button>
              </div>
            </div>
              </div>
            </>
          )}
        </AdminSidePanelOverlay>
      )}
    </>
  );
}
