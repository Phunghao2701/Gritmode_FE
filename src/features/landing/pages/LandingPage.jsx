'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import ProductCard from '../../products/components/ProductCard';
import { useProducts } from '../../products/hooks/useProducts';
import { usePublicHomepageSections } from '../../admin/hooks/useHomepageSections';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from '@/components/ui/carousel';
import { Skeleton } from '@/components/ui/skeleton';
import {
  getProductImageSrcSet,
  getSizedProductImageUrl,
} from '../../products/utils/product.utils';
import { preloadProductGalleryImage } from '../../products/utils/product-image-preloader';
import { normalizeHeroOverlayOpacity } from '@/shared/utils/homepageHero';
import {
  getAsymmetricPortraitLayout,
  isAsymmetricPortraitLayoutValid,
  isAsymmetricPortraitPreset,
} from '@/shared/utils/homepageEditorialLayouts';

const HERO_IMAGE_WIDTHS = [640, 750, 828, 1080, 1280, 1440, 1920];
const DEFAULT_HERO_CTA_HREF = '/products?sort=newest';
const DEFAULT_HERO_CTA_LABEL = 'KHÁM PHÁ NGAY';
const PRODUCT_COLUMN_CLASSES = {
  2: 'basis-1/2 md:basis-1/2 lg:basis-1/2',
  3: 'basis-1/2 md:basis-1/3 lg:basis-1/3',
  4: 'basis-1/2 md:basis-1/3 lg:basis-1/4',
};
const sectionOrder = (section, fallback) => Number.isFinite(Number(section?.position)) ? Number(section.position) : fallback;

export default function LandingPage() {
  const router = useRouter();
  const swipeCueRef = useRef(null);
  const [activeHeroIndex, setActiveHeroIndex] = useState(0);
  const activeHeroIndexRef = useRef(0);
  const mobileTouchStartRef = useRef(null);
  const mobileHeroSwipedRef = useRef(false);
  const [loadedHeroIndexes, setLoadedHeroIndexes] = useState([0]);

  const handleCarouselPointerMove = (event) => {
    if (event.pointerType === 'touch' || !swipeCueRef.current) return;

    const bounds = event.currentTarget.getBoundingClientRect();
    swipeCueRef.current.style.left = `${event.clientX - bounds.left}px`;
    swipeCueRef.current.style.top = `${event.clientY - bounds.top}px`;
    swipeCueRef.current.style.opacity = '1';
  };

  const hideCarouselPointerCue = () => {
    if (swipeCueRef.current) swipeCueRef.current.style.opacity = '0';
  };

  const { data: homepageSections = [] } = usePublicHomepageSections();
  const homepageHero = homepageSections.find((section) => section.type === 'hero_banner');
  const productGridEntry = homepageSections.find((section) => section.type === 'product_grid');
  const productGrid = productGridEntry?.is_active === false ? null : productGridEntry;
  const imageTextEntry = homepageSections.find((section) => section.type === 'image_text');
  const imageTextSection = imageTextEntry?.is_active === false ? null : imageTextEntry;
  const masonryEntry = homepageSections.find((section) => section.type === 'masonry_gallery');
  const masonrySection = masonryEntry?.is_active === false ? null : masonryEntry;
  const isAsymmetricPortrait = isAsymmetricPortraitPreset(masonrySection);
  const asymmetricDesktop = isAsymmetricPortrait ? getAsymmetricPortraitLayout(masonrySection.settings, 'desktop') : null;
  const asymmetricTablet = isAsymmetricPortrait ? getAsymmetricPortraitLayout(masonrySection.settings, 'tablet') : null;
  const asymmetricMobile = isAsymmetricPortrait ? getAsymmetricPortraitLayout(masonrySection.settings, 'mobile') : null;
  const campaignImage = imageTextSection?.content?.image?.src ? imageTextSection.content.image : null;
  const configuredGalleryRows = Array.isArray(masonrySection?.content?.rows)
    ? masonrySection.content.rows
    : null;
  const freeformGalleryRows = configuredGalleryRows?.some((row) => row.images?.some((image) => image?.src))
    ? configuredGalleryRows.map((row) => ({ ...row, images: (row.images || []).filter((image) => image?.src && image.src !== campaignImage?.src) })).filter((row) => row.images.length)
    : (() => {
      const images = (masonrySection?.content?.images || []).filter((image) => image?.src && image.src !== campaignImage?.src).slice(0, 2);
      return images.length ? [{ id: 'editorial-default-row', images }] : [];
    })();
  const renderedFreeformRows = isAsymmetricPortrait
    ? freeformGalleryRows.flatMap((row) => Array.from({ length: Math.ceil(row.images.length / 2) }, (_, index) => ({
      ...row,
      id: `${row.id || 'editorial-row'}-${index}`,
      images: row.images.slice(index * 2, index * 2 + 2),
    })))
    : freeformGalleryRows;
  const heroContent = homepageHero?.content || {};
  const heroSettings = homepageHero ? {
    title: heroContent.heading,
    subtitle: heroContent.subtitle,
    description: heroContent.description,
  } : {};
  const heroMediaMode = homepageHero ? (heroContent.media_mode || 'images') : 'images';
  const heroMediaUrl = heroContent.media_url || '';
  const heroAutoplay = homepageHero ? homepageHero.settings?.autoplay === true : true;
  const heroOverlayOpacity = normalizeHeroOverlayOpacity(homepageHero?.settings);
  const heroAlignment = homepageHero?.settings?.text_alignment || 'left';
  const heroImageCount = homepageHero
    ? Math.min(4, Math.max(1, Number(homepageHero.settings?.image_count) || heroContent.images?.length || 1))
    : undefined;

  const productSettings = productGrid?.settings || {};
  const { products, isLoadingProducts: isLoading, isError: isProductsError, refetch: refetchProducts } = useProducts({
    sort: productSettings.sort || 'newest',
    limit: productSettings.limit || 4,
    ...(productSettings.category_id ? { categoryId: productSettings.category_id } : {}),
    ...(productSettings.collection_id ? { collectionId: productSettings.collection_id } : {}),
    include_total: false,
    include_details: true,
  }, { enabled: Boolean(productGrid) });

  useEffect(() => {
    if (!Array.isArray(products) || products.length === 0) return;

    // Home already fetches full product details. Warm every gallery asset at
    // low priority so opening a product can reuse the browser's image cache.
    products.forEach((product) => {
      product.images?.forEach((image) => {
        if (image?.url_product_image) {
          void preloadProductGalleryImage(image, 'low');
        }
      });
    });
  }, [products]);

  const heroSlides = (() => {
    if (homepageHero) {
      if (homepageHero.is_active === false || heroMediaMode !== 'images') return [];
      return (heroContent.images || []).slice(0, heroImageCount).filter((image) => image?.src).map((image, index) => ({
        id: image.id || image.banner_id || index,
        image: image.src,
        href: image.href || heroContent.href || DEFAULT_HERO_CTA_HREF,
      }));
    }
    return [];
  })();
  const hasHeroMedia = Boolean(homepageHero && homepageHero.is_active !== false && (
    (heroMediaMode === 'images' && heroSlides.length > 0)
    || (heroMediaMode !== 'images' && heroMediaUrl)
  ));
  const isHeroSlideshow = heroSlides.length > 1 && heroAutoplay;
  const handleHeroClick = () => {
    const href = heroSlides[activeHeroIndex]?.href || heroContent.href || DEFAULT_HERO_CTA_HREF;
    if (/^https?:\/\//i.test(href)) {
      window.location.assign(href);
      return;
    }
    router.push(href.startsWith('/') ? href : `/${href}`);
  };

  useEffect(() => {
    activeHeroIndexRef.current = activeHeroIndex;
  }, [activeHeroIndex]);

  useEffect(() => {
    if (heroSlides.length === 0) return;
    const nextIndex = activeHeroIndexRef.current % heroSlides.length;
    activeHeroIndexRef.current = nextIndex;
    setActiveHeroIndex(nextIndex);
  }, [heroSlides.length]);

  useEffect(() => {
    if (heroSlides.length === 0) return;
    setLoadedHeroIndexes((current) => (
      current.includes(activeHeroIndex) ? current : [...current, activeHeroIndex]
    ));
  }, [activeHeroIndex, heroSlides.length]);

  useEffect(() => {
    if (heroSlides.length < 2 || !heroAutoplay) return undefined;

    const timer = window.setInterval(() => {
      const nextIndex = (activeHeroIndexRef.current + 1) % heroSlides.length;
      activeHeroIndexRef.current = nextIndex;
      setActiveHeroIndex(nextIndex);
    }, 4000);

    return () => window.clearInterval(timer);
  }, [heroSlides.length, heroAutoplay]);

  return (
    <div className={`flex flex-col ${hasHeroMedia ? '-mt-14 md:-mt-[72px] lg:-mt-20' : ''}`}>
      
      {/* 1. Cinematic Streetwear Hero Banner */}
      {hasHeroMedia ? (
      <section data-home-hero style={{ order: 0 }} className="relative aspect-[3/4] w-full overflow-hidden bg-black text-white select-none md:aspect-[4/3] lg:aspect-[16/9]">
        <div
          onClick={() => {
            if (mobileHeroSwipedRef.current) {
              mobileHeroSwipedRef.current = false;
              return;
            }
            handleHeroClick();
          }}
          className="group absolute inset-0 flex cursor-pointer flex-col justify-center overflow-hidden p-4 sm:p-6 lg:p-14 lg:pt-40"
        >
          {heroMediaMode === 'video' && heroMediaUrl ? (
            <video src={heroMediaUrl} muted autoPlay={heroAutoplay} loop playsInline className="absolute inset-0 size-full object-cover" />
          ) : heroMediaMode === 'gif' && heroMediaUrl ? (
            <img src={heroMediaUrl} alt={heroSettings?.title || 'Gritmode campaign'} className="absolute inset-0 size-full object-cover" />
          ) : heroSlides.length > 0 ? (
            <>
              <div className="absolute inset-0 hidden md:block">
                {isHeroSlideshow ? heroSlides.map((slide, index) => {
                  const isActive = index === activeHeroIndex;
                  return (
                    <div
                      key={slide.id || index}
                      className={`absolute inset-0 h-full w-full transition-[opacity,transform] duration-1000 ease-in-out motion-reduce:transition-none ${
                        isActive ? 'z-10 scale-100 opacity-100' : 'pointer-events-none z-0 scale-[1.02] opacity-0'
                      }`}
                      aria-hidden={!isActive}
                    >
                      {loadedHeroIndexes.includes(index) && (
                        <img
                          src={getSizedProductImageUrl(slide.image, 1920)}
                          srcSet={getProductImageSrcSet(slide.image, HERO_IMAGE_WIDTHS)}
                          alt={heroSettings?.title || 'Gritmode Hero'}
                          loading={index === 0 ? 'eager' : 'lazy'}
                          fetchPriority={index === 0 ? 'high' : 'low'}
                          decoding="async"
                          sizes="100vw"
                          className="absolute inset-0 size-full object-cover object-center sm:object-[center_15%]"
                        />
                      )}
                    </div>
                  );
                }) : (
                  <div className="absolute inset-0 grid grid-flow-col auto-cols-fr">
                    {heroSlides.map((slide, index) => (
                      <div key={slide.id || index} className="relative min-w-0 overflow-hidden">
                        <img
                          src={getSizedProductImageUrl(slide.image, 1920)}
                          srcSet={getProductImageSrcSet(slide.image, HERO_IMAGE_WIDTHS)}
                          alt={heroSettings?.title || 'Gritmode Hero'}
                          loading={index === 0 ? 'eager' : 'lazy'}
                          fetchPriority={index === 0 ? 'high' : 'low'}
                          decoding="async"
                          sizes={`${Math.round(100 / heroSlides.length)}vw`}
                          className="size-full object-cover object-center sm:object-[center_15%]"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div
                className="absolute inset-0 md:hidden"
                onTouchStart={(event) => {
                  const touch = event.touches[0];
                  mobileTouchStartRef.current = { x: touch.clientX, y: touch.clientY };
                }}
                onTouchEnd={(event) => {
                  const start = mobileTouchStartRef.current;
                  mobileTouchStartRef.current = null;
                  if (!start || heroSlides.length < 2) return;
                  const touch = event.changedTouches[0];
                  const deltaX = touch.clientX - start.x;
                  const deltaY = touch.clientY - start.y;
                  if (Math.abs(deltaX) < 40 || Math.abs(deltaX) <= Math.abs(deltaY)) return;
                  mobileHeroSwipedRef.current = true;
                  window.setTimeout(() => { mobileHeroSwipedRef.current = false; }, 500);
                  const nextIndex = (activeHeroIndexRef.current + (deltaX < 0 ? 1 : -1) + heroSlides.length) % heroSlides.length;
                  activeHeroIndexRef.current = nextIndex;
                  setActiveHeroIndex(nextIndex);
                }}
                aria-label="Vuốt ngang để xem ảnh Hero"
              >
                {heroSlides.map((slide, index) => {
                  const isActive = index === activeHeroIndex;
                  return <div
                    key={slide.id || index}
                    className={`absolute inset-0 h-full w-full transition-[opacity,transform] duration-1000 ease-in-out motion-reduce:transition-none ${
                      isActive ? 'z-10 scale-100 opacity-100' : 'pointer-events-none z-0 scale-[1.02] opacity-0'
                    }`}
                    aria-hidden={!isActive}
                  >
                    {loadedHeroIndexes.includes(index) && <img
                      src={getSizedProductImageUrl(slide.image, 1920)}
                      srcSet={getProductImageSrcSet(slide.image, HERO_IMAGE_WIDTHS)}
                      alt={heroSettings?.title || 'Gritmode Hero'}
                      loading={index === 0 ? 'eager' : 'lazy'}
                      fetchPriority={index === 0 ? 'high' : 'low'}
                      decoding="async"
                      sizes="100vw"
                      className="absolute inset-0 size-full object-cover object-center"
                    />}
                  </div>;
                })}
              </div>
            </>
          ) : null}
          <div style={{ opacity: heroOverlayOpacity }} className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/30 pointer-events-none z-10" />


          
          <div className={`relative z-20 mx-auto flex max-w-2xl flex-col items-center space-y-3 px-2 text-center lg:space-y-4 ${heroAlignment === 'left' ? 'md:ml-0 md:mr-auto md:items-start md:text-left' : heroAlignment === 'right' ? 'md:ml-auto md:mr-0 md:items-end md:text-right' : 'md:mx-auto md:items-center md:text-center'}`}>
            {heroSettings?.subtitle ? <span className="border-b border-white/30 pb-1 text-[10px] font-black uppercase tracking-[0.25em] text-white/80 sm:text-xs">{heroSettings.subtitle}</span> : null}
            {heroSettings?.title ? <h2 className="font-sans text-4xl font-black uppercase tracking-widest drop-shadow-2xl md:text-5xl lg:text-6xl">{heroSettings.title}</h2> : null}
            {heroSettings?.description ? <p className="max-w-lg text-xs font-[550] uppercase leading-relaxed tracking-widest text-neutral-300 md:text-sm">{heroSettings.description}</p> : null}
            {(heroContent.cta_label || DEFAULT_HERO_CTA_LABEL) ? <div className="pt-3">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleHeroClick();
                }}
                className="px-5 sm:px-8 py-3 sm:py-3.5 border border-white bg-white text-black text-[10px] font-semibold uppercase tracking-widest hover:bg-transparent hover:text-white transition-colors duration-300 shadow-2xl cursor-pointer"
              >
                {heroContent.cta_label || DEFAULT_HERO_CTA_LABEL}
              </button>
            </div> : null}
          </div>

          {heroSlides.length > 1 && (
            <div className={`absolute bottom-5 left-1/2 z-20 flex -translate-x-1/2 justify-center gap-2 md:bottom-8 ${isHeroSlideshow ? '' : 'md:hidden'}`} aria-label="Chọn ảnh giới thiệu">
              {heroSlides.map((slide, index) => (
                <Button
                  key={slide.id || index}
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Xem ảnh ${index + 1}`}
                  aria-current={index === activeHeroIndex}
                  onClick={(event) => {
                    event.stopPropagation();
                    setActiveHeroIndex(index);
                  }}
                  className={`min-h-0 h-1.5 rounded-full p-0 transition-all duration-500 ${
                    index === activeHeroIndex ? 'w-8 bg-white' : 'w-2 bg-white/45 hover:bg-white/75'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      </section>
      ) : null}


      {/* 3. New Arrivals Catalog Section */}
      {productGrid ? <section style={{ order: sectionOrder(productGridEntry, 1) }} className="mx-auto w-full px-4 pt-8 pb-8 md:px-6 md:pt-12 md:pb-12 lg:w-[90%] lg:max-w-[1920px] lg:px-0 lg:pt-16 lg:pb-20">
        
        {productGrid?.settings?.show_heading !== false ? <div className="relative mb-5 flex min-h-7 items-center justify-center md:mb-6 lg:mb-10">
          <h2 className="m-0 text-center font-sans text-lg font-medium uppercase tracking-[0.2em] text-black md:text-xl lg:text-2xl">{productGrid?.content?.heading || 'NEW ARRIVALS'}</h2>
          <Link href="/products" className="absolute right-0 inline-flex min-h-11 items-center gap-1 text-[10px] font-medium uppercase tracking-[0.08em] text-black underline underline-offset-4 transition-colors hover:text-neutral-500 sm:text-xs">
            VIEW ALL
          </Link>
        </div> : null}
        {productGrid?.content?.description ? <p className="-mt-3 mb-4 max-w-2xl text-sm text-neutral-600">{productGrid.content.description}</p> : null}

        {/* 5-Column Product Grid or Empty State */}
        {isLoading ? (
          <Carousel
            opts={{ align: 'start', dragFree: true }}
            aria-label="Sản phẩm mới. Vuốt ngang để xem thêm"
            tabIndex={0}
            className="w-full"
          >
            <CarouselContent className="-ml-2 md:-ml-4 lg:-ml-6" style={{ touchAction: 'pan-y pinch-zoom' }}>
              {Array.from({ length: 10 }, (_, index) => index + 1).map((n) => (
                <CarouselItem key={n} className={`${PRODUCT_COLUMN_CLASSES[productSettings.desktop_columns] || PRODUCT_COLUMN_CLASSES[4]} space-y-3 pl-2 md:pl-3 lg:pl-4`}>
                  <div className="min-w-0">
                    <Skeleton className="aspect-[4/5] w-full" />
                    <div className="min-h-[5rem] space-y-2 px-1 pt-1">
                      <Skeleton className="h-3 w-1/2" />
                      <Skeleton className="h-4 w-3/4" />
                      <Skeleton className="h-4 w-[45%]" />
                    </div>
                  </div>
                </CarouselItem>
              ))}
            </CarouselContent>
          </Carousel>
        ) : isProductsError ? (
          <Alert variant="destructive">
            <AlertTitle>Không tải được sản phẩm</AlertTitle>
            <AlertDescription>Kết nối đang gặp sự cố. Hãy thử lại sau.</AlertDescription>
            <Button variant="outline" size="sm" onClick={refetchProducts} className="mt-5">Thử lại</Button>
          </Alert>
        ) : products.length === 0 ? (
          <div className="py-16">
            <Alert>
              <AlertTitle>Chưa có sản phẩm</AlertTitle>
              <AlertDescription>Hiện chưa có sản phẩm trong danh mục này. Hãy quay lại sau hoặc xem các danh mục khác.</AlertDescription>
            </Alert>
          </div>
        ) : (
          <Carousel
            opts={{ align: 'start', dragFree: true }}
            aria-label="Sản phẩm mới. Vuốt ngang để xem thêm"
            tabIndex={0}
            onPointerMove={handleCarouselPointerMove}
            onPointerLeave={hideCarouselPointerCue}
            className="group w-full animate-fade-in"
          >
            <CarouselContent className="-ml-2 md:-ml-3 lg:-ml-4" style={{ touchAction: 'pan-y pinch-zoom' }}>
              {products.map((product) => (
                <CarouselItem
                  key={product.id || product.product_id}
                  className={`${PRODUCT_COLUMN_CLASSES[productSettings.desktop_columns] || PRODUCT_COLUMN_CLASSES[4]} pl-2 md:pl-4 lg:pl-6`}
                >
                  <ProductCard product={product} presentation="new-arrivals" />
                </CarouselItem>
              ))}
            </CarouselContent>
            <div
              ref={swipeCueRef}
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 z-10 hidden size-28 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-sm font-semibold uppercase tracking-wide text-black opacity-0 shadow-xl transition-opacity duration-150 md:flex"
            >
              Swipe
            </div>
            <CarouselPrevious
              aria-label="Sản phẩm trước"
              variant="outline"
              className="left-3 z-20 size-11 border-neutral-300 bg-white text-black opacity-0 shadow-md transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 disabled:opacity-0 group-hover:disabled:opacity-50 group-focus-within:disabled:opacity-50"
            />
            <CarouselNext
              aria-label="Sản phẩm tiếp theo"
              variant="outline"
              className="right-3 z-20 size-11 border-neutral-300 bg-white text-black opacity-0 shadow-md transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
            />
          </Carousel>
        )}

      </section> : null}

      {campaignImage?.src ? <section style={{ order: sectionOrder(imageTextEntry, 2) }} className="relative left-1/2 aspect-[4/5] w-screen max-w-none shrink-0 -translate-x-1/2 overflow-hidden bg-neutral-100 md:aspect-[4/3] lg:aspect-[3/2]">
        <img
          src={getSizedProductImageUrl(campaignImage.src, 1920)}
          alt={campaignImage.alt || 'Gritmode campaign'}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 size-full object-cover"
          style={{ objectPosition: campaignImage.focal_point || 'center' }}
        />
        {imageTextSection?.content?.href ? <Link
          href={imageTextSection.content.href}
          className="absolute bottom-5 left-4 z-10 inline-flex min-h-11 items-center justify-center bg-white px-6 text-[10px] font-semibold uppercase tracking-[0.14em] text-black transition-colors hover:bg-neutral-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white md:bottom-8 md:left-8 lg:bottom-16 lg:left-16"
        >{imageTextSection.content.cta_label || 'SHOP COLLECTION'}</Link> : null}
      </section> : null}

      {renderedFreeformRows.length ? (
        <section
          style={{
            order: sectionOrder(masonryEntry, 3),
            ...(isAsymmetricPortrait ? {
              '--freeform-mobile-padding-x': `${asymmetricMobile.paddingX}px`,
              '--freeform-mobile-padding-y': `${asymmetricMobile.paddingY}px`,
              '--freeform-mobile-row-gap': `${asymmetricMobile.gap}px`,
              '--freeform-tablet-padding-x': `${asymmetricTablet.paddingX}px`,
              '--freeform-tablet-padding-y': `${asymmetricTablet.paddingY}px`,
              '--freeform-tablet-row-gap': `${asymmetricTablet.gap}px`,
              '--freeform-desktop-padding-x': `${asymmetricDesktop.paddingX}px`,
              '--freeform-desktop-padding-y': `${asymmetricDesktop.paddingY}px`,
              '--freeform-desktop-row-gap': `${asymmetricDesktop.gap}px`,
            } : {}),
          }}
          className={`w-full bg-white text-black ${isAsymmetricPortrait ? 'homepage-freeform-asymmetric' : 'px-4 pt-8 pb-6 md:px-4 md:pt-12 md:pb-8 lg:pt-16 lg:pb-12'}`}
        >
          <div className={isAsymmetricPortrait ? 'homepage-freeform-asymmetric-rows' : 'mx-auto flex w-full max-w-none flex-col gap-6 lg:gap-8'}>
            {renderedFreeformRows.map((row, rowIndex) => {
              const fullBleed = row.images.length === 1;
              const isPortraitPairPreset = rowIndex === 1 && (row.layout?.preset || 'portrait_pair') === 'portrait_pair';
              const rowPreset = isAsymmetricPortrait
                ? getAsymmetricPortraitLayout(masonrySection.settings, 'desktop')
                : null;
              const rowTabletPreset = isAsymmetricPortrait
                ? getAsymmetricPortraitLayout(masonrySection.settings, 'tablet')
                : null;
              const rowMobilePreset = isAsymmetricPortrait
                ? getAsymmetricPortraitLayout(masonrySection.settings, 'mobile')
                : null;
              return <div
                key={row.id || `editorial-row-${rowIndex}`}
                className={`homepage-freeform-row grid min-w-0 items-end gap-3 md:gap-4 lg:gap-6 ${isAsymmetricPortrait ? `homepage-freeform-row-asymmetric ${!isAsymmetricPortraitLayoutValid(masonrySection.settings, 'desktop') ? 'homepage-freeform-row-invalid-desktop' : ''} ${!isAsymmetricPortraitLayoutValid(masonrySection.settings, 'tablet') ? 'homepage-freeform-row-invalid-tablet' : ''}` : ''} ${isPortraitPairPreset ? 'homepage-freeform-row-portrait-pair' : ''} ${fullBleed && !isAsymmetricPortrait ? 'homepage-freeform-row-full-bleed relative left-1/2 w-screen max-w-none shrink-0 -translate-x-1/2' : ''}`}
                style={{
                  gridTemplateColumns: fullBleed ? 'minmax(0, 1fr)' : undefined,
                  ...(isAsymmetricPortrait ? {
                    '--freeform-desktop-primary-width': `${rowPreset.primaryWidth}%`,
                    '--freeform-desktop-secondary-width': `${rowPreset.secondaryWidth}%`,
                    '--freeform-tablet-primary-width': `${rowTabletPreset.primaryWidth}%`,
                    '--freeform-tablet-secondary-width': `${rowTabletPreset.secondaryWidth}%`,
                    '--freeform-mobile-primary-width': `${rowMobilePreset.primaryWidth}%`,
                    '--freeform-mobile-secondary-width': `${rowMobilePreset.secondaryWidth}%`,
                    '--freeform-mobile-gap': `${rowMobilePreset.gap}px`,
                    '--freeform-tablet-gap': `${rowTabletPreset.gap}px`,
                    '--freeform-desktop-gap': `${rowPreset.gap}px`,
                  } : {}),
                  '--desktop-template-columns': row.images.map((image, imageIndex) => `${Number(image.layout?.desktop?.width || (imageIndex === 0 && row.images.length === 2 ? 39 : 61))}fr`).join(' '),
                  '--tablet-template-columns': row.images.map((image, imageIndex) => `${Number(image.layout?.tablet?.width || (imageIndex === 0 && row.images.length === 2 ? 40 : image.layout?.desktop?.width || 60))}fr`).join(' '),
                }}
              >
                {row.images.map((image, imageIndex) => {
                  const desktopRatio = String(isAsymmetricPortrait
                    ? (imageIndex === 0 ? rowPreset.primaryAspectRatio : rowPreset.secondaryAspectRatio)
                    : (image.layout?.desktop?.aspectRatio || (row.images.length === 2 ? (imageIndex === 0 ? '3:5' : '3:2') : '4:5'))).replace(':', ' / ');
                  const tabletRatio = String(isAsymmetricPortrait
                    ? (imageIndex === 0 ? rowTabletPreset.primaryAspectRatio : rowTabletPreset.secondaryAspectRatio)
                    : (image.layout?.tablet?.aspectRatio || (row.images.length === 2 ? (imageIndex === 0 ? '3:5' : '3:2') : desktopRatio.replace(' / ', ':')))).replace(':', ' / ');
                  const mobileRatio = String(isAsymmetricPortrait
                    ? (imageIndex === 0 ? rowMobilePreset.primaryAspectRatio : rowMobilePreset.secondaryAspectRatio)
                    : (image.layout?.mobile?.aspectRatio || '4:5')).replace(':', ' / ');
                  const validCta = (isAsymmetricPortrait ? image.cta?.enabled !== false : image.cta?.enabled === true)
                    && typeof image.cta?.href === 'string'
                    && image.cta.href.trim();
                  const imageContent = <span className={`homepage-freeform-image relative block w-full overflow-hidden bg-neutral-100 ${isAsymmetricPortrait ? `homepage-freeform-portrait-image ${validCta ? 'homepage-freeform-has-cta' : ''}` : ''}`} style={{ '--desktop-aspect-ratio': desktopRatio, '--tablet-aspect-ratio': tabletRatio, '--mobile-aspect-ratio': mobileRatio }}>
                    <img src={getSizedProductImageUrl(image.src, 1600)} alt={image.alt || 'Gritmode editorial'} loading="lazy" decoding="async" className={`absolute inset-0 size-full transition-transform duration-700 group-hover:scale-[1.02] ${image.object_fit === 'contain' ? 'object-contain' : 'object-cover'}`} style={{ objectPosition: image.focal_point || 'center', backgroundColor: image.object_fit === 'contain' ? '#fff' : undefined }} />
                    {validCta ? <span className={isAsymmetricPortrait ? 'homepage-freeform-portrait-cta' : 'absolute bottom-4 left-4 bg-white px-4 py-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-black md:bottom-6 md:left-6 lg:bottom-8 lg:left-8'}>{image.cta.label || (isAsymmetricPortrait ? 'KHÁM PHÁ NGAY ↗' : 'KHÁM PHÁ NGAY')}</span> : null}
                  </span>;
                  return validCta
                    ? <Link key={image.id || `${image.src}-${imageIndex}`} href={image.cta.href} aria-label={image.cta.label || 'Khám phá bộ sưu tập'} className="group block min-w-0 overflow-hidden focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black">{imageContent}</Link>
                    : <div key={image.id || `${image.src}-${imageIndex}`} className="group block min-w-0 overflow-hidden">{imageContent}</div>;
                })}
              </div>;
            })}
          </div>
        </section>
      ) : null}
    </div>
  );
}
