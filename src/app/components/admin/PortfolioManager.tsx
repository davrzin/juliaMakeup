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
  Eye,
  EyeOff,
  Image as ImageIcon,
  Images,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ConfirmActionDialog } from '../ui/ConfirmActionDialog';
import { SegmentedTabs } from '../ui/SegmentedTabs';
import { EmptyState } from './EmptyState';
import { toast } from 'sonner';
import { content, type PortfolioInput, type PortfolioRecord } from '../../../utils/api';
import { AdminModalOverlay } from '../ui/AdminModalOverlay';

type PortfolioFilter = 'all' | 'active' | 'inactive' | 'featured';

const categorySuggestions = [
  'Social',
  'Noiva',
  'Madrinha',
  'Formatura',
  'Ensaio',
  'Editorial',
];

const getErrorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

const normalizeText = (value: string) => {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
};

export function PortfolioManager() {
  const [items, setItems] = useState<PortfolioRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState<PortfolioRecord | null>(null);
  const [deleteItemId, setDeleteItemId] = useState<string | null>(null);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [savingItem, setSavingItem] = useState(false);

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<PortfolioFilter>('all');

  const [formData, setFormData] = useState<PortfolioInput>({
    title: '',
    description: '',
    images: [],
    category: '',
    featured: false,
    active: true,
  });

  useEffect(() => {
    loadPortfolio();
  }, []);

  const loadPortfolio = async (options?: { silent?: boolean; forceRefresh?: boolean }) => {
    const silent = options?.silent ?? false;
    const forceRefresh = options?.forceRefresh ?? false;

    if (silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setLoadError('');

    try {
      const data = await content.admin.portfolio.list({ forceRefresh });

      setItems(data);
    } catch (error: unknown) {
      console.error('Erro ao carregar portfólio:', error);
      setLoadError(getErrorMessage(error, 'Erro ao carregar portfólio.'));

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
        const searchable = normalizeText(
          `${item.title} ${item.description ?? ''} ${item.category}`,
        );

        return searchable.includes(searchValue);
      });
    }

    if (filter === 'active') {
      result = result.filter((item) => item.active);
    }

    if (filter === 'inactive') {
      result = result.filter((item) => !item.active);
    }

    if (filter === 'featured') {
      result = result.filter((item) => item.featured);
    }

    result.sort((a, b) => {
      if (a.active !== b.active) {
        return a.active ? -1 : 1;
      }

      if (a.featured !== b.featured) {
        return a.featured ? -1 : 1;
      }

      return a.title.localeCompare(b.title, 'pt-BR');
    });

    return result;
  }, [items, search, filter]);

  const summary = useMemo(() => {
    return {
      total: items.length,
      active: items.filter((item) => item.active).length,
      inactive: items.filter((item) => !item.active).length,
      featured: items.filter((item) => item.featured).length,
      images: items.reduce((total, item) => total + (item.images?.length || 0), 0),
    };
  }, [items]);

  const resetForm = () => {
    setFormData({
      title: '',
      description: '',
      images: [],
      category: '',
      featured: false,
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
    setSavingItem(false);
    setUploadingImages(false);
    resetForm();
  };

  const handleEdit = (item: PortfolioRecord) => {
    setEditingItem(item);

    setFormData({
      title: item.title,
      description: item.description || '',
      images: item.images || [],
      category: item.category,
      featured: item.featured,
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
      await content.admin.portfolio.delete(deleteItemId);
      toast.success('Item do portfólio excluído com sucesso.');
      setDeleteItemId(null);
      await loadPortfolio({ silent: true, forceRefresh: true });
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, 'Erro ao excluir item do portfólio'));
    }
  };

  const handleUploadImages = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);

    if (files.length === 0) return;

    const invalidFile = files.find((file) => file.size > 2 * 1024 * 1024);

    if (invalidFile) {
      toast.error(`A imagem "${invalidFile.name}" ultrapassa 2 MB.`);
      event.target.value = '';
      return;
    }

    setUploadingImages(true);

    try {
      const uploadedUrls: string[] = [];

      for (const file of files) {
        const response = await content.admin.uploadImage(file);
        uploadedUrls.push(response.url);
      }

      setFormData((current) => ({
        ...current,
        images: [...current.images, ...uploadedUrls],
      }));

      event.target.value = '';
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, 'Erro ao enviar imagem'));
    } finally {
      setUploadingImages(false);
    }
  };

  const handleRemoveImage = (imageUrl: string) => {
    setFormData((current) => ({
      ...current,
      images: current.images.filter((url) => url !== imageUrl),
    }));
  };

  const handleSetCoverImage = (imageUrl: string) => {
    setFormData((current) => ({
      ...current,
      images: [
        imageUrl,
        ...current.images.filter((url) => url !== imageUrl),
      ],
    }));
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!formData.title.trim()) {
      toast.error('Informe o título do trabalho.');
      return;
    }

    if (!formData.category.trim()) {
      toast.error('Informe a categoria do trabalho.');
      return;
    }

    if (formData.images.length === 0) {
      toast.error('Adicione pelo menos uma imagem ao trabalho.');
      return;
    }

    const payload: PortfolioInput = {
      title: formData.title.trim(),
      description: formData.description?.trim() || undefined,
      images: formData.images,
      category: formData.category.trim(),
      featured: formData.featured,
      active: formData.active,
    };

    setSavingItem(true);

    try {
      if (editingItem) {
        await content.admin.portfolio.update(editingItem.id, payload);
      } else {
        await content.admin.portfolio.create(payload);
      }

      handleCancel();
      toast.success(editingItem ? 'Item do portfólio atualizado com sucesso.' : 'Item do portfólio criado com sucesso.');
      await loadPortfolio({ silent: true, forceRefresh: true });
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, 'Erro ao salvar item do portfólio'));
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
              Portfólio JuMakeup
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold text-[#2D1A1A] mb-2">
            Gerenciar Portfólio
          </h1>

          <p className="text-sm sm:text-base text-[#5C3A3A]/70">
            Organize os trabalhos exibidos no site, com imagens, categorias e destaques.
          </p>

          {refreshing && (
            <div className="inline-flex items-center gap-2 mt-3 px-3 py-1.5 rounded-full bg-[#F9F1F5] border border-[#E8D5C4] text-[#9B4D6B] text-xs font-semibold">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              Atualizando dados...
            </div>
          )}
        </div>

        <button
          onClick={handleNewItem}
          className="w-full sm:w-auto px-4 sm:px-6 py-2.5 sm:py-3 bg-[#9B4D6B] text-white text-sm sm:text-base font-semibold rounded-xl hover:bg-[#7C3254] transition-colors flex items-center justify-center gap-2 shadow-sm"
        >
          <Plus className="w-5 h-5" />
          Novo Trabalho
        </button>
      </div>

      {loadError && (
        <div className="mb-5 rounded-2xl border border-[#FECACA] bg-[#FFF1F2] p-4 text-[#BE123C]">
          <p className="text-sm font-semibold">
            {loadError}
          </p>

          <button
            type="button"
            onClick={() => loadPortfolio()}
            className="mt-2 text-sm underline font-semibold"
          >
            Tentar novamente
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <SummaryCard
          title="Total de trabalhos"
          value={summary.total}
          icon={<Images className="w-5 h-5" />}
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
          title="Destaques"
          value={summary.featured}
          icon={<Star className="w-5 h-5" />}
          className="bg-[#FFF8E6] text-[#8A6517] border-[#EFD991]"
          loading={loading}
          onClick={() => setFilter('featured')}
        />

        <SummaryCard
          title="Imagens cadastradas"
          value={summary.images}
          icon={<ImageIcon className="w-5 h-5" />}
          className="bg-[#FFFDFB] text-[#2D1A1A] border-[#E8D5C4]"
          loading={loading}
          onClick={() => setFilter('all')}
        />
      </div>

      <div className="mb-5 bg-white rounded-2xl border border-[#E8D5C4] shadow-sm p-4">
        <div className="mb-4">
          <SegmentedTabs
            value={filter}
            onChange={(v) => setFilter(v as PortfolioFilter)}
            options={[
              { value: 'all', label: `Todos (${summary.total})` },
              { value: 'active', label: `Ativos (${summary.active})` },
              { value: 'inactive', label: `Inativos (${summary.inactive})` },
              { value: 'featured', label: `Destaques (${summary.featured})` },
            ]}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9B4D6B]/55 w-4 h-4" />

            <input
                  name="portfolioSearch"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por título, categoria ou descrição..."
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
            Exibindo {filteredItems.length} de {items.length} trabalho(s).
          </p>

          {hasFilters && (
            <p className="text-xs text-[#9B4D6B] font-semibold">
              Filtros aplicados
            </p>
          )}
        </div>
      </div>

      {loading && items.length === 0 ? (
        <PortfolioSkeleton />
      ) : items.length === 0 ? (
        <EmptyState
          title="Nenhum trabalho cadastrado."
          description="Cadastre fotos de trabalhos reais para aparecerem no portfólio do site."
          actionLabel="Criar trabalho"
          onAction={handleNewItem}
          icon={<Sparkles className="w-6 h-6" />}
        />
      ) : filteredItems.length === 0 ? (
        <EmptyState
          title="Nenhum trabalho encontrado."
          description="Tente limpar os filtros ou buscar por outro título/categoria."
          actionLabel="Limpar filtros"
          onAction={clearFilters}
          icon={<Sparkles className="w-6 h-6" />}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6">
          {filteredItems.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-2xl shadow-sm hover:shadow-lg transition-shadow border border-[#E8D5C4] overflow-hidden min-w-0"
            >
              <div className="h-52 bg-[#F9F1F5] relative">
                {item.images?.[0] ? (
                  <img
                    src={item.images[0]}
                    alt={item.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[#9B4D6B]">
                    <ImageIcon className="w-10 h-10" />
                  </div>
                )}

                <div className="absolute left-3 top-3 flex flex-wrap gap-2">
                  {item.featured && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#C9A84C] text-white rounded-full text-xs font-bold shadow-sm">
                      <Star className="w-3 h-3 fill-white" />
                      Destaque
                    </span>
                  )}

                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-bold shadow-sm ${
                      item.active
                        ? 'bg-[#F0FDF4] text-[#15803D]'
                        : 'bg-[#F3F4F6] text-[#4B5563]'
                    }`}
                  >
                    {item.active ? 'Ativo' : 'Inativo'}
                  </span>
                </div>
              </div>

              <div className="p-5 sm:p-6">
                <div className="mb-3">
                  <p className="text-xs uppercase tracking-[0.18em] text-[#C9A84C] font-semibold mb-1">
                    {item.category}
                  </p>

                  <h3 className="text-lg sm:text-xl font-bold break-words text-[#2D1A1A]">
                    {item.title}
                  </h3>
                </div>

                {item.description && (
                  <p className="text-[#5C3A3A]/70 text-sm mb-4 leading-relaxed break-words">
                    {item.description}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 mb-4">
                  <span className="px-2.5 py-1 bg-[#F9F1F5] text-[#9B4D6B] border border-[#E8D5C4] rounded-full text-xs font-semibold">
                    {item.images?.length || 0} imagem(ns)
                  </span>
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
            </div>
          ))}
        </div>
      )}


      <ConfirmActionDialog
        open={Boolean(deleteItemId)}
        title="Excluir item do portfólio?"
        description={
          <span>
            Essa ação remove <strong>{itemToDelete?.title ?? ''}</strong> do portfólio.
          </span>
        }
        confirmLabel="Excluir item"
        cancelLabel="Voltar"
        tone="danger"
        onClose={() => setDeleteItemId(null)}
        onConfirm={handleConfirmDelete}
      />

      {showForm && (
        <PortfolioFormModal
          editingItem={editingItem}
          formData={formData}
          setFormData={setFormData}
          uploadingImages={uploadingImages}
          savingItem={savingItem}
          onClose={handleCancel}
          onSubmit={handleSubmit}
          onUploadImages={handleUploadImages}
          onRemoveImage={handleRemoveImage}
          onSetCoverImage={handleSetCoverImage}
        />
      )}
    </div>
  );
}

interface PortfolioFormModalProps {
  editingItem: PortfolioRecord | null;
  formData: PortfolioInput;
  setFormData: Dispatch<SetStateAction<PortfolioInput>>;
  uploadingImages: boolean;
  savingItem: boolean;
  onClose: () => void;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
  onUploadImages: (event: ChangeEvent<HTMLInputElement>) => void;
  onRemoveImage: (imageUrl: string) => void;
  onSetCoverImage: (imageUrl: string) => void;
}

function PortfolioFormModal({
  editingItem,
  formData,
  setFormData,
  uploadingImages,
  savingItem,
  onClose,
  onSubmit,
  onUploadImages,
  onRemoveImage,
  onSetCoverImage,
}: PortfolioFormModalProps) {
  return (
    <AdminModalOverlay onClose={onClose} zIndex="z-[80]">
      {({ requestClose }) => (
      <div className="w-full max-w-5xl max-h-[90svh] bg-white rounded-2xl shadow-2xl border border-[#E8D5C4] overflow-hidden flex flex-col">
        <div className="shrink-0 px-5 sm:px-6 py-4 border-b border-[#E8D5C4] flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg sm:text-xl font-bold text-[#2D1A1A]">
              {editingItem ? 'Editar Trabalho' : 'Novo Trabalho'}
            </h3>

            <p className="text-sm text-[#5C3A3A]/60 mt-1">
              Cadastre imagens reais do trabalho. A primeira imagem será usada como capa.
            </p>
          </div>

          <button
            type="button"
            onClick={requestClose}
            disabled={savingItem || uploadingImages}
            className="p-2 hover:bg-[#F9F1F5] rounded-lg text-[#5C3A3A] disabled:opacity-60"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="flex-1 overflow-y-auto px-5 sm:px-6 py-5">
          <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-6">
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField label="Título do trabalho">
                  <input
                  name="portfolioTitle"
                    type="text"
                    value={formData.title}
                    onChange={(e) =>
                      setFormData({ ...formData, title: e.target.value })
                    }
                    placeholder="Ex: Maquiagem social iluminada"
                    className="w-full px-3 sm:px-4 py-2.5 text-sm sm:text-base border border-[#E8D5C4] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 text-[#2D1A1A] placeholder:text-[#5C3A3A]/35"
                    required
                  />
                </FormField>

                <FormField label="Categoria">
                  <input
                  name="portfolioCategory"
                    type="text"
                    value={formData.category}
                    onChange={(e) =>
                      setFormData({ ...formData, category: e.target.value })
                    }
                    placeholder="Ex: Noiva, Social, Ensaio..."
                    className="w-full px-3 sm:px-4 py-2.5 text-sm sm:text-base border border-[#E8D5C4] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 text-[#2D1A1A] placeholder:text-[#5C3A3A]/35"
                    required
                  />
                </FormField>
              </div>

              <div>
                <p className="text-xs text-[#5C3A3A]/55 mb-2">
                  Sugestões de categoria
                </p>

                <div className="flex flex-wrap gap-2">
                  {categorySuggestions.map((category) => (
                    <button
                      key={category}
                      type="button"
                      onClick={() => setFormData({ ...formData, category })}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                        formData.category === category
                          ? 'bg-[#9B4D6B] text-white border-[#9B4D6B]'
                          : 'bg-[#FFFDFB] text-[#5C3A3A] border-[#E8D5C4] hover:bg-[#F9F1F5]'
                      }`}
                    >
                      {category}
                    </button>
                  ))}
                </div>
              </div>

              <FormField label="Descrição curta">
                <textarea
                  name="portfolioDescription"
                  value={formData.description || ''}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                  rows={4}
                  placeholder="Ex: Produção leve e elegante para evento noturno, com pele iluminada e olhos marcantes."
                  className="w-full px-3 sm:px-4 py-2.5 text-sm sm:text-base border border-[#E8D5C4] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 resize-none text-[#2D1A1A] placeholder:text-[#5C3A3A]/35"
                />
              </FormField>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex items-center gap-3 p-3 border border-[#E8D5C4] rounded-xl cursor-pointer hover:bg-[#F9F1F5]">
                  <input
                  name="portfolioFeatured"
                    type="checkbox"
                    checked={formData.featured}
                    onChange={(e) =>
                      setFormData({ ...formData, featured: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#9B4D6B]"
                  />

                  <div>
                    <span className="text-sm font-semibold text-[#2D1A1A]">
                      Marcar como destaque
                    </span>

                    <p className="text-xs text-[#5C3A3A]/55">
                      Aparece com mais prioridade no site.
                    </p>
                  </div>
                </label>

                <label className="flex items-center gap-3 p-3 border border-[#E8D5C4] rounded-xl cursor-pointer hover:bg-[#F9F1F5]">
                  <input
                  name="portfolioActive"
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
            </div>

            <div className="space-y-4">
              <FormField label="Imagens do trabalho">
                <label className="flex flex-col items-center justify-center gap-2 w-full min-h-40 px-4 py-6 border-2 border-dashed border-[#E8D5C4] rounded-2xl cursor-pointer hover:border-[#9B4D6B] hover:bg-[#F9F1F5] transition-colors text-center bg-[#FFFDFB]">
                  <Upload className="w-8 h-8 text-[#9B4D6B]" />

                  <span className="text-sm font-semibold text-[#2D1A1A]">
                    {uploadingImages ? 'Enviando imagem...' : 'Selecionar imagens'}
                  </span>

                  <span className="text-xs text-[#5C3A3A]/55">
                    JPG, PNG ou WEBP até 2 MB
                  </span>

                  <input
                  name="portfolioImages"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    onChange={onUploadImages}
                    disabled={uploadingImages || savingItem}
                    className="hidden"
                  />
                </label>
              </FormField>

              {formData.images.length > 0 ? (
                <div>
                  <p className="text-xs text-[#5C3A3A]/55 mb-2">
                    Clique em “Capa” para escolher a imagem principal.
                  </p>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-3">
                    {formData.images.map((imageUrl, index) => (
                      <div
                        key={`${imageUrl}-${index}`}
                        className="relative aspect-square rounded-2xl overflow-hidden bg-[#F9F1F5] border border-[#E8D5C4] group"
                      >
                        <img
                          src={imageUrl}
                          alt="Imagem do portfólio"
                          className="w-full h-full object-cover"
                        />

                        {index === 0 && (
                          <span className="absolute left-2 top-2 px-2 py-1 rounded-full bg-[#C9A84C] text-white text-[10px] font-bold">
                            CAPA
                          </span>
                        )}

                        <div className="absolute inset-x-2 bottom-2 flex gap-2">
                          <button
                            type="button"
                            onClick={() => onSetCoverImage(imageUrl)}
                            className="flex-1 py-1.5 rounded-lg bg-white/90 text-[#9B4D6B] text-[11px] font-bold hover:bg-white"
                          >
                            Capa
                          </button>

                          <button
                            type="button"
                            onClick={() => onRemoveImage(imageUrl)}
                            className="w-8 rounded-lg bg-[#BE123C] text-white flex items-center justify-center hover:bg-[#9F1239]"
                            aria-label="Remover imagem"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-[#E8D5C4] bg-[#F9F1F5] p-5 text-center">
                  <ImageIcon className="w-8 h-8 text-[#9B4D6B] mx-auto mb-2" />

                  <p className="text-sm text-[#5C3A3A]/70">
                    Nenhuma imagem adicionada ainda.
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-5 mt-5 border-t border-[#E8D5C4]">
            <button
              type="button"
              onClick={requestClose}
              disabled={savingItem || uploadingImages}
              className="w-full sm:flex-1 py-2.5 sm:py-3 border border-[#E8D5C4] rounded-xl hover:bg-[#F9F1F5] text-sm sm:text-base text-[#5C3A3A] font-semibold disabled:opacity-60"
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={savingItem || uploadingImages}
              className="w-full sm:flex-1 py-2.5 sm:py-3 bg-[#9B4D6B] text-white rounded-xl hover:bg-[#7C3254] disabled:bg-[#9B4D6B]/45 disabled:cursor-not-allowed text-sm sm:text-base font-semibold"
            >
              {uploadingImages
                ? 'Enviando imagem...'
                : savingItem
                  ? 'Salvando...'
                  : editingItem
                    ? 'Salvar Alterações'
                    : 'Criar Trabalho'}
            </button>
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

function PortfolioSkeleton() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6">
      {Array.from({ length: 6 }).map((_, index) => (
        <div
          key={index}
          className="bg-white rounded-2xl shadow-sm border border-[#E8D5C4] overflow-hidden"
        >
          <div className="h-52 bg-[#F9F1F5] animate-pulse" />

          <div className="p-5 sm:p-6">
            <div className="h-3 w-20 rounded bg-[#F9F1F5] animate-pulse mb-3" />
            <div className="h-5 w-40 rounded bg-[#F9F1F5] animate-pulse mb-3" />
            <div className="h-3 w-full rounded bg-[#F9F1F5] animate-pulse mb-2" />
            <div className="h-3 w-4/5 rounded bg-[#F9F1F5] animate-pulse mb-4" />
            <div className="grid grid-cols-2 gap-2">
              <div className="h-10 rounded-xl bg-[#F9F1F5] animate-pulse" />
              <div className="h-10 rounded-xl bg-[#F9F1F5] animate-pulse" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
