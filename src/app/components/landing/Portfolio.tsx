import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { motion } from 'motion/react';
import { content } from '../../../utils/api';
import { ImageWithFallback } from '../figma/ImageWithFallback';
import { PublicModalOverlay } from '../ui/PublicModalOverlay';

interface PortfolioItem {
  id: string;
  title: string;
  description?: string;
  images: string[];
  category: string;
  featured: boolean;
}

const PORTFOLIO_POSITION_HASH = '#portfolio-position=';

const getPortfolioImageSrc = (imageValue: string) => {
  const [src] = imageValue.split(PORTFOLIO_POSITION_HASH);
  return src || imageValue;
};

const getPortfolioImageObjectPosition = (imageValue: string) => {
  const [, rawPosition] = imageValue.split(PORTFOLIO_POSITION_HASH);

  if (!rawPosition) {
    return '50% 50%';
  }

  const [rawX, rawY] = rawPosition.split(',');
  const x = Number(rawX);
  const y = Number(rawY);

  const safeX = Number.isFinite(x) ? Math.max(0, Math.min(100, Math.round(x))) : 50;
  const safeY = Number.isFinite(y) ? Math.max(0, Math.min(100, Math.round(y))) : 50;

  return `${safeX}% ${safeY}%`;
};

export function Portfolio() {
  const [items, setItems] = useState<PortfolioItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState<PortfolioItem | null>(null);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const carouselRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    loadPortfolio();
  }, []);

  useEffect(() => {
    if (!selectedItem) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') {
        setSelectedImageIndex((current) => (
          current === 0 ? selectedItem.images.length - 1 : current - 1
        ));
      }

      if (event.key === 'ArrowRight') {
        setSelectedImageIndex((current) => (
          current === selectedItem.images.length - 1 ? 0 : current + 1
        ));
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedItem]);

  const loadPortfolio = async () => {
    try {
      const data = await content.getPortfolio();
      setItems(data);
    } catch (error: unknown) {
      console.error('Erro ao carregar portfólio:', error);
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  const scrollCarousel = (direction: 'left' | 'right') => {
    const carousel = carouselRef.current;

    if (!carousel) return;

    const scrollAmount = carousel.clientWidth * 0.85;

    carousel.scrollBy({
      left: direction === 'left' ? -scrollAmount : scrollAmount,
      behavior: 'smooth',
    });
  };

  const openGallery = (item: PortfolioItem) => {
    setSelectedItem(item);
    setSelectedImageIndex(0);
  };

  const closeGallery = () => {
    setSelectedItem(null);
    setSelectedImageIndex(0);
  };

  const showPreviousImage = () => {
    if (!selectedItem) return;

    setSelectedImageIndex((current) => (
      current === 0 ? selectedItem.images.length - 1 : current - 1
    ));
  };

  const showNextImage = () => {
    if (!selectedItem) return;

    setSelectedImageIndex((current) => (
      current === selectedItem.images.length - 1 ? 0 : current + 1
    ));
  };

  if (loading || items.length === 0) {
    return null;
  }

  return (
    <section id="portfolio" className="py-20 md:py-28 bg-white overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-10 md:mb-14"
        >
          <div className="flex items-center justify-center gap-3 mb-6">
            <div className="h-px w-10 bg-[#C9A84C]" />
            <span className="text-[#C9A84C] text-xs tracking-[0.22em] uppercase font-medium">
              Portfólio
            </span>
            <div className="h-px w-10 bg-[#C9A84C]" />
          </div>

          <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal text-[#2D1A1A] mb-5">
            Meus trabalhos
          </h2>

          <p className="text-[#5C3A3A]/70 text-base sm:text-lg max-w-2xl mx-auto font-light leading-relaxed">
            Cada produção conta uma história única de beleza, elegância e transformação
          </p>
        </motion.div>

        <div className="flex items-center justify-between gap-3 mb-5">
          <p className="text-sm text-[#5C3A3A]/60">
            Veja alguns trabalhos deslizando para o lado.
          </p>

          <div className="hidden sm:flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollCarousel('left')}
              className="w-10 h-10 rounded-full border border-[#E8D5C4] bg-[#F9F1F5] text-[#9B4D6B] hover:bg-[#F0DEE7] flex items-center justify-center transition-colors"
              aria-label="Voltar portfólio"
            >
              <ChevronLeft size={20} />
            </button>

            <button
              type="button"
              onClick={() => scrollCarousel('right')}
              className="w-10 h-10 rounded-full border border-[#E8D5C4] bg-[#F9F1F5] text-[#9B4D6B] hover:bg-[#F0DEE7] flex items-center justify-center transition-colors"
              aria-label="Avançar portfólio"
            >
              <ChevronRight size={20} />
            </button>
          </div>
        </div>

        <div className="relative">
          <div
            ref={carouselRef}
            className="flex gap-4 sm:gap-5 overflow-x-auto scroll-smooth snap-x snap-mandatory pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {items.map((item, index) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, scale: 0.96 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.05, duration: 0.5 }}
                role="button"
                tabIndex={0}
                onClick={() => openGallery(item)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    openGallery(item);
                  }
                }}
                className="snap-start min-w-[82vw] sm:min-w-[360px] lg:min-w-[360px] xl:min-w-[380px] group relative overflow-hidden rounded-2xl sm:rounded-3xl shadow-sm hover:shadow-2xl hover:shadow-[#9B4D6B]/10 transition-all duration-500 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/40 focus:ring-offset-2"
              >
                <div className="aspect-[4/5] overflow-hidden bg-[#E8D5C4]">
                  {item.images?.[0] && (
                    <ImageWithFallback
                      src={getPortfolioImageSrc(item.images[0])}
                      alt={item.title}
                      className="block w-full h-full max-w-full object-cover group-hover:scale-108 transition-transform duration-700"
                      style={{ objectPosition: getPortfolioImageObjectPosition(item.images[0]) }}
                    />
                  )}
                </div>

                <div className="absolute inset-0 bg-gradient-to-t from-[#1A0D12]/90 via-[#1A0D12]/25 to-transparent opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity duration-500 flex items-end">
                  <div className="p-5 sm:p-7 w-full">
                    <h3 className="font-serif text-lg sm:text-xl font-semibold text-white mb-1.5">
                      {item.title}
                    </h3>

                    {item.description && (
                      <p className="text-xs sm:text-sm text-white/70 font-light mb-4">
                        {item.description}
                      </p>
                    )}

                    <span className="inline-block px-4 py-1 bg-[#C9A84C]/85 rounded-full text-xs font-medium tracking-wide text-white">
                      {item.category}
                    </span>
                  </div>
                </div>

                {item.featured && (
                  <div className="absolute top-3 left-3 sm:top-4 sm:left-4 px-2.5 sm:px-3 py-1 bg-[#9B4D6B]/80 backdrop-blur-sm rounded-full text-[10px] sm:text-xs font-medium text-white tracking-wide">
                    ✦ Destaque
                  </div>
                )}

                {item.images.length > 1 && (
                  <div className="absolute top-3 right-3 sm:top-4 sm:right-4 px-2.5 sm:px-3 py-1 bg-white/85 backdrop-blur-sm rounded-full text-[10px] sm:text-xs font-semibold text-[#2D1A1A] tracking-wide">
                    {item.images.length} fotos
                  </div>
                )}
              </motion.div>
            ))}
          </div>

          <div className="flex sm:hidden items-center justify-center gap-2 mt-5">
            <button
              type="button"
              onClick={() => scrollCarousel('left')}
              className="w-10 h-10 rounded-full border border-[#E8D5C4] bg-[#F9F1F5] text-[#9B4D6B] hover:bg-[#F0DEE7] flex items-center justify-center transition-colors"
              aria-label="Voltar portfólio"
            >
              <ChevronLeft size={20} />
            </button>

            <button
              type="button"
              onClick={() => scrollCarousel('right')}
              className="w-10 h-10 rounded-full border border-[#E8D5C4] bg-[#F9F1F5] text-[#9B4D6B] hover:bg-[#F0DEE7] flex items-center justify-center transition-colors"
              aria-label="Avançar portfólio"
            >
              <ChevronRight size={20} />
            </button>
          </div>
        </div>
      </div>

      {selectedItem && (
        <PublicModalOverlay
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A0D12]/65 px-4 py-5 backdrop-blur-sm sm:px-6"
          label={`Galeria de ${selectedItem.title}`}
          onClose={closeGallery}
        >
          {({ isVisible, requestClose }) => (
            <div
              className={`relative flex h-full max-h-[92vh] w-full max-w-[min(94rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#13090D] shadow-[0_30px_100px_rgba(10,4,7,0.72)] transform-gpu transition-all duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)] sm:max-h-[94vh] sm:rounded-3xl ${
                isVisible
                  ? 'translate-y-0 scale-100 opacity-100'
                  : 'translate-y-4 scale-[0.97] opacity-0'
              }`}
              onClick={(event) => event.stopPropagation()}
              onWheel={(event) => event.stopPropagation()}
              onTouchMove={(event) => event.stopPropagation()}
            >
              <div className="relative flex items-start justify-between gap-4 border-b border-white/10 bg-[#13090D]/95 px-4 py-3.5 shadow-[0_12px_36px_rgba(0,0,0,0.24)] sm:px-6 sm:py-4">
                <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#C9A84C]/80 to-transparent" />
                <div className="min-w-0">
                  <div className="mb-1.5 flex flex-wrap items-center gap-2">
                    {selectedItem.featured && (
                      <span className="rounded-full border border-[#C9A84C]/25 bg-[#9B4D6B]/72 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-white shadow-sm">
                        Destaque
                      </span>
                    )}
                    <span className="rounded-full border border-[#C9A84C]/35 bg-white/[0.055] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#EDD9A3]">
                      {selectedItem.category}
                    </span>
                  </div>

                  <h3 className="font-serif text-xl font-normal leading-tight text-white sm:text-2xl">
                    {selectedItem.title}
                  </h3>

                  {selectedItem.description && (
                    <p className="mt-1 max-w-2xl text-xs leading-relaxed text-white/58 sm:text-sm">
                      {selectedItem.description}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={requestClose}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/12 bg-white/[0.075] text-white/82 shadow-sm backdrop-blur-md transition-all hover:border-[#C9A84C]/45 hover:bg-white/[0.12] hover:text-[#EDD9A3] sm:h-10 sm:w-10"
                  aria-label="Fechar galeria"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)_auto] bg-[#13090D]">
                <div className="relative flex min-h-0 h-full w-full items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_center,rgba(92,58,58,0.42),rgba(19,9,13,0.74)_48%,#0D0609_82%)]">
                  <ImageWithFallback
                    src={getPortfolioImageSrc(selectedItem.images[selectedImageIndex])}
                    alt={`${selectedItem.title} - foto ${selectedImageIndex + 1}`}
                    className="relative z-10 block h-full w-full object-contain"
                    style={{
                      objectPosition: '50% 50%',
                    }}
                  />
                  <div className="pointer-events-none absolute inset-x-0 top-0 z-20 h-24 bg-gradient-to-b from-[#0D0609]/48 to-transparent sm:h-32" />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-28 bg-gradient-to-t from-[#0D0609]/62 to-transparent sm:h-36" />
                  <div className="pointer-events-none absolute inset-y-0 left-0 z-20 w-20 bg-gradient-to-r from-[#0D0609]/34 to-transparent sm:w-32" />
                  <div className="pointer-events-none absolute inset-y-0 right-0 z-20 w-20 bg-gradient-to-l from-[#0D0609]/34 to-transparent sm:w-32" />

                  {selectedItem.images.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={showPreviousImage}
                        className="absolute left-3 top-1/2 z-30 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-[#C9A84C]/28 bg-[#13090D]/58 text-white shadow-[0_16px_42px_rgba(0,0,0,0.36)] backdrop-blur-xl transition-all hover:border-[#C9A84C]/75 hover:bg-[#2D1A1A]/80 hover:text-[#EDD9A3] sm:left-6 sm:h-14 sm:w-14"
                        aria-label="Foto anterior"
                      >
                        <ChevronLeft size={26} />
                      </button>

                      <button
                        type="button"
                        onClick={showNextImage}
                        className="absolute right-3 top-1/2 z-30 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-[#C9A84C]/28 bg-[#13090D]/58 text-white shadow-[0_16px_42px_rgba(0,0,0,0.36)] backdrop-blur-xl transition-all hover:border-[#C9A84C]/75 hover:bg-[#2D1A1A]/80 hover:text-[#EDD9A3] sm:right-6 sm:h-14 sm:w-14"
                        aria-label="Próxima foto"
                      >
                        <ChevronRight size={26} />
                      </button>
                    </>
                  )}

                  <div className="absolute bottom-4 right-4 z-30 rounded-full border border-white/12 bg-[#13090D]/68 px-3 py-1.5 text-[10px] font-semibold tracking-[0.16em] text-white/78 shadow-[0_12px_30px_rgba(0,0,0,0.28)] backdrop-blur-xl sm:bottom-5 sm:right-6">
                    {selectedImageIndex + 1} / {selectedItem.images.length}
                  </div>
                </div>

                {selectedItem.images.length > 1 && (
                  <div className="flex gap-3 overflow-x-auto bg-[linear-gradient(180deg,#0D0609,#13090D)] px-3 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.06),inset_0_18px_34px_rgba(0,0,0,0.22)] [scrollbar-width:none] sm:px-5 sm:py-4 [&::-webkit-scrollbar]:hidden">
                    {selectedItem.images.map((image, imageIndex) => (
                      <button
                        type="button"
                        key={`${getPortfolioImageSrc(image)}-${imageIndex}`}
                        onClick={() => setSelectedImageIndex(imageIndex)}
                        className={`h-16 w-12 shrink-0 overflow-hidden rounded-xl border transition-all duration-200 sm:h-20 sm:w-16 ${
                          imageIndex === selectedImageIndex
                            ? 'border-[#C9A84C] opacity-100 ring-2 ring-[#C9A84C]/45 ring-offset-2 ring-offset-[#13090D] shadow-[0_12px_28px_rgba(201,168,76,0.18)]'
                            : 'border-white/10 opacity-52 hover:border-[#C9A84C]/50 hover:opacity-95'
                        }`}
                        aria-label={`Ver foto ${imageIndex + 1}`}
                      >
                        <img
                          src={getPortfolioImageSrc(image)}
                          alt=""
                          className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
                          style={{ objectPosition: getPortfolioImageObjectPosition(image) }}
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </PublicModalOverlay>
      )}
    </section>
  );
}
