export const EDITORIAL_GALLERY_LAYOUTS = [
  { id: 'freeform', label: 'Free-form Editorial', imageCount: 2 },
  { id: 'editorial_bento', label: 'Editorial Bento', imageCount: 6 },
  { id: 'asymmetric_grid', label: 'Asymmetric Grid', imageCount: 5 },
  { id: 'uniform_grid', label: 'Uniform Grid', imageCount: 6 },
  { id: 'masonry_gallery', label: 'Masonry Gallery', imageCount: 5 },
];

export const normalizeEditorialLayout = (layout) => layout === 'editorial_collage' || !EDITORIAL_GALLERY_LAYOUTS.some((item) => item.id === layout)
  ? 'editorial_bento'
  : layout;

export const getEditorialGalleryImages = (images = [], layout = 'editorial_bento') => {
  const normalizedLayout = normalizeEditorialLayout(layout);
  if (normalizedLayout === 'freeform') return images.filter((image) => image && (typeof image === 'string' || image.src));
  const selectedLayout = EDITORIAL_GALLERY_LAYOUTS.find((item) => item.id === normalizedLayout);
  const hasSlotIndexes = images.some((image) => Number.isInteger(image?.slot_index));
  const highestSlotIndex = hasSlotIndexes ? Math.max(...images.filter((image) => Number.isInteger(image?.slot_index)).map((image) => image.slot_index)) : -1;
  const count = Math.max(selectedLayout.imageCount, images.length, highestSlotIndex + 1);

  return Array.from({ length: count }, (_, index) => hasSlotIndexes
    ? images.find((image) => image.slot_index === index) || {}
    : images[index] || {});
};

export const getEditorialGridClass = (layout) => {
  switch (normalizeEditorialLayout(layout)) {
    case 'freeform': return 'grid grid-cols-1 gap-3 md:gap-4';
    case 'asymmetric_grid': return 'grid grid-cols-2 gap-1.5 lg:aspect-[2.8/1] lg:grid-cols-3 lg:grid-rows-2 lg:gap-2';
    case 'uniform_grid': return 'grid grid-cols-2 gap-1.5 lg:grid-cols-3 lg:gap-2';
    case 'masonry_gallery': return 'grid grid-cols-2 gap-1.5 lg:aspect-[1.7/1] lg:grid-cols-3 lg:grid-rows-2 lg:gap-2';
    default: return 'grid grid-cols-2 gap-1.5 lg:aspect-[2.8/1] lg:grid-cols-4 lg:grid-rows-2 lg:gap-2';
  }
};

export const getEditorialImageClass = (layout, index) => {
  const normalizedLayout = normalizeEditorialLayout(layout);
  if (normalizedLayout === 'freeform') return '';
  if (normalizedLayout === 'editorial_bento') {
    if (index === 0) return 'aspect-[4/5] lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:aspect-auto';
    if (index === 1) return 'aspect-[4/5] lg:col-start-2 lg:row-start-1 lg:aspect-auto';
    if (index === 2) return 'aspect-[4/5] lg:col-start-3 lg:row-start-1 lg:aspect-auto';
    if (index === 3) return 'aspect-[4/5] lg:col-start-2 lg:row-start-2 lg:aspect-auto';
    if (index === 4) return 'aspect-[4/5] lg:col-start-3 lg:row-start-2 lg:aspect-auto';
    if (index === 5) return 'aspect-[4/5] lg:col-start-4 lg:row-span-2 lg:row-start-1 lg:aspect-auto';
  }
  if (normalizedLayout === 'asymmetric_grid') {
    if (index === 0) return 'aspect-[4/5] lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:aspect-auto';
    if (index === 1) return 'aspect-[4/5] lg:col-start-2 lg:row-start-1 lg:aspect-auto';
    if (index === 2) return 'aspect-[4/5] lg:col-start-3 lg:row-start-1 lg:aspect-auto';
    if (index === 3) return 'aspect-[4/5] lg:col-start-2 lg:row-start-2 lg:aspect-auto';
    if (index === 4) return 'aspect-[4/5] lg:col-start-3 lg:row-start-2 lg:aspect-auto';
  }
  if (normalizedLayout === 'masonry_gallery') {
    if (index === 0) return 'aspect-[4/5] lg:col-start-1 lg:row-start-1 lg:aspect-auto';
    if (index === 1) return 'aspect-[4/5] lg:col-start-1 lg:row-start-2 lg:aspect-auto';
    if (index === 2) return 'aspect-[4/5] lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:aspect-auto';
    if (index === 3) return 'aspect-[4/5] lg:col-start-3 lg:row-start-1 lg:aspect-auto';
    if (index === 4) return 'aspect-[4/5] lg:col-start-3 lg:row-start-2 lg:aspect-auto';
  }
  return 'aspect-[4/5]';
};
