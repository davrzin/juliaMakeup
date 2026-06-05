import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type Dispatch,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type SetStateAction,
} from "react";
import {
  Edit,
  ExternalLink,
  Eye,
  Globe2,
  Image as ImageIcon,
  Images,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  SlidersHorizontal,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { ConfirmActionDialog } from "../ui/ConfirmActionDialog";
import { SegmentedTabs } from "../ui/SegmentedTabs";
import { EmptyState } from "./EmptyState";
import { toast } from "sonner";
import {
  content,
  type PortfolioInput,
  type PortfolioRecord,
} from "../../../utils/api";
import { AdminModalOverlay } from "../ui/AdminModalOverlay";
import { LoadingButton } from "../ui/LoadingButton";

type PortfolioFilter = "all" | "active" | "inactive" | "featured";

const categorySuggestions = [
  "Social",
  "Noiva",
  "Madrinha",
  "Formatura",
  "Ensaio",
  "Editorial",
];

const getErrorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

const normalizeText = (value: string) => {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
};

const PORTFOLIO_POSITION_HASH = "#portfolio-position=";
const DEFAULT_PORTFOLIO_IMAGE_POSITION = { x: 50, y: 50 };

type PortfolioImagePosition = {
  x: number;
  y: number;
};

const clampImagePosition = (value: number) =>
  Math.max(0, Math.min(100, Math.round(value)));

const getPortfolioImageSrc = (imageValue: string) => {
  const [src] = imageValue.split(PORTFOLIO_POSITION_HASH);
  return src || imageValue;
};

const getPortfolioImagePosition = (
  imageValue: string,
): PortfolioImagePosition => {
  const [, rawPosition] = imageValue.split(PORTFOLIO_POSITION_HASH);

  if (!rawPosition) {
    return DEFAULT_PORTFOLIO_IMAGE_POSITION;
  }

  const [rawX, rawY] = rawPosition.split(",");
  const x = Number(rawX);
  const y = Number(rawY);

  return {
    x: Number.isFinite(x)
      ? clampImagePosition(x)
      : DEFAULT_PORTFOLIO_IMAGE_POSITION.x,
    y: Number.isFinite(y)
      ? clampImagePosition(y)
      : DEFAULT_PORTFOLIO_IMAGE_POSITION.y,
  };
};

const getPortfolioImageObjectPosition = (imageValue: string) => {
  const position = getPortfolioImagePosition(imageValue);
  return `${position.x}% ${position.y}%`;
};

const buildPortfolioImageValue = (
  imageValue: string,
  position = DEFAULT_PORTFOLIO_IMAGE_POSITION,
) => {
  const src = getPortfolioImageSrc(imageValue);
  return `${src}${PORTFOLIO_POSITION_HASH}${clampImagePosition(position.x)},${clampImagePosition(position.y)}`;
};

export function PortfolioManager() {
  const [items, setItems] = useState<PortfolioRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState<PortfolioRecord | null>(null);
  const [deleteItemId, setDeleteItemId] = useState<string | null>(null);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [savingItem, setSavingItem] = useState(false);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<PortfolioFilter>("all");

  const [formData, setFormData] = useState<PortfolioInput>({
    title: "",
    description: "",
    images: [],
    category: "",
    featured: false,
    active: true,
  });

  useEffect(() => {
    loadPortfolio();
  }, []);

  const loadPortfolio = async (options?: {
    silent?: boolean;
    forceRefresh?: boolean;
  }) => {
    const silent = options?.silent ?? false;
    const forceRefresh = options?.forceRefresh ?? false;

    if (silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setLoadError("");

    try {
      const data = await content.admin.portfolio.list({ forceRefresh });

      setItems(data);
    } catch (error: unknown) {
      console.error("Erro ao carregar portfólio:", error);
      setLoadError(getErrorMessage(error, "Erro ao carregar portfólio."));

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
          `${item.title} ${item.description ?? ""} ${item.category}`,
        );

        return searchable.includes(searchValue);
      });
    }

    if (filter === "active") {
      result = result.filter((item) => item.active);
    }

    if (filter === "inactive") {
      result = result.filter((item) => !item.active);
    }

    if (filter === "featured") {
      result = result.filter((item) => item.featured);
    }

    result.sort((a, b) => {
      if (a.active !== b.active) {
        return a.active ? -1 : 1;
      }

      if (a.featured !== b.featured) {
        return a.featured ? -1 : 1;
      }

      return a.title.localeCompare(b.title, "pt-BR");
    });

    return result;
  }, [items, search, filter]);

  const summary = useMemo(() => {
    return {
      total: items.length,
      active: items.filter((item) => item.active).length,
      inactive: items.filter((item) => !item.active).length,
      featured: items.filter((item) => item.featured).length,
      images: items.reduce(
        (total, item) => total + (item.images?.length || 0),
        0,
      ),
    };
  }, [items]);

  const resetForm = () => {
    setFormData({
      title: "",
      description: "",
      images: [],
      category: "",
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
      description: item.description || "",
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
      toast.success("Item do portfólio excluído com sucesso.");
      setDeleteItemId(null);
      await loadPortfolio({ silent: true, forceRefresh: true });
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Erro ao excluir item do portfólio"));
    }
  };

  const handleUploadImages = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);

    if (files.length === 0) return;

    const invalidFile = files.find((file) => file.size > 10 * 1024 * 1024);

    if (invalidFile) {
      toast.error(`A imagem "${invalidFile.name}" ultrapassa 10 MB.`);
      event.target.value = "";
      return;
    }

    setUploadingImages(true);

    try {
      const uploadedUrls: string[] = [];

      for (const file of files) {
        const response = await content.admin.uploadImage(file);
        uploadedUrls.push(buildPortfolioImageValue(response.url));
      }

      setFormData((current) => ({
        ...current,
        images: [...current.images, ...uploadedUrls],
      }));

      event.target.value = "";
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Erro ao enviar imagem"));
    } finally {
      setUploadingImages(false);
    }
  };

  const handleRemoveImage = (imageUrl: string) => {
    const targetSrc = getPortfolioImageSrc(imageUrl);

    setFormData((current) => ({
      ...current,
      images: current.images.filter(
        (url) => getPortfolioImageSrc(url) !== targetSrc,
      ),
    }));
  };

  const handleSetCoverImage = (imageUrl: string) => {
    const targetSrc = getPortfolioImageSrc(imageUrl);

    setFormData((current) => {
      const selectedImage =
        current.images.find((url) => getPortfolioImageSrc(url) === targetSrc) ??
        imageUrl;

      return {
        ...current,
        images: [
          selectedImage,
          ...current.images.filter(
            (url) => getPortfolioImageSrc(url) !== targetSrc,
          ),
        ],
      };
    });
  };

  const handleUpdateImagePosition = (
    imageUrl: string,
    nextPosition: Partial<PortfolioImagePosition>,
  ) => {
    const targetSrc = getPortfolioImageSrc(imageUrl);

    setFormData((current) => ({
      ...current,
      images: current.images.map((url) => {
        if (getPortfolioImageSrc(url) !== targetSrc) {
          return url;
        }

        const currentPosition = getPortfolioImagePosition(url);

        return buildPortfolioImageValue(url, {
          x: nextPosition.x ?? currentPosition.x,
          y: nextPosition.y ?? currentPosition.y,
        });
      }),
    }));
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!formData.title.trim()) {
      toast.error("Informe o título do trabalho.");
      return;
    }

    if (!formData.category.trim()) {
      toast.error("Informe a categoria do trabalho.");
      return;
    }

    if (formData.images.length === 0) {
      toast.error("Adicione pelo menos uma imagem ao trabalho.");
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
      toast.success(
        editingItem
          ? "Item do portfólio atualizado com sucesso."
          : "Item do portfólio criado com sucesso.",
      );
      await loadPortfolio({ silent: true, forceRefresh: true });
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Erro ao salvar item do portfólio"));
    } finally {
      setSavingItem(false);
    }
  };

  const clearFilters = () => {
    setSearch("");
    setFilter("all");
  };

  const hasFilters = search.trim() || filter !== "all";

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
            Organize os trabalhos exibidos no site, com imagens, categorias e
            destaques.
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
            href="/#portfolio"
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
            Novo Trabalho
          </button>
        </div>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-3 lg:grid-cols-3">
        <div className="rounded-2xl border border-[#E8D5C4] bg-white p-4 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F9F1F5] text-[#9B4D6B]">
              <Globe2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#2D1A1A]">
                Área ligada ao site público
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#5C3A3A]/60">
                Itens ativos aparecem no portfólio da página inicial. Use
                inativos para guardar trabalhos sem publicar.
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8D5C4] bg-white p-4 shadow-sm">
          <p className="text-sm font-bold text-[#2D1A1A]">Ordem inteligente</p>
          <p className="mt-1 text-xs leading-relaxed text-[#5C3A3A]/60">
            Destaques aparecem primeiro, depois os trabalhos ativos. Isso deixa
            o site mais organizado sem precisar reordenar tudo manualmente.
          </p>
        </div>

        <div className="rounded-2xl border border-[#EFD991] bg-[#FFF8E6] p-4 shadow-sm">
          <p className="text-sm font-bold text-[#8A6517]">Dica de qualidade</p>
          <p className="mt-1 text-xs leading-relaxed text-[#8A6517]/80">
            Prefira imagens verticais ou quadradas, bem iluminadas e com
            maquiagem em destaque. Isso melhora o visual do site.
          </p>
        </div>
      </div>

      {loadError && (
        <div className="mb-5 rounded-2xl border border-[#FECACA] bg-[#FFF1F2] p-4 text-[#BE123C]">
          <p className="text-sm font-semibold">{loadError}</p>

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
          onClick={() => setFilter("all")}
        />

        <SummaryCard
          title="Ativos no site"
          value={summary.active}
          icon={<Eye className="w-5 h-5" />}
          className="bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]"
          loading={loading}
          onClick={() => setFilter("active")}
        />

        <SummaryCard
          title="Destaques"
          value={summary.featured}
          icon={<Star className="w-5 h-5" />}
          className="bg-[#FFF8E6] text-[#8A6517] border-[#EFD991]"
          loading={loading}
          onClick={() => setFilter("featured")}
        />

        <SummaryCard
          title="Imagens cadastradas"
          value={summary.images}
          icon={<ImageIcon className="w-5 h-5" />}
          className="bg-[#FFFDFB] text-[#2D1A1A] border-[#E8D5C4]"
          loading={loading}
          onClick={() => setFilter("all")}
        />
      </div>

      <div className="mb-5 bg-white rounded-2xl border border-[#E8D5C4] shadow-sm p-4">
        <div className="mb-4">
          <SegmentedTabs
            value={filter}
            onChange={(v) => setFilter(v as PortfolioFilter)}
            options={[
              { value: "all", label: `Todos (${summary.total})` },
              { value: "active", label: `Ativos (${summary.active})` },
              { value: "inactive", label: `Inativos (${summary.inactive})` },
              { value: "featured", label: `Destaques (${summary.featured})` },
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
                    src={getPortfolioImageSrc(item.images[0])}
                    alt={item.title}
                    className="block w-full h-full max-w-full object-cover"
                    style={{
                      objectPosition: getPortfolioImageObjectPosition(
                        item.images[0],
                      ),
                    }}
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
                        ? "bg-[#F0FDF4] text-[#15803D]"
                        : "bg-[#F3F4F6] text-[#4B5563]"
                    }`}
                  >
                    {item.active ? "Ativo" : "Inativo"}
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
            Essa ação remove <strong>{itemToDelete?.title ?? ""}</strong> do
            portfólio.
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
          onUpdateImagePosition={handleUpdateImagePosition}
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
  onUpdateImagePosition: (
    imageUrl: string,
    nextPosition: Partial<PortfolioImagePosition>,
  ) => void;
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
  onUpdateImagePosition,
}: PortfolioFormModalProps) {
  const coverImage = formData.images[0];
  const coverPosition = coverImage
    ? getPortfolioImagePosition(coverImage)
    : DEFAULT_PORTFOLIO_IMAGE_POSITION;

  return (
    <AdminModalOverlay onClose={onClose} zIndex="z-[80]">
      {({ requestClose }) => (
        <div className="flex h-[94dvh] w-full max-w-[94rem] flex-col overflow-hidden rounded-t-[1.5rem] border border-[#E8D5C4] bg-[#FFFDFB] shadow-2xl sm:h-[88svh] sm:rounded-[1.75rem]">
          <div className="shrink-0 border-b border-[#E8D5C4] bg-white/95 px-4 py-3 sm:px-6">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="mb-1 flex items-center gap-3">
                  <div className="h-px w-8 bg-[#C9A84C]" />
                  <span className="text-[11px] font-bold uppercase tracking-[0.28em] text-[#C9A84C]">
                    Portfólio
                  </span>
                </div>

                <h3 className="text-xl font-bold leading-tight text-[#2D1A1A] sm:text-2xl">
                  {editingItem ? "Editar trabalho" : "Novo trabalho"}
                </h3>

                <p className="mt-1 max-w-3xl text-sm leading-relaxed text-[#5C3A3A]/62">
                  Cadastre o trabalho e ajuste como a foto aparece no portfólio
                  da página inicial.
                </p>
              </div>

              <button
                type="button"
                onClick={requestClose}
                disabled={savingItem || uploadingImages}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#E8D5C4] bg-white text-[#5C3A3A] transition-colors hover:bg-[#F9F1F5] disabled:opacity-60"
                aria-label="Fechar"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-[#FFF7FB] px-3 py-3 sm:px-6 sm:py-4 xl:overflow-hidden">
              <div className="grid min-h-full grid-cols-1 gap-4 xl:h-full xl:min-h-0 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] xl:gap-5">
                <section className="flex min-h-0 flex-col gap-3 xl:gap-4 xl:overflow-hidden">
                  <div className="rounded-[1.6rem] border border-[#E8D5C4] bg-white p-4 shadow-sm">
                    <div className="mb-4 flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#F9F1F5] text-[#9B4D6B]">
                        <Edit className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-base font-bold text-[#2D1A1A]">
                          Dados do trabalho
                        </h4>
                        <p className="text-xs text-[#5C3A3A]/58">
                          Informações exibidas no card do portfólio.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      <FormField label="Título">
                        <input
                          name="portfolioTitle"
                          type="text"
                          value={formData.title}
                          onChange={(e) =>
                            setFormData({ ...formData, title: e.target.value })
                          }
                          placeholder="Ex: Maquiagem de noiva"
                          className="w-full rounded-2xl border border-[#E8D5C4] bg-white px-4 py-3 text-sm text-[#2D1A1A] placeholder:text-[#5C3A3A]/35 focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30"
                          required
                        />
                      </FormField>

                      <FormField label="Categoria">
                        <input
                          name="portfolioCategory"
                          type="text"
                          value={formData.category}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              category: e.target.value,
                            })
                          }
                          placeholder="Noiva, Social, Editorial"
                          className="w-full rounded-2xl border border-[#E8D5C4] bg-white px-4 py-3 text-sm text-[#2D1A1A] placeholder:text-[#5C3A3A]/35 focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30"
                          required
                        />
                      </FormField>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {categorySuggestions.map((category) => (
                        <button
                          key={category}
                          type="button"
                          onClick={() => setFormData({ ...formData, category })}
                          className={`rounded-full border px-3.5 py-2 text-xs font-bold transition-colors ${
                            formData.category === category
                              ? "border-[#9B4D6B] bg-[#9B4D6B] text-white shadow-sm"
                              : "border-[#E8D5C4] bg-[#FFFDFB] text-[#5C3A3A] hover:bg-[#F9F1F5]"
                          }`}
                        >
                          {category}
                        </button>
                      ))}
                    </div>

                    <div className="mt-3">
                      <FormField label="Descrição curta">
                        <textarea
                          name="portfolioDescription"
                          value={formData.description || ""}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              description: e.target.value,
                            })
                          }
                          rows={3}
                          placeholder="Ex: Produção elegante para noiva, com pele iluminada."
                          className="w-full resize-none rounded-2xl border border-[#E8D5C4] bg-white px-4 py-3 text-sm text-[#2D1A1A] placeholder:text-[#5C3A3A]/35 focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30"
                        />
                      </FormField>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="flex cursor-pointer items-center gap-3 rounded-[1.4rem] border border-[#E8D5C4] bg-white p-4 shadow-sm transition-colors hover:bg-[#F9F1F5]">
                      <input
                        name="portfolioFeatured"
                        type="checkbox"
                        checked={formData.featured}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            featured: e.target.checked,
                          })
                        }
                        className="h-4 w-4 accent-[#9B4D6B]"
                      />
                      <div className="min-w-0">
                        <span className="text-sm font-bold text-[#2D1A1A]">
                          Destaque
                        </span>
                        <p className="text-xs text-[#5C3A3A]/55">
                          Prioridade no portfólio.
                        </p>
                      </div>
                    </label>

                    <label className="flex cursor-pointer items-center gap-3 rounded-[1.4rem] border border-[#E8D5C4] bg-white p-4 shadow-sm transition-colors hover:bg-[#F9F1F5]">
                      <input
                        name="portfolioActive"
                        type="checkbox"
                        checked={formData.active}
                        onChange={(e) =>
                          setFormData({ ...formData, active: e.target.checked })
                        }
                        className="h-4 w-4 accent-[#9B4D6B]"
                      />
                      <div className="min-w-0">
                        <span className="text-sm font-bold text-[#2D1A1A]">
                          Exibir no site
                        </span>
                        <p className="text-xs text-[#5C3A3A]/55">
                          Desmarque para ocultar.
                        </p>
                      </div>
                    </label>
                  </div>

                  <div className="min-h-0 flex-1 rounded-[1.6rem] border border-[#E8D5C4] bg-white p-4 shadow-sm">
                    <PortfolioImageLibrary
                      images={formData.images}
                      uploadingImages={uploadingImages}
                      savingItem={savingItem}
                      onUploadImages={onUploadImages}
                      onRemoveImage={onRemoveImage}
                      onSetCoverImage={onSetCoverImage}
                    />
                  </div>
                </section>

                <section className="flex min-h-0 flex-col rounded-[1.45rem] border border-[#E8D5C4] bg-white p-3 shadow-sm sm:rounded-[1.7rem] sm:p-4 xl:overflow-hidden">
                  <div className="mb-3 flex items-start justify-between gap-4">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-[0.26em] text-[#C9A84C]">
                        Portfólio da página inicial
                      </p>
                      <h4 className="mt-1 text-lg font-bold text-[#2D1A1A]">
                        Corte da foto no card real
                      </h4>
                      <p className="mt-1 text-xs leading-relaxed text-[#5C3A3A]/60">
                        A prévia abaixo usa a mesma proporção, sobreposição e textos do card exibido no site.
                      </p>
                    </div>

                    <span className="shrink-0 rounded-full border border-[#E8D5C4] bg-[#FFFDFB] px-3 py-1 text-[11px] font-bold text-[#9B4D6B]">
                      {coverImage ? "Com imagem" : "Sem imagem"}
                    </span>
                  </div>

                  <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-4">
                    <div className="flex min-h-0 items-center justify-center rounded-[1.35rem] bg-[#FFF7FB] p-2 sm:rounded-[1.6rem] sm:p-3">
                      <PortfolioSiteCardPreview
                        imageUrl={coverImage}
                        title={formData.title}
                        category={formData.category}
                        description={formData.description || ""}
                        featured={formData.featured}
                      />
                    </div>

                    <div className="flex min-h-0 flex-col justify-center rounded-[1.35rem] border border-[#E8D5C4] bg-[#FFFDFB] p-3 sm:rounded-[1.5rem] sm:p-4">
                      <div className="mb-4 flex items-center gap-2 text-[#9B4D6B]">
                        <SlidersHorizontal className="h-4 w-4" />
                        <span className="text-[11px] font-bold uppercase tracking-[0.18em]">
                          Ajustar foto
                        </span>
                      </div>

                      {coverImage ? (
                        <div className="space-y-4">
                          <MiniPositionControl
                            label="Horizontal"
                            value={coverPosition.x}
                            onChange={(value) =>
                              onUpdateImagePosition(coverImage, { x: value })
                            }
                          />

                          <MiniPositionControl
                            label="Vertical"
                            value={coverPosition.y}
                            onChange={(value) =>
                              onUpdateImagePosition(coverImage, { y: value })
                            }
                          />
                        </div>
                      ) : (
                        <p className="rounded-2xl border border-dashed border-[#E8D5C4] bg-[#FFF7FB] p-4 text-sm leading-relaxed text-[#5C3A3A]/65">
                          Envie pelo menos uma foto para liberar o ajuste.
                        </p>
                      )}
                    </div>
                  </div>
                </section>
              </div>
            </div>

            <div className="shrink-0 border-t border-[#E8D5C4] bg-white/95 px-4 py-3 sm:px-6">
              <div className="flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={requestClose}
                  disabled={savingItem || uploadingImages}
                  className="w-full rounded-2xl border border-[#E8D5C4] px-5 py-3 text-sm font-bold text-[#5C3A3A] transition-colors hover:bg-[#F9F1F5] disabled:opacity-60 sm:flex-1"
                >
                  Cancelar
                </button>

                <LoadingButton
                  type="submit"
                  loading={savingItem || uploadingImages}
                  loadingLabel={
                    uploadingImages
                      ? "Enviando imagens..."
                      : editingItem
                        ? "Salvando alterações..."
                        : "Criando trabalho..."
                  }
                  disabled={savingItem || uploadingImages}
                  className="w-full rounded-2xl bg-[#9B4D6B] px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-[#7C3254] disabled:cursor-not-allowed disabled:bg-[#9B4D6B]/45 sm:flex-1"
                >
                  {editingItem ? "Salvar alterações" : "Criar trabalho"}
                </LoadingButton>
              </div>
            </div>
          </form>
        </div>
      )}
    </AdminModalOverlay>
  );
}

interface PortfolioImageLibraryProps {
  images: string[];
  uploadingImages: boolean;
  savingItem: boolean;
  onUploadImages: (event: ChangeEvent<HTMLInputElement>) => void;
  onRemoveImage: (imageUrl: string) => void;
  onSetCoverImage: (imageUrl: string) => void;
}

function PortfolioImageLibrary({
  images,
  uploadingImages,
  savingItem,
  onUploadImages,
  onRemoveImage,
  onSetCoverImage,
}: PortfolioImageLibraryProps) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#C9A84C]">
            Galeria
          </p>
          <h4 className="mt-1 text-base font-bold text-[#2D1A1A]">Imagens</h4>
        </div>

        <span className="shrink-0 rounded-full bg-[#F9F1F5] px-3 py-1 text-[11px] font-bold text-[#9B4D6B]">
          {images.length} imagem(ns)
        </span>
      </div>

      <label className="mb-3 flex min-h-20 w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-[#E8D5C4] bg-[#FFFDFB] px-4 py-4 text-center transition-colors hover:border-[#9B4D6B] hover:bg-[#F9F1F5]">
        <Upload className="h-6 w-6 text-[#9B4D6B]" />
        <span className="text-sm font-bold text-[#2D1A1A]">
          {uploadingImages ? "Enviando..." : "Selecionar imagens"}
        </span>
        <span className="text-xs text-[#5C3A3A]/55">
          JPG, PNG ou WEBP até 10 MB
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

      {images.length > 0 ? (
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
          {images.map((imageUrl, index) => (
            <div
              key={`${getPortfolioImageSrc(imageUrl)}-${index}`}
              className="grid grid-cols-[4.75rem_1fr] gap-3 rounded-2xl border border-[#E8D5C4] bg-[#FFFDFB] p-3"
            >
              <div className="relative h-20 overflow-hidden rounded-2xl bg-[#F9F1F5]">
                <img
                  src={getPortfolioImageSrc(imageUrl)}
                  alt="Imagem do portfólio"
                  draggable={false}
                  className="block h-full w-full object-cover"
                  style={{
                    objectPosition: getPortfolioImageObjectPosition(imageUrl),
                  }}
                />
                {index === 0 ? (
                  <span className="absolute left-1.5 top-1.5 rounded-full bg-[#C9A84C] px-2 py-1 text-[8px] font-bold text-white">
                    CAPA
                  </span>
                ) : null}
              </div>

              <div className="min-w-0 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#2D1A1A]">
                      {index === 0 ? "Imagem principal" : `Imagem ${index + 1}`}
                    </p>
                    <p className="text-xs text-[#5C3A3A]/55">
                      {index === 0
                        ? "Aparece no card do site"
                        : "Pode virar principal"}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onRemoveImage(imageUrl)}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FFF1F2] text-[#BE123C] transition-colors hover:bg-[#FFE4E6]"
                    aria-label="Remover imagem"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onSetCoverImage(imageUrl)}
                  disabled={index === 0}
                  className="w-full rounded-xl border border-[#E8D5C4] px-3 py-2 text-xs font-bold text-[#9B4D6B] transition-colors hover:bg-[#F9F1F5] disabled:cursor-default disabled:bg-[#F9F1F5] disabled:text-[#5C3A3A]/45"
                >
                  {index === 0 ? "Imagem principal" : "Usar como principal"}
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center rounded-2xl border border-[#E8D5C4] bg-[#F9F1F5] p-5 text-center">
          <ImageIcon className="mb-2 h-8 w-8 text-[#9B4D6B]" />
          <p className="text-sm text-[#5C3A3A]/70">
            Nenhuma imagem adicionada ainda.
          </p>
        </div>
      )}
    </div>
  );
}

interface MiniPositionControlProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
}

function MiniPositionControl({
  label,
  value,
  onChange,
}: MiniPositionControlProps) {
  const sliderId = `portfolio-${normalizeText(label).replace(/[^a-z0-9]+/g, "-")}`;
  const trackRef = useRef<HTMLDivElement | null>(null);
  const draggingPointerRef = useRef<number | null>(null);

  const updateFromClientX = (clientX: number) => {
    const track = trackRef.current;
    if (!track) return;

    const rect = track.getBoundingClientRect();
    if (rect.width <= 0) return;

    const percentage = ((clientX - rect.left) / rect.width) * 100;
    onChange(clampImagePosition(percentage));
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;

    event.preventDefault();
    event.stopPropagation();

    draggingPointerRef.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    updateFromClientX(event.clientX);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (draggingPointerRef.current !== event.pointerId) return;

    event.preventDefault();
    event.stopPropagation();
    updateFromClientX(event.clientX);
  };

  const finishPointer = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (draggingPointerRef.current !== event.pointerId) return;

    event.preventDefault();
    event.stopPropagation();

    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // O navegador pode liberar a captura automaticamente.
    }

    draggingPointerRef.current = null;
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 10 : 1;

    if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
      event.preventDefault();
      onChange(clampImagePosition(value - step));
    }

    if (event.key === "ArrowRight" || event.key === "ArrowUp") {
      event.preventDefault();
      onChange(clampImagePosition(value + step));
    }

    if (event.key === "Home") {
      event.preventDefault();
      onChange(0);
    }

    if (event.key === "End") {
      event.preventDefault();
      onChange(100);
    }
  };

  return (
    <div className="select-none">
      <div className="mb-2 flex items-center justify-between gap-3">
        <label
          id={`${sliderId}-label`}
          className="text-xs font-bold uppercase tracking-[0.13em] text-[#5C3A3A]/70"
        >
          {label}
        </label>
        <span className="rounded-full bg-[#F9F1F5] px-2.5 py-1 text-[10px] font-bold text-[#9B4D6B]">
          {value}%
        </span>
      </div>

      <div
        ref={trackRef}
        role="slider"
        aria-labelledby={`${sliderId}-label`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
        tabIndex={0}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishPointer}
        onPointerCancel={finishPointer}
        onLostPointerCapture={() => {
          draggingPointerRef.current = null;
        }}
        onDragStart={(event) => event.preventDefault()}
        onKeyDown={handleKeyDown}
        className="relative flex h-10 w-full cursor-pointer select-none touch-none items-center rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-[#9B4D6B]/25"
        style={{
          WebkitUserSelect: "none",
          userSelect: "none",
          WebkitTouchCallout: "none",
          touchAction: "none",
        }}
      >
        <div className="absolute left-0 right-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-[#EEE1E7] ring-1 ring-[#E8D5C4]" />
        <div
          className="absolute left-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-[#9B4D6B]"
          style={{ width: `${value}%` }}
        />
        <div
          className="absolute top-1/2 h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#9B4D6B] shadow-[0_6px_16px_rgba(155,77,107,0.28)] ring-4 ring-white"
          style={{ left: `${value}%` }}
        />
      </div>
    </div>
  );
}

function PortfolioSiteCardPreview({
  imageUrl,
  title,
  category,
  description,
  featured,
}: {
  imageUrl?: string;
  title: string;
  category: string;
  description: string;
  featured?: boolean;
}) {
  const safeTitle = title.trim() || "Título do trabalho";
  const safeCategory = category.trim() || "Categoria";
  const safeDescription = description.trim() || "Descrição curta do trabalho.";

  return (
    <div className="group relative w-full max-w-[17rem] overflow-hidden rounded-2xl bg-[#E8D5C4] shadow-sm sm:max-w-[22rem] sm:rounded-3xl">
      <div className="aspect-[4/5] overflow-hidden bg-[#E8D5C4]">
        {imageUrl ? (
          <img
            src={getPortfolioImageSrc(imageUrl)}
            alt="Prévia real do card do portfólio"
            draggable={false}
            className="block h-full w-full max-w-full object-cover transition-transform duration-700 group-hover:scale-[1.08]"
            style={{ objectPosition: getPortfolioImageObjectPosition(imageUrl) }}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-[#9B4D6B]">
            <ImageIcon className="h-10 w-10" />
            <span className="text-sm font-semibold">Sem imagem</span>
          </div>
        )}
      </div>

      <div className="absolute inset-0 flex items-end bg-gradient-to-t from-[#1A0D12]/90 via-[#1A0D12]/25 to-transparent opacity-100 transition-opacity duration-500">
        <div className="w-full p-5 sm:p-7">
          <h3 className="font-serif text-lg font-semibold text-white sm:text-xl">
            {safeTitle}
          </h3>

          <p className="mt-1.5 line-clamp-2 text-xs font-light leading-relaxed text-white/70 sm:text-sm">
            {safeDescription}
          </p>

          <span className="mt-4 inline-block rounded-full bg-[#C9A84C]/85 px-4 py-1 text-xs font-medium tracking-wide text-white">
            {safeCategory}
          </span>
        </div>
      </div>

      {featured ? (
        <div className="absolute left-3 top-3 rounded-full bg-[#9B4D6B]/80 px-2.5 py-1 text-[10px] font-medium tracking-wide text-white backdrop-blur-sm sm:left-4 sm:top-4 sm:px-3 sm:text-xs">
          ✦ Destaque
        </div>
      ) : null}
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

function SummaryCard({
  title,
  value,
  icon,
  className,
  loading,
  onClick,
}: SummaryCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`text-left bg-white rounded-2xl shadow-sm hover:shadow-md transition-shadow border p-4 ${className}`}
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold opacity-80">{title}</p>

          {loading ? (
            <div className="h-8 w-16 rounded-lg bg-white/70 animate-pulse mt-2" />
          ) : (
            <p className="text-2xl font-bold mt-1">{value}</p>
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
  variant?: "default" | "success" | "warning" | "gold";
}

function QuickFilterButton({
  label,
  active,
  onClick,
  variant = "default",
}: QuickFilterButtonProps) {
  const activeClass = {
    default: "bg-[#9B4D6B] text-white border-[#9B4D6B]",
    success: "bg-[#15803D] text-white border-[#15803D]",
    warning: "bg-[#A0761B] text-white border-[#A0761B]",
    gold: "bg-[#C9A84C] text-white border-[#C9A84C]",
  }[variant];

  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors ${
        active
          ? activeClass
          : "bg-white border-[#E8D5C4] text-[#5C3A3A] hover:bg-[#F9F1F5]"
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
