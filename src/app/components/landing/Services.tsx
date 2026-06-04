import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Clock, CalendarCheck } from 'lucide-react';
import { motion } from 'motion/react';
import { services as servicesApi } from '../../../utils/api';

interface Service {
  id: string | number;
  name: string;
  description: string;
  duration: number;
  price: number;
  image?: string;
  active: boolean;
}

interface ServicesProps {
  onBookService: (serviceId: string) => void;
}

export function Services({ onBookService }: ServicesProps) {
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const carouselRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    loadServices();
  }, []);

  const loadServices = async () => {
    try {
      const data = await servicesApi.list();
      setServices(data);
    } catch (error: unknown) {
      console.error('Erro ao carregar serviços:', error);
      setServices([]);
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

  if (!loading && services.length === 0) {
    return null;
  }

  return (
    <section id="services" className="py-20 md:py-28 bg-[#FAF6F0] overflow-hidden">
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
              Serviços
            </span>
            <div className="h-px w-10 bg-[#C9A84C]" />
          </div>

          <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal text-[#2D1A1A] mb-5">
            Escolha o seu look
          </h2>

          <p className="text-[#5C3A3A]/70 text-base sm:text-lg max-w-2xl mx-auto font-light leading-relaxed">
            Cada serviço é desenvolvido com produtos premium e técnicas exclusivas para realçar a sua beleza única
          </p>
        </motion.div>

        <div className="flex items-center justify-between gap-3 mb-5">
          <p className="text-sm text-[#5C3A3A]/60">
            Arraste para o lado ou use as setas para ver mais serviços.
          </p>

          <div className="hidden sm:flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollCarousel('left')}
              className="w-10 h-10 rounded-full border border-[#E8D5C4] bg-white text-[#9B4D6B] hover:bg-[#F9F1F5] flex items-center justify-center transition-colors"
              aria-label="Voltar serviços"
            >
              <ChevronLeft size={20} />
            </button>

            <button
              type="button"
              onClick={() => scrollCarousel('right')}
              className="w-10 h-10 rounded-full border border-[#E8D5C4] bg-white text-[#9B4D6B] hover:bg-[#F9F1F5] flex items-center justify-center transition-colors"
              aria-label="Avançar serviços"
            >
              <ChevronRight size={20} />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex gap-4 sm:gap-6 overflow-hidden">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="min-w-[82vw] sm:min-w-[360px] lg:min-w-[320px] xl:min-w-[300px] bg-white rounded-3xl h-72 animate-pulse border border-[#E8D5C4]/50"
              />
            ))}
          </div>
        ) : (
          <div className="relative">
            <div
              ref={carouselRef}
              className="flex gap-4 sm:gap-6 overflow-x-auto scroll-smooth snap-x snap-mandatory pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {services.map((service, index) => (
                <motion.div
                  key={service.id}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: index * 0.05, duration: 0.5 }}
                  className="snap-start min-w-[82vw] sm:min-w-[360px] lg:min-w-[320px] xl:min-w-[300px] group bg-white rounded-2xl sm:rounded-3xl overflow-hidden border border-[#E8D5C4]/60 hover:border-[#C9A84C]/40 hover:shadow-2xl hover:shadow-[#9B4D6B]/8 transition-all duration-300 flex flex-col"
                >
                  <div className="h-0.5 bg-gradient-to-r from-[#9B4D6B] via-[#C9A84C] to-[#E8B4C8] opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

                  <div className="p-5 sm:p-7 flex flex-col flex-1">
                    <div className="mb-5 flex-1">
                      <div className="w-9 h-9 bg-[#F9EBF0] rounded-xl flex items-center justify-center mb-5 group-hover:bg-[#9B4D6B]/10 transition-colors duration-300">
                        <span className="text-[#9B4D6B] text-base">✦</span>
                      </div>

                      <h3 className="font-serif text-lg sm:text-xl font-semibold text-[#2D1A1A] mb-3 leading-tight">
                        {service.name}
                      </h3>

                      <p className="text-xs sm:text-sm text-[#5C3A3A]/65 leading-relaxed font-light">
                        {service.description}
                      </p>
                    </div>

                    <div className="flex items-center justify-between py-4 border-t border-[#E8D5C4]/60 mb-5">
                      <div className="flex items-center gap-1.5 text-[#8A6A6A]">
                        <Clock size={13} />
                        <span className="text-xs font-light">
                          {service.duration} min
                        </span>
                      </div>

                      <div className="font-serif text-xl sm:text-2xl font-semibold text-[#9B4D6B]">
                        R$ {Number(service.price).toFixed(0)}
                      </div>
                    </div>

                    <button
                      onClick={() => onBookService(String(service.id))}
                      className="w-full py-3 bg-[#9B4D6B] hover:bg-[#7C3254] text-white text-sm font-medium tracking-[0.05em] rounded-xl transition-all duration-300 flex items-center justify-center gap-2 shadow-sm hover:shadow-lg hover:shadow-[#9B4D6B]/25"
                    >
                      <CalendarCheck size={15} />
                      Agendar Horário
                    </button>
                  </div>
                </motion.div>
              ))}
            </div>

            <div className="flex sm:hidden items-center justify-center gap-2 mt-5">
              <button
                type="button"
                onClick={() => scrollCarousel('left')}
                className="w-10 h-10 rounded-full border border-[#E8D5C4] bg-white text-[#9B4D6B] hover:bg-[#F9F1F5] flex items-center justify-center transition-colors"
                aria-label="Voltar serviços"
              >
                <ChevronLeft size={20} />
              </button>

              <button
                type="button"
                onClick={() => scrollCarousel('right')}
                className="w-10 h-10 rounded-full border border-[#E8D5C4] bg-white text-[#9B4D6B] hover:bg-[#F9F1F5] flex items-center justify-center transition-colors"
                aria-label="Avançar serviços"
              >
                <ChevronRight size={20} />
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}