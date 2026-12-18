import { Skeleton } from '@/components/ui/skeleton';

export default function LandingPageSkeleton() {
  return (
    <main aria-busy="true" aria-label="Đang tải cửa hàng" className="space-y-16 sm:space-y-24 pb-24 -mt-20">
      <Skeleton className="min-h-[75vh] sm:min-h-[92vh] rounded-none" />
      <section className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex items-end justify-between gap-6 border-b border-neutral-200 dark:border-neutral-800 pb-4">
          <Skeleton className="h-9 w-56" />
          <div className="hidden sm:flex gap-5">
            <Skeleton className="h-5 w-14" />
            <Skeleton className="h-5 w-14" />
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-6">
          {Array.from({ length: 10 }, (_, index) => (
            <div key={index} className="space-y-3">
              <Skeleton className="aspect-[4/5] w-full" />
              <div className="min-h-[5rem] space-y-2 px-1 pt-1">
                <Skeleton className="h-3 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
