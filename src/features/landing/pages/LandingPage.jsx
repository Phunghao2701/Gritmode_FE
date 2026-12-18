'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import ProductCard from '../../products/components/ProductCard';
import { useProducts } from '../../products/hooks/useProducts';
import { useCollections } from '../../collections/hooks/useCollection';
import { useBanners } from '../hooks/useBanners';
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
import SectionHeading from '../components/SectionHeading';
import {
  getProductImageSrcSet,
  getSizedProductImageUrl,
} from '../../products/utils/product.utils';
import { preloadProductGalleryImage } from '../../products/utils/product-image-preloader';
import {
  getEditorialGalleryImages,
  getEditorialGridClass,
  getEditorialImageClass,
} from '@/shared/utils/homepageEditorialLayouts';
import { normalizeHeroOverlayOpacity } from '@/shared/utils/homepageHero';

const HERO_IMAGE_WIDTHS = [640, 750, 828, 1080, 1280, 1440, 1920];
const PRODUCT_COLUMN_CLASSES = {
  2: 'basis-1/2 md:basis-1/2 lg:basis-1/2',
  3: 'basis-1/2 md:basis-1/3 lg:basis-1/3',
  4: 'basis-1/2 md:basis-1/3 lg:basis-1/4',
};
const MOTION_DESKTOP_COLUMN_CLASSES = {
  3: 'lg:basis-1/3',
  4: 'lg:basis-1/4',
  5: 'lg:basis-1/5',
};
const EDITORIAL_RATIO_CLASSES = {
  '16:9': 'aspect-[4/5] lg:aspect-video',
  '4:5': 'aspect-[4/5]',
  '2:3': 'aspect-[2/3]',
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
  const [motionCarouselApi, setMotionCarouselApi] = useState(null);
  const [motionProgress, setMotionProgress] = useState(0);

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

  const { data: heroData, isError: isHeroError, refetch: refetchHero } = useBanners();
  const { data: homepageSections = [] } = usePublicHomepageSections();
  const { collections: liveCollections = [] } = useCollections();
  const homepageHero = homepageSections.find((section) => section.type === 'hero_banner');
  const portraitSectionEntry = homepageSections.find((section) => section.type === 'portrait_carousel');
  const portraitSection = portraitSectionEntry?.is_active === false ? null : portraitSectionEntry;
  const editorialSectionEntry = homepageSections.find((section) => section.type === 'editorial_grid');
  const editorialSection = editorialSectionEntry?.is_active === false ? null : editorialSectionEntry;
  const productGridEntry = homepageSections.find((section) => section.type === 'product_grid');
  const productGrid = productGridEntry?.is_active === false ? null : productGridEntry;
  const imageTextEntry = homepageSections.find((section) => section.type === 'image_text');
  const imageTextSection = imageTextEntry?.is_active === false ? null : imageTextEntry;
  const masonryEntry = homepageSections.find((section) => section.type === 'masonry_gallery');
  const masonrySection = masonryEntry?.is_active === false ? null : masonryEntry;
  const heroContent = homepageHero?.content || {};
  const heroSettings = homepageHero ? {
    title: heroContent.heading,
    subtitle: heroContent.subtitle,
    description: heroContent.description,
  } : (heroData?.settings || {});
  const heroMediaMode = homepageHero ? (heroContent.media_mode || 'images') : 'images';
  const heroMediaUrl = heroContent.media_url || '';
  const heroAutoplay = homepageHero ? homepageHero.settings?.autoplay === true : true;
  const heroOverlayOpacity = normalizeHeroOverlayOpacity(homepageHero?.settings);
  const heroAlignment = homepageHero?.settings?.text_alignment || 'center';
  const heroImageCount = homepageHero
    ? Math.min(4, Math.max(1, Number(homepageHero.settings?.image_count) || heroContent.images?.length || 1))
    : undefined;

  const productSettings = productGrid?.settings || {};
  const { products, isLoadingProducts: isLoading, isError: isProductsError, refetch: refetchProducts } = useProducts({
    sort: productSettings.sort || 'newest',
    limit: productSettings.limit || 10,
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

  const heroSlides = useMemo(() => {
    if (homepageHero) {
      if (homepageHero.is_active === false || heroMediaMode !== 'images') return [];
      return (heroContent.images || []).slice(0, heroImageCount).filter((image) => image?.src).map((image, index) => ({
        id: image.id || image.banner_id || index,
        image: image.src,
        href: image.href || heroContent.href || '',
      }));
    }
    const uploadedSlides = (heroData?.slides || []).filter((b) => b.is_active !== false);
    return uploadedSlides.map((b) => ({
      id: b.banner_id,
      image: b.image_url,
      href: b.link_url || '',
    }));
  }, [heroData?.slides, homepageHero, heroContent.images, heroContent.href, heroImageCount, heroMediaMode]);
  const isHeroSlideshow = heroSlides.length > 1 && heroAutoplay;
  const motionImages = useMemo(() => {
    const configuredImages = portraitSection?.content?.images;
    if (!Array.isArray(configuredImages)) return [];
    return configuredImages.flatMap((image, index) => {
      const src = typeof image === 'string' ? image : image?.src;
      return src ? [{
        id: image?.id || `motion-${index}`,
        src,
        alt: image?.alt || 'Gritmode in motion',
      }] : [];
    });
  }, [portraitSection]);

  // Hook dependencies are evaluated during render, so keep this after motionImages.
  useEffect(() => {
    if (!motionCarouselApi || motionImages.length === 0) return undefined;

    const updateMotionProgress = () => {
      const progress = motionCarouselApi.canScrollNext()
        ? motionCarouselApi.scrollProgress()
        : 1;
      setMotionProgress(Math.max(0, Math.min(1, progress)));
    };

    updateMotionProgress();
    motionCarouselApi.on('scroll', updateMotionProgress);
    motionCarouselApi.on('reInit', updateMotionProgress);

    return () => {
      motionCarouselApi.off('scroll', updateMotionProgress);
      motionCarouselApi.off('reInit', updateMotionProgress);
    };
  }, [motionCarouselApi, motionImages.length]);

  const editorialImages = useMemo(() => {
    if (!editorialSection) return [];
    const configuredItems = editorialSection?.content?.items;
    if (Array.isArray(configuredItems) && configuredItems.length > 0) {
      return configuredItems.flatMap((item, index) => {
        const collection = item?.collection_id
          ? liveCollections.find((candidate) => String(candidate.collection_id || candidate.id) === String(item.collection_id))
          : null;
        if (item?.collection_id && !collection) return [];
        const src = collection?.image_collection || item?.src || item?.url_product_image;
        return src ? [{
          id: collection?.collection_id || item.id || `editorial-item-${index}`,
          src,
          alt: collection?.name_collection || item.alt || item.title || '',
          href: collection ? `/collections?collection_id=${collection.collection_id}` : item.href || null,
          heading: collection?.name_collection || item.title || '',
          ctaLabel: item.cta_label || 'SHOP COLLECTION',
        }] : [];
      }).slice(0, 2);
    }

    const configuredImages = editorialSection?.content?.images;
    if (Array.isArray(configuredImages) && configuredImages.length > 0) {
      return configuredImages.flatMap((image, index) => {
        const src = typeof image === 'string' ? image : image?.src || image?.url_product_image;
        return src ? [{
          id: image?.id || `editorial-${index}`,
          src,
          alt: image?.alt || 'Gritmode streetwear editorial',
          href: image?.href || null,
          heading: image?.heading || image?.title || 'Gritmode',
          ctaLabel: image?.cta_label || 'SHOP COLLECTION',
        }] : [];
      }).slice(0, 2);
    }
    return [];
  }, [editorialSection, liveCollections]);

  const handleHeroClick = () => {
    const href = heroSlides[activeHeroIndex]?.href || heroContent.href || '/products?sort=newest';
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
    <div className={`flex flex-col ${homepageHero?.is_active === false ? '' : '-mt-14 md:-mt-[72px] lg:-mt-20'}`}>
      
      {/* 1. Cinematic Streetwear Hero Banner */}
      {homepageHero?.is_active === false ? null : (
      <section data-home-hero style={{ order: 0 }} className="relative min-h-[75vh] w-full overflow-hidden bg-black text-white select-none sm:min-h-[92vh]">
        <div
          onClick={() => {
            if (mobileHeroSwipedRef.current) {
              mobileHeroSwipedRef.current = false;
              return;
            }
            handleHeroClick();
          }}
          className="group absolute inset-0 flex cursor-pointer flex-col justify-end overflow-hidden p-4 sm:p-6 lg:p-14"
        >
          {isHeroError ? (
            <div className="absolute inset-0 flex items-center justify-center bg-neutral-950 p-6">
              <Alert variant="destructive" className="max-w-md border-white/20 bg-black/40 text-white">
                <AlertTitle>Không tải được banner</AlertTitle>
                <AlertDescription className="text-white/70">Kết nối đang gặp sự cố. Hãy thử tải lại.</AlertDescription>
                <Button variant="outline" size="sm" onClick={refetchHero} className="mt-5">Thử lại</Button>
              </Alert>
            </div>
          ) : homepageHero?.is_active !== false && heroMediaMode === 'video' && heroMediaUrl ? (
            <video src={heroMediaUrl} muted autoPlay={heroAutoplay} loop playsInline className="absolute inset-0 size-full object-cover" />
          ) : homepageHero?.is_active !== false && heroMediaMode === 'gif' && heroMediaUrl ? (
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
          ) : homepageHero?.is_active === false ? (
            <div className="absolute inset-0 bg-neutral-950" />
          ) : (
            <div className="absolute inset-0 bg-neutral-950">
              {/* Subtle streetwear ambient gradient & grid background */}
              <div className="absolute inset-0 bg-gradient-to-b from-neutral-900/60 via-neutral-950 to-black" />
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_80%_at_50%_-10%,rgba(120,119,198,0.12),rgba(255,255,255,0))]" />
              <div className="absolute inset-0 bg-[linear-gradient(to_right,#262626_1px,transparent_1px),linear-gradient(to_bottom,#262626_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)] opacity-20" />
            </div>
          )}
          <div style={{ opacity: heroOverlayOpacity }} className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/30 pointer-events-none z-10" />


          
          <div className={`relative z-20 mx-auto mb-6 flex max-w-2xl flex-col space-y-3 px-2 lg:space-y-4 ${heroAlignment === 'left' ? 'items-start text-left' : heroAlignment === 'right' ? 'items-end text-right' : 'items-center text-center'}`}>
            <span className="text-[10px] sm:text-xs font-black uppercase tracking-[0.25em] text-white/80 border-b border-white/30 pb-1">
              {heroSettings?.subtitle || 'SEASON DROP 2026'}
            </span>
            <h2 className="font-sans text-4xl font-black uppercase tracking-widest drop-shadow-2xl md:text-5xl lg:text-6xl">
              {heroSettings?.title || 'GRITMODE SIGNATURE'}
            </h2>
            <p className="max-w-lg text-xs font-[550] uppercase leading-relaxed tracking-widest text-neutral-300 md:text-sm">
              {heroSettings?.description || 'Thời trang đường phố Việt Nam định hình phong cách độc bản, tự do và đậm chất bụi bặm.'}
            </p>
            <div className="pt-3">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleHeroClick();
                }}
                className="px-7 sm:px-8 py-3 sm:py-3.5 rounded-full border-2 border-white bg-white text-black text-xs font-[550] uppercase tracking-widest hover:bg-transparent hover:text-white transition-all duration-300 shadow-2xl cursor-pointer"
              >
                {heroContent.cta_label || 'KHÁM PHÁ NGAY'}
              </button>
            </div>
          </div>

          {heroSlides.length > 1 && (
            <div className={`relative z-20 mt-4 flex justify-center gap-2 ${isHeroSlideshow ? '' : 'md:hidden'}`} aria-label="Chọn ảnh giới thiệu">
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
      )}


      {/* 3. New Arrivals Catalog Section */}
      {productGrid ? <section style={{ order: sectionOrder(productGridEntry, 1) }} className="mx-auto w-full max-w-[1920px] px-4 pt-6 pb-8 md:px-6 lg:px-8 lg:pt-8 lg:pb-14">
        
        {productGrid?.settings?.show_heading !== false ? <SectionHeading
          size="new-arrivals"
          action={(
            <Link
              href="/products"
              className="whitespace-nowrap border-b-2 border-black py-1 text-xs font-[550] uppercase text-black transition-all hover:text-neutral-500 dark:border-white dark:text-white sm:text-sm"
            >
              VIEW ALL
            </Link>
          )}
        >
          {productGrid?.content?.heading || 'New Arrivals'}
        </SectionHeading> : null}
        {productGrid?.content?.description ? <p className="-mt-3 mb-4 max-w-2xl text-sm text-neutral-600">{productGrid.content.description}</p> : null}

        {/* 5-Column Product Grid or Empty State */}
        {isLoading ? (
          <Carousel
            opts={{ align: 'start', dragFree: true }}
            aria-label="Sản phẩm mới. Vuốt ngang để xem thêm"
            tabIndex={0}
            className="w-full"
          >
            <CarouselContent className="-ml-2 md:-ml-3 lg:-ml-4" style={{ touchAction: 'pan-y pinch-zoom' }}>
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
                  className={`${PRODUCT_COLUMN_CLASSES[productSettings.desktop_columns] || PRODUCT_COLUMN_CLASSES[4]} pl-2 md:pl-3 lg:pl-4`}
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

      {portraitSectionEntry?.is_active !== false && motionImages.length > 0 && (
        <section style={{ order: sectionOrder(portraitSectionEntry, 2) }} className="bg-[#080808] pt-6 pb-6 text-white lg:pt-7 lg:pb-8">
          <div className="mx-auto w-full max-w-[1920px] px-4 md:px-6 lg:px-8">
            <Carousel
              opts={{ align: 'start', dragFree: true }}
              setApi={setMotionCarouselApi}
              aria-label="Gritmode in Motion lookbook"
              className="group"
            >
              {portraitSection?.settings?.show_heading !== false ? <SectionHeading
                variant="inverse"
                size="motion"
                action={(
                  <div className="flex items-center gap-2">
                    <CarouselPrevious
                      aria-label="Previous lookbook images"
                      variant="outline"
                      className="static size-7 translate-y-0 border-white/40 bg-transparent text-white hover:bg-white hover:text-black disabled:opacity-30 lg:size-9"
                    />
                    <CarouselNext
                      aria-label="Next lookbook images"
                      variant="outline"
                      className="static size-7 translate-y-0 border-white/40 bg-transparent text-white hover:bg-white hover:text-black disabled:opacity-30 lg:size-9"
                    />
                  </div>
                )}
              >
                {portraitSection?.content?.heading || 'GRITMODE IN MOTION'}
              </SectionHeading> : null}
              {portraitSection?.content?.subheading ? <p className="-mt-2 mb-3 text-[10px] uppercase tracking-[0.16em] text-neutral-400 lg:text-xs">{portraitSection.content.subheading}</p> : null}
              <CarouselContent className="-ml-1 md:-ml-[6px] lg:-ml-2" style={{ touchAction: 'pan-y pinch-zoom' }}>
                {motionImages.map((image) => {
                  return (
                    <CarouselItem key={image.id} className={`${portraitSection?.settings?.mobile_columns >= 2 ? 'basis-1/2' : 'basis-2/3'} pl-1 md:basis-1/2 md:pl-[6px] ${MOTION_DESKTOP_COLUMN_CLASSES[portraitSection?.settings?.desktop_columns] || MOTION_DESKTOP_COLUMN_CLASSES[4]} lg:pl-2`}>
                      <div className="overflow-hidden bg-neutral-900">
                        <img
                          src={getSizedProductImageUrl(image.src, 640)}
                          alt={image.alt}
                          loading="lazy"
                          decoding="async"
                          className="aspect-[2/3] w-full object-cover transition-transform duration-500 hover:scale-[1.02]"
                        />
                      </div>
                    </CarouselItem>
                  );
                })}
              </CarouselContent>
            </Carousel>
            {portraitSection?.settings?.show_progress !== false ? <div
              className="mt-3 h-0.5 w-full bg-[#444] lg:mt-4"
              role="progressbar"
              aria-label="Lookbook scroll progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(motionProgress * 100)}
            >
              <div className="h-full bg-white transition-[width] duration-150" style={{ width: `${motionProgress * 100}%` }} />
            </div> : null}
          </div>
        </section>
      )}

      {editorialImages.length > 0 && (
        <section style={{ order: sectionOrder(editorialSectionEntry, 3) }} className="w-full bg-white px-4 pt-6 pb-8 text-black md:px-6 lg:px-8 lg:pt-8 lg:pb-12">
          <div className="mx-auto w-full max-w-[1920px]">
            {editorialSection?.settings?.show_heading !== false ? <SectionHeading size="collection">{editorialSection?.content?.heading || 'SHOP THE COLLECTION'}</SectionHeading> : null}
            <div className="grid grid-cols-2 gap-2 lg:gap-6">
              {editorialImages.map((image) => (
                <article key={image.id} className="group relative min-w-0 bg-white">
                  {image.href ? (
                    <div className="overflow-hidden bg-neutral-100">
                      <img
                        src={getSizedProductImageUrl(image.src, 960)}
                        alt={image.alt}
                        loading="lazy"
                        decoding="async"
                        className={`w-full object-cover transition-transform duration-500 group-hover:scale-[1.02] ${EDITORIAL_RATIO_CLASSES[editorialSection?.settings?.aspect_ratio || '16:9']}`}
                      />
                    </div>
                  ) : (
                    <div className="overflow-hidden bg-neutral-100">
                      <img
                        src={getSizedProductImageUrl(image.src, 960)}
                        alt={image.alt}
                        loading="lazy"
                        decoding="async"
                        className={`w-full object-cover ${EDITORIAL_RATIO_CLASSES[editorialSection?.settings?.aspect_ratio || '16:9']}`}
                      />
                    </div>
                  )}
                  <div className="pt-2 text-left lg:pt-3">
                    <h3 className="truncate text-sm font-semibold uppercase tracking-wide lg:text-lg">{image.heading}</h3>
                    {image.href && (
                      <span className="mt-1 inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.16em] text-neutral-500 group-hover:text-black lg:mt-1.5 lg:text-xs">
                        {image.ctaLabel || 'SHOP COLLECTION'} <span aria-hidden="true">↗</span>
                      </span>
                    )}
                  </div>
                  {image.href && (
                    <Link href={image.href} aria-label={`Shop ${image.heading}`} className="absolute inset-0 z-10 focus-visible:rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black" />
                  )}
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {imageTextSection?.content?.image?.src ? (
        <section style={{ order: sectionOrder(imageTextEntry, 4) }} className="w-full px-4 py-8 md:px-6 lg:px-8 lg:py-12">
          <div className={`mx-auto grid w-full max-w-[1440px] items-center gap-6 lg:gap-12 ${['top', 'bottom'].includes(imageTextSection.settings?.image_position) ? 'lg:grid-cols-1' : 'lg:grid-cols-2'} ${imageTextSection.settings?.image_position === 'right' ? 'lg:[&>img]:order-2 lg:[&>div]:order-1' : ''} ${imageTextSection.settings?.image_position === 'bottom' ? 'lg:[&>img]:order-2 lg:[&>div]:order-1' : ''}`}>
            <img src={getSizedProductImageUrl(imageTextSection.content.image.src, 1280)} alt={imageTextSection.content.image.alt || imageTextSection.content.heading || 'Gritmode'} loading="lazy" decoding="async" className="aspect-[4/5] w-full object-cover" />
            <div className="space-y-4">
              {imageTextSection.settings?.show_heading !== false && imageTextSection.content.heading ? <SectionHeading size="collection">{imageTextSection.content.heading}</SectionHeading> : null}
              {imageTextSection.content.description ? <p className="max-w-xl text-sm leading-7 text-neutral-700 lg:text-base">{imageTextSection.content.description}</p> : null}
              {imageTextSection.content.href ? <Link href={imageTextSection.content.href} className="inline-flex border-b border-black pb-1 text-xs font-medium uppercase tracking-wider">{imageTextSection.content.cta_label || 'KHÁM PHÁ NGAY'}</Link> : null}
            </div>
          </div>
        </section>
      ) : null}

      {masonrySection?.content?.images?.length ? (
        <section style={{ order: sectionOrder(masonryEntry, 5) }} className="w-full bg-white px-4 py-8 text-black md:px-6 lg:px-8 lg:py-12">
          <div className="mx-auto w-full max-w-[1920px]">
            {masonrySection.settings?.show_heading !== false ? <SectionHeading size="collection">{masonrySection.content.heading || 'GRITMODE EDITORIAL'}</SectionHeading> : null}
            <div className={getEditorialGridClass(masonrySection.settings?.layout)}>
              {getEditorialGalleryImages(masonrySection.content.images, masonrySection.settings?.layout).filter((image) => image.src).map((image, index, visibleImages) => <div key={`${image.src}-${index}`} className={`relative min-h-0 overflow-hidden bg-neutral-100 ${visibleImages.length === 1 ? 'col-span-2 sm:col-span-1' : ''} ${getEditorialImageClass(masonrySection.settings?.layout, index)}`}>
                <img src={getSizedProductImageUrl(image.src, 960)} alt={image.alt || 'Gritmode Editorial'} loading="lazy" decoding="async" className="size-full object-cover" />
              </div>)}
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
