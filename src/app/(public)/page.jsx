import { Suspense } from 'react';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { getQueryClient } from '@/shared/services/queryClient';
import { getCategoriesApi } from '@/features/categories/apis/category.api';
import { buildCategoryTree } from '@/features/categories/utils/category.utils';
import { STOREFRONT_BANNERS_KEY, getActiveBannersApi } from '@/features/landing/hooks/useBanners';
import LandingPageSkeleton from '@/features/landing/components/LandingPageSkeleton';
import LandingPage from '@/features/landing/pages/LandingPage';
import { getPublicHomepageSectionsApi } from '@/features/admin/apis/homepageSectionsApi';
import { PUBLIC_HOMEPAGE_SECTIONS_KEY } from '@/features/admin/hooks/useHomepageSections';
import { requireApiArray } from '@/shared/services/responseContract';

// Keep banner and category data request-rendered; the product list loads through
// one browser query, while backend Redis handles catalog reuse.
export const dynamic = 'force-dynamic';

export const metadata = {  description:
    'Gritmode® — Thương hiệu thời trang thể thao & phong cách đường phố cao cấp lấy cảm hứng từ DirtyCoins và văn hóa Hip-Hop đương đại.',
  openGraph: {    description: 'Thương hiệu thời trang thể thao & phong cách đường phố cao cấp.',
    type: 'website',
  },
};

async function HomePageContent() {
  const queryClient = getQueryClient();

  // Prefetch Banners & Hero settings for instant zero-delay presentation
  const bannersPrefetch = queryClient.prefetchQuery({
    queryKey: STOREFRONT_BANNERS_KEY,
    queryFn: getActiveBannersApi,
  });

  // Prefetch Categories for MegaMenu and filter tabs
  const categoriesPrefetch = queryClient.prefetchQuery({
    queryKey: ['categories-public-tree'],
    queryFn: async () => {
      const res = await getCategoriesApi();
      return buildCategoryTree(requireApiArray(res, 'Danh mục trang chủ'));
    },
  });

  const homepageSectionsPrefetch = queryClient.prefetchQuery({
    queryKey: PUBLIC_HOMEPAGE_SECTIONS_KEY,
    queryFn: getPublicHomepageSectionsApi,
  });

  await Promise.all([bannersPrefetch, categoriesPrefetch, homepageSectionsPrefetch]);

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <LandingPage />
    </HydrationBoundary>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<LandingPageSkeleton />}>
      <HomePageContent />
    </Suspense>
  );
}
