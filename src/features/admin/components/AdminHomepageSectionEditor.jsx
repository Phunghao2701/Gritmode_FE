'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { Crop, GripVertical, Trash2 } from 'lucide-react';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { useSaveHomepageSections } from '../hooks/useHomepageSections';
import { uploadBannerImageApi } from '../apis/adminBannerApi';
import { useCategories } from '../../categories/hooks/useCategory';
import { useCollections } from '../../collections/hooks/useCollection';
import {
  FREEFORM_GALLERY_PRESETS,
  EDITORIAL_GALLERY_LAYOUTS,
  getAsymmetricPortraitLayout,
  getEditorialGalleryImages,
  isAsymmetricPortraitLayoutValid,
  isAsymmetricPortraitPreset,
  normalizeEditorialLayout,
} from '@/shared/utils/homepageEditorialLayouts';

const MAX_IMAGES = 20;
const ImageCropModal = dynamic(() => import('../../../shared/components/media/ImageCropModal'), { ssr: false, loading: () => null });
const TYPES = {
  editorial_grid: { name: 'Shop The Collection', heading: 'SHOP THE COLLECTION', description: 'Hai ảnh campaign dẫn khách đến danh mục hoặc bộ sưu tập.' },
  image_text: { name: 'Full-width Campaign', heading: 'Campaign toàn khung', description: 'Ảnh campaign tràn chiều rộng với CTA tùy chọn.' },
  masonry_gallery: { name: 'Free-form Editorial', heading: 'Free-form Editorial', description: 'Sắp xếp ảnh dọc và ngang thành từng hàng.' },
  product_grid: { name: 'New Arrivals', heading: 'NEW ARRIVALS', description: 'Sản phẩm tự lấy theo thứ tự mới nhất hoặc bộ sưu tập.' },
};
const ratioOptions = ['16:9', '4:5', '2:3'];
const getHomepageImageProfile = (section, target) => {
  if (section.type === 'image_text') return 'banner';
  if (section.type === 'editorial_grid') {
    return String(section.settings?.aspect_ratio || '16:9').split(':').map(Number)[0] >= 1 ? 'banner' : 'lookbook';
  }
  if (section.type === 'masonry_gallery') {
    if (isAsymmetricPortraitPreset(section)) return 'lookbook';
    const image = target.field === 'rows'
      ? section.content.rows?.[target.rowIndex]?.images?.[target.index]
      : section.content.images?.find((item, index) => (Number.isInteger(item.slot_index) ? item.slot_index : index) === target.index);
    const ratio = String(image?.layout?.desktop?.aspectRatio || (target.index === 0 ? '3:5' : '3:2')).split(':').map(Number);
    return ratio[0] >= ratio[1] ? 'banner' : 'lookbook';
  }
  return 'lookbook';
};
const defaultGalleryImage = (index) => ({
  src: '',
  alt: '',
  layout: {
    desktop: { width: index === 0 ? 39 : 61, aspectRatio: index === 0 ? '3:5' : '3:2' },
    tablet: { width: index === 0 ? 40 : 60, aspectRatio: index === 0 ? '3:5' : '3:2' },
    mobile: { width: 100, aspectRatio: '4:5' },
  },
});

const getFreeformRows = (content = {}) => {
  const legacyImages = (content.images || []).filter((image) => image?.src);
  if (Array.isArray(content.rows) && content.rows.length) {
    const hasConfiguredRowImages = content.rows.some((row) => row.images?.some((image) => image?.src));
    if (hasConfiguredRowImages || legacyImages.length === 0) {
      return content.rows.map((row, index) => ({
        ...row,
        id: row.id || `editorial-row-${index + 1}`,
        images: Array.isArray(row.images) && row.images.length ? row.images : [defaultGalleryImage(0), defaultGalleryImage(1)],
      }));
    }
  }
  const images = legacyImages;
  if (!images.length) return [{ id: 'editorial-row-1', images: [defaultGalleryImage(0), defaultGalleryImage(1)] }];
  const rows = [];
  for (let start = 0; start < images.length; start += 2) {
    const rowImages = images.slice(start, start + 2).map((image, index) => ({
      ...image,
      layout: image.layout || defaultGalleryImage(index).layout,
    }));
    if (rowImages.length === 1) rowImages[0].layout.desktop.width = 100;
    rows.push({ id: `editorial-row-${rows.length + 1}`, images: rowImages });
  }
  return rows;
};

const cleanSection = (section) => {
  const content = { ...section.content };
  if (typeof content.href === 'string' && !content.href.trim()) delete content.href;
  if (content.image && !content.image.src) delete content.image;
  if (Array.isArray(content.items)) content.items = content.items.filter((item) => item?.src || item?.collection_id);
  if (Array.isArray(content.images)) content.images = content.images.filter((image) => image?.src);
  if (Array.isArray(content.rows)) content.rows = content.rows.map((row) => ({
    ...row,
    images: (row.images || []).filter((image) => image?.src).map((image) => ({
      ...image,
      ...(image.cta ? { cta: { ...image.cta, ...(typeof image.cta.href === 'string' && !image.cta.href.trim() ? { enabled: false, href: undefined } : {}) } } : {}),
    })),
  }));
  for (const key of ['items', 'images']) {
    if (Array.isArray(content[key])) content[key] = content[key].map((item) => {
      const next = { ...item };
      if (typeof next.href === 'string' && !next.href.trim()) delete next.href;
      return next;
    });
  }
  return { ...section, content };
};

const getDefaultSection = (type) => ({
  type,
  name: TYPES[type].name,
  position: 0,
  is_active: true,
  settings: type === 'product_grid'
    ? { desktop_columns: 4, mobile_columns: 2, gap: 24, limit: 4, sort: 'newest', show_heading: true }
    : type === 'editorial_grid'
      ? { desktop_columns: 2, mobile_columns: 2, gap: 24, aspect_ratio: '16:9', show_heading: true }
      : type === 'masonry_gallery'
        ? { layout: 'freeform', desktop_columns: 2, mobile_columns: 1, gap: 24, show_heading: false }
        : { presentation: 'full_width_campaign', image_position: 'left', background: '#ffffff' },
  content: type === 'editorial_grid'
    ? { heading: 'SHOP THE COLLECTION', items: [{}, {}] }
    : type === 'image_text'
      ? { heading: '', description: '', image: { src: '', alt: '' }, cta_label: 'SHOP COLLECTION' }
      : type === 'masonry_gallery'
        ? { heading: '', images: [], rows: [{ id: 'editorial-row-1', images: [defaultGalleryImage(0), defaultGalleryImage(1)] }] }
        : { heading: 'NEW ARRIVALS', description: '' },
});

const getEditorialPreviewTileClass = (layout, index) => {
  const normalized = normalizeEditorialLayout(layout);
  if (normalized === 'editorial_bento') {
    return ['row-span-2 col-start-1', 'col-start-2 row-start-1', 'col-start-3 row-start-1', 'col-start-2 row-start-2', 'col-start-3 row-start-2', 'row-span-2 col-start-4'][index] || '';
  }
  if (normalized === 'asymmetric_grid') {
    return ['row-span-2 col-start-1', 'col-start-2 row-start-1', 'col-start-3 row-start-1', 'col-start-2 row-start-2', 'col-start-3 row-start-2'][index] || '';
  }
  if (normalized === 'masonry_gallery') {
    return ['col-start-1 row-start-1', 'col-start-1 row-start-2', 'row-span-2 col-start-2', 'col-start-3 row-start-1', 'col-start-3 row-start-2'][index] || '';
  }
  return '';
};

const getEditorialSlotLabel = (layout, index) => {
  const normalized = normalizeEditorialLayout(layout);
  if (normalized === 'editorial_bento') return ['Dọc trái', 'Giữa trên', 'Giữa trên', 'Giữa dưới', 'Giữa dưới', 'Dọc phải'][index] || `Ảnh ${index + 1}`;
  if (normalized === 'asymmetric_grid') return ['Ảnh lớn trái', 'Trên giữa', 'Trên phải', 'Dưới giữa', 'Dưới phải'][index] || `Ảnh ${index + 1}`;
  if (normalized === 'masonry_gallery') return ['Trái trên', 'Trái dưới', 'Ảnh lớn giữa', 'Phải trên', 'Phải dưới'][index] || `Ảnh ${index + 1}`;
  return `Ảnh ${index + 1}`;
};

const getEditorialEditorGridClass = (layout) => {
  const normalized = normalizeEditorialLayout(layout);
  if (normalized === 'editorial_bento') return 'grid-cols-4 grid-rows-2 aspect-[2.8/1]';
  if (normalized === 'asymmetric_grid') return 'grid-cols-3 grid-rows-2 aspect-[2.8/1]';
  if (normalized === 'masonry_gallery') return 'grid-cols-3 grid-rows-2 aspect-[1.7/1]';
  return 'grid-cols-3 grid-rows-2 aspect-[1.5/1]';
};

function Field({ label, value, onChange, ...props }) {
  const [inputValue, setInputValue] = useState(value ?? '');
  const isComposingRef = useRef(false);

  useEffect(() => {
    if (!isComposingRef.current) setInputValue(value ?? '');
  }, [value]);

  return (
    <label className="block space-y-1.5 text-sm font-medium text-neutral-800">
      {label}
      <input
        {...props}
        value={inputValue}
        onCompositionStart={() => { isComposingRef.current = true; }}
        onCompositionEnd={(event) => {
          isComposingRef.current = false;
          setInputValue(event.currentTarget.value);
          onChange(event.currentTarget.value);
        }}
        onChange={(event) => {
          setInputValue(event.target.value);
          if (!isComposingRef.current) onChange(event.target.value);
        }}
        className="h-10 w-full rounded-md border border-neutral-200 bg-white px-3 text-sm font-normal outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
      />
    </label>
  );
}

function ImagePicker({ image, index, sortIndex, onUpload, onCrop, onRemove, onDragStart, onDragEnd, onDragCancel, dragging = false, uploading, portrait = false, fillContainer = false }) {
  return (
    <div data-gallery-image-index={sortIndex ?? (onDragStart ? index : undefined)} className={`group relative overflow-hidden border border-neutral-200 bg-neutral-100 transition ${fillContainer ? 'size-full min-h-0' : portrait ? 'aspect-[2/3] w-36' : 'aspect-[4/5] w-full'} ${dragging ? 'opacity-60' : ''}`}>
      <button type="button" onClick={onUpload} disabled={uploading} aria-label={image?.src ? `Thay ảnh ${index + 1}` : `Thêm ảnh ${index + 1}`} className="absolute inset-0 size-full cursor-pointer disabled:cursor-wait">
        {image?.src ? <Image src={image.src} alt={image.alt || `Ảnh ${index + 1}`} fill unoptimized className="object-cover" /> : <span className="absolute inset-0 grid place-items-center text-xs text-neutral-500">Thêm ảnh</span>}
      </button>
      {image?.src && onDragStart ? <Button type="button" variant="secondary" size="icon" className="absolute left-2 top-1/2 size-7 -translate-y-1/2 touch-none bg-white/95 text-black shadow-sm hover:bg-white" onPointerDown={onDragStart} onPointerUp={onDragEnd} onPointerCancel={onDragCancel} style={{ touchAction: 'none' }} disabled={uploading} aria-label={`Kéo đổi vị trí ảnh ${index + 1}`} title="Cầm kéo để đổi vị trí"><GripVertical className="size-4" /></Button> : null}
      {image?.src ? <div className="absolute bottom-2 right-2 flex gap-1">
        {onCrop ? <Button type="button" variant="secondary" size="icon" className="size-7 bg-white/95 text-black shadow-sm hover:bg-white" onClick={onCrop} disabled={uploading || dragging} aria-label={`Crop ảnh ${index + 1}`} title="Crop ảnh"><Crop className="size-4" /></Button> : null}
        <Button type="button" variant="destructive" size="icon" className="size-7 shadow-sm" onClick={onRemove} disabled={uploading || dragging} aria-label={`Xóa ảnh ${index + 1}`} title="Xóa ảnh"><Trash2 className="size-4" /></Button>
      </div> : null}
    </div>
  );
}

function SectionPreview({ section, type, device }) {
  const widthClass = device === 'mobile' ? 'mx-auto max-w-[390px]' : device === 'tablet' ? 'mx-auto max-w-[768px]' : 'w-full';
  const content = section.content || {};
  const items = type === 'editorial_grid' ? (content.items || []).filter((item) => item.src).slice(0, 2) : [];
  const images = (content.images || []).filter((image) => image.src);
  const rows = Array.isArray(content.rows) && content.rows.length ? content.rows : (images.length ? [{ id: 'preview-row', images: images.slice(0, 2) }] : []);
  const isAsymmetricPortrait = isAsymmetricPortraitPreset(section);
  const freeformPreset = isAsymmetricPortrait ? getAsymmetricPortraitLayout(section.settings, device) : null;
  return (
    <div className={`overflow-hidden border border-neutral-200 bg-white text-neutral-950 ${widthClass}`}>
      {type === 'product_grid' ? <div className="p-4 sm:p-6">
        {section.settings.show_heading !== false ? <h3 className="mb-4 text-lg font-bold uppercase tracking-wide">{content.heading || 'NEW ARRIVALS'}</h3> : null}
        <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${device === 'mobile' ? 2 : device === 'tablet' ? 3 : 4}, minmax(0,1fr))` }}>{Array.from({ length: Math.min(section.settings.limit || 4, device === 'mobile' ? 4 : device === 'tablet' ? 6 : 8) }, (_, index) => <div key={index} className="space-y-2"><div className="aspect-[4/5] bg-neutral-100" /><div className="h-2 w-4/5 bg-neutral-200" /><div className="h-2 w-2/5 bg-neutral-300" /></div>)}</div>
      </div> : null}
      {type === 'editorial_grid' ? <div className="p-4 sm:p-6">
        {section.settings.show_heading !== false ? <h3 className="mb-4 text-lg font-bold uppercase tracking-wide">{content.heading || 'SHOP THE COLLECTION'}</h3> : null}
        <div className="grid grid-cols-2 gap-2 sm:gap-4">{(items.length ? items : [{ title: 'BABYTEE' }, { title: 'BOXY T-SHIRT' }]).map((item, index) => <div key={index} className="min-w-0"><div className="relative overflow-hidden bg-neutral-100" style={{ aspectRatio: device === 'mobile' ? '4 / 5' : '16 / 9' }}>{item.src ? <Image src={item.src} alt={item.alt || item.title || ''} fill unoptimized className="object-cover" /> : null}</div><p className="mt-2 truncate text-xs font-semibold uppercase">{item.title || 'COLLECTION'}</p><p className="mt-1 text-[10px] uppercase text-neutral-500">{item.cta_label || 'SHOP COLLECTION'}</p></div>)}</div>
      </div> : null}
      {type === 'image_text' ? <div className="relative overflow-hidden bg-neutral-200" style={{ aspectRatio: device === 'mobile' ? '4 / 5' : device === 'tablet' ? '4 / 3' : '3 / 2' }}>
        {content.image?.src ? <Image src={content.image.src} alt={content.image.alt || ''} fill unoptimized className="object-cover" /> : null}
        {content.href ? <span className="absolute bottom-3 left-3 bg-white px-4 py-2 text-[10px] font-semibold uppercase text-black">{content.cta_label || 'SHOP COLLECTION'}</span> : null}
      </div> : null}
      {type === 'masonry_gallery' ? <div className={isAsymmetricPortrait ? 'homepage-freeform-asymmetric homepage-freeform-asymmetric-rows' : 'space-y-3 p-3 sm:p-4'} style={isAsymmetricPortrait ? { display: 'flex', flexDirection: 'column', gap: `${freeformPreset.gap}px`, padding: `${freeformPreset.paddingY}px ${freeformPreset.paddingX}px` } : undefined}>{rows.flatMap((row, rowIndex) => {
        const rowImages = (row.images || []).filter((image) => image.src);
        const isPortraitPairPreset = rowIndex === 1 && (row.layout?.preset || 'portrait_pair') === 'portrait_pair';
        const rowChunks = isAsymmetricPortrait
          ? Array.from({ length: Math.ceil(rowImages.length / 2) }, (_, index) => rowImages.slice(index * 2, index * 2 + 2))
          : [rowImages];
        return rowChunks.map((chunk, chunkIndex) => {
        const visibleImages = chunk;
        const getColumns = (layout, fallback) => rowImages.map((image, index) => `${Number(image.layout?.[layout]?.width || (rowImages.length === 2 ? (index === 0 ? fallback : 100 - fallback) : 100 / rowImages.length))}fr`).join(' ');
        const template = isAsymmetricPortrait
          ? device === 'mobile'
            ? 'minmax(0, 100%)'
            : !isAsymmetricPortraitLayoutValid(section.settings, device)
              ? 'minmax(0, 100%)'
            : visibleImages.length === 2
              ? `minmax(0, ${freeformPreset.primaryWidth}%) minmax(0, ${freeformPreset.secondaryWidth}%)`
              : `minmax(0, ${freeformPreset.primaryWidth}%)`
          : device === 'mobile' ? 'minmax(0, 1fr)' : device === 'tablet' ? getColumns('tablet', 40) : getColumns('desktop', 39);
        return <div key={`${row.id || rowIndex}-${chunkIndex}`} className={`homepage-freeform-row grid items-end ${isAsymmetricPortrait ? 'homepage-freeform-row-asymmetric' : ''} ${isPortraitPairPreset ? 'homepage-freeform-row-portrait-pair' : ''}`} style={{ gap: isPortraitPairPreset ? (device === 'mobile' ? '16px' : device === 'tablet' ? '24px' : '32px') : isAsymmetricPortrait ? `${freeformPreset.gap}px` : undefined, gridTemplateColumns: isPortraitPairPreset ? device === 'mobile' ? 'minmax(0, 1fr)' : 'minmax(0, 52%) minmax(0, 36%)' : template, justifyContent: isPortraitPairPreset || isAsymmetricPortrait ? 'center' : undefined, alignItems: isPortraitPairPreset && device === 'mobile' ? 'start' : undefined }}>{visibleImages.map((image, index) => {
          const desktopRatio = String(image.layout?.desktop?.aspectRatio || (index === 0 ? '3:5' : '3:2')).replace(':', ' / ');
          const tabletRatio = String(image.layout?.tablet?.aspectRatio || (index === 0 ? '3:5' : '3:2')).replace(':', ' / ');
          const mobileRatio = String(image.layout?.mobile?.aspectRatio || '4:5').replace(':', ' / ');
          const aspectRatio = isAsymmetricPortrait
            ? String(index === 0 ? freeformPreset.primaryAspectRatio : freeformPreset.secondaryAspectRatio).replace(':', ' / ')
            : device === 'mobile' ? mobileRatio : device === 'tablet' ? tabletRatio : desktopRatio;
          const validCta = (isAsymmetricPortrait ? image.cta?.enabled !== false : image.cta?.enabled === true)
            && typeof image.cta?.href === 'string'
            && image.cta.href.trim();
          return <div key={image.id || `${image.src}-${index}`} className={`homepage-freeform-image relative overflow-hidden bg-neutral-100 ${isAsymmetricPortrait ? `homepage-freeform-portrait-image ${validCta ? 'homepage-freeform-has-cta' : ''}` : ''}`} style={{ aspectRatio: isPortraitPairPreset ? '2 / 3' : aspectRatio, width: isAsymmetricPortrait && visibleImages.length === 1 ? `${freeformPreset.primaryWidth}%` : undefined, justifySelf: isAsymmetricPortrait && visibleImages.length === 1 ? 'center' : undefined }}>{image.src ? <Image src={image.src} alt={image.alt || ''} fill unoptimized className={image.object_fit === 'contain' ? 'object-contain' : 'object-cover'} style={{ objectPosition: image.focal_point || 'center', backgroundColor: image.object_fit === 'contain' ? '#fff' : undefined }} /> : null}{validCta ? <span className={isAsymmetricPortrait ? 'homepage-freeform-portrait-cta' : 'absolute bottom-3 left-3'}>{image.cta.label || 'KHÁM PHÁ NGAY ↗'}</span> : null}</div>;
        })}</div>;
        });
      })}</div> : null}
    </div>
  );
}

export default function AdminHomepageSectionEditor({ type, sections, initialSection, onSave, onDraftChange, activeSettingsTab = 'content', showPreview = true }) {
  const fileInputRef = useRef(null);
  const targetRef = useRef(null);
  const saveMutation = useSaveHomepageSections();
  const { categories } = useCategories({ enabled: type === 'product_grid' });
  const { collections } = useCollections({ enabled: type === 'product_grid' || type === 'editorial_grid' });
  const [section, setSection] = useState(() => initialSection || sections.find((item) => item.type === type) || { ...getDefaultSection(type), position: sections.length });
  const [uploading, setUploading] = useState(false);
  const [previewDevice, setPreviewDevice] = useState('desktop');
  const [cropEditor, setCropEditor] = useState(null);
  const [draggingImageIndex, setDraggingImageIndex] = useState(null);
  const draggingImageRef = useRef(null);
  const [draggingCollectionIndex, setDraggingCollectionIndex] = useState(null);
  const draggingCollectionRef = useRef(null);
  const definition = TYPES[type];
  const editorialLayout = normalizeEditorialLayout(section.settings.layout);
  const isAsymmetricPortrait = type === 'masonry_gallery' && isAsymmetricPortraitPreset(section);
  const editorialLayoutImageCount = EDITORIAL_GALLERY_LAYOUTS.find((layout) => layout.id === editorialLayout)?.imageCount || 6;
  const galleryEditorImages = type === 'masonry_gallery'
    ? getEditorialGalleryImages(section.content.images || [], section.settings.layout)
    : [];
  const galleryExtraImages = galleryEditorImages.slice(editorialLayoutImageCount);
  const freeformRows = type === 'masonry_gallery' && editorialLayout === 'freeform' ? getFreeformRows(section.content) : [];
  const incomingSection = initialSection || sections.find((item) => item.type === type) || { ...getDefaultSection(type), position: sections.length };
  const incomingSectionSnapshot = JSON.stringify(incomingSection);

  useEffect(() => {
    const nextSection = JSON.parse(incomingSectionSnapshot);
    setSection((current) => JSON.stringify(current) === incomingSectionSnapshot ? current : nextSection);
  }, [incomingSectionSnapshot]);

  useEffect(() => { onDraftChange?.(section); }, [section, onDraftChange]);

  const updateSettings = (key, value) => setSection((current) => ({ ...current, settings: { ...current.settings, [key]: value } }));
  const updateAsymmetricLayout = (device, key, value) => setSection((current) => ({
    ...current,
    settings: {
      ...current.settings,
      asymmetric_layout: {
        ...current.settings.asymmetric_layout,
        [device]: { ...getAsymmetricPortraitLayout(current.settings, device), [key]: value },
      },
    },
  }));
  const updateContent = (key, value) => setSection((current) => ({ ...current, content: { ...current.content, [key]: value } }));

  const selectImage = (index, field = 'images', rowIndex = null) => {
    targetRef.current = { index, field, rowIndex };
    fileInputRef.current?.click();
  };

  const handleFiles = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length) return;
    const target = targetRef.current;
    if (files.some((file) => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024)) {
      window.alert('Chỉ nhận ảnh JPEG, PNG hoặc WebP tối đa 10MB mỗi ảnh.');
      return;
    }
    setUploading(true);
    try {
      const uploaded = [];
      for (const file of files) {
        const result = await uploadBannerImageApi(file, getHomepageImageProfile(section, target));
        uploaded.push({
          src: result.url,
          source: result.cloudinary_source_url || result.url,
          alt: file.name.replace(/\.[^.]+$/, ''),
        });
      }
      setSection((current) => {
        if (target.field === 'image') return { ...current, content: { ...current.content, image: uploaded[0] } };
        if (target.field === 'rows') {
          const rows = getFreeformRows(current.content);
          const row = rows[target.rowIndex];
          if (!row) return current;
          if (target.index === null) {
            const emptyIndex = row.images.findIndex((image) => !image?.src);
            if (emptyIndex >= 0) row.images[emptyIndex] = { ...row.images[emptyIndex], ...uploaded[0] };
            else row.images.push({ ...defaultGalleryImage(row.images.length), ...uploaded[0] });
          }
          else row.images[target.index] = { ...(row.images[target.index] || defaultGalleryImage(target.index)), ...uploaded[0] };
          return { ...current, content: { ...current.content, rows } };
        }
        const images = [...(current.content[target.field] || [])];
        if (target.index === null && current.type === 'masonry_gallery') {
          const slotImages = images.some((image) => Number.isInteger(image.slot_index))
            ? images
            : images.map((image, index) => ({ ...image, slot_index: index }));
          const nextSlot = slotImages.reduce((highest, image) => Math.max(highest, image.slot_index), -1) + 1;
          images.splice(0, images.length, ...slotImages, ...uploaded.map((image, index) => ({ ...image, slot_index: nextSlot + index })));
        }
        else if (target.index === null) images.push(...uploaded);
        else if (target.field === 'images' && current.type === 'masonry_gallery') {
          const slotImages = images.some((image) => Number.isInteger(image.slot_index))
            ? images
            : images.map((image, index) => ({ ...image, slot_index: index }));
          const slotIndex = slotImages.findIndex((image) => image.slot_index === target.index);
          const nextImage = { ...(slotImages[slotIndex] || {}), ...uploaded[0], slot_index: target.index };
          if (slotIndex < 0) slotImages.push(nextImage);
          else slotImages[slotIndex] = nextImage;
          return { ...current, content: { ...current.content, images: slotImages } };
        }
        else {
          while (images.length <= target.index) images.push({ src: '', alt: '' });
          images[target.index] = {
            ...images[target.index],
            ...uploaded[0],
            ...(current.type === 'masonry_gallery' ? { slot_index: target.index } : {}),
          };
        }
        return { ...current, content: { ...current.content, [target.field]: images } };
      });
    } catch (error) {
      window.alert(error.response?.data?.message || error.message || 'Không thể tải ảnh lên.');
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    const next = [...sections.filter((item) => item.type !== type), cleanSection(section)]
      .sort((a, b) => Number(a.position || 0) - Number(b.position || 0))
      .map((item, position) => ({ ...item, position }));
    try { await saveMutation.mutateAsync(next); onSave?.(section); } catch { /* shared mutation reports the API error */ }
  };

  const updateCard = (index, key, value) => setSection((current) => {
    const items = [...(current.content.items || [])];
    items[index] = { ...items[index], [key]: value };
    return { ...current, content: { ...current.content, items } };
  });
  const updateImage = (index, key, value) => setSection((current) => ({
    ...current,
    content: { ...current.content, images: (current.content.images || []).map((image, imageIndex) => imageIndex === index ? { ...image, [key]: value } : image) },
  }));
  const updateFreeformRows = (updater) => setSection((current) => {
    const rows = typeof updater === 'function' ? updater(getFreeformRows(current.content)) : updater;
    return { ...current, content: { ...current.content, rows } };
  });
  const updateFreeformImage = (rowIndex, imageIndex, key, value) => updateFreeformRows((rows) => rows.map((row, index) => index === rowIndex ? {
    ...row,
    images: row.images.map((image, itemIndex) => itemIndex === imageIndex ? { ...image, [key]: value } : image),
  } : row));
  const removeFreeformImage = (rowIndex, imageIndex) => updateFreeformRows((rows) => rows.map((row, index) => index === rowIndex ? { ...row, images: row.images.filter((_, itemIndex) => itemIndex !== imageIndex) } : row));
  const openCrop = (image, index, field = 'images', rowIndex = null) => {
    if (!image?.src) return;
    const target = { index, field, rowIndex };
    targetRef.current = target;
    setCropEditor({
      source: image.source || image.cloudinary_source_url || image.src,
      profile: getHomepageImageProfile(section, target),
    });
  };
  const reorderGalleryImages = (fromIndex, toIndex) => setSection((current) => {
    const images = [...(current.content.images || [])];
    if (current.type === 'masonry_gallery') {
      const hasSlots = images.some((image) => Number.isInteger(image.slot_index));
      const withSlots = hasSlots ? images : images.map((image, index) => ({ ...image, slot_index: index }));
      const source = withSlots.find((image) => image.slot_index === fromIndex);
      const target = withSlots.find((image) => image.slot_index === toIndex);
      if (!source || fromIndex === toIndex) return current;
      return {
        ...current,
        content: {
          ...current.content,
          images: withSlots.map((image) => image === source
            ? { ...image, slot_index: toIndex }
            : image === target ? { ...image, slot_index: fromIndex } : image),
        },
      };
    }
    if (fromIndex < 0 || toIndex < 0 || fromIndex >= images.length || toIndex >= images.length || fromIndex === toIndex) return current;
    const [moved] = images.splice(fromIndex, 1);
    images.splice(toIndex, 0, moved);
    return { ...current, content: { ...current.content, images } };
  });
  const beginGalleryImageDrag = (event, index) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    draggingImageRef.current = index;
    setDraggingImageIndex(index);
  };
  const finishGalleryImageDrag = (event) => {
    const fromIndex = draggingImageRef.current;
    if (fromIndex === null) return;
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-gallery-image-index]');
    const toIndex = Number(target?.getAttribute('data-gallery-image-index'));
    if (Number.isInteger(toIndex)) reorderGalleryImages(fromIndex, toIndex);
    draggingImageRef.current = null;
    setDraggingImageIndex(null);
  };
  const cancelGalleryImageDrag = () => {
    draggingImageRef.current = null;
    setDraggingImageIndex(null);
  };
  const beginCollectionDrag = (event, index) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    draggingCollectionRef.current = index;
    setDraggingCollectionIndex(index);
  };
  const finishCollectionDrag = (event) => {
    const fromIndex = draggingCollectionRef.current;
    if (fromIndex === null) return;
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-collection-card-index]');
    const toIndex = Number(target?.getAttribute('data-collection-card-index'));
    if (Number.isInteger(toIndex) && toIndex !== fromIndex) setSection((current) => {
      const items = [...(current.content.items || [])];
      if (fromIndex >= items.length || toIndex >= items.length) return current;
      const [moved] = items.splice(fromIndex, 1);
      items.splice(toIndex, 0, moved);
      return { ...current, content: { ...current.content, items } };
    });
    draggingCollectionRef.current = null;
    setDraggingCollectionIndex(null);
  };
  const cancelCollectionDrag = () => {
    draggingCollectionRef.current = null;
    setDraggingCollectionIndex(null);
  };
  const handleCropSave = async ({ file }) => {
    const target = targetRef.current;
    if (!target) return;
    setUploading(true);
    try {
      const uploaded = await uploadBannerImageApi(file, getHomepageImageProfile(section, target));
      if (target.field === 'image') updateContent('image', { ...section.content.image, src: uploaded.url });
      else if (target.field === 'items') updateCard(target.index, 'src', uploaded.url);
      else if (target.field === 'rows') updateFreeformImage(target.rowIndex, target.index, 'src', uploaded.url);
      else updateImage(target.index, 'src', uploaded.url);
      setCropEditor(null);
    } catch (error) {
      window.alert(error.response?.data?.message || error.message || 'Không thể lưu ảnh đã crop.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <section className="space-y-6 rounded-2xl border border-[#e7e3dd] bg-white p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#eeeae4] pb-5">
        <div>
          <p className="text-sm text-neutral-500">Quản lý section trang chủ</p>
          <h2 className="mt-1 text-2xl font-semibold text-neutral-950">{definition.name}</h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-neutral-600">{definition.description}</p>
        </div>
        <Button type="button" variant={section.is_active ? 'default' : 'outline'} onClick={() => setSection((current) => ({ ...current, is_active: !current.is_active }))}>
          {section.is_active ? 'Đang hiển thị' : 'Đang ẩn'}
        </Button>
      </div>

      <input ref={fileInputRef} hidden type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={handleFiles} />
      <div className="grid gap-6">
        <div className="space-y-5">
          {activeSettingsTab === 'content' && type !== 'image_text' ? <Field label="Tiêu đề section" value={section.content.heading} onChange={(value) => updateContent('heading', value)} maxLength={200} /> : null}
          {activeSettingsTab === 'content' && type === 'product_grid' ? <>
            <Field label="Mô tả ngắn" value={section.content.description} onChange={(value) => updateContent('description', value)} maxLength={1000} />
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="space-y-1.5 text-sm font-medium">Thứ tự sản phẩm<select value={section.settings.sort || 'newest'} onChange={(event) => updateSettings('sort', event.target.value)} className="h-10 w-full rounded-md border border-neutral-200 bg-white px-3 text-sm"><option value="newest">Mới nhất</option><option value="popular">Phổ biến</option><option value="price_asc">Giá thấp đến cao</option><option value="price_desc">Giá cao đến thấp</option></select></label>
              <label className="space-y-1.5 text-sm font-medium">Số sản phẩm<select value={section.settings.limit || 8} onChange={(event) => updateSettings('limit', Number(event.target.value))} className="h-10 w-full rounded-md border border-neutral-200 bg-white px-3 text-sm">{[4, 6, 8, 10, 12, 16].map((number) => <option key={number} value={number}>{number} sản phẩm</option>)}</select></label>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1.5 text-sm font-medium">Lọc theo danh mục<select value={section.settings.category_id || ''} onChange={(event) => updateSettings('category_id', event.target.value ? Number(event.target.value) : undefined)} className="h-10 w-full rounded-md border border-neutral-200 bg-white px-3 text-sm"><option value="">Tất cả danh mục</option>{categories.map((item) => <option key={item.category_id || item.id} value={item.category_id || item.id}>{item.name_category || item.name}</option>)}</select></label>
              <label className="space-y-1.5 text-sm font-medium">Lọc theo bộ sưu tập<select value={section.settings.collection_id || ''} onChange={(event) => updateSettings('collection_id', event.target.value ? Number(event.target.value) : undefined)} className="h-10 w-full rounded-md border border-neutral-200 bg-white px-3 text-sm"><option value="">Tất cả bộ sưu tập</option>{collections.map((item) => <option key={item.collection_id || item.id} value={item.collection_id || item.id}>{item.name_collection || item.name}</option>)}</select></label>
            </div>
          </> : null}

          {activeSettingsTab === 'content' && type === 'editorial_grid' ? <div className="grid gap-4 md:grid-cols-2">{(section.content.items || []).slice(0, 2).map((item, index) => {
            const collection = collections.find((candidate) => String(candidate.collection_id || candidate.id) === String(item.collection_id));
            return <div key={index} data-collection-card-index={index} className={`space-y-3 border border-neutral-200 p-3 transition ${draggingCollectionIndex === index ? 'opacity-60' : ''}`}>
              <label className="block space-y-1.5 text-sm font-medium">Chọn collection thật<select value={item.collection_id || ''} onChange={(event) => updateCard(index, 'collection_id', event.target.value ? Number(event.target.value) : '')} className="h-10 w-full rounded-md border border-neutral-200 bg-white px-3 text-sm"><option value="">Chọn collection</option>{collections.map((option) => <option key={option.collection_id || option.id} value={option.collection_id || option.id}>{option.name_collection || option.name}</option>)}</select></label>
              {collection?.image_collection ? <div className="group relative aspect-[4/5] overflow-hidden bg-neutral-100"><Image src={collection.image_collection} alt={collection.name_collection || ''} fill unoptimized className="object-cover" />{item.collection_id ? <Button type="button" variant="secondary" size="icon" className="absolute left-2 top-1/2 size-7 -translate-y-1/2 touch-none bg-white/95 text-black shadow-sm hover:bg-white" onPointerDown={(event) => beginCollectionDrag(event, index)} onPointerUp={finishCollectionDrag} onPointerCancel={cancelCollectionDrag} style={{ touchAction: 'none' }} disabled={draggingCollectionIndex !== null && draggingCollectionIndex !== index} aria-label={`Kéo đổi vị trí collection ${index + 1}`} title="Cầm kéo để đổi vị trí"><GripVertical className="size-4" /></Button> : null}</div> : <div className="grid aspect-[4/5] place-items-center bg-neutral-100 text-sm text-neutral-500">{collection?.name_collection || 'Chưa chọn collection'}</div>}
              <Field label="Nhãn liên kết" value={item.cta_label} onChange={(value) => updateCard(index, 'cta_label', value)} maxLength={100} />
            </div>;
          })}</div> : null}
{activeSettingsTab === 'content' && type === 'image_text' ? <>
            <p className="text-sm leading-5 text-neutral-600">Ảnh hiển thị tràn chiều rộng; nút chỉ xuất hiện khi có đường dẫn hợp lệ.</p>
            <ImagePicker image={section.content.image} index={0} uploading={uploading} onUpload={() => selectImage(0, 'image')} onCrop={() => openCrop(section.content.image, 0, 'image')} onRemove={() => updateContent('image', { src: '', alt: '' })} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nhãn nút" value={section.content.cta_label} onChange={(value) => updateContent('cta_label', value)} maxLength={100} />
              <Field label="Đường dẫn nút" value={section.content.href} onChange={(value) => updateContent('href', value)} placeholder="/collections/signature" />
            </div>
          </> : null}

          {activeSettingsTab === 'content' && type === 'masonry_gallery' && editorialLayout === 'freeform' ? <>
            <p className="text-sm text-neutral-500">Tạo từng hàng ảnh, đặt tỉ lệ và chiều rộng riêng. Điện thoại sẽ xếp ảnh theo thứ tự dọc.</p>
            <div className="space-y-5">
              {freeformRows.map((row, rowIndex) => <div key={row.id || rowIndex} className="space-y-3 border border-neutral-200 p-3">
                <div className="flex items-center justify-between gap-2"><h4 className="text-sm font-semibold">Hàng {rowIndex + 1}</h4><div className="flex gap-1">
                  {isAsymmetricPortrait && row.images.length >= 2 ? <Button type="button" size="sm" variant="outline" onClick={() => updateFreeformRows((rows) => rows.map((item, index) => index === rowIndex ? { ...item, images: item.images.map((image, imageIndex) => imageIndex === 0 ? item.images[1] : imageIndex === 1 ? item.images[0] : image) } : item))}>Đổi vị trí ảnh</Button> : null}
                  <Button type="button" size="sm" variant="outline" disabled={rowIndex === 0} onClick={() => updateFreeformRows((rows) => { const next = [...rows]; [next[rowIndex - 1], next[rowIndex]] = [next[rowIndex], next[rowIndex - 1]]; return next; })} aria-label={`Chuyển hàng ${rowIndex + 1} lên`}>↑</Button>
                  <Button type="button" size="sm" variant="outline" disabled={rowIndex === freeformRows.length - 1} onClick={() => updateFreeformRows((rows) => { const next = [...rows]; [next[rowIndex], next[rowIndex + 1]] = [next[rowIndex + 1], next[rowIndex]]; return next; })} aria-label={`Chuyển hàng ${rowIndex + 1} xuống`}>↓</Button>
                  <Button type="button" size="sm" variant="outline" disabled={freeformRows.length === 1} onClick={() => updateFreeformRows((rows) => rows.filter((_, index) => index !== rowIndex))}>Xóa hàng</Button>
                </div></div>
                {rowIndex === 1 ? <label className="block space-y-1 text-xs font-medium">Preset bố cục hàng 2<select value={row.layout?.preset || 'portrait_pair'} onChange={(event) => updateFreeformRows((rows) => rows.map((item, index) => index === rowIndex ? { ...item, layout: { ...item.layout, preset: event.target.value } } : item))} className="h-9 w-full border border-neutral-200 bg-white px-2 text-sm"><option value="portrait_pair">2 ảnh dọc · 52/36 · tỉ lệ 2:3</option><option value="portrait_landscape">Portrait + Landscape · tùy chỉnh</option></select></label> : null}
                <div className="grid gap-3 sm:grid-cols-2">
                  {row.images.map((image, imageIndex) => <div key={image.id || `${row.id}-${imageIndex}`} className="min-w-0 space-y-2">
                    <ImagePicker image={image} index={imageIndex} uploading={uploading} onUpload={() => selectImage(imageIndex, 'rows', rowIndex)} onCrop={() => openCrop(image, imageIndex, 'rows', rowIndex)} onRemove={() => removeFreeformImage(rowIndex, imageIndex)} />
                    {!isAsymmetricPortrait && !(rowIndex === 1 && (row.layout?.preset || 'portrait_pair') === 'portrait_pair') ? <><label className="block space-y-1 text-xs font-medium">Chiều rộng desktop<select value={image.layout?.desktop?.width || (imageIndex === 0 ? 39 : 61)} onChange={(event) => updateFreeformImage(rowIndex, imageIndex, 'layout', { ...image.layout, desktop: { ...image.layout?.desktop, width: Number(event.target.value) } })} className="h-9 w-full border border-neutral-200 bg-white px-2 text-sm">{[[25, '25%'], [33, '33%'], [39, '39%'], [50, '50%'], [61, '61%'], [67, '67%'], [75, '75%'], [100, '100%']].map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="block space-y-1 text-xs font-medium">Tỉ lệ desktop<select value={image.layout?.desktop?.aspectRatio || (imageIndex === 0 ? '3:5' : '3:2')} onChange={(event) => updateFreeformImage(rowIndex, imageIndex, 'layout', { ...image.layout, desktop: { ...image.layout?.desktop, aspectRatio: event.target.value } })} className="h-9 w-full border border-neutral-200 bg-white px-2 text-sm">{['3:5', '3:2', '4:5', '16:9'].map((ratio) => <option key={ratio}>{ratio}</option>)}</select></label>
                      <label className="block space-y-1 text-xs font-medium">Tỉ lệ mobile<select value={image.layout?.mobile?.aspectRatio || '4:5'} onChange={(event) => updateFreeformImage(rowIndex, imageIndex, 'layout', { ...image.layout, mobile: { ...image.layout?.mobile, width: 100, aspectRatio: event.target.value } })} className="h-9 w-full border border-neutral-200 bg-white px-2 text-sm">{['4:5', '3:2', '16:9'].map((ratio) => <option key={ratio}>{ratio}</option>)}</select></label>
                    </div></> : rowIndex === 1 && (row.layout?.preset || 'portrait_pair') === 'portrait_pair' ? <p className="text-xs text-neutral-500">Preset đặt ảnh này rộng {imageIndex === 0 ? '52%' : '36%'} với tỉ lệ 2:3; đổi preset để chỉnh thủ công.</p> : <p className="text-xs text-neutral-500">Tỉ lệ ảnh và chiều rộng được chỉnh trong Layout → Kích thước theo thiết bị.</p>}
                    <Field label="Alt ảnh" value={image.alt} onChange={(value) => updateFreeformImage(rowIndex, imageIndex, 'alt', value)} maxLength={300} />
                    {isAsymmetricPortrait ? <div className="grid grid-cols-2 gap-2">
                      <label className="block space-y-1 text-xs font-medium">Cách hiển thị<select value={image.object_fit || 'cover'} onChange={(event) => updateFreeformImage(rowIndex, imageIndex, 'object_fit', event.target.value)} className="h-9 w-full border border-neutral-200 bg-white px-2 text-sm"><option value="cover">Crop vừa khung</option><option value="contain">Hiện toàn ảnh</option></select></label>
                      <label className="block space-y-1 text-xs font-medium">Điểm căn ảnh<select value={image.focal_point || 'center'} onChange={(event) => updateFreeformImage(rowIndex, imageIndex, 'focal_point', event.target.value)} className="h-9 w-full border border-neutral-200 bg-white px-2 text-sm"><option value="center">Giữa</option><option value="center top">Trên giữa</option><option value="center bottom">Dưới giữa</option><option value="left center">Giữa trái</option><option value="right center">Giữa phải</option></select></label>
                    </div> : null}
                    {isAsymmetricPortrait ? <label className="flex items-center gap-2 text-xs font-medium"><input type="checkbox" checked={image.cta?.enabled === true || (image.cta?.enabled !== false && Boolean(image.cta?.href))} onChange={(event) => updateFreeformImage(rowIndex, imageIndex, 'cta', { ...image.cta, enabled: event.target.checked })} className="size-4 accent-black" />Hiển thị CTA trên ảnh</label> : null}
                    <Field label="CTA trên ảnh (tùy chọn)" value={image.cta?.label} onChange={(value) => updateFreeformImage(rowIndex, imageIndex, 'cta', { ...image.cta, enabled: isAsymmetricPortrait ? image.cta?.enabled === true : true, label: value })} maxLength={100} />
                    <Field label="Đường dẫn CTA" value={image.cta?.href} onChange={(value) => updateFreeformImage(rowIndex, imageIndex, 'cta', { ...image.cta, enabled: isAsymmetricPortrait ? image.cta?.enabled === true : true, href: value })} placeholder="/collections/signature" />
                    {isAsymmetricPortrait && image.cta?.enabled && !String(image.cta.href || '').trim() ? <p role="alert" className="text-xs text-amber-700">CTA chưa có đường dẫn nên sẽ không hiển thị trên trang chủ.</p> : null}
                  </div>)}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => selectImage(null, 'rows', rowIndex)}>+ Thêm ảnh vào hàng</Button>
                </div>
              </div>)}
            </div>
            <Button type="button" variant="outline" onClick={() => updateFreeformRows((rows) => [...rows, { id: `editorial-row-${rows.length + 1}`, images: [defaultGalleryImage(0), defaultGalleryImage(1)] }])}>+ Thêm hàng ảnh</Button>
          </> : null}

          {activeSettingsTab === 'content' && type === 'masonry_gallery' && editorialLayout !== 'freeform' ? <>
            <p className="text-sm text-neutral-500">Kéo tay nắm để sắp xếp ảnh. Các ảnh được giữ lại khi bạn đổi layout.</p>
            <div className={`grid gap-2 ${getEditorialEditorGridClass(editorialLayout)}`}>
              {galleryEditorImages.slice(0, editorialLayoutImageCount).map((image, index) => <div key={`editorial-slot-${index}`} className={`relative min-h-0 min-w-0 overflow-hidden ${getEditorialPreviewTileClass(editorialLayout, index)}`}>
                <ImagePicker image={image} index={index} sortIndex={index} fillContainer uploading={uploading} onUpload={() => selectImage(index)} onCrop={() => openCrop(image, index)} onRemove={() => updateContent('images', (section.content.images || []).filter((item, itemIndex) => Number.isInteger(item.slot_index) ? item.slot_index !== index : itemIndex !== index))} onDragStart={image.src ? (event) => beginGalleryImageDrag(event, index) : undefined} onDragEnd={finishGalleryImageDrag} onDragCancel={cancelGalleryImageDrag} dragging={draggingImageIndex === index} />
                <span className="pointer-events-none absolute left-1.5 top-1.5 z-20 bg-white/90 px-1.5 py-1 text-[10px] font-medium text-neutral-900">{String(index + 1).padStart(2, '0')} · {getEditorialSlotLabel(editorialLayout, index)}</span>
              </div>)}
            </div>
            {galleryExtraImages.length ? <div className="space-y-2"><p className="text-xs font-medium text-neutral-600">Ảnh thêm ngoài bố cục</p><div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{galleryExtraImages.map((image, offset) => {
              const index = editorialLayoutImageCount + offset;
              return <div key={`editorial-extra-${index}`} className="relative aspect-[4/5] min-w-0 overflow-hidden"><ImagePicker image={image} index={index} sortIndex={index} fillContainer uploading={uploading} onUpload={() => selectImage(index)} onCrop={() => openCrop(image, index)} onRemove={() => updateContent('images', (section.content.images || []).filter((item, itemIndex) => Number.isInteger(item.slot_index) ? item.slot_index !== index : itemIndex !== index))} onDragStart={image.src ? (event) => beginGalleryImageDrag(event, index) : undefined} onDragEnd={finishGalleryImageDrag} onDragCancel={cancelGalleryImageDrag} dragging={draggingImageIndex === index} /><span className="pointer-events-none absolute left-1.5 top-1.5 z-20 bg-white/90 px-1.5 py-1 text-[10px] font-medium text-neutral-900">{String(index + 1).padStart(2, '0')}</span></div>;
            })}</div></div> : null}
            {(section.content.images || []).length < MAX_IMAGES ? <button type="button" onClick={() => selectImage(null)} className="flex h-11 w-full items-center justify-center border border-dashed border-neutral-300 text-sm text-neutral-600">+ Thêm ảnh</button> : null}
          </> : null}
{activeSettingsTab === 'layout' && type === 'editorial_grid' ? <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1.5 text-sm font-medium">Tỷ lệ ảnh desktop<select value={section.settings.aspect_ratio || '16:9'} onChange={(event) => updateSettings('aspect_ratio', event.target.value)} className="h-10 w-full rounded-md border border-neutral-200 bg-white px-3 text-sm">{ratioOptions.map((ratio) => <option key={ratio}>{ratio}</option>)}</select></label>
          </div> : null}
          {activeSettingsTab === 'layout' && type === 'product_grid' ? <label className="block max-w-sm space-y-1.5 text-sm font-medium">Cột sản phẩm desktop<select value={section.settings.desktop_columns || 4} onChange={(event) => updateSettings('desktop_columns', Number(event.target.value))} className="h-10 w-full rounded-md border border-neutral-200 bg-white px-3 text-sm">{[2, 3, 4].map((n) => <option key={n} value={n}>{n} cột</option>)}</select></label> : null}
          {activeSettingsTab === 'layout' && type === 'image_text' ? <label className="block max-w-sm space-y-1.5 text-sm font-medium">Vị trí ảnh<select value={section.settings.image_position || 'left'} onChange={(event) => updateSettings('image_position', event.target.value)} className="h-10 w-full rounded-md border border-neutral-200 bg-white px-3 text-sm">{[['left', 'Trái'], ['right', 'Phải'], ['top', 'Trên'], ['bottom', 'Dưới']].map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label> : null}
{activeSettingsTab === 'layout' && type === 'masonry_gallery' ? <div className="space-y-5">
            <div className="space-y-4"><p className="text-sm font-medium">Layout type</p><div className="grid gap-3 sm:grid-cols-2">{EDITORIAL_GALLERY_LAYOUTS.map((layout) => {
              const selected = normalizeEditorialLayout(section.settings.layout) === layout.id;
              const columns = layout.id === 'freeform' ? 'grid-cols-2' : layout.id === 'editorial_bento' ? 'grid-cols-4' : 'grid-cols-3';
              return <button key={layout.id} type="button" aria-pressed={selected} onClick={() => updateSettings('layout', layout.id)} className={`rounded-lg border p-3 text-left transition hover:border-neutral-500 ${selected ? 'border-neutral-950 bg-neutral-50 ring-1 ring-neutral-950' : 'border-neutral-200 bg-white'}`}>
                <span className={`mb-2 grid h-28 ${columns} grid-rows-2 gap-1 overflow-hidden bg-neutral-950 p-1`}>{Array.from({ length: layout.imageCount }, (_, index) => <span key={index} className={`${index % 2 ? 'bg-neutral-400' : 'bg-neutral-500'} ${layout.id === 'freeform' && index === 0 ? 'row-span-2' : getEditorialPreviewTileClass(layout.id, index)}`} />)}</span>
                <span className="block text-sm font-semibold">{layout.label}</span>
                <span className="mt-1 block text-xs text-neutral-500">{layout.imageCount} ảnh · giữ nguyên ảnh hiện có</span>
              </button>;
            })}</div></div>
            {editorialLayout === 'freeform' ? <>
              <div className="space-y-3 border-t border-neutral-200 pt-4">
                <p className="text-sm font-medium">Preset Free-form</p>
                <div className="grid gap-3">
                  {[
                    { id: FREEFORM_GALLERY_PRESETS.portraitLandscape, title: 'Portrait + Landscape', detail: 'Layout hiện tại · giữ nguyên ảnh ngang/dọc' },
                  ].map((preset) => {
                    const savedPreset = section.settings.freeform_preset;
                    const activePreset = Object.values(FREEFORM_GALLERY_PRESETS).includes(savedPreset)
                      ? savedPreset
                      : FREEFORM_GALLERY_PRESETS.portraitLandscape;
                    const selected = activePreset === preset.id;
                    return <button key={preset.id} type="button" aria-pressed={selected} onClick={() => updateSettings('freeform_preset', preset.id)} className={`rounded-lg border p-3 text-left transition hover:border-neutral-500 ${selected ? 'border-neutral-950 bg-neutral-50 ring-1 ring-neutral-950' : 'border-neutral-200 bg-white'}`}>
                      <span className="mb-2 grid h-20 grid-cols-[52fr_36fr] items-end justify-center gap-2 bg-neutral-100 p-2">
                        <span className="block aspect-[2/3] bg-neutral-700" />
                        <span className="block aspect-[3/2] bg-neutral-400" />
                      </span>
                      <span className="block text-sm font-semibold">{preset.title}</span>
                      <span className="mt-1 block text-xs text-neutral-500">{preset.detail}</span>
                    </button>;
                  })}
                </div>
              </div>
              {isAsymmetricPortrait ? <div className="space-y-3 border-t border-neutral-200 pt-4">
                <p className="text-sm font-medium">Kích thước theo thiết bị</p>
                <p className="text-xs leading-5 text-neutral-500">Mặc định giữ lề ngang 16px theo thiết kế hiện tại. Có thể chỉnh từng breakpoint; preset cũ không bị ảnh hưởng.</p>
                {['desktop', 'tablet', 'mobile'].map((device) => {
                  const layout = getAsymmetricPortraitLayout(section.settings, device);
                  const label = { desktop: 'Desktop · 1024px trở lên', tablet: 'Tablet · 768–1023px', mobile: 'Mobile · dưới 768px' }[device];
                  const selectClass = 'h-9 w-full border border-neutral-200 bg-white px-2 text-sm';
                  return <div key={device} className="space-y-3 rounded-md border border-neutral-200 p-3">
                    <h4 className="text-sm font-semibold">{label}</h4>
                    {!isAsymmetricPortraitLayoutValid(section.settings, device) ? <p role="alert" className="text-xs text-red-700">Tổng chiều rộng ảnh và khoảng cách vượt quá khung ở breakpoint này. Preview sẽ xếp ảnh thành một cột.</p> : null}
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field label="Ảnh chính · rộng (%)" type="number" min="1" max="100" value={layout.primaryWidth} onChange={(value) => updateAsymmetricLayout(device, 'primaryWidth', Math.min(100, Math.max(1, Number(value) || 1)))} />
                      <Field label="Ảnh phụ · rộng (%)" type="number" min="1" max="100" value={layout.secondaryWidth} onChange={(value) => updateAsymmetricLayout(device, 'secondaryWidth', Math.min(100, Math.max(1, Number(value) || 1)))} />
                      <label className="space-y-1 text-xs font-medium">Tỉ lệ ảnh chính<select value={layout.primaryAspectRatio} onChange={(event) => updateAsymmetricLayout(device, 'primaryAspectRatio', event.target.value)} className={selectClass}>{['2:3', '3:4', '4:5', '3:5'].map((ratio) => <option key={ratio}>{ratio}</option>)}</select></label>
                      <label className="space-y-1 text-xs font-medium">Tỉ lệ ảnh phụ<select value={layout.secondaryAspectRatio} onChange={(event) => updateAsymmetricLayout(device, 'secondaryAspectRatio', event.target.value)} className={selectClass}>{['2:3', '3:4', '4:5', '3:5'].map((ratio) => <option key={ratio}>{ratio}</option>)}</select></label>
                      <Field label="Khoảng cách ảnh (px)" type="number" min="0" value={layout.gap} onChange={(value) => updateAsymmetricLayout(device, 'gap', Math.max(0, Number(value) || 0))} />
                      <Field label="Lề ngang (px)" type="number" min="0" value={layout.paddingX} onChange={(value) => updateAsymmetricLayout(device, 'paddingX', Math.max(0, Number(value) || 0))} />
                      <Field label="Lề trên / dưới (px)" type="number" min="0" value={layout.paddingY} onChange={(value) => updateAsymmetricLayout(device, 'paddingY', Math.max(0, Number(value) || 0))} />
                    </div>
                  </div>;
                })}
              </div> : null}
            </> : null}
          </div> : null}
          {activeSettingsTab === 'style' ? <div className="space-y-4"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={section.settings.show_heading !== false} onChange={(event) => updateSettings('show_heading', event.target.checked)} className="size-4 accent-black" />Hiển thị tiêu đề section</label></div> : null}
          {activeSettingsTab === 'advanced' ? <div className="space-y-4"><Field label="Tên section trong Admin" value={section.name} onChange={(value) => setSection((current) => ({ ...current, name: value }))} maxLength={200} /><Field label="Vị trí trong Homepage" type="number" min="0" value={section.position} onChange={(value) => setSection((current) => ({ ...current, position: Number(value) }))} /><p className="text-xs leading-5 text-neutral-500">Thứ tự cũng có thể thay đổi bằng nút lên/xuống ở danh sách Sections.</p>
            {type === 'editorial_grid' ? (section.content.items || []).map((item, index) => <div key={index} className="grid gap-3 rounded-lg border border-neutral-200 p-3 sm:grid-cols-2"><Field label={`Ảnh ${index + 1} · Alt`} value={item.alt} onChange={(value) => updateCard(index, 'alt', value)} maxLength={300} /><Field label="Đường dẫn" value={item.href} onChange={(value) => updateCard(index, 'href', value)} placeholder="/collections/babytee" /></div>) : null}
            {type === 'image_text' ? <><Field label="Alt ảnh" value={section.content.image?.alt} onChange={(value) => updateContent('image', { ...section.content.image, alt: value })} maxLength={300} /><Field label="Đường dẫn" value={section.content.href} onChange={(value) => updateContent('href', value)} placeholder="/collections/signature" /></> : null}
            {type === 'masonry_gallery' ? (section.content.images || []).map((image, index) => <Field key={`${image.src}-${index}`} label={`Ảnh ${index + 1} · Alt`} value={image.alt} onChange={(value) => updateImage(index, 'alt', value)} maxLength={300} />) : null}
          </div> : null}
        </div>
      </div>

      <div className="flex justify-end border-t border-neutral-200 pt-5"><Button type="button" onClick={save} disabled={uploading || saveMutation.isPending}>{saveMutation.isPending ? 'Đang lưu…' : 'Lưu và cập nhật trang chủ'}</Button></div>
      {showPreview ? <div className="space-y-3 border-t border-neutral-200 pt-5">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-semibold">Xem thử trên trang chủ</h3><p className="text-xs text-neutral-500">Preview thay đổi ngay khi bạn chỉnh nội dung.</p></div><div className="flex gap-2"><Button type="button" size="sm" variant={previewDevice === 'desktop' ? 'default' : 'outline'} onClick={() => setPreviewDevice('desktop')}>Máy tính</Button><Button type="button" size="sm" variant={previewDevice === 'tablet' ? 'default' : 'outline'} onClick={() => setPreviewDevice('tablet')}>Tablet</Button><Button type="button" size="sm" variant={previewDevice === 'mobile' ? 'default' : 'outline'} onClick={() => setPreviewDevice('mobile')}>Điện thoại</Button></div></div>
        <SectionPreview section={section} type={type} device={previewDevice} />
      </div> : null}
      {cropEditor ? <ImageCropModal source={cropEditor.source} profile={cropEditor.profile} title="Crop ảnh Homepage" saveLabel="Lưu ảnh đã crop" cancelLabel="Hủy" onCancel={() => setCropEditor(null)} onSave={handleCropSave} /> : null}
    </section>
  );
}
