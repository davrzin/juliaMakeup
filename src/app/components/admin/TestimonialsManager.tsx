import {
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type Dispatch,
  type FormEvent,
  type ReactNode,
  type SetStateAction,
} from 'react';
import {
  Edit,
  ExternalLink,
  Eye,
  EyeOff,
  MessageSquare,
  ShieldCheck,
  Plus,
  Quote,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Trash2,
  Upload,
  UserRound,
  X,
} from 'lucide-react';
import { ConfirmActionDialog } from '../ui/ConfirmActionDialog';
import { SegmentedTabs } from '../ui/SegmentedTabs';
import { EmptyState } from './EmptyState';
import { toast } from 'sonner';
import { content, type TestimonialInput, type TestimonialRecord } from '../../../utils/api';
import { AdminModalOverlay } from '../ui/AdminModalOverlay';
import { LoadingButton } from '../ui/LoadingButton';

type TestimonialFilter = 'all' | 'active' | 'inactive' | 'five_stars' | 'pending';


const getErrorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

const normalizeText = (value: string) => {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
};

function renderStars(rating: number, size = 'w-4 h-4') {
  return Array.from({ length: 5 }).map((_, index) => (
    <Star
      key={index}
      className={`${size} ${
        index < rating
          ? 'text-[#C9A84C] fill-[#C9A84C]'
          : 'text-[#E8D5C4]'
      }`}
    />
  ));
}

export function TestimonialsManager() {
  const [items, setItems] = useState<TestimonialRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState<TestimonialRecord | null>(null);
  const [deleteItemId, setDeleteItemId] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [savingItem, setSavingItem] = useState(false);

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<TestimonialFilter>('all');

  const [formData, setFormData] = useState<TestimonialInput>({
    clientName: '',
    clientPhoto: '',
    rating: 5,
    comment: '',
    active: true,
  });

  useEffect(() => {
    loadTestimonials();
  }, []);

  const loadTestimonials = async (options?: { silent?: boolean; forceRefresh?: boolean }) => {
    const silent = options?.silent ?? false;

    if (silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setLoadError('');

    try {
      const data = await content.admin.testimonials.list({
        forceRefresh: options?.forceRefresh ?? false,
      });

      setItems(data);
    } catch (error: unknown) {
      console.error('Erro ao carregar depoimentos:', error);
      setLoadError(getErrorMessage(error, 'Erro ao carregar depoimentos.'));

      if (!silent) {
        setItems([]);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const filteredItems = useMemo(() => {
    const searchValue = normalizeText(search.trim());

    let result = [...items];

    if (searchValue) {
      result = result.filter((item) => {
        const searchable = normalizeText(`${item.clientName} ${item.comment} ${item.rating}`);
        return searchable.includes(searchValue);
      });
    }

    if (filter === 'active') {
      result = result.filter((item) => item.active);
    }

    if (filter === 'inactive') {
      result = result.filter((item) => !item.active);
    }

    if (filter === 'five_stars') {
      result = result.filter((item) => item.rating === 5);
    }

    if (filter === 'pending') {
      result = result.filter((item) => !item.active);
    }

    result.sort((a, b) => {
      if (a.active !== b.active) {
        return a.active ? -1 : 1;
      }

      return b.rating - a.rating;
    });

    return result;
  }, [items, search, filter]);

  const summary = useMemo(() => {
    return {
      total: items.length,
      active: items.filter((item) => item.active).length,
      inactive: items.filter((item) => !item.active).length,
      fiveStars: items.filter((item) => item.rating === 5).length,
      pending: items.filter((item) => !item.active).length,
    };
  }, [items]);

  const resetForm = () => {
    setFormData({
      clientName: '',
      clientPhoto: '',
      rating: 5,
      comment: '',
      active: true,
    });
  };

  const handleNewItem = () => {
    resetForm();
    setEditingItem(null);
    setShowForm(true);
  };

  const handleCancel = () => {
    setShowForm(false);
    setEditingItem(null);
    setUploadingPhoto(false);
    setSavingItem(false);
    resetForm();
  };

  const handleEdit = (item: TestimonialRecord) => {
    setEditingItem(item);

    setFormData({
      clientName: item.clientName,
      clientPhoto: item.clientPhoto || '',
      rating: item.rating,
      comment: item.comment,
      active: item.active,
    });

    setShowForm(true);
  };

  const itemToDelete = useMemo(() => {
    if (!deleteItemId) return null;
    return items.find((item) => item.id === deleteItemId) ?? null;
  }, [items, deleteItemId]);

  const handleDelete = (id: string) => {
    setDeleteItemId(id);
  };

  const handleConfirmDelete = async () => {
    if (!deleteItemId) return;

    try {
      await content.admin.testimonials.delete(deleteItemId);
      toast.success('Depoimento excluído com sucesso.');
      setDeleteItemId(null);
      await loadTestimonials({ silent: true, forceRefresh: true });
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, 'Erro ao excluir depoimento'));
    }
  };

  const handleUploadPhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      toast.error('A foto ultrapassa 10 MB.');
      event.target.value = '';
      return;
    }

    setUploadingPhoto(true);

    try {
      const response = await content.admin.uploadImage(file);

      setFormData((current) => ({
        ...current,
        clientPhoto: response.url,
      }));

      event.target.value = '';
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, 'Erro ao enviar foto'));
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = () => {
    setFormData((current) => ({
      ...current,
      clientPhoto: '',
    }));
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!formData.clientName.trim()) {
      toast.error('Informe o nome da cliente.');
      return;
    }

    if (!formData.comment.trim()) {
      toast.error('Informe o depoimento.');
      return;
    }

    if (Number(formData.rating) < 1 || Number(formData.rating) > 5) {
      toast.error('A nota precisa ser entre 1 e 5.');
      return;
    }

    const payload: TestimonialInput = {
      clientName: formData.clientName.trim(),
      clientPhoto: formData.clientPhoto?.trim() || undefined,
      rating: Number(formData.rating),
      comment: formData.comment.trim(),
      active: formData.active,
    };

    setSavingItem(true);

    try {
      if (editingItem) {
        await content.admin.testimonials.update(editingItem.id, payload);
      } else {
        await content.admin.testimonials.create(payload);
      }

      handleCancel();
      toast.success(editingItem ? 'Depoimento atualizado com sucesso.' : 'Depoimento criado com sucesso.');
      await loadTestimonials({ silent: true, forceRefresh: true });
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, 'Erro ao salvar depoimento'));
    } finally {
      setSavingItem(false);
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
              Depoimentos JuMakeup
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold text-[#2D1A1A] mb-2">
            Gerenciar Depoimentos
          </h1>

          <p className="text-sm sm:text-base text-[#5C3A3A]/70">
            Aprove, edite, guarde ou exclua avaliações enviadas pelas clientes.
          </p>

          {refreshing && (
            <div className="inline-flex items-center gap-2 mt-3 px-3 py-1.5 rounded-full bg-[#F9F1F5] border border-[#E8D5C4] text-[#9B4D6B] text-xs font-semibold">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              Atualizando dados...
            </div>
          )}
        </div>

        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          <a
            href="/#depoimentos"
            target="_blank"
            rel="noreferrer"
            className="w-full sm:w-auto px-4 sm:px-5 py-2.5 sm:py-3 border border-[#E8D5C4] bg-white text-[#5C3A3A] text-sm sm:text-base font-semibold rounded-xl hover:bg-[#F9F1F5] transition-colors flex items-center justify-center gap-2 shadow-sm"
          >
            <ExternalLink className="w-4 h-4" />
            Ver no site
          </a>

          <button
            onClick={handleNewItem}
            className="w-full sm:w-auto px-4 sm:px-6 py-2.5 sm:py-3 bg-[#9B4D6B] text-white text-sm sm:text-base font-semibold rounded-xl hover:bg-[#7C3254] transition-colors flex items-center justify-center gap-2 shadow-sm"
          >
            <Plus className="w-5 h-5" />
            Novo Depoimento
          </button>
        </div>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-3 lg:grid-cols-3">
        <div className="rounded-2xl border border-[#E8D5C4] bg-white p-4 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F9F1F5] text-[#9B4D6B]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#2D1A1A]">Controle antes de publicar</p>
              <p className="mt-1 text-xs leading-relaxed text-[#5C3A3A]/60">Depoimentos inativos ficam salvos no painel, mas não aparecem para as clientes no site.</p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8D5C4] bg-white p-4 shadow-sm">
          <p className="text-sm font-bold text-[#2D1A1A]">Use textos curtos</p>
          <p className="mt-1 text-xs leading-relaxed text-[#5C3A3A]/60">Depoimentos menores ficam mais elegantes na página inicial e são mais fáceis de ler no celular.</p>
        </div>

        <div className="rounded-2xl border border-[#EFD991] bg-[#FFF8E6] p-4 shadow-sm">
          <p className="text-sm font-bold text-[#8A6517]">Destaque visual</p>
          <p className="mt-1 text-xs leading-relaxed text-[#8A6517]/80">Fotos reais passam mais confiança, mas o sistema também funciona bem usando apenas a inicial da cliente.</p>
        </div>
      </div>

      {loadError && (
        <div className="mb-5 rounded-2xl border border-[#FECACA] bg-[#FFF1F2] p-4 text-[#BE123C]">
          <p className="text-sm font-semibold">
            {loadError}
          </p>

          <button
            type="button"
            onClick={() => loadTestimonials()}
            className="mt-2 text-sm underline font-semibold"
          >
            Tentar novamente
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <SummaryCard
          title="Total de depoimentos"
          value={summary.total}
          icon={<MessageSquare className="w-5 h-5" />}
          className="bg-[#F9F1F5] text-[#9B4D6B] border-[#E8D5C4]"
          loading={loading}
          onClick={() => setFilter('all')}
        />

        <SummaryCard
          title="Ativos no site"
          value={summary.active}
          icon={<Eye className="w-5 h-5" />}
          className="bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]"
          loading={loading}
          onClick={() => setFilter('active')}
        />

        <SummaryCard
          title="Inativos"
          value={summary.inactive}
          icon={<EyeOff className="w-5 h-5" />}
          className="bg-[#FFF8E6] text-[#8A6517] border-[#EFD991]"
          loading={loading}
          onClick={() => setFilter('inactive')}
        />

        <SummaryCard
          title="5 estrelas"
          value={summary.fiveStars}
          icon={<Star className="w-5 h-5 fill-current" />}
          className="bg-[#FFFDFB] text-[#2D1A1A] border-[#E8D5C4]"
          loading={loading}
          onClick={() => setFilter('five_stars')}
        />
      </div>

      <div className="mb-5 bg-white rounded-2xl border border-[#E8D5C4] shadow-sm p-4">
        <div className="mb-4">
          <SegmentedTabs
            value={filter}
            onChange={(v) => setFilter(v as TestimonialFilter)}
            options={[
              { value: 'all', label: `Todos (${summary.total})` },
              { value: 'active', label: `Ativos (${summary.active})` },
              { value: 'inactive', label: `Inativos (${summary.inactive})` },
              { value: 'pending', label: `Pendentes (${summary.pending})` },
              { value: 'five_stars', label: `5 estrelas (${summary.fiveStars})` },
            ]}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9B4D6B]/55 w-4 h-4" />

            <input
                  name="testimonialSearch"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por cliente, depoimento ou nota..."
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
            Exibindo {filteredItems.length} de {items.length} depoimento(s).
          </p>

          {hasFilters && (
            <p className="text-xs text-[#9B4D6B] font-semibold">
              Filtros aplicados
            </p>
          )}
        </div>
      </div>

      {loading && items.length === 0 ? (
        <TestimonialsSkeleton />
      ) : items.length === 0 ? (
        <EmptyState
          title="Nenhum depoimento cadastrado."
          description="Cadastre avaliações reais para aparecerem na página principal do site."
          actionLabel="Criar depoimento"
          onAction={handleNewItem}
          icon={<Sparkles className="w-6 h-6" />}
        />
      ) : filteredItems.length === 0 ? (
        <EmptyState
          title="Nenhum depoimento encontrado."
          description="Tente limpar os filtros ou buscar por outro nome/depoimento."
          actionLabel="Limpar filtros"
          onAction={clearFilters}
          icon={<Sparkles className="w-6 h-6" />}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6">
          {filteredItems.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-2xl shadow-sm hover:shadow-lg transition-shadow border border-[#E8D5C4] overflow-hidden min-w-0 p-5 sm:p-6"
            >
              <div className="flex items-start justify-between gap-3 mb-4">
                <div className="flex items-center gap-3 min-w-0">
                  {item.clientPhoto ? (
                    <img
                      src={item.clientPhoto}
                      alt={item.clientName}
                      className="w-12 h-12 rounded-full object-cover border border-[#E8D5C4]"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-[#F9F1F5] text-[#9B4D6B] border border-[#E8D5C4] flex items-center justify-center font-bold shrink-0">
                      {item.clientName.charAt(0).toUpperCase()}
                    </div>
                  )}

                  <div className="min-w-0">
                    <h3 className="font-bold text-[#2D1A1A] break-words">
                      {item.clientName}
                    </h3>

                    <div className="flex gap-0.5 mt-1">
                      {renderStars(item.rating)}
                    </div>

                    {item.serviceName && (
                      <p className="text-xs text-[#5C3A3A]/55 mt-1">
                        {item.serviceName}
                      </p>
                    )}
                  </div>
                </div>

                <span
                  className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-semibold border ${
                    item.active
                      ? 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]'
                      : 'bg-[#F3F4F6] text-[#4B5563] border-[#E5E7EB]'
                  }`}
                >
                  {item.active ? 'Ativo' : item.bookingId ? 'Pendente' : 'Inativo'}
                </span>
              </div>

              <div className="flex gap-3 text-[#5C3A3A]/70 text-sm mb-5">
                <Quote className="w-5 h-5 shrink-0 mt-0.5 text-[#C9A84C]" />

                <p className="leading-relaxed break-words">
                  {item.comment}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  onClick={() => handleEdit(item)}
                  className="w-full py-2.5 bg-[#F9F1F5] text-[#9B4D6B] rounded-xl hover:bg-[#F0DEE7] flex items-center justify-center gap-2 text-sm font-semibold"
                >
                  <Edit className="w-4 h-4" />
                  Editar
                </button>

                <button
                  onClick={() => handleDelete(item.id)}
                  className="w-full py-2.5 bg-[#FFF1F2] text-[#BE123C] rounded-xl hover:bg-[#FFE4E6] flex items-center justify-center gap-2 text-sm font-semibold"
                >
                  <Trash2 className="w-4 h-4" />
                  Excluir
                </button>
              </div>
            </div>
          ))}
        </div>
      )}


      <ConfirmActionDialog
        open={Boolean(deleteItemId)}
        title="Excluir depoimento?"
        description={
          <span>
            Essa ação remove o depoimento de <strong>{itemToDelete?.clientName ?? ''}</strong>.
          </span>
        }
        confirmLabel="Excluir depoimento"
        cancelLabel="Voltar"
        tone="danger"
        onClose={() => setDeleteItemId(null)}
        onConfirm={handleConfirmDelete}
      />

      {showForm && (
        <TestimonialFormModal
          editingItem={editingItem}
          formData={formData}
          setFormData={setFormData}
          uploadingPhoto={uploadingPhoto}
          savingItem={savingItem}
          onClose={handleCancel}
          onSubmit={handleSubmit}
          onUploadPhoto={handleUploadPhoto}
          onRemovePhoto={handleRemovePhoto}
        />
      )}
    </div>
  );
}

interface TestimonialFormModalProps {
  editingItem: TestimonialRecord | null;
  formData: TestimonialInput;
  setFormData: Dispatch<SetStateAction<TestimonialInput>>;
  uploadingPhoto: boolean;
  savingItem: boolean;
  onClose: () => void;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
  onUploadPhoto: (event: ChangeEvent<HTMLInputElement>) => void;
  onRemovePhoto: () => void;
}

function TestimonialFormModal({
  editingItem,
  formData,
  setFormData,
  uploadingPhoto,
  savingItem,
  onClose,
  onSubmit,
  onUploadPhoto,
  onRemovePhoto,
}: TestimonialFormModalProps) {
  return (
    <AdminModalOverlay onClose={onClose} zIndex="z-[80]" labelledBy="testimonial-form-modal-title">
      {({ requestClose }) => (
      <div className="w-full max-w-5xl max-h-[90svh] bg-white rounded-2xl shadow-2xl border border-[#E8D5C4] overflow-hidden flex flex-col">
        <div className="shrink-0 px-5 sm:px-6 py-4 border-b border-[#E8D5C4] flex items-start justify-between gap-3">
          <div>
            <h3 id="testimonial-form-modal-title" className="text-lg sm:text-xl font-bold text-[#2D1A1A]">
              {editingItem ? 'Editar Depoimento' : 'Novo Depoimento'}
            </h3>

            <p className="text-sm text-[#5C3A3A]/60 mt-1">
              Use uma frase curta e natural. A foto é opcional.
            </p>
          </div>

          <button
            type="button"
            onClick={requestClose}
            disabled={savingItem || uploadingPhoto}
            className="p-2 hover:bg-[#F9F1F5] rounded-lg text-[#5C3A3A] disabled:opacity-60"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="flex-1 overflow-y-auto px-5 sm:px-6 py-5">
          <div className="grid grid-cols-1 lg:grid-cols-[0.9fr_1.1fr] gap-6">
            <div className="space-y-4">
              <FormField label="Foto da cliente">
                {!formData.clientPhoto ? (
                  <label className="flex flex-col items-center justify-center gap-2 w-full min-h-44 px-4 py-6 border-2 border-dashed border-[#E8D5C4] rounded-2xl cursor-pointer hover:border-[#9B4D6B] hover:bg-[#F9F1F5] transition-colors text-center bg-[#FFFDFB]">
                    <Upload className="w-8 h-8 text-[#9B4D6B]" />

                    <span className="text-sm font-semibold text-[#2D1A1A]">
                      {uploadingPhoto ? 'Enviando foto...' : 'Selecionar foto'}
                    </span>

                    <span className="text-xs text-[#5C3A3A]/55">
                      JPG, PNG ou WEBP até 10 MB
                    </span>

                    <input
                  name="testimonialPhoto"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={onUploadPhoto}
                      disabled={uploadingPhoto || savingItem}
                      className="hidden"
                    />
                  </label>
                ) : (
                  <div className="relative rounded-2xl overflow-hidden bg-[#F9F1F5] border border-[#E8D5C4]">
                    <img
                      src={formData.clientPhoto}
                      alt="Foto da cliente"
                      className="w-full h-64 object-cover"
                    />

                    <button
                      type="button"
                      onClick={onRemovePhoto}
                      disabled={savingItem || uploadingPhoto}
                      className="absolute top-3 right-3 w-9 h-9 rounded-full bg-[#BE123C] text-white flex items-center justify-center hover:bg-[#9F1239] disabled:opacity-60"
                      aria-label="Remover foto"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                <p className="text-xs text-[#5C3A3A]/55 mt-2">
                  Sem foto, o site mostra a inicial do nome da cliente.
                </p>
              </FormField>

              <label className="flex items-center gap-3 p-3 border border-[#E8D5C4] rounded-xl cursor-pointer hover:bg-[#F9F1F5]">
                <input
                  name="testimonialActive"
                  type="checkbox"
                  checked={formData.active}
                  onChange={(e) =>
                    setFormData({ ...formData, active: e.target.checked })
                  }
                  className="w-4 h-4 accent-[#9B4D6B]"
                />

                <div>
                  <span className="text-sm font-semibold text-[#2D1A1A]">
                    Exibir no site
                  </span>

                  <p className="text-xs text-[#5C3A3A]/55">
                    Se desmarcar, fica salvo mas oculto.
                  </p>
                </div>
              </label>
            </div>

            <div className="space-y-4">
              <FormField label="Nome da cliente">
                <input
                  name="testimonialClientName"
                  type="text"
                  value={formData.clientName}
                  onChange={(e) =>
                    setFormData({ ...formData, clientName: e.target.value })
                  }
                  placeholder="Ex: Maria Silva"
                  className="w-full px-3 sm:px-4 py-2.5 text-sm sm:text-base border border-[#E8D5C4] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 text-[#2D1A1A] placeholder:text-[#5C3A3A]/35"
                  required
                />
              </FormField>

              <FormField label="Nota">
                <div className="flex flex-wrap gap-2">
                  {[1, 2, 3, 4, 5].map((rating) => (
                    <button
                      key={rating}
                      type="button"
                      onClick={() => setFormData({ ...formData, rating })}
                      className={`px-3 py-2 rounded-xl border text-sm font-semibold flex items-center gap-1 transition-colors ${
                        formData.rating === rating
                          ? 'bg-[#FFF8E6] border-[#C9A84C] text-[#8A6517]'
                          : 'bg-[#FFFDFB] border-[#E8D5C4] text-[#5C3A3A] hover:bg-[#F9F1F5]'
                      }`}
                    >
                      {rating}
                      <Star className="w-4 h-4 fill-current" />
                    </button>
                  ))}
                </div>

                <p className="text-xs text-[#5C3A3A]/55 mt-2">
                  Nota selecionada: {formData.rating} estrela(s)
                </p>
              </FormField>

              <FormField label="Depoimento">
                <textarea
                  name="testimonialComment"
                  value={formData.comment}
                  onChange={(e) =>
                    setFormData({ ...formData, comment: e.target.value })
                  }
                  rows={7}
                  placeholder="Ex: Amei o atendimento! A maquiagem ficou linda e durou a noite inteira."
                  className="w-full px-3 sm:px-4 py-2.5 text-sm sm:text-base border border-[#E8D5C4] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 resize-none text-[#2D1A1A] placeholder:text-[#5C3A3A]/35"
                  required
                />
              </FormField>

              <div className="rounded-2xl border border-[#E8D5C4] bg-[#FFFDFB] p-4">
                <p className="text-xs uppercase tracking-[0.18em] text-[#C9A84C] font-semibold mb-3">
                  Prévia
                </p>

                <div className="flex items-start gap-3">
                  {formData.clientPhoto ? (
                    <img
                      src={formData.clientPhoto}
                      alt={formData.clientName || 'Cliente'}
                      className="w-12 h-12 rounded-full object-cover"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-[#F9F1F5] text-[#9B4D6B] border border-[#E8D5C4] flex items-center justify-center font-bold">
                      {formData.clientName ? (
                        formData.clientName.charAt(0).toUpperCase()
                      ) : (
                        <UserRound className="w-5 h-5" />
                      )}
                    </div>
                  )}

                  <div className="min-w-0">
                    <p className="font-bold text-[#2D1A1A]">
                      {formData.clientName || 'Nome da cliente'}
                    </p>

                    <div className="flex gap-0.5 mt-1">
                      {renderStars(Number(formData.rating))}
                    </div>

                    <p className="text-sm text-[#5C3A3A]/70 mt-2 leading-relaxed">
                      {formData.comment || 'O depoimento aparecerá aqui enquanto você digita.'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-5 mt-5 border-t border-[#E8D5C4]">
            <button
              type="button"
              onClick={requestClose}
              disabled={savingItem || uploadingPhoto}
              className="w-full sm:flex-1 py-2.5 sm:py-3 border border-[#E8D5C4] rounded-xl hover:bg-[#F9F1F5] text-sm sm:text-base text-[#5C3A3A] font-semibold disabled:opacity-60"
            >
              Cancelar
            </button>

            <LoadingButton
              type="submit"
              loading={savingItem || uploadingPhoto}
              loadingLabel={
                uploadingPhoto
                  ? 'Enviando foto...'
                  : editingItem
                    ? 'Salvando alterações...'
                    : 'Criando depoimento...'
              }
              disabled={savingItem || uploadingPhoto}
              className="w-full sm:flex-1 py-2.5 sm:py-3 bg-[#9B4D6B] text-white rounded-xl hover:bg-[#7C3254] disabled:bg-[#9B4D6B]/45 disabled:cursor-not-allowed text-sm sm:text-base font-semibold"
            >
              {editingItem ? 'Salvar Alterações' : 'Criar Depoimento'}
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
            <div className="h-8 w-16 rounded-lg bg-white/70 animate-pulse mt-2" />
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
  variant?: 'default' | 'success' | 'warning' | 'gold';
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
    gold: 'bg-[#C9A84C] text-white border-[#C9A84C]',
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

function TestimonialsSkeleton() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6">
      {Array.from({ length: 6 }).map((_, index) => (
        <div
          key={index}
          className="bg-white rounded-2xl shadow-sm border border-[#E8D5C4] p-5 sm:p-6"
        >
          <div className="flex items-center gap-3 mb-5">
            <div className="w-12 h-12 rounded-full bg-[#F9F1F5] animate-pulse" />

            <div className="flex-1">
              <div className="h-4 w-36 rounded bg-[#F9F1F5] animate-pulse mb-2" />
              <div className="h-3 w-24 rounded bg-[#F9F1F5] animate-pulse" />
            </div>
          </div>

          <div className="space-y-3">
            <div className="h-3 w-full rounded bg-[#F9F1F5] animate-pulse" />
            <div className="h-3 w-5/6 rounded bg-[#F9F1F5] animate-pulse" />
            <div className="h-3 w-4/6 rounded bg-[#F9F1F5] animate-pulse" />
            <div className="grid grid-cols-2 gap-2 pt-3">
              <div className="h-10 rounded-xl bg-[#F9F1F5] animate-pulse" />
              <div className="h-10 rounded-xl bg-[#F9F1F5] animate-pulse" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
