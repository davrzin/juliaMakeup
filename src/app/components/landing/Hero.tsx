import { useEffect, useState } from 'react';
import { Calendar, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import { content } from '../../../utils/api';
import { ImageWithFallback } from '../figma/ImageWithFallback';

interface HeroProps {
  onBookNow: () => void;
}

const DEFAULT_HERO_IMAGE_URL = 'https://images.unsplash.com/photo-1487412947147-5cebf100ffc2?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1920';
const DEFAULT_HERO_POSITION_X = 60;
const DEFAULT_HERO_POSITION_Y = 50;
const HERO_IMAGE_CACHE_KEY = 'jumakeup.heroImageUrl';
const HERO_POSITION_CACHE_KEY = 'jumakeup.heroImagePosition';

// Larguras servidas para telas diferentes. O navegador escolhe a menor que
// couber, economizando dados no celular (principal acesso do público).
const HERO_SRCSET_WIDTHS = [640, 960, 1280, 1600, 1920];

// Gera um srcSet responsivo trocando o parâmetro `w=` da URL do Unsplash.
// Para URLs personalizadas (upload do admin) que não sejam do Unsplash,
// retorna undefined e o navegador usa apenas o `src`.
const buildHeroSrcSet = (url: string): string | undefined => {
  if (!url.includes('images.unsplash.com') || !/[?&]w=\d+/.test(url)) {
    return undefined;
  }

  return HERO_SRCSET_WIDTHS
    .map((width) => `${url.replace(/([?&])w=\d+/, `$1w=${width}`)} ${width}w`)
    .join(', ');
};

const getBootstrapHeroImageUrl = () => window.__JUMAKEUP_HERO_SETTINGS__?.heroImageUrl?.trim() || null;

const getBootstrapHeroImagePosition = () => {
  const settings = window.__JUMAKEUP_HERO_SETTINGS__;

  if (!settings) {
    return null;
  }

  return {
    x: settings.heroImagePositionX ?? DEFAULT_HERO_POSITION_X,
    y: settings.heroImagePositionY ?? DEFAULT_HERO_POSITION_Y,
  };
};

const getCachedHeroImageUrl = () => {
  try {
    return window.localStorage.getItem(HERO_IMAGE_CACHE_KEY);
  } catch {
    return null;
  }
};

const getCachedHeroImagePosition = () => {
  try {
    const cachedPosition = window.localStorage.getItem(HERO_POSITION_CACHE_KEY);

    if (!cachedPosition) {
      return null;
    }

    const parsedPosition = JSON.parse(cachedPosition) as { x?: unknown; y?: unknown };

    if (typeof parsedPosition.x !== 'number' || typeof parsedPosition.y !== 'number') {
      return null;
    }

    return {
      x: parsedPosition.x,
      y: parsedPosition.y,
    };
  } catch {
    return null;
  }
};

const setCachedHeroImageUrl = (url: string) => {
  try {
    window.localStorage.setItem(HERO_IMAGE_CACHE_KEY, url);
  } catch {
    // Cache is optional; the Hero must still render normally without it.
  }
};

const removeCachedHeroImageUrl = () => {
  try {
    window.localStorage.removeItem(HERO_IMAGE_CACHE_KEY);
  } catch {
    // Cache is optional; the Hero must still render normally without it.
  }
};

const setCachedHeroImagePosition = (position: { x: number; y: number }) => {
  try {
    window.localStorage.setItem(HERO_POSITION_CACHE_KEY, JSON.stringify(position));
  } catch {
    // Cache is optional; the Hero must still render normally without it.
  }
};

export function Hero({ onBookNow }: HeroProps) {
  const [heroImageUrl, setHeroImageUrl] = useState<string | null>(() => (
    getBootstrapHeroImageUrl() ?? getCachedHeroImageUrl()
  ));
  const [heroImagePosition, setHeroImagePosition] = useState(() => (
    getBootstrapHeroImagePosition() ?? getCachedHeroImagePosition() ?? {
      x: DEFAULT_HERO_POSITION_X,
      y: DEFAULT_HERO_POSITION_Y,
    }
  ));

  useEffect(() => {
    let isActive = true;

    const loadHeroImage = async () => {
      try {
        const settings = await content.getSiteSettings();
        const configuredImage = settings.heroImageUrl?.trim();

        if (!isActive) return;

        if (configuredImage) {
          setHeroImageUrl(configuredImage);
          setCachedHeroImageUrl(configuredImage);
        } else {
          setHeroImageUrl(DEFAULT_HERO_IMAGE_URL);
          removeCachedHeroImageUrl();
        }

        const configuredPosition = {
          x: settings.heroImagePositionX ?? DEFAULT_HERO_POSITION_X,
          y: settings.heroImagePositionY ?? DEFAULT_HERO_POSITION_Y,
        };

        setHeroImagePosition(configuredPosition);
        setCachedHeroImagePosition(configuredPosition);
      } catch (error) {
        console.error('Erro ao carregar imagem principal do Hero:', error);
      }
    };

    loadHeroImage();

    return () => {
      isActive = false;
    };
  }, []);

  const heroSrcSet = heroImageUrl ? buildHeroSrcSet(heroImageUrl) : undefined;

  return (
    <section className="relative min-h-[calc(100svh-4rem)] sm:min-h-[calc(100svh-4.5rem)] flex items-center justify-center overflow-hidden">
      {/* Background Image */}
      <div className="absolute inset-0 bg-[#1A0D12]">
        {heroImageUrl && (
          <ImageWithFallback
            src={heroImageUrl}
            srcSet={heroSrcSet}
            sizes="100vw"
            alt="Maquiagem profissional realizada pela JuMakeup em Campina Grande"
            className="w-full h-full object-cover"
            style={{ objectPosition: `${heroImagePosition.x}% ${heroImagePosition.y}%` }}
            fetchPriority="high"
            loading="eager"
            decoding="async"
          />
        )}

        {/* Layered dark overlay */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#1A0D12]/90 via-[#1A0D12]/70 to-[#1A0D12]/30" />

        {/* Bottom shadow for readability */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#1A0D12]/70 via-transparent to-transparent" />
      </div>

      {/* Decorative golden line left */}
      <div className="absolute left-6 top-1/2 -translate-y-1/2 h-40 w-px bg-gradient-to-b from-transparent via-[#C9A84C]/60 to-transparent hidden lg:block" />

      {/* Content */}
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 pt-10 pb-28 sm:pt-14 sm:pb-28 md:pt-20 md:pb-28 lg:pt-24 lg:pb-28 w-full">
        <div className="max-w-xl lg:max-w-2xl">
          <motion.div
            initial={{ opacity: 0, y: 36 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease: 'easeOut' }}
          >
            {/* Badge */}
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2, duration: 0.7 }}
              className="inline-flex items-center gap-2 px-3 sm:px-4 py-2 bg-[#C9A84C]/15 border border-[#C9A84C]/45 backdrop-blur-sm rounded-full text-[#EDD9A3] mb-5 sm:mb-7 lg:mb-8"
            >
              <Sparkles size={13} className="text-[#C9A84C]" fill="currentColor" />
              <span className="text-[10px] sm:text-xs font-light tracking-[0.16em] sm:tracking-[0.2em] uppercase">
                Maquiagem Premium
              </span>
            </motion.div>

            {/* Main Heading */}
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-7xl font-normal text-white mb-5 sm:mb-6 leading-[1.05]">
              Arte que
              <br />
              <span className="italic text-[#EDD9A3]">valoriza</span>
              <br />
              sua beleza
            </h1>

            <p className="max-w-xl text-sm sm:text-base lg:text-lg text-white/75 mb-7 sm:mb-8 lg:mb-10 font-light leading-relaxed">
              Maquiagens modernas, elegantes e personalizadas para momentos especiais, como formaturas,
              ensaios e festas. Cada detalhe é pensado para realçar sua beleza e fazer você se sentir
              ainda mais linda e confiante.
            </p>

            {/* CTA Buttons */}
            <div className="flex flex-col min-[480px]:flex-row items-start gap-3 sm:gap-4 mb-7 sm:mb-8 lg:mb-9">
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                onClick={onBookNow}
                className="w-fit px-6 sm:px-8 py-3 sm:py-3.5 bg-[#9B4D6B] hover:bg-[#7C3254] text-white text-sm font-medium tracking-[0.06em] rounded-full shadow-2xl shadow-[#9B4D6B]/30 transition-all duration-300 flex items-center gap-2.5 justify-center"
              >
                <Calendar size={17} />
                Agendar Horário
              </motion.button>

              <motion.a
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                href="#portfolio"
                className="w-fit px-6 sm:px-8 py-3 sm:py-3.5 bg-white/8 backdrop-blur-sm text-white text-sm font-light tracking-[0.06em] rounded-full border border-white/25 hover:bg-white/15 hover:border-white/40 transition-all duration-300 inline-flex items-center justify-center text-center"
              >
                Ver Portfólio
              </motion.a>
            </div>

            {/* Stats row */}
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-4 sm:gap-x-9 sm:gap-y-5">
              {[
                { value: '✨', label: 'Atendimento Personalizado' },
                { value: '💄', label: 'Produtos de Qualidade' },
                { value: '⏱️', label: 'Pontualidade e Cuidado' },
                { value: '🤍', label: 'Beleza com Leveza' },
              ].map((stat, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.5 + i * 0.1, duration: 0.6 }}
                  className="flex flex-col"
                >
                  <span className="text-xl sm:text-2xl leading-none mb-1.5">
                    {stat.value}
                  </span>
                  <span className="text-[11px] sm:text-xs text-white/75 font-light tracking-wide leading-tight">
                    {stat.label}
                  </span>
                </motion.div>
              ))}
            </div>
          </motion.div>
        </div>
      </div>

      {/* Smooth bottom fade */}
      <div
        className="absolute bottom-0 left-0 right-0 h-28 sm:h-32 md:h-36 pointer-events-none"
        style={{
          background:
            'linear-gradient(to bottom, rgba(255,255,255,0) 0%, rgba(255,255,255,0.25) 38%, rgba(255,255,255,0.70) 72%, #ffffff 100%)',
        }}
      />
    </section>
  );
}
