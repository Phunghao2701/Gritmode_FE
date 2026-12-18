'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Toggle } from '@/components/ui/toggle';
import MotionImagesEditor from '../components/MotionImagesEditor';
import { useAdminHero } from '../hooks/useAdminBanners';
import {
  useAdminHomepageSections,
  useSaveHomepageSections,
  useUploadHomepageMedia,
} from '../hooks/useHomepageSections';
import { addHeroImageApi, uploadBannerImageApi } from '../apis/adminBannerApi';

const HERO_TYPE = 'hero_banner';
const ACCEPTED_IMAGES = 'image/jpeg,image/png,image/webp';
const ACCEPTED_MEDIA = 'image/gif,video/mp4,video/webm';
const EMPTY_SECTIONS = [];
const HOMEPAGE_SECTION_TABS = [
  { type: HERO_TYPE, label: 'Hero Banner', description: 'Ảnh hoặc video mở đầu trang chủ.' },
  { type: 'portrait_carousel', label: 'Portrait Carousel', description: 'Dải ảnh dọc kéo ngang.' },
  { type: 'editorial_grid', label: 'Editorial Grid', description: 'Các ảnh campaign dẫn tới collection.' },
  { type: 'image_text', label: 'Image & Text', description: 'Ảnh đi cùng nội dung giới thiệu.' },
  { type: 'masonry_gallery', label: 'Masonry Gallery', description: 'Thư viện ảnh nhiều tỷ lệ.' },
  { type: 'product_grid', label: 'Product Grid', description: 'Sản phẩm được chọn trên trang chủ.' },
];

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
    <div className={`relative isolate overflow-hidden bg-neutral-950 text-white ${device === 'mobile' ? 'mx-auto aspect-[9/16] w-[min(100%,300px)] rounded-[2rem] border-[6px] border-neutral-900' : 'aspect-video w-full rounded-xl'}`}>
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
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/30" />
      <div className={`absolute inset-x-4 bottom-[10%] z-10 mx-auto flex max-w-2xl flex-col items-center text-center ${device === 'mobile' ? 'space-y-2' : 'space-y-3'}`}>
        <span className="border-b border-white/30 pb-1 text-[9px] font-black uppercase tracking-[0.2em] text-white/80 sm:text-xs">{draft.subtitle || 'SEASON DROP 2026'}</span>
        <h3 className={`font-sans font-black uppercase tracking-[0.14em] drop-shadow-2xl ${device === 'mobile' ? 'text-2xl' : 'text-3xl sm:text-6xl'}`}>{draft.heading || 'GRITMODE SIGNATURE'}</h3>
        {draft.description ? <p className={`max-w-lg font-medium uppercase leading-relaxed tracking-widest text-neutral-200 ${device === 'mobile' ? 'line-clamp-3 text-[9px]' : 'text-[10px] sm:text-sm'}`}>{draft.description}</p> : null}
        <span className={`rounded-full border-2 border-white px-5 py-2 font-medium uppercase tracking-widest text-white ${device === 'mobile' ? 'text-[9px]' : 'text-[10px] sm:px-8 sm:py-3 sm:text-xs'}`}>Khám phá ngay</span>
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
    .map((slide) => ({ src: slide.image_url, alt: slide.title || 'Gritmode campaign' })),
});

export default function AdminBannersPage() {
  const sectionsQuery = useAdminHomepageSections();
  const legacyQuery = useAdminHero();
  const saveMutation = useSaveHomepageSections();
  const mediaMutation = useUploadHomepageMedia();
  const imageInputRef = useRef(null);
  const mediaInputRef = useRef(null);
  const replaceImageIndex = useRef(null);
  const initialized = useRef(false);
  const [draft, setDraft] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [previewDevice, setPreviewDevice] = useState('desktop');
  const [activeSectionTab, setActiveSectionTab] = useState(HERO_TYPE);
  const remainingImageSlots = draft
    ? Math.max(0, 4 - draft.images.length)
    : 0;

  const sections = sectionsQuery.data || EMPTY_SECTIONS;
  const existingHero = getHero(sections);
  const activeSectionConfig = HOMEPAGE_SECTION_TABS.find((section) => section.type === activeSectionTab);
  const activeSectionData = sections.find((section) => section.type === activeSectionTab);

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
        media_mode: content.media_mode || 'images',
        media_url: content.media_url || '',
        heading: content.heading || content.title || legacy.heading,
        subtitle: content.subtitle || legacy.subtitle,
        description: content.description || legacy.description,
        marquee_text: content.marquee_text ?? legacy.marquee_text,
        images: (content.images || []).slice(0, 4).map((image) => ({
          src: image.src || image.image_url,
          alt: image.alt || 'Gritmode campaign',
          ...(typeof image.href === 'string' && image.href.trim() ? { href: image.href.trim() } : {}),
        })),
      });
      initialized.current = true;
    }
  }, [sectionsQuery.isSuccess, sectionsQuery.data, legacyQuery.data, legacyQuery.isSuccess, legacyQuery.isError]);

  const update = (key, value) => setDraft((current) => ({ ...current, [key]: value }));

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
        text_alignment: existingHero?.settings?.text_alignment || 'center',
      },
      content: {
        ...(existingHero?.content || {}),
        heading: draft.heading.trim(),
        subtitle: draft.subtitle.trim(),
        description: draft.description.trim(),
        marquee_text: draft.marquee_text.trim(),
        media_mode: draft.media_mode,
        media_url: draft.media_mode === 'images' ? '' : draft.media_url,
        images: draft.media_mode === 'images'
          ? draft.images.slice(0, 4).map(({ href, ...image }) => (
            typeof href === 'string' && href.trim() ? { ...image, href: href.trim() } : image
          ))
          : [],
      },
    };
    const nextSections = [...sections];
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
    <div className="mx-auto max-w-[1440px] space-y-7 pb-16">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-neutral-200 pb-5">
        <div>
          <p className="text-[13px] font-medium text-neutral-500">Marketing <span className="px-1 text-neutral-300">/</span> Trang chủ</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-neutral-950 sm:text-4xl">Khung hình đầu tiên</h1>
          <p className="mt-2 max-w-2xl text-[15px] leading-6 text-neutral-600">Chọn bộ ảnh, chỉnh lời giới thiệu và xem thử trước khi đưa lên trang bán hàng.</p>
        </div>
        <Badge variant="outline" className="gap-2 rounded-full border-neutral-300 bg-white px-3 py-1.5 text-sm font-medium text-neutral-700"><span className="size-2 rounded-full bg-emerald-500" />Lưu xong sẽ cập nhật ngay</Badge>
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
        <div className="-mb-2 overflow-x-auto pb-1">
          <div
            className="flex min-w-max gap-2"
            role="tablist"
            aria-label="Các section trang chủ"
            onKeyDown={(event) => {
              const currentIndex = HOMEPAGE_SECTION_TABS.findIndex((section) => section.type === activeSectionTab);
              const nextIndex = event.key === 'ArrowRight'
                ? (currentIndex + 1) % HOMEPAGE_SECTION_TABS.length
                : event.key === 'ArrowLeft'
                  ? (currentIndex - 1 + HOMEPAGE_SECTION_TABS.length) % HOMEPAGE_SECTION_TABS.length
                  : event.key === 'Home'
                    ? 0
                    : event.key === 'End'
                      ? HOMEPAGE_SECTION_TABS.length - 1
                      : null;
              if (nextIndex === null) return;
              event.preventDefault();
              const nextSection = HOMEPAGE_SECTION_TABS[nextIndex];
              setActiveSectionTab(nextSection.type);
              document.getElementById(`homepage-tab-${nextSection.type}`)?.focus();
            }}
          >
            {HOMEPAGE_SECTION_TABS.map((section) => (
              <Button
                key={section.type}
                id={`homepage-tab-${section.type}`}
                type="button"
                role="tab"
                aria-selected={activeSectionTab === section.type}
                aria-controls="homepage-section-panel"
                variant={activeSectionTab === section.type ? 'default' : 'outline'}
                size="sm"
                onClick={() => setActiveSectionTab(section.type)}
              >
                {section.label}
              </Button>
            ))}
          </div>
        </div>
      ) : null}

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

            <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_260px]">
              <div className="space-y-7">
                <fieldset className="space-y-3">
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
                </fieldset>

                {draft.media_mode === 'images' ? (
                  <div className="space-y-4">
                    <div>
                      <p className="text-sm font-medium">Số ảnh trong khung</p>
                      <p className="text-xs text-muted-foreground">Máy tính xếp ảnh thành một hàng; điện thoại hiển thị từng ảnh để khách vuốt.</p>
                    </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" role="group" aria-label="Chọn số ảnh trên máy tính">
                      {[1, 2, 3, 4].map((count) => (
                      <button
                        key={count}
                        type="button"
                        aria-pressed={draft.image_count === count}
                        onClick={() => handleCountChange(count)}
                        className={`group rounded-xl border p-3 text-left transition duration-200 hover:-translate-y-0.5 hover:border-neutral-500 ${draft.image_count === count ? 'border-neutral-950 bg-[#f4f1eb] shadow-sm' : 'border-[#e7e3dd] bg-white hover:shadow-sm'}`}
                      >
                        <span className="mb-2 block text-[14px] font-semibold text-neutral-900">{count} ảnh</span>
                        <span className="grid h-9 gap-1" style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }} aria-hidden="true">
                          {Array.from({ length: count }, (_, index) => <span key={index} className="rounded-[3px] bg-neutral-300 transition-colors group-hover:bg-neutral-400" />)}
                        </span>
                      </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap items-start gap-3">
                      {draft.images.slice(0, draft.image_count).map((image, index) => (
                        <button
                          key={`${image.src}-${index}`}
                          type="button"
                          aria-label={`Thay ảnh ${index + 1}`}
                          onClick={() => { replaceImageIndex.current = index; imageInputRef.current?.click(); }}
                          className="group relative aspect-[4/5] w-36 shrink-0 overflow-hidden rounded-xl border border-[#e7e3dd] bg-[#f4f1eb] text-left shadow-sm sm:w-40"
                        >
                          {image?.src ? <Image src={image.src} alt={image.alt || `Ảnh banner ${index + 1}`} fill unoptimized className="object-cover transition-transform duration-500 group-hover:scale-[1.03]" /> : <span className="absolute inset-0 grid place-items-center text-sm text-neutral-500">Chọn ảnh {index + 1}</span>}
                          {image?.src ? <span className="absolute inset-x-0 bottom-0 bg-black/65 px-3 py-2 text-center text-[13px] font-medium text-white opacity-0 transition-opacity group-hover:opacity-100">Thay ảnh</span> : null}
                        </button>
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
                    {draft.image_count > 1 ? (
                      <label className="flex items-center gap-3 rounded-xl border p-4 text-sm">
                        <input type="checkbox" checked={draft.autoplay} onChange={(event) => update('autoplay', event.target.checked)} className="mt-0.5 size-4 accent-black" />
                        <span><span className="block font-medium">Tự chuyển ảnh</span><span className="block text-xs text-muted-foreground">Tắt để xếp ảnh thành hàng ngang trên máy tính. Trên điện thoại, khách vẫn vuốt từng ảnh.</span></span>
                      </label>
                    ) : null}
                  </div>
                ) : (
                  <div className="space-y-4">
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
                    <label className="flex items-center gap-3 rounded-xl border p-4 text-sm">
                      <input type="checkbox" checked={draft.autoplay} onChange={(event) => update('autoplay', event.target.checked)} className="size-4 accent-black" />
                      <span><span className="block font-medium">Bật chuyển động</span><span className="text-xs text-muted-foreground">Video lặp liên tục; GIF tự chạy theo nội dung file.</span></span>
                    </label>
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="space-y-1.5 text-sm font-medium">Nhãn nhỏ phía trên<input value={draft.subtitle} onChange={(event) => update('subtitle', event.target.value)} className="h-10 w-full rounded-lg border bg-background px-3 font-normal" /></label>
                  <label className="space-y-1.5 text-sm font-medium">Tiêu đề<input value={draft.heading} onChange={(event) => update('heading', event.target.value)} className="h-10 w-full rounded-lg border bg-background px-3 font-normal" /></label>
                  <label className="space-y-1.5 text-sm font-medium sm:col-span-2">Lời giới thiệu<textarea value={draft.description} onChange={(event) => update('description', event.target.value)} rows={2} className="w-full rounded-lg border bg-background px-3 py-2 font-normal" /></label>
                  <label className="space-y-1.5 text-sm font-medium sm:col-span-2">Thông điệp chạy<input value={draft.marquee_text} onChange={(event) => update('marquee_text', event.target.value)} className="h-10 w-full rounded-lg border bg-background px-3 font-normal" /></label>
                </div>
              </div>

              <aside className="space-y-3 lg:sticky lg:top-24 lg:self-start">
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

            <section className="mt-7 border-t pt-6" aria-labelledby="hero-preview-title">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 id="hero-preview-title" className="text-lg font-semibold tracking-tight text-neutral-950">Xem trang chủ như khách</h3>
                  <p className="text-[14px] leading-5 text-neutral-600">Chọn máy tính hoặc điện thoại để thử cách bộ ảnh xuất hiện.</p>
                </div>
                <div className="flex gap-2 rounded-full border border-[#e7e3dd] bg-[#f7f5f1] p-1" role="group" aria-label="Kích thước preview">
                  <Button type="button" size="sm" className="rounded-full px-4" variant={previewDevice === 'desktop' ? 'default' : 'ghost'} onClick={() => setPreviewDevice('desktop')}>Máy tính</Button>
                  <Button type="button" size="sm" className="rounded-full px-4" variant={previewDevice === 'mobile' ? 'default' : 'ghost'} onClick={() => setPreviewDevice('mobile')}>Điện thoại</Button>
                </div>
              </div>
              <div className={previewDevice === 'mobile' ? 'rounded-2xl bg-[#f2f0ec] p-5' : ''}>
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

      {activeSectionTab !== HERO_TYPE && !isLoading && !sectionsQuery.isError ? (
        <section
          id="homepage-section-panel"
          role="tabpanel"
          aria-labelledby={`homepage-tab-${activeSectionTab}`}
          className="rounded-2xl border bg-card p-5 shadow-sm sm:p-7"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Homepage Section</p>
              <h2 className="mt-1 text-xl font-semibold">{activeSectionConfig?.label}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{activeSectionConfig?.description}</p>
            </div>
            <Badge variant="outline">{activeSectionData ? 'Đã có dữ liệu' : 'Chưa cấu hình'}</Badge>
          </div>
          <p className="mt-6 border-t pt-5 text-sm leading-6 text-muted-foreground">
            {activeSectionData
              ? 'Section này đã được lưu trên trang chủ. Phần chỉnh sửa trong Admin sẽ được bổ sung tiếp theo.'
              : 'Phần chỉnh sửa này sẽ được bổ sung tiếp theo. Các section khác vẫn được giữ nguyên khi bạn lưu Hero Banner.'}
          </p>
        </section>
      ) : null}

      {!isLoading && sectionsQuery.isSuccess ? (
        <MotionImagesEditor sections={sections} />
      ) : null}
    </div>
  );
}
