import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { motion } from 'motion/react';
import { content } from '../../../utils/api';
import { ImageWithFallback } from '../figma/ImageWithFallback';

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
  const carouselRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    loadPortfolio();
  }, []);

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
                className="snap-start min-w-[82vw] sm:min-w-[360px] lg:min-w-[360px] xl:min-w-[380px] group relative overflow-hidden rounded-2xl sm:rounded-3xl shadow-sm hover:shadow-2xl hover:shadow-[#9B4D6B]/10 transition-all duration-500 cursor-pointer"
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
    </section>
  );
}