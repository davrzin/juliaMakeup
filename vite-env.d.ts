/// <reference types="vite/client" />

type HeroSettingsBootstrap = {
  heroImageUrl?: string | null;
  heroImagePositionX?: number | null;
  heroImagePositionY?: number | null;
  updatedAt?: string | null;
};

interface Window {
  __JUMAKEUP_HERO_SETTINGS__?: HeroSettingsBootstrap;
}
