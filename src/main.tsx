import { createRoot } from 'react-dom/client';
import App from './app/App';
import { content } from './utils/api';
import './styles/index.css';

const preloadHeroImage = (url: string) => {
  const link = document.createElement('link');

  link.rel = 'preload';
  link.as = 'image';
  link.href = url;
  link.fetchPriority = 'high';

  document.head.appendChild(link);
};

const bootstrapHeroSettings = async () => {
  try {
    const settings = await content.getSiteSettings();
    const heroImageUrl = settings.heroImageUrl?.trim();

    window.__JUMAKEUP_HERO_SETTINGS__ = {
      ...settings,
      heroImageUrl: heroImageUrl || null,
    };

    if (heroImageUrl) {
      preloadHeroImage(heroImageUrl);
    }
  } catch (error) {
    console.error('Erro ao preparar imagem principal do Hero:', error);
  }
};

bootstrapHeroSettings().finally(() => {
  createRoot(document.getElementById('root')!).render(<App />);
});
