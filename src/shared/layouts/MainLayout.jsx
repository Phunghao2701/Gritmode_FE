'use client';
import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import dynamic from 'next/dynamic';
import Icon from '../../shared/components/Icon';
import StickyChatButton from '../components/StickyChatButton';
import PrimaryButton from '../../shared/components/Button/PrimaryButton';
import { useAuthStore } from '../store/authStore';
import useAuth from '../../features/auth/hooks/useAuth';
import ROUTES from '../routes/routePaths';
import { useCartStore } from '../store/cartStore';
import { useCategories } from '../../features/categories/hooks/useCategory';
import { useCollections } from '../../features/collections/hooks/useCollection';
import { useProducts } from '../../features/products/hooks/useProducts';
import { formatPriceVND, getProductImagePresetUrl } from '../../features/products/utils/product.utils';
import { useBanners } from '../../features/landing/hooks/useBanners';

const CartDrawer = dynamic(() => import('../../features/cart/components/CartDrawer'), {
  ssr: false,
  loading: () => null,
});

const SOCIAL_LINKS = [
  { href: process.env.NEXT_PUBLIC_SOCIAL_FACEBOOK_URL, icon: 'simple-icons:facebook', label: 'Gritmode Facebook Page' },
  { href: process.env.NEXT_PUBLIC_SOCIAL_INSTAGRAM_URL, icon: 'simple-icons:instagram', label: 'Gritmode Instagram Official' },
  { href: process.env.NEXT_PUBLIC_SOCIAL_TIKTOK_URL, icon: 'simple-icons:tiktok', label: 'Gritmode TikTok Channel' },
].filter((social) => social.href);

export default function MainLayout({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isAuthenticated } = useAuthStore();
  const { logout } = useAuth();
  const { getTotalItems, openDrawer } = useCartStore();

  const [activeMegaMenu, setActiveMegaMenu] = useState(null); // 'shop' | 'collections' | null
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [shouldRenderCartDrawer, setShouldRenderCartDrawer] = useState(false);

  const isHomePage = pathname === '/';
  const shouldLoadNavigationData = activeMegaMenu !== null || isMobileMenuOpen;
  const { categoryTree } = useCategories({ enabled: shouldLoadNavigationData });
  const { collections } = useCollections({ enabled: shouldLoadNavigationData });
  const { data: heroData } = useBanners({ enabled: isHomePage });

  const marqueeItems = useMemo(() => {
    const raw = heroData?.settings?.marquee_text?.trim();
    let baseList = [];
    if (raw) {
      baseList = raw
        .split(/[•|]/)
        .map((s) => s.trim())
        .filter(Boolean);
    }
    if (baseList.length === 0) {
      baseList = [
        '⚡ MIỄN PHÍ VẬN CHUYỂN TOÀN QUỐC CHO MỌI ĐƠN HÀNG',
        '🔥 BỘ SƯU TẬP SIGNATURE STREETWEAR DROP 2026',
        '🛡️ 100% PREMIUM HEAVYWEIGHT COTTON 280GSM',
        '🔄 ĐỔI TRẢ THOẢI MÁI TRONG VÒNG 7 NGÀY',
      ];
    }
    // Lặp để đảm bảo mỗi nửa track có ít nhất 4 mục, phủ kín màn hình rộng
    let expanded = [...baseList];
    while (expanded.length < 4) {
      expanded = [...expanded, ...baseList];
    }
    return expanded;
  }, [heroData?.settings?.marquee_text]);

  const [isHeaderHovered, setIsHeaderHovered] = useState(false);
  const [isScrolledPastHero, setIsScrolledPastHero] = useState(false);
  const [isHeaderVisible, setIsHeaderVisible] = useState(true);
  const [mobileMenuLevel, setMobileMenuLevel] = useState('main'); // 'main' | 'shop' | 'collections'
  const [mobileExpandedCategory, setMobileExpandedCategory] = useState(null);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const [isClientMounted, setIsClientMounted] = useState(false);
  const [cartAnimation, setCartAnimation] = useState(null);

  const handleOpenCart = () => {
    setShouldRenderCartDrawer(true);
    openDrawer();
  };

  useEffect(() => {
    setIsClientMounted(true);
  }, []);

  useEffect(() => {
    const handleCartItemAdded = (event) => {
      const cartTrigger = [...document.querySelectorAll('[data-cart-trigger="true"]')]
        .find((element) => {
          const rect = element.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0;
        });
      if (!cartTrigger) return;

      const targetRect = cartTrigger.getBoundingClientRect();
      const source = event.detail?.sourceRect || {
        left: window.innerWidth / 2 - 24,
        top: window.innerHeight / 2 - 24,
        width: 48,
        height: 48,
      };
      const sourceCenterX = source.left + source.width / 2;
      const sourceCenterY = source.top + source.height / 2;
      const targetCenterX = targetRect.left + targetRect.width / 2;
      const targetCenterY = targetRect.top + targetRect.height / 2;

      setCartAnimation({
        id: Date.now(),
        image: event.detail?.image || '',
        title: event.detail?.title || 'Sản phẩm',
        left: sourceCenterX - 22,
        top: sourceCenterY - 22,
        deltaX: targetCenterX - sourceCenterX,
        deltaY: targetCenterY - sourceCenterY,
      });
    };

    window.addEventListener('gritmode:cart-item-added', handleCartItemAdded);
    return () => window.removeEventListener('gritmode:cart-item-added', handleCartItemAdded);
  }, []);

  useEffect(() => {
    if (!cartAnimation) return undefined;
    const timer = window.setTimeout(() => setCartAnimation(null), 760);
    return () => window.clearTimeout(timer);
  }, [cartAnimation]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearchQuery(searchQuery.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  const isRealtimeSearching = debouncedSearchQuery.length >= 2;
  const {
    products: searchResults,
    isLoadingProducts: isSearchLoading,
    total: searchTotal,
  } = useProducts(
    { search: debouncedSearchQuery, limit: 6 },
    { enabled: Boolean(isSearchOpen && isRealtimeSearching) }
  );

  // Close search on ESC
  useEffect(() => {
    if (!isSearchOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsSearchOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSearchOpen]);

  // Extract dynamic categories from real category tree
  const dynamicCategories = useMemo(() => {
    if (!Array.isArray(categoryTree)) return [];
    const list = [];
    categoryTree.forEach((root) => {
      list.push({
        id: root.category_id || root.id,
        name: root.name_category || root.name,
        slug: root.slug_category || root.slug,
      });
      if (Array.isArray(root.children)) {
        root.children.forEach((child) => {
          list.push({
            id: child.category_id || child.id,
            name: child.name_category || child.name,
            slug: child.slug_category || child.slug,
          });
        });
      }
    });
    return list.slice(0, 8);
  }, [categoryTree]);

  const cartItemCount = isClientMounted ? getTotalItems() : 0;

  // Listen to scroll for:
  // 1. Detecting when scrolled past Hero (for Homepage)
  // 2. Detecting scroll direction for Sticky on Scroll Up (for Non-homepage)
  useEffect(() => {
    let lastScrollY = window.scrollY;
    let ticking = false;

    const updateScroll = () => {
      const currentScrollY = window.scrollY;

      const homeHero = isHomePage ? document.querySelector('[data-home-hero]') : null;
      const heroThreshold = homeHero
        ? currentScrollY + homeHero.getBoundingClientRect().bottom
        : (window.innerHeight || 700) * 0.75;
      setIsScrolledPastHero(currentScrollY >= heroThreshold);

      // Sticky on scroll up logic (for non-homepage)
      if (currentScrollY <= 80) {
        setIsHeaderVisible(true);
      } else if (currentScrollY > lastScrollY + 6) {
        // Scrolling down -> hide navbar on non-homepage
        setIsHeaderVisible(false);
      } else if (currentScrollY < lastScrollY - 6) {
        // Scrolling up -> show navbar
        setIsHeaderVisible(true);
      }

      lastScrollY = currentScrollY;
      ticking = false;
    };

    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(updateScroll);
        ticking = true;
      }
    };

    // Initial check
    updateScroll();

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll);
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
    };
  }, [isHomePage, pathname]);



  const collectionRoots = collections.filter((collection) => !collection.parent_collection_id);
  const collectionsMegaMenu = collectionRoots.map((parent) => ({
    id: parent.collection_id,
    title: parent.name_collection,
    path: `/products?collection=${parent.slug_collection || parent.slug}`,
    items: collections
      .filter((collection) => Number(collection.parent_collection_id) === Number(parent.collection_id))
      .map((collection) => ({
        id: collection.collection_id,
        label: collection.name_collection,
        path: `/products?collection=${collection.slug_collection || collection.slug}`,
      })),
  }));

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setIsSearchOpen(false);
      router.push(`/products?search=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  // State calculations:
  // 1. Is the header in "Hero Transparent" state? (Only on Homepage when BEFORE hero end)
  const isHeroState = isHomePage && !isScrolledPastHero;

  // 2. Is the header in "White background + Black text" state?
  // -> True on Non-homepage OR on Homepage when scrolled past hero!
  const isWhiteTheme = !isHeroState;

  // 3. When in hero state, is text solid white? (Hovered or mega menu open)
  const isTextSolidWhite = isHeroState && (isHeaderHovered || activeMegaMenu !== null);

  // 4. Non-homepage Sticky on Scroll Up: hide when scrolling down unless hovered/menu open
  const isHeaderHidden = !isHomePage && !isHeaderVisible && !isHeaderHovered && activeMegaMenu === null;

  const renderCategoryLinks = (nodes = [], level = 0) => nodes.map((node) => {
    const nodeId = node.category_id || node.id;
    const nodeName = node.name_category || node.name;
    const nodeSlug = node.slug_category || node.slug;
    const hasChildren = Array.isArray(node.children) && node.children.length > 0;

    return (
      <li key={nodeId}>
        <Link
          href={`/products?category=${nodeSlug}`}
          prefetch={false}
          onClick={() => setActiveMegaMenu(null)}
          style={{ paddingLeft: `${level * 12}px` }}
          className={`${isWhiteTheme ? 'hover:text-black dark:hover:text-white' : 'hover:text-white'} hover:translate-x-1 inline-block transition-all`}
        >
          {nodeName}
        </Link>
        {hasChildren && (
          <ul className="mt-2.5 space-y-2.5">
            {renderCategoryLinks(node.children, level + 1)}
          </ul>
        )}
      </li>
    );
  });

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-black text-black dark:text-white selection:bg-black selection:text-white dark:selection:bg-white dark:selection:text-black">

      {/* Top Announcement Marquee Ticker */}
      <div className="min-h-7 bg-black text-white dark:bg-neutral-950 border-b border-neutral-800 text-[10px] sm:min-h-8 sm:text-[11px] font-black uppercase tracking-widest py-1.5 sm:py-2 overflow-hidden select-none z-50">
        <div className="marquee-track flex items-center animate-marquee">
          {[0, 1].map((copyIndex) => (
            <div
              key={copyIndex}
              className="flex items-center gap-8 sm:gap-12 shrink-0 pr-8 sm:pr-12"
              aria-hidden={copyIndex === 1}
            >
              {marqueeItems.map((item, idx) => (
                <div key={idx} className="flex items-center gap-8 sm:gap-12 shrink-0">
                  <span className="whitespace-nowrap">{item}</span>
                  <span className="text-neutral-500">•</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Main Streetwear Header */}
      <header
        className={`sticky top-0 z-40 transition-all duration-300 ${isHeaderHidden ? '-translate-y-full' : 'translate-y-0'
          } ${isWhiteTheme
            ? 'bg-white/95 dark:bg-black/95 backdrop-blur-md border-b border-neutral-200 dark:border-neutral-800 shadow-sm'
            : isHeaderHovered || activeMegaMenu !== null
              ? 'bg-black/75 backdrop-blur-xl border-b border-white/10 shadow-2xl'
              : 'bg-transparent border-b border-transparent'
          }`}
        onMouseEnter={() => setIsHeaderHovered(true)}
        onMouseLeave={() => {
          setIsHeaderHovered(false);
          setActiveMegaMenu(null);
        }}
      >
        <div className="w-full px-4 md:px-6 lg:px-8 h-14 md:h-[72px] lg:h-20 flex items-center justify-between">

          {/* 1. Left Nav: SHOP | COLLECTIONS */}
          <div className="flex items-center gap-2 sm:gap-6 flex-1 justify-start min-w-0">
            <button
              onClick={() => setIsMobileMenuOpen(true)}
              className={`lg:hidden p-1.5 sm:p-2 rounded-lg transition-[color,background-color] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:focus-visible:ring-white ${isWhiteTheme
                ? 'text-black dark:text-white hover:bg-neutral-100 dark:hover:bg-neutral-900'
                : isTextSolidWhite ? 'text-white hover:bg-white/10' : 'text-white/60 hover:text-white hover:bg-white/10'
                }`}
              aria-label="Open mobile menu"
            >
              <Icon icon="solar:hamburger-menu-linear" className="text-2xl sm:text-2xl" />
            </button>

            <nav className="hidden lg:flex items-center gap-6 text-xs font-black tracking-widest uppercase select-none">
              {/* SHOP with Mega Dropdown */}
              <div
                className="relative py-7 cursor-pointer"
                onMouseEnter={() => setActiveMegaMenu('shop')}
              >
                <Link href="/products" prefetch={false}
                  className={`pb-1 transition-[color,opacity,border-color] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:focus-visible:ring-white rounded ${activeMegaMenu === 'shop'
                    ? isWhiteTheme ? 'border-b-2 border-black dark:border-white text-black dark:text-white' : 'border-b-2 border-white text-white'
                    : isWhiteTheme ? 'text-black dark:text-white hover:opacity-60' : isTextSolidWhite ? 'text-white hover:opacity-75' : 'text-white/60 hover:text-white hover:opacity-100'
                    }`}
                >
                  SHOP
                </Link>
              </div>

              {/* COLLECTIONS with Dropdown */}
              <div
                className="relative py-7 cursor-pointer"
                onMouseEnter={() => setActiveMegaMenu('collections')}
              >
                <Link href="/collections" prefetch={false}
                  className={`pb-1 transition-[color,opacity,border-color] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:focus-visible:ring-white rounded ${activeMegaMenu === 'collections'
                    ? isWhiteTheme ? 'border-b-2 border-black dark:border-white text-black dark:text-white' : 'border-b-2 border-white text-white'
                    : isWhiteTheme ? 'text-black dark:text-white hover:opacity-60' : isTextSolidWhite ? 'text-white hover:opacity-75' : 'text-white/60 hover:text-white hover:opacity-100'
                    }`}
                >
                  COLLECTIONS
                </Link>
              </div>
            </nav>
          </div>

          {/* 2. Center Brand Logo */}
          <div
            className="flex flex-col items-center justify-center text-center cursor-pointer select-none shrink-0 px-2"
            onClick={() => router.push('/')}
          >
            <span className={`font-display font-black text-[20px] md:text-[22px] lg:text-2xl tracking-tight uppercase leading-none transition-colors duration-150 ease-out ${isWhiteTheme
              ? 'text-black dark:text-white'
              : isTextSolidWhite ? 'text-white' : 'text-white/70'
              }`}>
              GRITMODE<span className="text-[10px] sm:text-xs align-super ml-0.5 font-sans font-black">®</span>
            </span>
            <span className={`text-[8px] sm:text-[9px] font-black tracking-widest uppercase mt-0.5 sm:mt-1 transition-[color,opacity] duration-150 ease-out ${isWhiteTheme
              ? 'text-neutral-400 dark:text-neutral-500'
              : isTextSolidWhite ? 'text-white/70' : 'text-white/40'
              }`}>
              madeinvietnam
            </span>
          </div>

          {/* 3. Right Nav */}
          <div className="flex items-center justify-end gap-3 sm:gap-5 flex-1 min-w-0">
            <nav className="hidden xl:flex items-center gap-6 text-xs font-black tracking-widest uppercase select-none">
              {[
                { label: 'CONTACT', to: ROUTES.CONTACT },
                { label: 'ABOUT US', to: ROUTES.ABOUT_US },
              ].map((link) => (
                <Link
                  key={link.label}
                  href={link.to}
                  className={`transition-[color,opacity] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:focus-visible:ring-white rounded ${isWhiteTheme
                    ? 'text-black dark:text-white hover:opacity-60'
                    : isTextSolidWhite ? 'text-white hover:opacity-75' : 'text-white/60 hover:text-white hover:opacity-100'
                    }`}
                >
                  {link.label}
                </Link>
              ))}
            </nav>

            {/* Capsule Action Pill */}
            <div className={`flex items-center rounded-full px-2.5 sm:px-3.5 py-1 sm:py-1.5 transition-[border-color,background-color] duration-150 ease-out ${isWhiteTheme
              ? 'border border-neutral-300 dark:border-neutral-700 bg-white/80 dark:bg-black/80 backdrop-blur-sm text-black dark:text-white shadow-sm'
              : isTextSolidWhite
                ? 'border border-white/40 bg-white/15 backdrop-blur-xl shadow-inner text-white'
                : 'border border-white/15 bg-black/20 backdrop-blur-sm text-white/60'
              }`}>
              {/* Search Icon */}
              <button
                onClick={() => setIsSearchOpen(true)}
                className={`p-1 transition-[color,opacity,transform] duration-150 ease-out cursor-pointer hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:focus-visible:ring-white rounded-full ${isWhiteTheme ? 'text-black dark:text-white hover:opacity-60' : isTextSolidWhite ? 'text-white hover:opacity-75' : 'text-white/60 hover:text-white hover:opacity-100'
                  }`}
                title="Tìm kiếm"
                aria-label="Search"
              >
                <Icon icon="solar:magnifer-linear" className="text-base sm:text-lg" />
              </button>

              <span className={`w-px h-3.5 mx-1.5 sm:mx-2 transition-colors duration-150 ease-out ${isWhiteTheme ? 'bg-neutral-300 dark:bg-neutral-700' : 'bg-white/20'
                }`} />

              {/* User Profile / Login Direct Link */}
              <Link href={isAuthenticated ? (user?.role === 'admin' ? ROUTES.ADMIN_DASHBOARD : ROUTES.PROFILE) : ROUTES.LOGIN}
                className={`p-1 transition-[color,opacity,transform] duration-150 ease-out cursor-pointer flex items-center hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:focus-visible:ring-white rounded-full ${isWhiteTheme ? 'text-black dark:text-white hover:opacity-60' : isTextSolidWhite ? 'text-white hover:opacity-75' : 'text-white/60 hover:text-white hover:opacity-100'
                  }`}
                title={isAuthenticated ? user?.fullName || user?.email || 'Tài khoản' : 'Đăng nhập'}
                aria-label="Account"
              >
                <Icon icon="solar:user-linear" className="text-base sm:text-lg" />
              </Link>

              <span className={`w-px h-3.5 mx-1.5 sm:mx-2 transition-colors duration-150 ease-out ${isWhiteTheme ? 'bg-neutral-300 dark:bg-neutral-700' : 'bg-white/20'
                }`} />

              {/* Shopping Bag with live count badge */}
              <button
                onClick={handleOpenCart}
                className={`relative p-1 transition-[color,opacity,transform] duration-150 ease-out flex items-center gap-1 sm:gap-1.5 cursor-pointer hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:focus-visible:ring-white rounded-full ${isWhiteTheme ? 'text-black dark:text-white hover:opacity-60' : isTextSolidWhite ? 'text-white hover:opacity-75' : 'text-white/60 hover:text-white hover:opacity-100'
                  }`}
                title="Giỏ hàng"
                aria-label="Cart"
                data-cart-trigger="true"
              >
                <Icon icon="solar:bag-3-bold" className="text-base sm:text-lg" />
                <span className="text-[11px] sm:text-xs font-black min-w-[12px] sm:min-w-[14px] text-center">
                  {cartItemCount}
                </span>
              </button>
            </div>

          </div>

        </div>

        {/* --- MEGA MENU: SHOP --- */}
        {activeMegaMenu === 'shop' && (
          <div
            className={`hidden lg:block absolute inset-x-0 top-full backdrop-blur-2xl border-b shadow-2xl animate-fade-in ${isWhiteTheme
              ? 'bg-white/95 dark:bg-black/95 text-black dark:text-white border-neutral-200 dark:border-neutral-800'
              : 'bg-black/85 text-white border-white/10'
              }`}
            onMouseEnter={() => setActiveMegaMenu('shop')}
            onMouseLeave={() => setActiveMegaMenu(null)}
          >
            <div className="max-w-7xl mx-auto px-8 py-10">
              {categoryTree && categoryTree.length > 0 ? (
                <div
                  className="grid gap-8"
                  style={{ gridTemplateColumns: `repeat(${Math.min(Math.max(categoryTree.length, 1), 5)}, minmax(0, 1fr))` }}
                >
                  {categoryTree.map((cat) => (
                    <div key={cat.category_id} className="space-y-4">
                      <h3 className={`font-display font-black text-sm uppercase tracking-wider pb-2 border-b ${isWhiteTheme ? 'text-black dark:text-white border-neutral-200 dark:border-neutral-800' : 'text-white border-white/10'
                        }`}>
                        <Link href={`/products?category=${cat.slug_category || cat.slug}`} prefetch={false}
                          onClick={() => setActiveMegaMenu(null)}
                          className="hover:opacity-75 transition-opacity"
                        >
                          {cat.name_category}
                        </Link>
                      </h3>
                      {cat.children && cat.children.length > 0 && (
                        <ul className={`space-y-2.5 text-xs font-medium ${isWhiteTheme ? 'text-neutral-600 dark:text-neutral-300' : 'text-white/75'
                          }`}>
                          {renderCategoryLinks(cat.children)}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-6 text-neutral-400 text-xs font-normal">
                  Chưa có danh mục nào.
                </div>
              )}
            </div>
          </div>
        )}

        {/* --- MEGA MENU: COLLECTIONS --- */}
        {activeMegaMenu === 'collections' && (
          <div
            className={`hidden lg:block absolute inset-x-0 top-full backdrop-blur-2xl border-b shadow-2xl animate-fade-in ${isWhiteTheme
              ? 'bg-white/95 dark:bg-black/95 text-black dark:text-white border-neutral-200 dark:border-neutral-800'
              : 'bg-black/85 text-white border-white/10'
              }`}
            onMouseEnter={() => setActiveMegaMenu('collections')}
            onMouseLeave={() => setActiveMegaMenu(null)}
          >
            <div className="max-w-7xl mx-auto px-8 py-10">
              <div
                className="grid gap-8"
                style={{ gridTemplateColumns: `repeat(${Math.min(Math.max(collectionsMegaMenu.length, 1), 5)}, minmax(0, 1fr))` }}
              >

                {collectionsMegaMenu.map((group) => (
                  <div key={group.id} className="space-y-4">
                    <h3 className={`font-display font-black text-sm uppercase tracking-wider pb-2 border-b ${isWhiteTheme
                      ? 'text-black dark:text-white border-neutral-200 dark:border-neutral-800'
                      : 'text-white border-white/10'
                      }`}>
                      <Link
                        href={group.path}
                        onClick={() => setActiveMegaMenu(null)}
                        className="hover:opacity-75 transition-opacity"
                      >
                        {group.title}
                      </Link>
                    </h3>
                    {group.items.length > 0 && (
                      <ul className={`space-y-2.5 text-xs font-medium ${isWhiteTheme ? 'text-neutral-600 dark:text-neutral-300' : 'text-white/75'
                        }`}>
                        {group.items.map((item) => (
                          <li key={item.id}>
                            <Link href={item.path}
                              onClick={() => setActiveMegaMenu(null)}
                              className={`${isWhiteTheme ? 'hover:text-black dark:hover:text-white' : 'hover:text-white'} hover:translate-x-1 inline-block transition-all`}
                            >
                              {item.label}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
                {collectionsMegaMenu.length === 0 && (
                  <p className="col-span-full text-xs text-neutral-400">Chưa có bộ sưu tập nào.</p>
                )}

              </div>
            </div>
          </div>
        )}

      </header>

      {/* Full-Screen Search Modal Overlay */}
      {isSearchOpen && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-2xl flex flex-col justify-start pt-16 sm:pt-20 px-4 sm:px-6 animate-fade-in overflow-y-auto">
          <div className="max-w-3xl w-full mx-auto space-y-6 pb-16">
            <div className="flex items-center justify-between">
              <span className="font-display font-black text-xl uppercase tracking-wider text-white">
                TÌM KIẾM SẢN PHẨM
              </span>
              <button
                onClick={() => {
                  setIsSearchOpen(false);
                  setSearchQuery('');
                  setDebouncedSearchQuery('');
                }}
                className="p-2 text-white/70 hover:text-white text-2xl transition-colors cursor-pointer"
                aria-label="Đóng tìm kiếm"
              >
                <Icon icon="solar:close-circle-linear" />
              </button>
            </div>

            <form onSubmit={handleSearchSubmit} className="relative">
              <input
                type="text"
                autoFocus
                placeholder="Nhập tên sản phẩm, bộ sưu tập..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-transparent border-b-2 border-white/60 focus:border-white py-4 pl-4 pr-24 text-lg sm:text-2xl font-bold text-white placeholder:text-white/40 focus:outline-none transition-colors"
              />
              <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-2">
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setDebouncedSearchQuery('');
                    }}
                    className="p-1 text-white/60 hover:text-white text-lg transition-colors cursor-pointer"
                    aria-label="Xóa từ khóa"
                  >
                    <Icon icon="solar:close-circle-bold" />
                  </button>
                )}
                <button
                  type="submit"
                  className="p-1.5 rounded-full bg-white text-black hover:bg-neutral-200 transition-colors cursor-pointer"
                  aria-label="Tìm kiếm"
                >
                  <Icon icon="solar:arrow-right-linear" className="text-xl" />
                </button>
              </div>
            </form>

            {/* If user is typing: Realtime Search Results */}
            {isRealtimeSearching ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <p className="text-xs font-bold uppercase tracking-widest text-white/60">
                    {isSearchLoading ? 'Đang tìm kiếm...' : `Kết quả tìm kiếm (${searchTotal || searchResults.length})`}
                  </p>
                  {searchResults.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsSearchOpen(false);
                        router.push(`/products?search=${encodeURIComponent(debouncedSearchQuery)}`);
                      }}
                      className="text-xs font-bold text-white/80 hover:text-white uppercase tracking-wider underline cursor-pointer"
                    >
                      Xem tất cả ({searchTotal || searchResults.length})
                    </button>
                  )}
                </div>

                {isSearchLoading ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[1, 2, 3, 4].map((i) => (
                      <div key={i} className="flex items-center gap-3 p-3 rounded-2xl bg-white/5 border border-white/10 animate-pulse">
                        <div className="w-16 h-20 bg-white/10 rounded-xl shrink-0" />
                        <div className="space-y-2 flex-1">
                          <div className="h-4 bg-white/10 rounded w-3/4" />
                          <div className="h-3 bg-white/10 rounded w-1/2" />
                          <div className="h-3 bg-white/10 rounded w-1/3" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : searchResults.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {searchResults.map((product) => {
                      const productId = product.product_id || product.id;
                      const imageUrl = product.thumbnail || product.images?.[0]?.url_product_image;
                      const productName = product.name_product || product.name;
                      const priceVal = product.price || product.min_price || product.regular_price || 0;

                      return (
                        <div
                          key={productId}
                          onClick={() => {
                            setIsSearchOpen(false);
                            router.push(`/products/${productId}`);
                          }}
                          className="flex items-center gap-3.5 p-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/30 transition-all cursor-pointer group"
                        >
                          <div className="w-16 h-20 rounded-xl overflow-hidden bg-neutral-900 border border-white/10 shrink-0 relative flex items-center justify-center">
                            {imageUrl ? (
                              <img
                                src={getProductImagePresetUrl(imageUrl, 'thumbnail')}
                                alt={productName}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                            ) : (
                              <Icon icon="solar:t-shirt-bold" className="text-white/40 text-2xl" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            {product.name_category && (
                              <span className="text-[10px] font-black uppercase tracking-wider text-white/50 block truncate">
                                {product.name_category}
                              </span>
                            )}
                            <h4 className="font-bold text-sm text-white line-clamp-2 group-hover:underline">
                              {productName}
                            </h4>
                            <p className="text-xs font-black text-white/90 mt-1 tabular-nums">
                              {formatPriceVND(priceVal)}
                            </p>
                          </div>
                          <Icon icon="solar:arrow-right-linear" className="text-white/40 group-hover:text-white text-lg transition-colors shrink-0 mr-1" />
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-12 space-y-3 bg-white/5 rounded-3xl border border-white/10">
                    <Icon icon="solar:magnifer-linear" className="text-3xl text-white/40 mx-auto" />
                    <p className="text-sm font-bold text-white">
                      Không tìm thấy sản phẩm phù hợp với từ khóa &ldquo;{debouncedSearchQuery}&rdquo;
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setIsSearchOpen(false);
                        router.push('/products');
                      }}
                      className="inline-block text-xs font-black uppercase tracking-wider px-4 py-2 rounded-full bg-white text-black hover:bg-neutral-200 transition-colors cursor-pointer"
                    >
                      Xem toàn bộ bộ sưu tập
                    </button>
                  </div>
                )}
              </div>
            ) : (
              /* When not searching: Dynamic Category Suggestions */
              <div className="space-y-3">
                <p className="text-xs font-bold uppercase tracking-widest text-white/50">Danh mục nổi bật:</p>
                <div className="flex flex-wrap gap-2">
                  {dynamicCategories.map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => {
                        setIsSearchOpen(false);
                        router.push(`/products?category=${encodeURIComponent(cat.slug || cat.id)}`);
                      }}
                      className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-white/10 text-white hover:bg-white hover:text-black transition-colors cursor-pointer"
                    >
                      {cat.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Slide-out Mobile Navigation Drawer (Light Theme Drill-down Navigation) */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => {
              setIsMobileMenuOpen(false);
              setMobileMenuLevel('main');
            }}
          />

          <div className="fixed inset-y-0 left-0 max-w-sm w-full bg-white text-black shadow-2xl flex flex-col justify-between animate-in slide-in-from-left duration-300">
            {/* 1. Header Bar */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-200">
              <button
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  setMobileMenuLevel('main');
                }}
                className="p-1 text-2xl text-neutral-800 hover:text-black cursor-pointer"
                aria-label="Đóng menu"
              >
                <Icon icon="solar:close-linear" />
              </button>

              <div className="flex flex-col items-center">
                <span className="font-display font-black text-lg tracking-tight text-black uppercase leading-none">
                  GRITMODE®
                </span>
                <span className="text-[8px] font-black tracking-widest uppercase text-neutral-500">madeinvietnam</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    setIsSearchOpen(true);
                  }}
                  className="p-1.5 text-neutral-800 hover:text-black cursor-pointer text-lg"
                  aria-label="Tìm kiếm"
                >
                  <Icon icon="solar:magnifer-linear" />
                </button>
                <button
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    router.push(isAuthenticated ? ROUTES.PROFILE : ROUTES.LOGIN);
                  }}
                  className="p-1.5 text-neutral-800 hover:text-black cursor-pointer text-lg"
                  aria-label="Tài khoản"
                >
                  <Icon icon="solar:user-linear" />
                </button>
                <button
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    handleOpenCart();
                  }}
                  className="relative p-1.5 text-neutral-800 hover:text-black cursor-pointer text-lg"
                  aria-label="Giỏ hàng"
                  data-cart-trigger="true"
                >
                  <Icon icon="solar:bag-linear" />
                  {cartItemCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-black text-white text-[9px] font-black flex items-center justify-center">
                      {cartItemCount}
                    </span>
                  )}
                </button>
              </div>
            </div>

            {/* 2. Menu Content Area */}
            <div className="flex-1 overflow-y-auto px-6 py-6 space-y-4">
              {/* LEVEL 1: Main Menu */}
              {mobileMenuLevel === 'main' && (
                <nav className="space-y-4 text-sm font-bold uppercase tracking-wider text-neutral-900">
                  <button
                    onClick={() => setMobileMenuLevel('shop')}
                    className="w-full flex items-center justify-between py-2 text-left hover:text-neutral-600 transition-colors cursor-pointer"
                  >
                    <span>SHOP</span>
                    <Icon icon="solar:alt-arrow-right-linear" className="text-base text-neutral-800" />
                  </button>

                  <button
                    onClick={() => setMobileMenuLevel('collections')}
                    className="w-full flex items-center justify-between py-2 text-left hover:text-neutral-600 transition-colors cursor-pointer"
                  >
                    <span>COLLECTIONS</span>
                    <Icon icon="solar:alt-arrow-right-linear" className="text-base text-neutral-800" />
                  </button>

                  <Link href={ROUTES.CONTACT}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="block py-2 hover:text-neutral-600 transition-colors"
                  >
                    CONTACT
                  </Link>

                  <Link href={ROUTES.ABOUT_US}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="block py-2 hover:text-neutral-600 transition-colors"
                  >
                    ABOUT US
                  </Link>
                </nav>
              )}

              {/* LEVEL 2: Shop Submenu */}
              {mobileMenuLevel === 'shop' && (
                <div className="space-y-4 animate-in slide-in-from-right duration-200">
                  {/* Back Bar */}
                  <div className="flex items-center gap-3 pb-3 border-b border-neutral-100">
                    <button
                      onClick={() => setMobileMenuLevel('main')}
                      className="w-7 h-7 rounded-full bg-neutral-900 text-white flex items-center justify-center cursor-pointer active:scale-90 transition-transform"
                      aria-label="Quay lại"
                    >
                      <Icon icon="solar:arrow-left-linear" className="text-sm" />
                    </button>
                    <span className="text-xs text-neutral-400 font-normal">
                      Menu/<span className="text-black font-semibold">Shop</span>
                    </span>
                  </div>

                  {/* Categories Tree */}
                  <div className="space-y-3">
                    {categoryTree && categoryTree.length > 0 ? (
                      categoryTree.map((cat) => {
                        const hasChildren = cat.children && cat.children.length > 0;
                        const isExpanded = mobileExpandedCategory === cat.category_id;

                        return (
                          <div key={cat.category_id} className="border-b border-neutral-100 pb-2">
                            <div className="flex items-center justify-between">
                              <Link href={`/products?category=${cat.slug_category || cat.slug}`} prefetch={false}
                                onClick={() => setIsMobileMenuOpen(false)}
                                className="text-sm font-bold uppercase tracking-wider text-black hover:text-neutral-600 py-1"
                              >
                                {cat.name_category}
                              </Link>
                              {hasChildren && (
                                <button
                                  onClick={() => setMobileExpandedCategory(isExpanded ? null : cat.category_id)}
                                  className="p-1.5 text-neutral-700 hover:text-black cursor-pointer"
                                >
                                  <Icon
                                    icon={isExpanded ? "solar:alt-arrow-up-linear" : "solar:alt-arrow-right-linear"}
                                    className="text-base"
                                  />
                                </button>
                              )}
                            </div>

                            {/* Subcategories list */}
                            {hasChildren && isExpanded && (
                              <div className="pl-3 pt-2 pb-1 space-y-2 text-neutral-600 text-xs font-normal">
                                {cat.children.map((sub) => (
                                  <Link
                                    key={sub.category_id}
                                    href={`/products?category=${sub.slug_category || sub.slug}`}
                                    prefetch={false}
                                    onClick={() => setIsMobileMenuOpen(false)}
                                    className="block py-1 hover:text-black"
                                  >
                                    {sub.name_category}
                                  </Link>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })
                    ) : (
                      <div className="py-6 text-center text-neutral-400 text-xs font-normal">
                        Chưa có danh mục nào
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* LEVEL 2: Collections Submenu */}
              {mobileMenuLevel === 'collections' && (
                <div className="space-y-4 animate-in slide-in-from-right duration-200">
                  {/* Back Bar */}
                  <div className="flex items-center gap-3 pb-3 border-b border-neutral-100">
                    <button
                      onClick={() => setMobileMenuLevel('main')}
                      className="w-7 h-7 rounded-full bg-neutral-900 text-white flex items-center justify-center cursor-pointer active:scale-90 transition-transform"
                      aria-label="Quay lại"
                    >
                      <Icon icon="solar:arrow-left-linear" className="text-sm" />
                    </button>
                    <span className="text-xs text-neutral-400 font-normal">
                      Menu/<span className="text-black font-semibold">Collections</span>
                    </span>
                  </div>

                  {/* Collections List */}
                  <div className="space-y-2 text-sm font-bold uppercase tracking-wider">
                    <Link href="/collections" prefetch={false}
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="block py-2 text-black hover:text-neutral-600 border-b border-neutral-100"
                    >
                      TẤT CẢ BỘ SƯU TẬP
                    </Link>
                    {collections && collections.length > 0 ? (
                      collections.map((col) => (
                        <Link
                          key={col.collection_id}
                          href={`/products?collection=${col.slug_collection || col.slug}`}
                          prefetch={false}
                          onClick={() => setIsMobileMenuOpen(false)}
                          className="block py-2 text-neutral-700 hover:text-black border-b border-neutral-100 font-normal text-xs"
                        >
                          {col.name_collection}
                        </Link>
                      ))
                    ) : (
                      <p className="text-xs text-neutral-400 py-2 font-normal">Đang cập nhật...</p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* 3. Footer Auth Bar */}
            <div className="p-6 border-t border-neutral-200 bg-neutral-50 space-y-3">
              {isAuthenticated ? (
                <div className="space-y-2">
                  <p className="text-xs font-normal text-neutral-600">{user?.email}</p>
                  <PrimaryButton
                    variant="outline"
                    size="sm"
                    className="w-full text-black border-neutral-300 hover:bg-neutral-200 text-xs font-[550]"
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      setMobileMenuLevel('main');
                      router.push(ROUTES.PROFILE);
                    }}
                  >
                    Tài khoản của tôi
                  </PrimaryButton>
                  <button
                    onClick={() => {
                      logout();
                      setIsMobileMenuOpen(false);
                      setMobileMenuLevel('main');
                    }}
                    className="w-full text-center text-xs font-normal text-neutral-500 hover:text-rose-600 cursor-pointer pt-1"
                  >
                    Đăng xuất
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      setMobileMenuLevel('main');
                      router.push(ROUTES.LOGIN);
                    }}
                    className="py-2.5 rounded-xl border border-neutral-300 text-black text-xs font-[550] uppercase tracking-wider hover:bg-neutral-100 transition-colors"
                  >
                    Đăng nhập
                  </button>
                  <button
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      setMobileMenuLevel('main');
                      router.push(ROUTES.LOGIN);
                    }}
                    className="py-2.5 rounded-xl bg-black text-white text-xs font-[550] uppercase tracking-wider hover:opacity-85 transition-opacity"
                  >
                    Đăng ký
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Page Content */}
      <main className="flex-1">
        {children}
      </main>

      {cartAnimation && (
        <div
          className="pointer-events-none fixed z-[80] size-11"
          style={{
            left: cartAnimation.left,
            top: cartAnimation.top,
            '--cart-fly-x': `${cartAnimation.deltaX}px`,
            '--cart-fly-y': `${cartAnimation.deltaY}px`,
          }}
          aria-hidden="true"
        >
          <div className="cart-item-fly size-11 overflow-hidden rounded-xl border border-neutral-200 bg-white p-1 shadow-[0_6px_18px_rgba(0,0,0,0.16)]">
            {cartAnimation.image ? (
              <img src={getProductImagePresetUrl(cartAnimation.image, 'thumbnail')} alt="" className="size-full rounded-lg object-cover" />
            ) : (
              <Icon icon="solar:bag-3-bold" className="grid size-full place-items-center text-xl text-black" />
            )}
          </div>
        </div>
      )}

      {/* Slide-out Cart Drawer */}
      {shouldRenderCartDrawer && <CartDrawer />}

      <StickyChatButton />

      {/* DirtyCoins Style Streetwear Footer */}
      <footer className="border-t border-neutral-200 dark:border-neutral-800 bg-white dark:bg-black text-neutral-600 dark:text-neutral-400">

        {/* Top Newsletter & Culture Section */}
        <div className="border-b border-neutral-800 bg-[#080808] py-8 text-white">
          <div className="mx-auto flex w-full max-w-[1120px] flex-col items-center gap-3 px-4 text-center md:px-6">
            <div>
              <span className="block text-[22px] font-black uppercase tracking-wide text-white md:text-[28px]">
                GRITMODE® SQUAD
              </span>
              <h3 className="mt-0.5 font-sans text-[10px] font-[550] uppercase tracking-widest text-white/75 sm:text-xs">GIA NHẬP CỘNG ĐỒNG STREETWEAR</h3>
              <p className="mt-1 text-[10px] font-[550] uppercase tracking-widest text-white/65 sm:text-xs">
                Nhận thông báo sớm nhất về các đợt phát hành Drop giới hạn và ưu đãi đặc quyền.
              </p>

            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const emailInput = e.target.elements.newsletter_email?.value?.trim();
                if (emailInput) {
                  import('../../shared/utils/toast').then(({ toast }) => {
                    toast.success('Cảm ơn bạn đã đăng ký nhận tin từ Gritmode!');
                  });
                  e.target.reset();
                }
              }}
              className="flex w-full gap-2"
            >
              <input
                name="newsletter_email"
                type="email"
                autoComplete="email"
                placeholder="Nhập địa chỉ email của bạn..."
                required
                className="h-11 min-w-0 flex-1 border border-white/80 bg-transparent px-4 text-xs font-[550] text-white placeholder:text-white/60 placeholder:font-normal focus:outline-none focus:border-white transition-all"
              />
              <button
                type="submit"
                className="flex h-11 w-24 shrink-0 items-center justify-center bg-white text-xs font-[550] uppercase tracking-wider text-black hover:bg-neutral-200 transition-colors cursor-pointer md:w-36"
              >
                ĐĂNG KÝ
              </button>
            </form>
          </div>
        </div>

        {/* Footer Navigation Columns (5 Columns) */}
        <div className="mx-auto w-full max-w-[1920px] px-4 pt-8 pb-6 md:px-6 lg:px-8">
          <div className="grid grid-cols-2 gap-6 md:grid-cols-3 lg:grid-cols-5 lg:gap-8">

            {/* Column 1: Brand & Manifesto */}
            <div className="space-y-4">
              <div className="flex flex-col">
              <span className="font-sans font-[550] text-lg tracking-tight text-black dark:text-white uppercase leading-none md:text-2xl">
                  GRITMODE<span className="text-xs align-super ml-0.5 font-sans font-[550]">®</span>
                </span>
                <span className="text-[9px] font-[550] tracking-widest uppercase text-neutral-400 mt-1">madeinvietnam</span>
              </div>
              <p className="text-xs text-neutral-500 leading-relaxed">
                Thương hiệu thời trang đường phố Việt Nam đại diện cho tinh thần và tiếng nói của thế hệ trẻ — nơi phong cách sống tự do, tư duy sáng tạo và cá tính độc bản được định hình từ những giá trị nghệ thuật cốt lõi.
              </p>
              <div className="flex items-center gap-2 pt-2 text-lg text-black dark:text-white md:gap-3 md:text-xl">
                {SOCIAL_LINKS.map((social) => (
                  <a
                    key={social.href}
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={social.label}
                    className="hover:opacity-60 transition-opacity"
                  >
                    <Icon icon={social.icon} />
                  </a>
                ))}
              </div>
            </div>

              {/* Column 2: Hệ thống Store */}
              <div>
                <h4 className="mb-4 text-xs font-[550] uppercase tracking-widest text-black dark:text-white lg:text-sm">
                  HỆ THỐNG CỬA HÀNG
                </h4>
                <div className="space-y-3 text-xs text-neutral-500">
                  <div className="space-y-1.5 border-b border-neutral-200 dark:border-neutral-800 pb-3">
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-black dark:text-white font-[550]">
                        Gritmode Online Store
                      </strong>
                      <span className="shrink-0 rounded-full bg-black px-2 py-0.5 text-[9px] font-[550] uppercase tracking-wider text-white dark:bg-white dark:text-black">
                        TP. HCM
                      </span>
                    </div>
                    <span className="text-[11px] leading-relaxed block">
                      Mua sắm trực tuyến toàn quốc.
                    </span>
                    <span className="text-[10px] text-neutral-400 block">
                      09:30 – 22:00 (Hàng ngày)
                    </span>
                  </div>
                  <a
                    href="tel:0326747206"
                    className="block font-[550] text-black dark:text-white hover:underline"
                  >
                    Hotline: 0326 747 206
                  </a>
                </div>
              </div>

            {/* Column 3: Hỗ trợ mua hàng */}
            <div>
              <h4 className="mb-4 text-xs font-[550] uppercase tracking-widest text-black dark:text-white lg:text-sm">
                HỖ TRỢ MUA HÀNG
              </h4>
              <ul className="space-y-2.5 text-xs text-neutral-500">
                <li>
                  <Link href="/size-guide" prefetch={false} className="hover:text-black dark:hover:text-white transition-colors">
                    Bảng quy đổi kích cỡ
                  </Link>
                </li>
                <li>
                  <Link href="/how-to-order" prefetch={false} className="hover:text-black dark:hover:text-white transition-colors">
                    Hướng dẫn mua hàng & thanh toán
                  </Link>
                </li>
                <li>
                  <Link href="/orders/lookup" prefetch={false} className="hover:text-black dark:hover:text-white transition-colors">
                    Tra cứu & theo dõi đơn hàng
                  </Link>
                </li>
                <li>
                  <Link href="/contact" prefetch={false} className="hover:text-black dark:hover:text-white transition-colors">
                    Liên hệ hỗ trợ khách hàng
                  </Link>
                </li>
              </ul>
            </div>

            {/* Column 4: Chính sách khách hàng */}
            <div>
              <h4 className="mb-4 text-xs font-[550] uppercase tracking-widest text-black dark:text-white lg:text-sm">
                CHÍNH SÁCH KHÁCH HÀNG
              </h4>
              <ul className="space-y-2.5 text-xs text-neutral-500">
                <li>
                  <Link href="/policies/return" prefetch={false} className="hover:text-black dark:hover:text-white transition-colors">
                    Chính sách đổi trả & hoàn tiền (7 ngày)
                  </Link>
                </li>
                <li>
                  <Link href="/policies/shipping" prefetch={false} className="hover:text-black dark:hover:text-white transition-colors">
                    Chính sách vận chuyển (Freeship 0đ)
                  </Link>
                </li>
                <li>
                  <Link href="/policies/warranty" prefetch={false} className="hover:text-black dark:hover:text-white transition-colors">
                    Chính sách bảo hành sản phẩm (30 ngày)
                  </Link>
                </li>
                <li>
                  <Link href="/policies/payment" prefetch={false} className="hover:text-black dark:hover:text-white transition-colors">
                    Quy định & hình thức thanh toán
                  </Link>
                </li>
                <li>
                  <Link href="/policies/privacy" prefetch={false} className="hover:text-black dark:hover:text-white transition-colors">
                    Chính sách bảo mật thông tin
                  </Link>
                </li>
                <li>
                  <Link href="/policies/terms" prefetch={false} className="hover:text-black dark:hover:text-white transition-colors">
                    Điều khoản dịch vụ & sử dụng
                  </Link>
                </li>
              </ul>
            </div>

            {/* Column 5: Phương thức thanh toán (Verified Only) */}
            <div>
              <h4 className="mb-4 text-xs font-[550] uppercase tracking-widest text-black dark:text-white lg:text-sm">
                PHƯƠNG THỨC THANH TOÁN
              </h4>
              <p className="text-xs text-neutral-500 leading-relaxed mb-3">
                Thanh toán an toàn, bảo mật và tiện lợi qua 2 hình thức thanh toán:
              </p>

              <div className="space-y-1">
                {/* VIETQR Badge */}
                <div className="min-h-[64px] py-2 bg-white dark:bg-black border-b border-neutral-200 dark:border-neutral-800 flex items-center">
                  <div className="min-w-0 flex-1">
                    <h5 className="font-[550] text-[13px] uppercase leading-tight text-black dark:text-white">VIETQR</h5>
                    <p className="text-[11px] leading-4 text-neutral-500 dark:text-neutral-400">Chuẩn NAPAS247 tự động 24/7</p>
                  </div>
                </div>

                {/* COD Badge */}
                <div className="min-h-[64px] py-2 bg-white dark:bg-black flex items-center">
                  <div className="min-w-0 flex-1">
                    <h5 className="font-[550] text-[13px] uppercase leading-tight text-black dark:text-white">Tiền mặt (COD)</h5>
                    <p className="text-[11px] leading-4 text-neutral-500 dark:text-neutral-400">Kiểm tra hàng khi nhận</p>
                  </div>
                </div>
              </div>
            </div>

          </div>

          {/* Bottom Copyright & Culture Bar */}
          <div className="mt-12 pt-8 border-t border-neutral-200 dark:border-neutral-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] font-[550] text-neutral-400 uppercase tracking-wider">
            <p>© {new Date().getFullYear()} GRITMODE STREETWEAR CO., LTD. ALL RIGHTS RESERVED.</p>
            <p>DESIGNED FOR VIETNAMESE STREET CULTURE</p>
          </div>
        </div>

      </footer>

    </div>
  );
}
