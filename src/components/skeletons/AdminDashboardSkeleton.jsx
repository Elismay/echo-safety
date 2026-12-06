import { SkeletonBlock, SkeletonGroup } from '../common/Skeleton';

// Mirrors the real dashboard layout (same grids, radii and heights) so the
// page does not jump when the data arrives. No backdrop-blur: it is cheap.
const CARD = 'rounded-[22px] border border-rain-mist/20 bg-[#163047]/82 p-5';
const BAR_HEIGHTS = ['45%', '78%', '60%', '92%', '35%', '70%'];

const SectionHeading = () => (
  <div className="mb-4 space-y-2">
    <SkeletonBlock className="h-5 w-48" />
    <SkeletonBlock className="h-3 w-64 max-w-full" />
  </div>
);

const StatCardSkeleton = () => (
  <div className="min-h-[150px] rounded-[20px] border border-rain-mist/20 bg-[#1B334A]/80 p-5">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0 flex-1">
        <SkeletonBlock className="h-3 w-28" />
        <SkeletonBlock className="mt-5 h-9 w-20" />
        <SkeletonBlock className="mt-4 h-3 w-3/4" />
      </div>
      <SkeletonBlock className="h-11 w-11 shrink-0 rounded-2xl" />
    </div>
  </div>
);

const ChartCardSkeleton = ({ variant }) => (
  <div className={`${CARD} min-w-0`}>
    <div className="mb-4 space-y-2">
      <SkeletonBlock className="h-4 w-40" />
      <SkeletonBlock className="h-3 w-56 max-w-full" />
    </div>
    <div className="flex h-[300px] w-full items-center justify-center">
      {variant === 'pie' ? (
        <div
          aria-hidden="true"
          className="h-48 w-48 animate-pulse motion-reduce:animate-none rounded-full border-[26px] border-rain-blue/20"
        />
      ) : (
        <div className="flex h-full w-full items-end gap-4 px-4 pb-10">
          {BAR_HEIGHTS.map((height, index) => (
            <SkeletonBlock
              key={index}
              className="flex-1 rounded-b-none rounded-t-lg"
              style={{ height }}
            />
          ))}
        </div>
      )}
    </div>
  </div>
);

const AdminDashboardSkeleton = ({ label }) => (
  <SkeletonGroup label={label} className="space-y-7">
    <div className="rounded-[24px] border border-rain-mist/25 bg-[#1A354D]/78 p-6 sm:p-8">
      <SkeletonBlock className="h-3 w-40" />
      <SkeletonBlock className="mt-4 h-8 w-2/3 max-w-md" />
      <SkeletonBlock className="mt-3 h-4 w-full max-w-2xl" />
      <SkeletonBlock className="mt-5 h-3 w-48" />
    </div>

    <section>
      <SectionHeading />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 9 }, (_, index) => (
          <StatCardSkeleton key={index} />
        ))}
      </div>
    </section>

    <section>
      <SectionHeading />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[0.85fr_1.15fr]">
        <ChartCardSkeleton variant="pie" />
        <ChartCardSkeleton variant="bar" />
      </div>
    </section>

    <section className="grid grid-cols-1 gap-5 xl:grid-cols-[1.15fr_0.85fr]">
      <div className={`${CARD} min-w-0`}>
        <div className="mb-5 space-y-2">
          <SkeletonBlock className="h-4 w-36" />
          <SkeletonBlock className="h-3 w-52 max-w-full" />
        </div>
        <div className="space-y-3">
          {Array.from({ length: 5 }, (_, index) => (
            <SkeletonBlock key={index} className="h-[72px] rounded-2xl" />
          ))}
        </div>
      </div>

      <div className={CARD}>
        <div className="mb-5 space-y-2">
          <SkeletonBlock className="h-4 w-32" />
          <SkeletonBlock className="h-3 w-48 max-w-full" />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {Array.from({ length: 5 }, (_, index) => (
            <SkeletonBlock key={index} className="min-h-[92px] rounded-2xl" />
          ))}
        </div>
      </div>
    </section>
  </SkeletonGroup>
);

export default AdminDashboardSkeleton;
