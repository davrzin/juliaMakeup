import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Star, Quote } from 'lucide-react';
import { motion } from 'motion/react';
import { content } from '../../../utils/api';

interface Testimonial {
  id: string;
  clientName: string;
  clientPhoto?: string;
  rating: number;
  comment: string;
  active: boolean;
}

export function Testimonials() {
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [loading, setLoading] = useState(true);
  const carouselRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    loadTestimonials();
  }, []);

  const loadTestimonials = async () => {
    try {
      const data = await content.getTestimonials();

      if (Array.isArray(data)) {
        setTestimonials(data.filter((testimonial) => testimonial.active));
      } else {
        setTestimonials([]);
      }
    } catch (error: unknown) {
      console.error('Erro ao carregar depoimentos:', error);
      setTestimonials([]);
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

  if (loading || testimonials.length === 0) {
    return null;
  }

  return (
    <section id="testimonials" className="py-20 md:py-28 bg-[#2D1A1A] overflow-hidden">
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
              Depoimentos
            </span>
            <div className="h-px w-10 bg-[#C9A84C]" />
          </div>

          <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal text-white mb-5">
            O que dizem minhas clientes
          </h2>

          <p className="text-white/55 text-base sm:text-lg max-w-2xl mx-auto font-light leading-relaxed">
            Histórias reais de mulheres que confiam e voltam sempre
          </p>
        </motion.div>

        <div className="flex items-center justify-between gap-3 mb-5">
          <p className="text-sm text-white/45">
            Arraste para o lado para ver mais depoimentos.
          </p>

          <div className="hidden sm:flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollCarousel('left')}
              className="w-10 h-10 rounded-full border border-[#C9A84C]/25 bg-white/5 text-[#C9A84C] hover:bg-white/10 flex items-center justify-center transition-colors"
              aria-label="Voltar depoimentos"
            >
              <ChevronLeft size={20} />
            </button>

            <button
              type="button"
              onClick={() => scrollCarousel('right')}
              className="w-10 h-10 rounded-full border border-[#C9A84C]/25 bg-white/5 text-[#C9A84C] hover:bg-white/10 flex items-center justify-center transition-colors"
              aria-label="Avançar depoimentos"
            >
              <ChevronRight size={20} />
            </button>
          </div>
        </div>

        <div className="relative">
          <div
            ref={carouselRef}
            className="flex gap-4 sm:gap-6 overflow-x-auto scroll-smooth snap-x snap-mandatory pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {testimonials.map((testimonial, index) => (
              <motion.div
                key={testimonial.id}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.05, duration: 0.5 }}
                className="snap-start min-w-[82vw] sm:min-w-[360px] lg:min-w-[380px] xl:min-w-[400px] relative bg-[#3D1F2A]/50 backdrop-blur-sm rounded-2xl sm:rounded-3xl p-6 sm:p-8 border border-[#C9A84C]/20 hover:border-[#C9A84C]/45 hover:bg-[#3D1F2A]/70 transition-all duration-300"
              >
                <Quote className="absolute top-5 right-5 sm:top-6 sm:right-6 text-[#C9A84C]/18 w-8 h-8 sm:w-10 sm:h-10" />

                <div className="flex items-center gap-4 mb-6">
                  {testimonial.clientPhoto ? (
                    <img
                      src={testimonial.clientPhoto}
                      alt={testimonial.clientName}
                      className="w-10 h-10 sm:w-12 sm:h-12 rounded-full object-cover flex-shrink-0 border border-[#C9A84C]/30"
                    />
                  ) : (
                    <div
                      className="w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center text-white text-base sm:text-lg font-serif font-semibold flex-shrink-0"
                      style={{
                        background: 'linear-gradient(135deg, #9B4D6B 0%, #C9A84C 100%)',
                      }}
                    >
                      {testimonial.clientName.charAt(0).toUpperCase()}
                    </div>
                  )}

                  <div>
                    <h4 className="font-medium text-white text-sm">
                      {testimonial.clientName}
                    </h4>

                    <div className="flex gap-0.5 mt-1.5">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          size={12}
                          className={
                            i < testimonial.rating
                              ? 'text-[#C9A84C] fill-[#C9A84C]'
                              : 'text-white/20'
                          }
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <p className="text-white/70 italic font-light leading-relaxed text-xs sm:text-sm relative z-10">
                  “{testimonial.comment}”
                </p>
              </motion.div>
            ))}
          </div>

          <div className="flex sm:hidden items-center justify-center gap-2 mt-5">
            <button
              type="button"
              onClick={() => scrollCarousel('left')}
              className="w-10 h-10 rounded-full border border-[#C9A84C]/25 bg-white/5 text-[#C9A84C] hover:bg-white/10 flex items-center justify-center transition-colors"
              aria-label="Voltar depoimentos"
            >
              <ChevronLeft size={20} />
            </button>

            <button
              type="button"
              onClick={() => scrollCarousel('right')}
              className="w-10 h-10 rounded-full border border-[#C9A84C]/25 bg-white/5 text-[#C9A84C] hover:bg-white/10 flex items-center justify-center transition-colors"
              aria-label="Avançar depoimentos"
            >
              <ChevronRight size={20} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}