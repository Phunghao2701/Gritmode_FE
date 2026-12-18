const LEGACY_HERO_OVERLAY_DEFAULT = 0.35;

export const normalizeHeroOverlayOpacity = (settings = {}) => {
  const value = Number(settings.overlay_opacity);
  if (!Number.isFinite(value)) return 1;

  // Existing homepage sections used 35% as the implicit default, while main
  // rendered the gradient at full strength. Treat that unversioned value as
  // the old default; versioned settings remain fully configurable.
  if (settings.overlay_opacity_version !== 2 && value === LEGACY_HERO_OVERLAY_DEFAULT) return 1;

  return Math.min(1, Math.max(0, value));
};
