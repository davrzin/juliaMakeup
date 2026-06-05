import { useEffect, useState, type ChangeEvent, type DragEvent, type FormEvent, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import {
  CheckCircle,
  Image as ImageIcon,
  Monitor,
  Move,
  RefreshCw,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Smartphone,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { content } from '../../../utils/api';
import { LoadingButton } from '../ui/LoadingButton';

const DEFAULT_HERO_IMAGE = 'https://images.unsplash.com/photo-1487412947147-5cebf100ffc2?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1920';
const DEFAULT_HERO_POSITION_X = 60;
const DEFAULT_HERO_POSITION_Y = 50;

const getErrorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_IMAGE_SIZE_MB = 10;
const MAX_IMAGE_SIZE_BYTES = MAX_IMAGE_SIZE_MB * 1024 * 1024;

const clampPosition = (value: number) => Math.max(0, Math.min(100, Math.round(value)));

interface HeroPreviewProps {
  title: string;
  subtitle: string;
  icon: ReactNode;
  imageUrl: string;
  objectPosition: string;
  mode: 'desktop' | 'mobile';
  onPointerDown: (event: PointerEvent<HTMLDivElement>) => void;
  onPointerMove: (event: PointerEvent<HTMLDivElement>) => void;
  onPointerUp: () => void;
}

function HeroPreview({
  title,
  subtitle,
  icon,
  imageUrl,
  objectPosition,
  mode,
  onPointerDown,
  onPointerMove,
  onPointerUp,
}: HeroPreviewProps) {
  const isMobile = mode === 'mobile';

  return (
    <div className={isMobile ? 'w-full max-w-[260px] mx-auto' : 'w-full'}>
      <div className="flex items-center gap-2 mb-3">
        <div className="w-9 h-9 rounded-2xl bg-[#F9F1F5] text-[#9B4D6B] flex items-center justify-center">
          {icon}
        </div>
        <div>
          <h4 className="font-extrabold text-[#2D1A1A] leading-tight">{title}</h4>
          <p className="text-xs text-[#5C3A3A]/60">{subtitle}</p>
        </div>
      </div>

      <div
        role="button"
        tabIndex={0}
        title="Clique ou arraste para ajustar o enquadramento"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className={`group relative overflow-hidden border border-[#E8D5C4] bg-[#1A0D12] shadow-sm cursor-grab active:cursor-grabbing select-none ${
          isMobile ? 'aspect-[9/16] rounded-[2rem]' : 'aspect-video rounded-[1.75rem]'
        }`}
      >
        <img
          src={imageUrl}
          alt={`Prévia ${title.toLowerCase()}`}
          draggable={false}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.01]"
          style={{ objectPosition }}
        />

        <div className="absolute inset-0 bg-gradient-to-r from-[#1A0D12]/90 via-[#1A0D12]/55 to-[#1A0D12]/15" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#1A0D12]/80 via-transparent to-transparent" />

        <div className={isMobile ? 'absolute left-4 right-4 bottom-5' : 'absolute left-6 bottom-6 right-6'}>
          <p className="text-[#EDD9A3] text-[10px] uppercase tracking-[0.22em] mb-2">
            Maquiagem Premium
          </p>
          <p className={`text-white font-serif italic leading-tight ${isMobile ? 'text-2xl' : 'text-4xl max-w-md'}`}>
            Arte que valoriza sua beleza
          </p>
          <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/95 text-[#2D1A1A] px-4 py-2 text-xs font-extrabold shadow-sm">
            <Move className="w-3.5 h-3.5" />
            Arraste para ajustar
          </div>
        </div>
      </div>
    </div>
  );
}

interface PositionSliderProps {
  id: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
  startLabel: string;
  endLabel: string;
  disabled?: boolean;
}

function PositionSlider({
  id,
  label,
  value,
  onChange,
  startLabel,
  endLabel,
  disabled = false,
}: PositionSliderProps) {
  const updateFromPointer = (event: PointerEvent<HTMLDivElement>) => {
    if (disabled) return;

    const rect = event.currentTarget.getBoundingClientRect();
    const nextValue = ((event.clientX - rect.left) / rect.width) * 100;
    onChange(clampPosition(nextValue));
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (disabled) return;

    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    updateFromPointer(event);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (disabled || event.buttons !== 1) return;

    event.preventDefault();
    event.stopPropagation();
    updateFromPointer(event);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;

    const step = event.shiftKey ? 10 : 1;

    if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      event.preventDefault();
      onChange(clampPosition(value - step));
    }

    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      event.preventDefault();
      onChange(clampPosition(value + step));
    }

    if (event.key === 'Home') {
      event.preventDefault();
      onChange(0);
    }

    if (event.key === 'End') {
      event.preventDefault();
      onChange(100);
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-2">
        <label id={`${id}-label`} className="text-sm font-bold text-[#2D1A1A]">
          {label}
        </label>
        <span className="text-xs font-bold text-[#9B4D6B] bg-[#F9F1F5] px-2.5 py-1 rounded-full">
          {value}%
        </span>
      </div>

      <div
        role="slider"
        aria-labelledby={`${id}-label`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
        tabIndex={disabled ? -1 : 0}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onKeyDown={handleKeyDown}
        className={`relative h-7 flex items-center select-none touch-none ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
      >
        <div className="absolute left-0 right-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-[#E5DDD7]" />
        <div
          className="absolute left-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-[#9B4D6B]"
          style={{ width: `${value}%` }}
        />
        <div
          className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#9B4D6B] shadow-[0_4px_14px_rgba(155,77,107,0.28)] ring-4 ring-white transition-transform hover:scale-105 active:scale-95"
          style={{ left: `${value}%` }}
        />
      </div>

      <div className="flex justify-between text-xs text-[#5C3A3A]/55 mt-1">
        <span>{startLabel}</span>
        <span>{endLabel}</span>
      </div>
    </div>
  );
}

export function SiteSettingsManager() {
  const [heroImageUrl, setHeroImageUrl] = useState('');
  const [savedHeroImageUrl, setSavedHeroImageUrl] = useState('');
  const [heroImagePositionX, setHeroImagePositionX] = useState(DEFAULT_HERO_POSITION_X);
  const [heroImagePositionY, setHeroImagePositionY] = useState(DEFAULT_HERO_POSITION_Y);
  const [savedHeroImagePositionX, setSavedHeroImagePositionX] = useState(DEFAULT_HERO_POSITION_X);
  const [savedHeroImagePositionY, setSavedHeroImagePositionY] = useState(DEFAULT_HERO_POSITION_Y);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [draggingPreview, setDraggingPreview] = useState(false);
  const [loadError, setLoadError] = useState('');

  const previewImage = heroImageUrl.trim() || DEFAULT_HERO_IMAGE;
  const objectPosition = `${heroImagePositionX}% ${heroImagePositionY}%`;
  const hasUnsavedChanges =
    heroImageUrl.trim() !== savedHeroImageUrl.trim() ||
    heroImagePositionX !== savedHeroImagePositionX ||
    heroImagePositionY !== savedHeroImagePositionY;
  const usingDefaultImage = !heroImageUrl.trim();
  const isDefaultState =
    usingDefaultImage &&
    heroImagePositionX === DEFAULT_HERO_POSITION_X &&
    heroImagePositionY === DEFAULT_HERO_POSITION_Y;

  const loadSettings = async () => {
    setLoadError('');
    setLoading(true);

    try {
      const settings = await content.admin.getSiteSettings({ forceRefresh: true });
      const currentHeroImage = settings.heroImageUrl ?? '';
      const currentPositionX = settings.heroImagePositionX ?? DEFAULT_HERO_POSITION_X;
      const currentPositionY = settings.heroImagePositionY ?? DEFAULT_HERO_POSITION_Y;

      setHeroImageUrl(currentHeroImage);
      setSavedHeroImageUrl(currentHeroImage);
      setHeroImagePositionX(currentPositionX);
      setHeroImagePositionY(currentPositionY);
      setSavedHeroImagePositionX(currentPositionX);
      setSavedHeroImagePositionY(currentPositionY);
    } catch (error) {
      setLoadError(getErrorMessage(error, 'Não foi possível carregar as configurações.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSettings();
  }, []);

  const validateFile = (file: File) => {
    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      toast.error('Use uma imagem JPG, PNG ou WEBP.');
      return false;
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      toast.error(`A imagem precisa ter até ${MAX_IMAGE_SIZE_MB} MB.`);
      return false;
    }

    return true;
  };

  const uploadFile = async (file: File) => {
    if (!validateFile(file)) return;

    setUploading(true);

    try {
      const uploaded = await content.admin.uploadImage(file);
      setHeroImageUrl(uploaded.url);
      setHeroImagePositionX(50);
      setHeroImagePositionY(50);
      toast.success('Imagem enviada. Agora ajuste o enquadramento e clique em Salvar.');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Erro ao enviar imagem.'));
    } finally {
      setUploading(false);
    }
  };

  const handleUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file) return;

    await uploadFile(file);
    event.target.value = '';
  };

  const handleDrop = async (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setDragging(false);

    const file = event.dataTransfer.files?.[0];

    if (!file) return;

    await uploadFile(file);
  };

  const updatePositionFromPointer = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;

    setHeroImagePositionX(clampPosition(x));
    setHeroImagePositionY(clampPosition(y));
  };

  const handlePreviewPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    setDraggingPreview(true);
    updatePositionFromPointer(event);
  };

  const handlePreviewPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!draggingPreview) return;

    updatePositionFromPointer(event);
  };

  const handlePreviewPointerUp = () => {
    setDraggingPreview(false);
  };

  const resetToDefaultImage = () => {
    setHeroImageUrl('');
    setHeroImagePositionX(DEFAULT_HERO_POSITION_X);
    setHeroImagePositionY(DEFAULT_HERO_POSITION_Y);
  };

  const setRecommendedPosition = () => {
    setHeroImagePositionX(DEFAULT_HERO_POSITION_X);
    setHeroImagePositionY(DEFAULT_HERO_POSITION_Y);
  };

  const setCenteredPosition = () => {
    setHeroImagePositionX(50);
    setHeroImagePositionY(50);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);

    try {
      const settings = await content.admin.updateSiteSettings({
        heroImageUrl: heroImageUrl.trim() || null,
        heroImagePositionX,
        heroImagePositionY,
      });

      const currentHeroImage = settings.heroImageUrl ?? '';
      const currentPositionX = settings.heroImagePositionX ?? DEFAULT_HERO_POSITION_X;
      const currentPositionY = settings.heroImagePositionY ?? DEFAULT_HERO_POSITION_Y;

      setHeroImageUrl(currentHeroImage);
      setSavedHeroImageUrl(currentHeroImage);
      setHeroImagePositionX(currentPositionX);
      setHeroImagePositionY(currentPositionY);
      setSavedHeroImagePositionX(currentPositionX);
      setSavedHeroImagePositionY(currentPositionY);
      toast.success('Foto principal atualizada com sucesso.');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Erro ao salvar configurações.'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-3xl border border-[#E8D5C4] p-8 shadow-sm">
        <div className="flex items-center gap-3 text-[#5C3A3A]/70">
          <RefreshCw className="w-5 h-5 animate-spin text-[#9B4D6B]" />
          Carregando configurações...
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-[#C9A84C] font-semibold">
            Aparência do site
          </p>

          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#2D1A1A] mt-1">
            Foto principal da página inicial
          </h2>

          <p className="text-sm text-[#5C3A3A]/65 mt-2 max-w-2xl">
            Envie a imagem, ajuste o enquadramento do jeito que quiser e confira como ela fica no computador e no celular antes de publicar.
          </p>
        </div>
      </div>

      {loadError && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {loadError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 xl:grid-cols-[0.9fr_1.1fr] gap-6">
        <div className="space-y-4">
          <div className="bg-white rounded-3xl border border-[#E8D5C4] p-5 sm:p-6 shadow-sm">
            <div className="flex items-start gap-3 mb-5">
              <div className="w-11 h-11 rounded-2xl bg-[#F9F1F5] text-[#9B4D6B] flex items-center justify-center shrink-0">
                <Upload className="w-5 h-5" />
              </div>

              <div>
                <h3 className="text-lg font-extrabold text-[#2D1A1A]">
                  Enviar nova foto
                </h3>
                <p className="text-sm text-[#5C3A3A]/65 mt-1">
                  Escolha uma foto do computador. Não precisa colar URL nem mexer em código.
                </p>
              </div>
            </div>

            <label
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              className={`min-h-[190px] rounded-3xl border-2 border-dashed p-5 flex flex-col items-center justify-center text-center cursor-pointer transition ${
                dragging
                  ? 'border-[#9B4D6B] bg-[#F9F1F5]'
                  : 'border-[#E8D5C4] bg-[#FFFDFB] hover:bg-[#F9F1F5] hover:border-[#D8B8C5]'
              }`}
            >
              <div className="w-14 h-14 rounded-2xl bg-white border border-[#E8D5C4] text-[#9B4D6B] flex items-center justify-center shadow-sm">
                {uploading ? (
                  <RefreshCw className="w-6 h-6 animate-spin" />
                ) : (
                  <ImageIcon className="w-6 h-6" />
                )}
              </div>

              <p className="mt-4 text-base font-extrabold text-[#2D1A1A]">
                {uploading ? 'Enviando imagem...' : 'Clique para escolher uma imagem'}
              </p>
              <p className="mt-1 text-sm text-[#5C3A3A]/65">
                Ou arraste a foto para esta área
              </p>
              <p className="mt-3 text-xs text-[#5C3A3A]/55">
                JPG, PNG ou WEBP • até {MAX_IMAGE_SIZE_MB} MB • depois você ajusta o corte na prévia
              </p>

              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleUpload}
                disabled={uploading || saving}
                className="sr-only"
              />
            </label>
          </div>

          <div className="bg-white rounded-3xl border border-[#E8D5C4] p-5 sm:p-6 shadow-sm">
            <div className="flex items-start gap-3 mb-5">
              <div className="w-11 h-11 rounded-2xl bg-[#F9F1F5] text-[#9B4D6B] flex items-center justify-center shrink-0">
                <SlidersHorizontal className="w-5 h-5" />
              </div>

              <div>
                <h3 className="text-lg font-extrabold text-[#2D1A1A]">
                  Ajustar posição da foto
                </h3>
                <p className="text-sm text-[#5C3A3A]/65 mt-1">
                  Arraste a imagem na prévia ou use os controles abaixo.
                </p>
              </div>
            </div>

            <div className="space-y-5">
              <PositionSlider
                id="hero-position-x"
                label="Horizontal"
                value={heroImagePositionX}
                onChange={setHeroImagePositionX}
                startLabel="Mais à esquerda"
                endLabel="Mais à direita"
                disabled={saving || uploading}
              />

              <PositionSlider
                id="hero-position-y"
                label="Vertical"
                value={heroImagePositionY}
                onChange={setHeroImagePositionY}
                startLabel="Mais para cima"
                endLabel="Mais para baixo"
                disabled={saving || uploading}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-5">
              <button
                type="button"
                onClick={setCenteredPosition}
                disabled={saving || uploading}
                className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl border border-[#E8D5C4] text-[#5C3A3A] text-sm font-bold hover:bg-[#F9F1F5] disabled:opacity-50 disabled:cursor-not-allowed transition"
              >
                <Move className="w-4 h-4" />
                Centralizar foto
              </button>

              <button
                type="button"
                onClick={setRecommendedPosition}
                disabled={saving || uploading}
                className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl border border-[#E8D5C4] text-[#5C3A3A] text-sm font-bold hover:bg-[#F9F1F5] disabled:opacity-50 disabled:cursor-not-allowed transition"
              >
                <RotateCcw className="w-4 h-4" />
                Posição recomendada
              </button>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-[#E8D5C4] p-5 sm:p-6 shadow-sm">
            <h3 className="text-base font-extrabold text-[#2D1A1A]">
              Antes de salvar
            </h3>
            <div className="mt-4 space-y-3 text-sm text-[#5C3A3A]/75">
              <div className="flex gap-2">
                <CheckCircle className="w-4 h-4 mt-0.5 text-[#15803D] shrink-0" />
                <p>Confira se o rosto ou a maquiagem ficou bem posicionado no celular.</p>
              </div>
              <div className="flex gap-2">
                <CheckCircle className="w-4 h-4 mt-0.5 text-[#15803D] shrink-0" />
                <p>Confira também a prévia no computador, porque o corte muda conforme a tela.</p>
              </div>
              <div className="flex gap-2">
                <CheckCircle className="w-4 h-4 mt-0.5 text-[#15803D] shrink-0" />
                <p>Depois de ajustar, clique em salvar para publicar no site.</p>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <LoadingButton
              type="submit"
              loading={saving}
              loadingLabel="Salvando e publicando..."
              disabled={uploading || !hasUnsavedChanges}
              leadingIcon={<Save className="w-4 h-4" />}
              className="rounded-2xl bg-[#9B4D6B] px-5 py-3 text-sm font-bold text-white hover:bg-[#7C3254] disabled:opacity-50"
            >
              {hasUnsavedChanges ? 'Salvar e publicar' : 'Tudo salvo'}
            </LoadingButton>

            <button
              type="button"
              onClick={resetToDefaultImage}
              disabled={saving || uploading || isDefaultState}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl border border-[#E8D5C4] text-[#5C3A3A] text-sm font-bold hover:bg-[#F9F1F5] disabled:opacity-50 disabled:cursor-not-allowed transition"
            >
              <RotateCcw className="w-4 h-4" />
              Usar imagem padrão
            </button>
          </div>

          {hasUnsavedChanges && (
            <div className="rounded-2xl border border-[#EFD991] bg-[#FFF8E6] p-4 text-sm font-semibold text-[#8A6517]">
              Você tem uma alteração pendente. Clique em <strong>Salvar e publicar</strong> para aparecer no site.
            </div>
          )}
        </div>

        <div className="bg-white rounded-3xl border border-[#E8D5C4] p-5 sm:p-6 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
            <div className="flex items-center gap-2">
              <ImageIcon className="w-5 h-5 text-[#9B4D6B]" />
              <div>
                <h3 className="font-extrabold text-[#2D1A1A]">Prévia antes de publicar</h3>
                <p className="text-xs text-[#5C3A3A]/60">
                  O mesmo ajuste vale para computador e celular.
                </p>
              </div>
            </div>

            <span className={`w-fit rounded-full px-3 py-1 text-xs font-bold ${usingDefaultImage ? 'bg-[#F3F4F6] text-[#4B5563]' : 'bg-[#F0FDF4] text-[#15803D]'}`}>
              {usingDefaultImage ? 'Imagem padrão' : 'Imagem personalizada'}
            </span>
          </div>

          <div className="space-y-6">
            <HeroPreview
              title="Prévia no computador"
              subtitle="Tela larga, como notebook ou monitor"
              icon={<Monitor className="w-4 h-4" />}
              imageUrl={previewImage}
              objectPosition={objectPosition}
              mode="desktop"
              onPointerDown={handlePreviewPointerDown}
              onPointerMove={handlePreviewPointerMove}
              onPointerUp={handlePreviewPointerUp}
            />

            <HeroPreview
              title="Prévia no celular"
              subtitle="Tela vertical, como Instagram/WhatsApp"
              icon={<Smartphone className="w-4 h-4" />}
              imageUrl={previewImage}
              objectPosition={objectPosition}
              mode="mobile"
              onPointerDown={handlePreviewPointerDown}
              onPointerMove={handlePreviewPointerMove}
              onPointerUp={handlePreviewPointerUp}
            />
          </div>

          <p className="mt-5 text-xs text-[#5C3A3A]/60 leading-relaxed">
            Dica: deixe o detalhe mais importante da foto próximo do centro da prévia. Assim o site fica bonito tanto no computador quanto no celular.
          </p>
        </div>
      </form>
    </div>
  );
}
