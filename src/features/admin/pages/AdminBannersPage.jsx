'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Toggle } from '@/components/ui/toggle';
import { ArrowDown, ArrowUp, Crop, Eye, EyeOff, GripVertical, Monitor, Plus, Smartphone, Trash2, X } from 'lucide-react';
import MotionImagesEditor from '../components/MotionImagesEditor';
import AdminHomepageSectionEditor from '../components/AdminHomepageSectionEditor';
import HomepageCanvasPreview from '../components/HomepageCanvasPreview';
import { useAdminHero } from '../hooks/useAdminBanners';
import {
  useAdminHomepageSections,
  useSaveHomepageSections,
  useUploadHomepageMedia,
} from '../hooks/useHomepageSections';
import { addHeroImageApi, uploadBannerImageApi } from '../apis/adminBannerApi';
import { useCollections } from '../../collections/hooks/useCollection';
import { normalizeHeroOverlayOpacity } from '@/shared/utils/homepageHero';

const HERO_TYPE = 'hero_banner';
const MOTION_TYPE = 'portrait_carousel';
const ACCEPTED_IMAGES = 'image/jpeg,image/png,image/webp';
const ACCEPTED_MEDIA = 'image/gif,video/mp4,video/webm';
const EMPTY_SECTIONS = [];
const ImageCropModal = dynamic(() => import('../../../shared/components/media/ImageCropModal'), { ssr: false, loading: () => null });
const HOMEPAGE_SECTION_TABS = [
  { type: HERO_TYPE, label: 'Hero Banner', description: 'Ảnh hoặc video mở đầu trang chủ.' },
  { type: 'product_grid', label: 'NEW ARRIVALS', description: 'Sản phẩm được chọn trên trang chủ.' },
  { type: 'image_text', label: 'Full-width Campaign', description: 'Một ảnh campaign tràn chiều rộng, có thể đặt CTA trên ảnh.' },
  { type: 'masonry_gallery', label: 'Free-form Editorial', description: 'Sắp xếp ảnh dọc và ngang thành nhiều hàng.' },
  { type: MOTION_TYPE, label: 'GRITMODE IN MOTION', description: 'Dải ảnh dọc kéo ngang.' },
  { type: 'editorial_grid', label: 'SHOP THE COLLECTION', description: 'Các ảnh campaign dẫn tới collection.' },
];
const makeHomepageSection = (type, position, heroDraft) => {
  const common = { type, name: HOMEPAGE_SECTION_TABS.find((item) => item.type === type)?.label || type, position, is_active: type === HERO_TYPE, settings: {}, content: {} };
  if (type === HERO_TYPE) return {
    ...common,
    settings: { image_count: heroDraft?.image_count || 1, autoplay: heroDraft?.autoplay || false, text_alignment: heroDraft?.text_alignment || 'left', overlay_opacity: heroDraft?.overlay_opacity ?? 1, overlay_opacity_version: 2 },
    content: {
      heading: heroDraft?.heading || 'NEW COLLECTION',
      subtitle: heroDraft?.subtitle || '',
      description: heroDraft?.description || '',
      cta_label: heroDraft?.cta_label || 'KHÁM PHÁ NGAY',
      ...(heroDraft?.href?.trim() ? { href: heroDraft.href.trim() } : {}),
      marquee_text: heroDraft?.marquee_text || '',
      media_mode: heroDraft?.media_mode || 'images',
      media_url: heroDraft?.media_url || '',
      images: heroDraft?.images || [],
    },
  };
  if (type === 'product_grid') return { ...common, name: 'New Arrivals', is_active: false, settings: { desktop_columns: 4, mobile_columns: 2, gap: 24, limit: 4, sort: 'newest', show_heading: true }, content: { heading: 'NEW ARRIVALS', description: '' } };
  if (type === MOTION_TYPE) return { ...common, name: 'Gritmode In Motion', is_active: false, settings: { aspect_ratio: '2:3', desktop_columns: 4, mobile_columns: 1.5, show_heading: true, show_progress: true }, content: { heading: 'GRITMODE IN MOTION', images: [] } };
  if (type === 'editorial_grid') return { ...common, name: 'Shop The Collection', is_active: false, settings: { desktop_columns: 2, mobile_columns: 2, gap: 24, aspect_ratio: '16:9', show_heading: true }, content: { heading: 'SHOP THE COLLECTION', items: [{}, {}] } };
  if (type === 'image_text') return { ...common, name: 'Full-width Campaign', is_active: false, settings: { presentation: 'full_width_campaign', image_position: 'left', background: '#ffffff' }, content: { heading: '', description: '', cta_label: 'SHOP COLLECTION', image: { src: '', alt: '' } } };
  return { ...common, name: 'Free-form Editorial', is_active: false, settings: { layout: 'freeform', desktop_columns: 2, mobile_columns: 1, gap: 24, show_heading: false }, content: { heading: '', images: [], rows: [{ id: `row-${Date.now()}`, images: [] }] } };
};

const getHero = (sections = []) => sections.find((section) => section.type === HERO_TYPE);

function HeroPreview({ draft, device }) {
  const mobileTrackRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const images = draft.images.slice(0, draft.image_count).filter((image) => image?.src);
  const isSlideshow = images.length > 1 && draft.autoplay;

  useEffect(() => {
    setActiveIndex(0);
    if (!isSlideshow) return undefined;
    const timer = window.setInterval(() => setActiveIndex((index) => (index + 1) % images.length), 4000);
    return () => window.clearInterval(timer);
  }, [images.length, isSlideshow]);

  useEffect(() => {
    if (device !== 'mobile' || images.length < 2 || !mobileTrackRef.current) return;
    mobileTrackRef.current.scrollTo({ left: activeIndex * mobileTrackRef.current.clientWidth, behavior: 'smooth' });
  }, [activeIndex, device, images.length]);

  return (
    <div className={`relative isolate overflow-hidden bg-neutral-950 text-white ${device === 'mobile' ? 'mx-auto aspect-[3/4] w-[min(100%,300px)] rounded-[2rem] border-[6px] border-neutral-900' : device === 'tablet' ? 'mx-auto aspect-[4/3] w-full max-w-[768px] rounded-xl' : 'aspect-[16/9] w-full rounded-xl'}`}>
      {draft.media_mode === 'video' && draft.media_url ? (
        <video src={draft.media_url} muted autoPlay={draft.autoplay} loop playsInline className="absolute inset-0 size-full object-cover" />
      ) : draft.media_mode === 'gif' && draft.media_url ? (
        <Image src={draft.media_url} alt="GIF trong preview Hero" fill unoptimized className="object-cover" />
      ) : images.length > 0 ? (
        device === 'mobile' ? (
          <div
            ref={mobileTrackRef}
            onScroll={(event) => {
              const width = event.currentTarget.clientWidth;
              if (!width) return;
              const nextIndex = Math.round(event.currentTarget.scrollLeft / width);
              setActiveIndex((current) => current === nextIndex ? current : nextIndex);
            }}
            className="absolute inset-0 flex snap-x snap-mandatory overflow-x-auto"
            style={{ scrollbarWidth: 'none' }}
          >
            {images.map((image, index) => (
              <div key={`${image.src}-${index}`} className="relative min-w-full snap-center">
                <Image src={image.src} alt={image.alt || `Ảnh Hero ${index + 1}`} fill unoptimized className="object-cover object-center" />
              </div>
            ))}
          </div>
        ) : isSlideshow ? (
          <Image src={images[activeIndex % images.length].src} alt={images[activeIndex % images.length].alt || 'Ảnh Hero'} fill unoptimized className="object-cover" />
        ) : (
          <div className="absolute inset-0 grid grid-flow-col auto-cols-fr">
            {images.map((image, index) => (
              <div key={`${image.src}-${index}`} className="relative min-w-0 overflow-hidden">
                <Image src={image.src} alt={image.alt || `Ảnh Hero ${index + 1}`} fill unoptimized className="object-cover object-center" />
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="absolute inset-0 grid place-items-center bg-neutral-800 text-sm text-white/70">Ảnh Hero sẽ hiển thị ở đây</div>
      )}
      <div style={{ opacity: draft.overlay_opacity }} className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/30" />
      <div className={`absolute inset-y-0 z-10 flex max-w-2xl flex-col justify-center px-4 text-left sm:px-6 lg:px-10 ${draft.text_alignment === 'right' ? 'right-0 items-end text-right' : draft.text_alignment === 'center' ? 'inset-x-0 mx-auto items-center text-center' : 'left-0 items-start'} ${device === 'mobile' ? 'space-y-2' : 'space-y-3'}`}>
        <span className="border-b border-white/30 pb-1 text-[9px] font-black uppercase tracking-[0.2em] text-white/80 sm:text-xs">{draft.subtitle || 'SEASON DROP 2026'}</span>
        <h3 className={`font-sans font-black uppercase tracking-[0.14em] drop-shadow-2xl ${device === 'mobile' ? 'text-2xl' : 'text-3xl sm:text-6xl'}`}>{draft.heading || 'GRITMODE SIGNATURE'}</h3>
        {draft.description ? <p className={`max-w-lg font-medium uppercase leading-relaxed tracking-widest text-neutral-200 ${device === 'mobile' ? 'line-clamp-3 text-[9px]' : 'text-[10px] sm:text-sm'}`}>{draft.description}</p> : null}
        <span className={`border border-white bg-white px-5 py-2 font-medium uppercase tracking-widest text-black ${device === 'mobile' ? 'text-[9px]' : 'text-[10px] sm:px-8 sm:py-3 sm:text-xs'}`}>{draft.cta_label || 'KHÁM PHÁ NGAY'}</span>
      </div>
      {images.length > 1 && (device === 'mobile' || isSlideshow) ? <div className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 gap-1.5" aria-label={`Ảnh ${activeIndex + 1} trên ${images.length}`}>
        {images.map((image, index) => <button key={`${image.src}-indicator-${index}`} type="button" aria-label={`Xem ảnh ${index + 1}`} onClick={() => setActiveIndex(index)} className={`size-2 rounded-full ${index === activeIndex ? 'bg-white' : 'bg-white/45'}`} />)}
      </div> : null}
    </div>
  );
}

const getLegacyContent = (heroData) => ({
  heading: heroData?.settings?.title || 'GRITMODE SIGNATURE',
  subtitle: heroData?.settings?.subtitle || 'SEASON DROP 2026',
  description: heroData?.settings?.description || '',
  marquee_text: heroData?.settings?.marquee_text || '',
  images: (heroData?.slides || [])
    .filter((slide) => slide.is_active !== false)
    .slice(0, 4)
    .map((slide) => ({
      src: slide.image_url,
      source: slide.cloudinary_source_url || slide.image_url,
      banner_id: slide.banner_id,
      alt: slide.title || 'Gritmode campaign',
    })),
});

export default function AdminBannersPage() {
  const sectionsQuery = useAdminHomepageSections();
  const legacyQuery = useAdminHero();
  const { collections: liveCollections = [] } = useCollections();
  const saveMutation = useSaveHomepageSections();
  const mediaMutation = useUploadHomepageMedia();
  const [savingOrder, setSavingOrder] = useState(false);
  const imageInputRef = useRef(null);
  const mediaInputRef = useRef(null);
  const replaceImageIndex = useRef(null);
  const initialized = useRef(false);
  const [draft, setDraft] = useState(null);
  const [heroCropEditor, setHeroCropEditor] = useState(null);
  const [draggingHeroIndex, setDraggingHeroIndex] = useState(null);
  const draggingHeroRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [previewDevice, setPreviewDevice] = useState('desktop');
  const [activeSectionTab, setActiveSectionTab] = useState(HERO_TYPE);
  const [addSectionOpen, setAddSectionOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState('content');
  const [draftSection, setDraftSection] = useState(null);
  const [sectionDrafts, setSectionDrafts] = useState({});
  const [draggedSectionType, setDraggedSectionType] = useState(null);
  const remainingImageSlots = draft
    ? Math.max(0, 4 - draft.images.length)
    : 0;

  const sections = sectionsQuery.data || EMPTY_SECTIONS;
  const existingHero = getHero(sections);
  const orderedSections = [...sections].sort((a, b) => Number(a.position || 0) - Number(b.position || 0));

  const saveSectionOrder = async (reordered) => {
    if (!reordered.length) return;
    const hero = sections.find((section) => section.type === HERO_TYPE);
    const nextSections = reordered.map((section, index) => ({ ...section, position: index + (hero ? 1 : 0) }));
    if (hero) nextSections.unshift({ ...hero, position: 0 });
    const updateDraftPositions = (current) => Object.fromEntries(Object.entries(current).map(([key, sectionDraft]) => {
      const updated = nextSections.find((section) => section.type === key);
      return [key, updated ? { ...sectionDraft, position: updated.position } : sectionDraft];
    }));
    setSavingOrder(true);
    try {
      await saveMutation.mutateAsync(nextSections);
      setSectionDrafts(updateDraftPositions);
      setDraftSection((current) => {
        if (!current) return current;
        const updated = nextSections.find((section) => section.type === current.type);
        return updated ? { ...current, position: updated.position } : current;
      });
    } catch { /* shared mutation reports the API error */ }
    finally { setSavingOrder(false); }
  };

  const moveSection = async (type, direction) => {
    if (type === HERO_TYPE) return;
    const movableSections = orderedSections.filter((section) => section.type !== HERO_TYPE);
    const currentIndex = movableSections.findIndex((section) => section.type === type);
    const nextIndex = currentIndex + direction;
    if (currentIndex < 0 || nextIndex < 0 || nextIndex >= movableSections.length) return;
    const reordered = [...movableSections];
    [reordered[currentIndex], reordered[nextIndex]] = [reordered[nextIndex], reordered[currentIndex]];
    await saveSectionOrder(reordered);
  };

  const dropSectionOn = async (targetType) => {
    const sourceType = draggedSectionType;
    setDraggedSectionType(null);
    if (!sourceType || sourceType === HERO_TYPE || sourceType === targetType) return;
    const reordered = orderedSections.filter((section) => section.type !== HERO_TYPE);
    const sourceIndex = reordered.findIndex((section) => section.type === sourceType);
    const targetIndex = targetType === HERO_TYPE ? 0 : reordered.findIndex((section) => section.type === targetType);
    if (sourceIndex < 0 || targetIndex < 0) return;
    const [moved] = reordered.splice(sourceIndex, 1);
    reordered.splice(targetIndex, 0, moved);
    await saveSectionOrder(reordered);
  };

  const toggleSectionVisibility = async (type) => {
    const nextSections = sections.map((section) => section.type === type ? { ...section, is_active: section.is_active === false } : section);
    const updated = nextSections.find((section) => section.type === type);
    try {
      const saved = await saveMutation.mutateAsync(nextSections);
      const savedSection = saved.find((section) => section.type === type) || updated;
      const draft = { ...(sectionDrafts[type] || savedSection), is_active: savedSection.is_active };
      setSectionDrafts((current) => ({ ...current, [type]: draft }));
      if (activeSectionTab === type) setDraftSection(draft);
    } catch { /* shared mutation reports the API error */ }
  };

  const deleteHomepageSection = async (section) => {
    if (section.type === HERO_TYPE || saveMutation.isPending) return;
    const label = HOMEPAGE_SECTION_TABS.find((item) => item.type === section.type)?.label || section.name;
    if (!window.confirm(`Xóa “${label}” khỏi trang chủ? Nội dung cấu hình của section này cũng sẽ bị xóa.`)) return;

    const nextSections = sections
      .filter((item) => item.type !== section.type)
      .map((item, position) => ({ ...item, position }));
    try {
      await saveMutation.mutateAsync(nextSections);
      setSectionDrafts((current) => {
        const next = { ...current };
        delete next[section.type];
        return next;
      });
      if (activeSectionTab === section.type) {
        const nextActiveSection = nextSections.find((item) => item.type === HERO_TYPE) || nextSections[0] || null;
        setActiveSectionTab(nextActiveSection?.type || HERO_TYPE);
        setDraftSection(nextActiveSection);
        setSettingsTab('content');
      }
    } catch { /* shared mutation reports the API error */ }
  };

  const addHomepageSection = async (type) => {
    if (sections.some((section) => section.type === type)) {
      selectSection(type);
      setAddSectionOpen(false);
      return;
    }
    const section = makeHomepageSection(type, sections.length, draft);
    try {
      await saveMutation.mutateAsync([...sections, section].map((item, position) => ({ ...item, position })));
      setSectionDrafts((current) => ({ ...current, [type]: section }));
      setDraftSection(section);
      setActiveSectionTab(type);
      setSettingsTab('content');
      setAddSectionOpen(false);
    } catch { /* shared mutation reports the API error */ }
  };

  const selectSection = (type) => {
    setActiveSectionTab(type);
    setSettingsTab('content');
    setDraftSection(sectionDrafts[type] || sections.find((section) => section.type === type) || null);
  };

  const updateSectionDraft = useCallback((section) => {
    if (!section?.type) return;
    setDraftSection(section);
    setSectionDrafts((current) => ({ ...current, [section.type]: section }));
  }, []);

  useEffect(() => {
    if (initialized.current) return;
    if (sectionsQuery.isSuccess && (legacyQuery.isSuccess || legacyQuery.isError)) {
      const current = getHero(sectionsQuery.data);
      const legacy = getLegacyContent(legacyQuery.data);
      const content = current?.content || legacy;
      const settings = current?.settings || {};
      setDraft({
        id: current?.id,
        name: current?.name || 'Hero Banner',
        is_active: current?.is_active ?? true,
        image_count: Math.min(4, Math.max(1, Number(settings.image_count) || content.images?.length || 1)),
        autoplay: settings.autoplay ?? false,
        text_alignment: settings.text_alignment || 'left',
        overlay_opacity: normalizeHeroOverlayOpacity(settings),
        media_mode: content.media_mode || 'images',
        media_url: content.media_url || '',
        heading: content.heading || content.title || legacy.heading,
        subtitle: content.subtitle || legacy.subtitle,
        description: content.description || legacy.description,
        marquee_text: content.marquee_text ?? legacy.marquee_text,
        cta_label: content.cta_label || 'KHÁM PHÁ NGAY',
        href: content.href || '',
        images: (content.images || []).slice(0, 4).map((image) => {
          const src = image.src || image.image_url;
          const legacyImage = legacy.images.find((candidate) => (
            (image.banner_id && candidate.banner_id === image.banner_id) || candidate.src === src
          ));
          return {
            ...image,
            src,
            source: image.source || image.cloudinary_source_url || legacyImage?.source || src,
            alt: image.alt || 'Gritmode campaign',
            ...(typeof image.href === 'string' && image.href.trim() ? { href: image.href.trim() } : {}),
          };
        }),
      });
      initialized.current = true;
    }
  }, [sectionsQuery.isSuccess, sectionsQuery.data, legacyQuery.data, legacyQuery.isSuccess, legacyQuery.isError]);

  useEffect(() => {
    if (!draft) return;
    updateSectionDraft({
      ...(existingHero || {}),
      type: HERO_TYPE,
      name: 'Hero Banner',
      is_active: draft.is_active,
      settings: { ...(existingHero?.settings || {}), image_count: draft.image_count, autoplay: draft.autoplay, text_alignment: draft.text_alignment, overlay_opacity: draft.overlay_opacity, overlay_opacity_version: 2 },
      content: {
        ...(existingHero?.content || {}),
        heading: draft.heading,
        subtitle: draft.subtitle,
        description: draft.description,
        cta_label: draft.cta_label,
        ...(draft.href.trim() ? { href: draft.href.trim() } : {}),
        media_mode: draft.media_mode,
        media_url: draft.media_url,
        images: draft.images,
      },
    });
  }, [draft, existingHero, updateSectionDraft]);

  const update = (key, value) => setDraft((current) => ({ ...current, [key]: value }));
  const updateHeroImage = (index, key, value) => setDraft((current) => ({ ...current, images: current.images.map((image, imageIndex) => imageIndex === index ? { ...image, [key]: value } : image) }));
  const removeHeroImage = (index) => setDraft((current) => {
    const images = current.images.filter((_, imageIndex) => imageIndex !== index);
    const imageCount = Math.min(current.image_count, Math.max(1, images.length));
    return { ...current, images, image_count: imageCount, autoplay: imageCount > 1 && current.autoplay };
  });
  const reorderHeroImages = (fromIndex, toIndex) => setDraft((current) => {
    if (fromIndex < 0 || toIndex < 0 || fromIndex >= current.images.length || toIndex >= current.images.length || fromIndex === toIndex) return current;
    const images = [...current.images];
    const [moved] = images.splice(fromIndex, 1);
    images.splice(toIndex, 0, moved);
    return { ...current, images };
  });
  const beginHeroDrag = (event, index) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    draggingHeroRef.current = index;
    setDraggingHeroIndex(index);
  };
  const finishHeroDrag = (event) => {
    const fromIndex = draggingHeroRef.current;
    if (fromIndex === null) return;
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-hero-image-index]');
    const toIndex = Number(target?.getAttribute('data-hero-image-index'));
    if (Number.isInteger(toIndex)) reorderHeroImages(fromIndex, toIndex);
    draggingHeroRef.current = null;
    setDraggingHeroIndex(null);
  };
  const cancelHeroDrag = () => {
    draggingHeroRef.current = null;
    setDraggingHeroIndex(null);
  };

  const handleHeroCropSave = async ({ file }) => {
    const index = heroCropEditor?.index;
    if (index === undefined) return;
    setUploading(true);
    try {
      const uploaded = await uploadBannerImageApi(file, 'banner');
      updateHeroImage(index, 'src', uploaded.url);
      setHeroCropEditor(null);
    } catch (error) {
      window.alert(error.response?.data?.message || error.message || 'Không thể lưu ảnh đã crop.');
    } finally {
      setUploading(false);
    }
  };

  const handleCountChange = (count) => {
    setDraft((current) => ({
      ...current,
      image_count: count,
      autoplay: count > 1 ? current.autoplay : false,
      images: current.images,
    }));
  };

  const handleImageFiles = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length || !draft) return;
    const replacing = replaceImageIndex.current;
    replaceImageIndex.current = null;
    if (replacing !== null && files.length !== 1) {
      window.alert('Chọn một ảnh để thay thế ảnh hiện tại.');
      return;
    }
    const remaining = Math.max(0, 4 - draft.images.length);
    if (replacing === null && files.length > remaining) {
      window.alert(`Banner hỗ trợ tối đa 4 ảnh. Bạn có thể thêm tối đa ${remaining} ảnh nữa.`);
      return;
    }
    if (files.some((file) => !file.type.startsWith('image/') || file.size > 10 * 1024 * 1024)) {
      window.alert('Chỉ nhận ảnh JPEG, PNG, WebP tối đa 10MB mỗi ảnh.');
      return;
    }

    setUploading(true);
    try {
      const newImages = [];
      for (const file of files) {
        const uploaded = await uploadBannerImageApi(file, 'banner');
        const attached = await addHeroImageApi({
          image_url: uploaded.url,
          media_asset_id: uploaded.media_asset_id,
          sort_order: (draft.images.length + newImages.length),
        });
        newImages.push({
          src: uploaded.url,
          source: uploaded.cloudinary_source_url || uploaded.url,
          alt: file.name.replace(/\.[^.]+$/, ''),
          banner_id: attached.banner_id,
        });
      }
      setDraft((current) => {
        if (replacing !== null && newImages[0]) {
          const images = [...current.images];
          images[replacing] = newImages[0];
          return { ...current, images };
        }
        const images = [...current.images, ...newImages];
        return { ...current, images, image_count: Math.max(current.image_count, images.length) };
      });
    } catch (error) {
      window.alert(error.response?.data?.message || error.message || 'Không thể tải ảnh lên.');
    } finally {
      setUploading(false);
    }
  };

  const handleMediaFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !draft) return;
    const isGif = file.type === 'image/gif';
    const isVideo = ['video/mp4', 'video/webm'].includes(file.type);
    if (!isGif && !isVideo) {
      window.alert('Chỉ nhận GIF, MP4 hoặc WebM.');
      return;
    }
    const limit = isGif ? 20 : 100;
    if (file.size > limit * 1024 * 1024) {
      window.alert(`Kích thước file tối đa ${limit}MB.`);
      return;
    }
    setUploading(true);
    try {
      const uploaded = await mediaMutation.mutateAsync(file);
      setDraft((current) => ({
        ...current,
        media_mode: isGif ? 'gif' : 'video',
        media_url: uploaded.url,
      }));
    } catch {
      // The mutation displays the server's upload error in a toast.
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (!draft) return;
    if (draft.media_mode === 'images' && draft.images.slice(0, draft.image_count).length !== draft.image_count) {
      window.alert(`Hãy thêm đủ ${draft.image_count} ảnh trước khi lưu.`);
      return;
    }
    if (draft.media_mode !== 'images' && !draft.media_url) {
      window.alert('Hãy tải video hoặc GIF lên trước khi lưu.');
      return;
    }

    const heroSection = {
      ...(existingHero || {}),
      ...(draft.id ? { id: draft.id } : {}),
      type: HERO_TYPE,
      name: draft.name,
      position: existingHero?.position ?? 0,
      is_active: draft.is_active,
      settings: {
        ...(existingHero?.settings || {}),
        image_count: draft.image_count,
        autoplay: draft.image_count > 1 && draft.autoplay,
        text_alignment: draft.text_alignment || 'left',
        overlay_opacity: draft.overlay_opacity,
        overlay_opacity_version: 2,
      },
      content: {
        ...(existingHero?.content || {}),
        heading: draft.heading.trim(),
        subtitle: draft.subtitle.trim(),
        description: draft.description.trim(),
        marquee_text: draft.marquee_text.trim(),
        cta_label: draft.cta_label.trim() || 'KHÁM PHÁ NGAY',
        ...(draft.href.trim() ? { href: draft.href.trim() } : {}),
        media_mode: draft.media_mode,
        media_url: draft.media_mode === 'images' ? '' : draft.media_url,
        images: draft.media_mode === 'images'
          ? draft.images.slice(0, 4).map(({ href, ...image }) => (
            typeof href === 'string' && href.trim() ? { ...image, href: href.trim() } : image
          ))
          : [],
      },
    };
    const nextSections = [...sections].sort((a, b) => Number(a.position || 0) - Number(b.position || 0));
    const heroIndex = nextSections.findIndex((section) => section.type === HERO_TYPE);
    if (heroIndex >= 0) nextSections[heroIndex] = heroSection;
    else nextSections.unshift(heroSection);
    try {
      await saveMutation.mutateAsync(nextSections.map((section, position) => ({ ...section, position })));
    } catch {
      // The mutation displays validation and request errors in a toast.
    }
  };

  const isLoading = sectionsQuery.isLoading || (!sectionsQuery.isError && legacyQuery.isLoading);

  return (
    <div className="mx-auto w-full max-w-[1920px] space-y-7 pb-16">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-neutral-200 pb-5">
        <div>
          <p className="text-[13px] font-medium text-neutral-500">Marketing <span className="px-1 text-neutral-300">/</span> Trang chủ</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-neutral-950 sm:text-4xl">Bố cục trang chủ</h1>
          <p className="mt-2 max-w-2xl text-[15px] leading-6 text-neutral-600">Quản lý nội dung từng section, sắp xếp hiển thị và xem trước trước khi cập nhật lên trang bán hàng.</p>
        </div>
      </header>

      {isLoading ? <div className="h-72 animate-pulse rounded-2xl bg-neutral-100 dark:bg-neutral-900" /> : null}
      {(sectionsQuery.isError || legacyQuery.isError) && !isLoading ? (
        <Alert variant="destructive">
          <AlertTitle>Không tải được dữ liệu trang chủ</AlertTitle>
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>Kiểm tra kết nối rồi thử tải lại.</span>
            <Button variant="outline" size="sm" onClick={() => { sectionsQuery.refetch(); legacyQuery.refetch(); }}>Thử lại</Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {!isLoading && !sectionsQuery.isError ? (
        <div style={{ containerType: 'inline-size', containerName: 'admin-workspace' }}>
        <div className="admin-homepage-builder-grid grid min-w-0 items-start gap-3 xl:gap-4">
          <aside className="space-y-3 rounded-xl border border-neutral-200 bg-white p-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-sm font-semibold text-neutral-900">Sections</h2>
              <Button type="button" variant="ghost" size="icon" className="size-8" aria-label="Thêm section" onClick={() => setAddSectionOpen(true)}><Plus className="size-4" /></Button>
            </div>
            <div className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-left">
              <span className="block text-xs font-semibold">Header</span><span className="text-xs text-neutral-500">Global layout</span>
            </div>
            <div className="space-y-2">
              {orderedSections.map((section) => {
                const config = HOMEPAGE_SECTION_TABS.find((item) => item.type === section.type);
                const selected = activeSectionTab === section.type;
                return <article key={section.type} onDragOver={(event) => { if (draggedSectionType && draggedSectionType !== section.type) event.preventDefault(); }} onDrop={(event) => { event.preventDefault(); void dropSectionOn(section.type); }} className={`rounded-lg border transition-colors ${selected ? 'border-neutral-950 bg-neutral-50' : 'border-neutral-200 bg-white'} ${draggedSectionType === section.type ? 'opacity-50' : ''}`}>
                  <button type="button" draggable={section.type !== HERO_TYPE} onDragStart={(event) => { event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', section.type); setDraggedSectionType(section.type); }} onDragEnd={() => setDraggedSectionType(null)} onClick={() => selectSection(section.type)} className="flex min-h-12 w-full items-center gap-2 px-3 text-left cursor-grab active:cursor-grabbing">
                    <span className="text-[10px] text-neutral-400" aria-hidden="true">⠿</span><span className="min-w-0 flex-1 truncate text-xs font-semibold">{config?.label || section.name}</span>
                  </button>
                  <div className="flex justify-end gap-1 px-2 pb-2">
                    <Button type="button" variant="ghost" size="icon" className="size-7" aria-label={section.is_active === false ? `Hiện ${config?.label}` : `Ẩn ${config?.label}`} disabled={saveMutation.isPending} onClick={() => toggleSectionVisibility(section.type)}>{section.is_active === false ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}</Button>
                    {section.type !== HERO_TYPE ? <>
                      <Button type="button" variant="ghost" size="icon" className="size-7" aria-label={`Đưa ${config?.label} lên trước`} disabled={savingOrder || orderedSections.filter((item) => item.type !== HERO_TYPE)[0]?.type === section.type} onClick={() => moveSection(section.type, -1)}><ArrowUp className="size-3.5" /></Button>
                      <Button type="button" variant="ghost" size="icon" className="size-7" aria-label={`Đưa ${config?.label} xuống sau`} disabled={savingOrder || orderedSections.filter((item) => item.type !== HERO_TYPE).at(-1)?.type === section.type} onClick={() => moveSection(section.type, 1)}><ArrowDown className="size-3.5" /></Button>
                      <Button type="button" variant="ghost" size="icon" className="size-7 text-red-600 hover:bg-red-50 hover:text-red-700" aria-label={`Xóa ${config?.label}`} title="Xóa section" disabled={saveMutation.isPending || savingOrder} onClick={() => void deleteHomepageSection(section)}><Trash2 className="size-3.5" /></Button>
                    </> : null}
                  </div>
                </article>;
              })}
            </div>
            <button type="button" className="w-full rounded-full border border-neutral-200 px-3 py-2 text-xs font-medium text-neutral-600 hover:bg-neutral-50" onClick={() => setAddSectionOpen(true)}><Plus className="mr-1 inline size-3.5" />Thêm section</button>
            <div className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-left">
              <span className="block text-xs font-semibold">Newsletter</span><span className="text-xs text-neutral-500">Global layout</span>
            </div>
            <div className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-left">
              <span className="block text-xs font-semibold">Footer</span><span className="text-xs text-neutral-500">Global layout</span>
            </div>
          </aside>

          <main className="min-w-0 space-y-3">
            <div className="flex items-center gap-2">
              <span className="mr-2 text-xs font-medium text-neutral-500">Preview</span>
              <Button type="button" size="sm" variant={previewDevice === 'desktop' ? 'default' : 'outline'} onClick={() => setPreviewDevice('desktop')}><Monitor className="mr-1.5 size-3.5" />Desktop</Button>
              <Button type="button" size="sm" variant={previewDevice === 'tablet' ? 'default' : 'outline'} onClick={() => setPreviewDevice('tablet')}><Monitor className="mr-1.5 size-3.5" />Tablet</Button>
              <Button type="button" size="sm" variant={previewDevice === 'mobile' ? 'default' : 'outline'} onClick={() => setPreviewDevice('mobile')}><Smartphone className="mr-1.5 size-3.5" />Mobile</Button>
            </div>
            <HomepageCanvasPreview sections={orderedSections} collections={liveCollections} selectedType={activeSectionTab} previewDevice={previewDevice} draftSection={draftSection} onSelectSection={selectSection} />
          </main>

          <aside style={{ containerType: 'inline-size', containerName: 'admin-homepage-settings' }} className="admin-homepage-settings min-w-0 rounded-xl border border-neutral-200 bg-white p-3">
            <div className="mb-3 flex items-center gap-1 overflow-x-auto border-b border-neutral-200 pb-2" role="tablist" aria-label="Section settings">
              {[['content', 'Content'], ['layout', 'Layout'], ['style', 'Style'], ['advanced', 'Advanced']].map(([value, label]) => <button key={value} type="button" role="tab" aria-selected={settingsTab === value} onClick={() => setSettingsTab(value)} className={`shrink-0 rounded-md px-3 py-1.5 text-xs font-medium ${settingsTab === value ? 'bg-neutral-950 text-white' : 'text-neutral-600 hover:bg-neutral-100'}`}>{label}</button>)}
            </div>
            <div className="space-y-3">

      {activeSectionTab === HERO_TYPE && !isLoading && draft ? (
        <form
          id="homepage-section-panel"
          role="tabpanel"
          aria-labelledby={`homepage-tab-${HERO_TYPE}`}
          onSubmit={handleSave}
          className="space-y-6"
        >
          <section className="rounded-2xl border border-[#e7e3dd] bg-white p-5 shadow-[0_8px_30px_-24px_rgba(30,25,19,0.35)] sm:p-7">
            <div className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b border-[#eeeae4] pb-5">
              <div>
                <p className="text-[13px] font-medium text-neutral-500">Mở đầu trang chủ</p>
                <h2 className="mt-1 text-2xl font-semibold tracking-tight text-neutral-950">Hero banner</h2>
                <p className="mt-1 max-w-xl text-[15px] leading-6 text-neutral-600">Đây là hình ảnh đầu tiên khách nhìn thấy. Thay ảnh theo từng đợt ra mắt bộ sưu tập.</p>
              </div>
              <Toggle
                pressed={draft.is_active}
                onPressedChange={(pressed) => update('is_active', pressed)}
                aria-label="Bật hoặc tắt Hero Banner"
                variant="outline"
              >
                {draft.is_active ? 'Đang hiển thị' : 'Đang ẩn'}
              </Toggle>
            </div>

            <div className="grid gap-5">
              <div className="space-y-7">
                {settingsTab === 'content' ? <fieldset className="space-y-3">
                  <legend className="text-[15px] font-semibold text-neutral-900">Chọn ảnh hay video</legend>
                  <div className="flex flex-wrap gap-2">
                    {[
                      ['images', 'Ảnh'],
                      ['video', 'Video / GIF'],
                    ].map(([value, label]) => (
                      <Button key={value} type="button" variant={draft.media_mode === value || (value === 'video' && draft.media_mode === 'gif') ? 'default' : 'outline'} size="default" className="h-9 rounded-full px-4" onClick={() => update('media_mode', value === 'video' && draft.media_mode === 'gif' ? 'gif' : value)}>
                        {label}
                      </Button>
                    ))}
                  </div>
                </fieldset> : null}

                {settingsTab === 'content' && draft.media_mode === 'images' ? (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-start gap-3">
                      {draft.images.slice(0, draft.image_count).map((image, index) => (
                        <div key={`hero-image-${image.src}-${index}`} data-hero-image-index={index} className={`group relative aspect-[4/5] w-36 shrink-0 overflow-hidden rounded-xl border border-[#e7e3dd] bg-[#f4f1eb] text-left shadow-sm transition sm:w-40 ${draggingHeroIndex === index ? 'opacity-60' : ''}`}>
                        <button
                          type="button"
                          aria-label={`Thay ảnh ${index + 1}`}
                          onClick={() => { replaceImageIndex.current = index; imageInputRef.current?.click(); }}
                          className="absolute inset-0 size-full cursor-pointer"
                        >
                          {image?.src ? <Image src={image.src} alt={image.alt || `Ảnh banner ${index + 1}`} fill unoptimized className="object-cover transition-transform duration-500 group-hover:scale-[1.03]" /> : <span className="absolute inset-0 grid place-items-center text-sm text-neutral-500">Chọn ảnh {index + 1}</span>}
                        </button>
                        {image?.src ? <>
                          <Button type="button" variant="secondary" size="icon" className="absolute left-2 top-1/2 size-7 -translate-y-1/2 touch-none bg-white/95 text-black shadow-sm hover:bg-white" aria-label={`Kéo đổi vị trí ảnh Hero ${index + 1}`} title="Cầm kéo để đổi vị trí" disabled={uploading} onPointerDown={(event) => beginHeroDrag(event, index)} onPointerUp={finishHeroDrag} onPointerCancel={cancelHeroDrag} style={{ touchAction: 'none' }}><GripVertical className="size-4" /></Button>
                          <div className="absolute bottom-2 right-2 flex gap-1">
                            <Button type="button" variant="secondary" size="icon" className="size-7 bg-white/95 text-black shadow-sm hover:bg-white" aria-label={`Crop ảnh Hero ${index + 1}`} title="Crop ảnh" disabled={uploading || draggingHeroIndex !== null} onClick={() => setHeroCropEditor({ source: image.source || image.src, index })}><Crop className="size-4" /></Button>
                            <Button type="button" variant="destructive" size="icon" className="size-7 shadow-sm" aria-label={`Xóa ảnh Hero ${index + 1}`} title="Xóa ảnh" disabled={uploading || draggingHeroIndex !== null} onClick={() => removeHeroImage(index)}><Trash2 className="size-4" /></Button>
                          </div>
                        </> : null}
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() => { replaceImageIndex.current = null; imageInputRef.current?.click(); }}
                        disabled={uploading || remainingImageSlots === 0}
                        className="flex aspect-[4/5] w-36 shrink-0 flex-col items-center justify-center rounded-xl border border-dashed border-[#bdb5a8] bg-[#faf8f4] px-3 text-center transition hover:border-neutral-800 hover:bg-[#f4f1eb] disabled:cursor-not-allowed disabled:opacity-50 sm:w-40"
                      >
                        <span className="mb-2 grid size-9 place-items-center rounded-full bg-white text-2xl leading-none text-neutral-700 shadow-sm" aria-hidden="true">+</span>
                        <span className="text-[14px] font-semibold text-neutral-900">{uploading ? 'Đang tải ảnh' : 'Thêm ảnh'}</span>
                        <span className="mt-1 text-[13px] text-neutral-500">{remainingImageSlots} vị trí còn trống</span>
                      </button>
                    </div>
                    <input ref={imageInputRef} hidden type="file" accept={ACCEPTED_IMAGES} multiple onChange={handleImageFiles} />
                    <p className="text-[13px] leading-5 text-neutral-500">Đã chọn {Math.min(draft.images.length, draft.image_count)}/{draft.image_count} ảnh.{draft.images.length > draft.image_count ? ` ${draft.images.length - draft.image_count} ảnh khác đang được giữ lại.` : ''} Ảnh mới sẽ tự thêm vào bố cục.</p>
                  </div>
                ) : (
                  settingsTab === 'content' ? <div className="space-y-4">
                    <input ref={mediaInputRef} hidden type="file" accept={ACCEPTED_MEDIA} onChange={handleMediaFile} />
                    <div className="flex flex-wrap items-center gap-3">
                      <Button type="button" variant="outline" onClick={() => mediaInputRef.current?.click()} disabled={uploading}>{uploading ? 'Đang tải lên…' : 'Chọn video hoặc GIF'}</Button>
                      <span className="text-xs text-muted-foreground">GIF tối đa 20MB · MP4/WebM tối đa 100MB</span>
                    </div>
                    {draft.media_url ? (
                      <div className="relative aspect-video max-w-2xl overflow-hidden rounded-xl bg-black">
                        {draft.media_mode === 'gif' ? <Image src={draft.media_url} alt="Xem trước GIF banner" fill unoptimized className="object-cover" /> : <video src={draft.media_url} muted autoPlay loop playsInline className="size-full object-cover" />}
                      </div>
                    ) : null}
                  </div>
                  : null
                )}

                {settingsTab === 'content' ? <div className="grid gap-4 sm:grid-cols-2">
                  <label className="space-y-1.5 text-sm font-medium">Nhãn nhỏ phía trên<input value={draft.subtitle} onChange={(event) => update('subtitle', event.target.value)} className="h-10 w-full rounded-lg border bg-background px-3 font-normal" /></label>
                  <label className="space-y-1.5 text-sm font-medium">Tiêu đề<input value={draft.heading} onChange={(event) => update('heading', event.target.value)} className="h-10 w-full rounded-lg border bg-background px-3 font-normal" /></label>
                  <label className="space-y-1.5 text-sm font-medium sm:col-span-2">Lời giới thiệu<textarea value={draft.description} onChange={(event) => update('description', event.target.value)} rows={2} className="w-full rounded-lg border bg-background px-3 py-2 font-normal" /></label>
                  <label className="space-y-1.5 text-sm font-medium sm:col-span-2">Thông điệp chạy<input value={draft.marquee_text} onChange={(event) => update('marquee_text', event.target.value)} className="h-10 w-full rounded-lg border bg-background px-3 font-normal" /></label>
                  <label className="space-y-1.5 text-sm font-medium">Nhãn CTA<input value={draft.cta_label} onChange={(event) => update('cta_label', event.target.value)} maxLength={100} className="h-10 w-full rounded-lg border bg-background px-3 font-normal" /></label>
                  <label className="space-y-1.5 text-sm font-medium">Đường dẫn CTA<input value={draft.href} onChange={(event) => update('href', event.target.value)} placeholder="/products?sort=newest" className="h-10 w-full rounded-lg border bg-background px-3 font-normal" /></label>
                </div> : null}
                {settingsTab === 'layout' ? <div className="space-y-4 rounded-lg border border-neutral-200 p-4">
                  <p className="text-sm font-semibold">Bố cục media</p>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{[1, 2, 3, 4].map((count) => <button key={count} type="button" aria-pressed={draft.image_count === count} onClick={() => handleCountChange(count)} className={`rounded-lg border p-3 text-xs ${draft.image_count === count ? 'border-neutral-950 bg-neutral-100' : 'border-neutral-200'}`}><span className="mb-2 block font-semibold">{count} ảnh</span><span className="grid h-6 gap-1" style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}>{Array.from({ length: count }, (_, index) => <span key={index} className="bg-neutral-300" />)}</span></button>)}</div>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.autoplay} onChange={(event) => update('autoplay', event.target.checked)} className="size-4 accent-black" />Tự chuyển ảnh/video</label>
                  <p className="text-xs text-neutral-500">Desktop xếp ảnh thành một hàng; mobile hiển thị từng ảnh để vuốt.</p>
                </div> : null}
                {settingsTab === 'style' ? <div className="space-y-4 rounded-lg border border-neutral-200 p-4">
                  <label className="block space-y-1.5 text-sm font-medium">Căn nội dung<select value={draft.text_alignment} onChange={(event) => update('text_alignment', event.target.value)} className="h-10 w-full rounded-md border border-neutral-200 px-3"><option value="left">Trái</option><option value="center">Giữa</option><option value="right">Phải</option></select></label>
                  <label className="block space-y-1.5 text-sm font-medium">Độ phủ tối · {Math.round(draft.overlay_opacity * 100)}%<input type="range" min="0" max="1" step="0.05" value={draft.overlay_opacity} onChange={(event) => update('overlay_opacity', Number(event.target.value))} className="w-full accent-black" /></label>
                </div> : null}
                {settingsTab === 'advanced' ? <div className="space-y-3">{draft.images.map((image, index) => <div key={`${image.src}-${index}`} className="grid gap-3 rounded-lg border border-neutral-200 p-3 sm:grid-cols-2"><label className="space-y-1 text-xs font-medium">Ảnh {index + 1} · Alt<input value={image.alt || ''} onChange={(event) => updateHeroImage(index, 'alt', event.target.value)} className="h-9 w-full rounded-md border border-neutral-200 px-2 text-sm font-normal" /></label><label className="space-y-1 text-xs font-medium">Đường dẫn ảnh<input value={image.href || ''} onChange={(event) => updateHeroImage(index, 'href', event.target.value)} placeholder="/collections/signature" className="h-9 w-full rounded-md border border-neutral-200 px-2 text-sm font-normal" /></label></div>)}<p className="text-xs text-neutral-500">Để trống đường dẫn nếu ảnh không cần liên kết.</p></div> : null}
              </div>

              <aside className="hidden">
                <div className="rounded-2xl bg-[#191817] p-5 text-white">
                  <p className="text-[13px] text-white/60">Trạng thái trang chủ</p>
                  <p className="mt-3 flex items-center gap-2 text-lg font-semibold">
                    <span className={`size-2.5 rounded-full ${draft.is_active ? 'bg-emerald-400' : 'bg-neutral-500'}`} />
                    {draft.is_active ? 'Khách sẽ thấy phần này' : 'Phần này đang được ẩn'}
                  </p>
                  <p className="mt-3 text-[14px] leading-6 text-white/70">{draft.is_active ? 'Lưu thay đổi để cập nhật lên đầu trang bán hàng.' : 'Bật công tắc để đưa phần này trở lại trang chủ.'}</p>
                </div>
                <div className="rounded-2xl border border-[#e7e3dd] bg-[#f7f5f1] p-5">
                  <h3 className="text-[15px] font-semibold text-neutral-900">Cách ảnh xuất hiện</h3>
                  <div className="mt-4 space-y-4">
                    <div>
                      <p className="text-[13px] font-medium text-neutral-500">Máy tính</p>
                      <p className="mt-1 text-[14px] leading-5 text-neutral-800">{draft.autoplay ? 'Ảnh tự lần lượt thay nhau.' : `${draft.image_count} ảnh nằm cùng một hàng.`}</p>
                    </div>
                    <div className="border-t border-[#e3dfd8] pt-4">
                      <p className="text-[13px] font-medium text-neutral-500">Điện thoại</p>
                      <p className="mt-1 text-[14px] leading-5 text-neutral-800">Một ảnh mỗi lượt. Khách vuốt ngang để xem tiếp.</p>
                    </div>
                    <p className="border-t border-[#e3dfd8] pt-4 text-[13px] leading-5 text-neutral-500">Bạn có thể thay bộ ảnh mỗi khi Gritmode ra mắt drop mới.</p>
                  </div>
                </div>
              </aside>
            </div>

            <section className="hidden" aria-labelledby="hero-preview-title">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 id="hero-preview-title" className="text-lg font-semibold tracking-tight text-neutral-950">Xem trang chủ như khách</h3>
                  <p className="text-[14px] leading-5 text-neutral-600">Chọn máy tính hoặc điện thoại để thử cách bộ ảnh xuất hiện.</p>
                </div>
                <div className="flex gap-2 rounded-full border border-[#e7e3dd] bg-[#f7f5f1] p-1" role="group" aria-label="Kích thước preview">
                  <Button type="button" size="sm" className="rounded-full px-4" variant={previewDevice === 'desktop' ? 'default' : 'ghost'} onClick={() => setPreviewDevice('desktop')}>Máy tính</Button>
                  <Button type="button" size="sm" className="rounded-full px-4" variant={previewDevice === 'tablet' ? 'default' : 'ghost'} onClick={() => setPreviewDevice('tablet')}>Tablet</Button>
                  <Button type="button" size="sm" className="rounded-full px-4" variant={previewDevice === 'mobile' ? 'default' : 'ghost'} onClick={() => setPreviewDevice('mobile')}>Điện thoại</Button>
                </div>
              </div>
              <div className={previewDevice === 'mobile' ? 'rounded-2xl bg-[#f2f0ec] p-5' : previewDevice === 'tablet' ? 'rounded-2xl bg-[#f2f0ec] p-5' : ''}>
                <HeroPreview draft={draft} device={previewDevice} />
              </div>
            </section>

            <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-[#eeeae4] pt-5">
              <p className="text-[13px] leading-5 text-neutral-500">Lưu xong, khách sẽ thấy thay đổi ngay trên trang chủ.</p>
              <Button type="submit" size="lg" className="h-11 rounded-full px-6" disabled={saveMutation.isPending || uploading}>
                {saveMutation.isPending ? 'Đang cập nhật…' : 'Lưu và cập nhật trang chủ'}
              </Button>
            </div>
          </section>
        </form>
      ) : null}

      {activeSectionTab === MOTION_TYPE && !isLoading && !sectionsQuery.isError ? (
        <div
          id="homepage-section-panel"
          role="tabpanel"
          aria-labelledby={`homepage-tab-${MOTION_TYPE}`}
        >
          <MotionImagesEditor sections={sections} initialSection={sectionDrafts[MOTION_TYPE]} activeSettingsTab={settingsTab} onDraftChange={updateSectionDraft} showPreview={false} />
        </div>
      ) : null}

      {activeSectionTab !== HERO_TYPE && activeSectionTab !== MOTION_TYPE && !isLoading && !sectionsQuery.isError ? (
        <div
          id="homepage-section-panel"
          role="tabpanel"
          aria-labelledby={`homepage-tab-${activeSectionTab}`}
        >
          <AdminHomepageSectionEditor type={activeSectionTab} sections={sections} initialSection={sectionDrafts[activeSectionTab]} onDraftChange={updateSectionDraft} activeSettingsTab={settingsTab} showPreview={false} />
        </div>
      ) : null}

            </div>
          </aside>
        </div>
        </div>
      ) : null}

      {addSectionOpen ? <div className="fixed inset-0 z-50 grid place-items-center bg-black/45 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setAddSectionOpen(false); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="add-homepage-section-title" className="w-full max-w-3xl rounded-2xl border border-neutral-200 bg-white p-5 shadow-2xl sm:p-6">
          <div className="mb-4 flex items-start justify-between gap-4">
            <div><h2 id="add-homepage-section-title" className="text-lg font-semibold">Add section</h2><p className="mt-1 text-sm text-neutral-500">Chọn một layout có sẵn. Các section tự điều chỉnh theo kích thước màn hình.</p></div>
            <Button type="button" variant="ghost" size="icon" aria-label="Đóng thư viện section" onClick={() => setAddSectionOpen(false)}><X className="size-4" /></Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {HOMEPAGE_SECTION_TABS.map((item) => {
              const added = sections.some((section) => section.type === item.type);
              return <button key={item.type} type="button" disabled={added || saveMutation.isPending} onClick={() => addHomepageSection(item.type)} className="group rounded-xl border border-neutral-200 p-2 text-left transition hover:border-neutral-950 disabled:cursor-default disabled:opacity-50">
                <span className="mb-2 block aspect-[16/9] overflow-hidden rounded-md bg-neutral-100 p-2">
                  {item.type === HERO_TYPE ? <span className="grid size-full place-items-center bg-neutral-700 text-xs font-bold uppercase text-white">Hero Banner</span> : null}
                  {item.type === 'product_grid' ? <span className="grid size-full grid-cols-4 gap-1">{[0, 1, 2, 3].map((i) => <span key={i} className="bg-neutral-300" />)}</span> : null}
                  {item.type === MOTION_TYPE ? <span className="grid size-full grid-cols-4 gap-1 bg-neutral-950 p-1">{[0, 1, 2, 3].map((i) => <span key={i} className="bg-neutral-500" />)}</span> : null}
                  {item.type === 'editorial_grid' ? <span className="grid size-full grid-cols-2 gap-1">{[0, 1].map((i) => <span key={i} className="bg-neutral-400" />)}</span> : null}
                  {item.type === 'image_text' ? <span className="grid size-full grid-cols-2 gap-1"><span className="bg-neutral-400" /><span className="bg-neutral-200" /></span> : null}
                  {item.type === 'masonry_gallery' ? <span className="grid size-full grid-cols-4 grid-rows-2 gap-1"><span className="row-span-2 bg-neutral-500" /><span className="bg-neutral-300" /><span className="bg-neutral-400" /><span className="bg-neutral-300" /><span className="bg-neutral-400" /><span className="row-span-2 bg-neutral-500" /></span> : null}
                </span>
                <span className="block text-sm font-semibold text-neutral-900">{item.label}</span><span className="mt-1 block text-xs text-neutral-500">{added ? 'Đã thêm vào homepage' : item.description}</span>
              </button>;
            })}
          </div>
        </section>
      </div> : null}
      {heroCropEditor ? <ImageCropModal source={heroCropEditor.source} profile="banner" title="Crop ảnh Hero" saveLabel="Lưu ảnh đã crop" cancelLabel="Hủy" onCancel={() => setHeroCropEditor(null)} onSave={handleHeroCropSave} /> : null}

    </div>
  );
}
