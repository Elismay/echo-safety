import { SkeletonBlock, SkeletonGroup } from '../common/Skeleton';

const PANEL = 'glass-surface rounded-2xl p-5';
const BAR_HEIGHTS = ['40%', '65%', '50%', '85%', '70%', '45%', '75%', '55%'];

// Placeholder for a chart area; fills its parent (the chart wrappers are h-64).
export const WeatherChartSkeleton = ({ label }) => (
  <SkeletonGroup label={label} className="flex h-full w-full items-end gap-3 px-2 pb-6">
    {BAR_HEIGHTS.map((height, index) => (
      <SkeletonBlock
        key={index}
        className="flex-1 rounded-b-none rounded-t-lg"
        style={{ height }}
      />
    ))}
  </SkeletonGroup>
);

// Full-page placeholder shown while the first forecast loads.
export const WeatherPageSkeleton = ({ label }) => (
  <SkeletonGroup label={label} className="space-y-5">
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(280px,.65fr)]">
      <div className="glass-surface-strong rounded-2xl p-6">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <SkeletonBlock className="h-4 w-32" />
            <SkeletonBlock className="mt-3 h-14 w-44" />
            <SkeletonBlock className="mt-4 h-3 w-40" />
          </div>
          <SkeletonBlock className="h-20 w-20 shrink-0 rounded-full" />
        </div>
      </div>
      <div className={PANEL}>
        <SkeletonBlock className="h-5 w-28" />
        <div className="mt-5 space-y-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="flex items-center justify-between gap-4">
              <SkeletonBlock className="h-3 w-24" />
              <SkeletonBlock className="h-3 w-14" />
            </div>
          ))}
        </div>
      </div>
    </div>

    <div className={PANEL}>
      <SkeletonBlock className="h-5 w-32" />
      <div className="mt-4 flex gap-3 overflow-hidden pb-2">
        {Array.from({ length: 8 }, (_, index) => (
          <SkeletonBlock key={index} className="h-32 min-w-24 rounded-xl" />
        ))}
      </div>
    </div>

    <div className="grid gap-5 xl:grid-cols-2">
      {Array.from({ length: 2 }, (_, index) => (
        <div key={index} className={PANEL}>
          <SkeletonBlock className="h-5 w-40" />
          <div className="mt-4 h-64">
            <div className="flex h-full items-end gap-3 px-2 pb-6">
              {BAR_HEIGHTS.map((height, barIndex) => (
                <SkeletonBlock
                  key={barIndex}
                  className="flex-1 rounded-b-none rounded-t-lg"
                  style={{ height }}
                />
              ))}
            </div>
          </div>
        </div>
      ))}
    </div>

    <div className={PANEL}>
      <SkeletonBlock className="h-5 w-36" />
      <div className="mt-4 divide-y divide-rain-mist/20">
        {Array.from({ length: 5 }, (_, index) => (
          <div
            key={index}
            className="grid grid-cols-[1fr_auto_auto] items-center gap-4 py-3 first:pt-0 last:pb-0"
          >
            <div className="space-y-2">
              <SkeletonBlock className="h-4 w-28" />
              <SkeletonBlock className="h-3 w-20" />
            </div>
            <SkeletonBlock className="h-8 w-8 rounded-full" />
            <SkeletonBlock className="h-8 w-16" />
          </div>
        ))}
      </div>
    </div>
  </SkeletonGroup>
);

// Placeholder for the compact weather widget body.
export const WeatherWidgetSkeleton = ({ label }) => (
  <SkeletonGroup label={label} className="space-y-4 p-4">
    <SkeletonBlock className="h-3 w-32" />
    <div className="flex items-center justify-between gap-4">
      <SkeletonBlock className="h-12 w-28" />
      <SkeletonBlock className="h-12 w-12 rounded-full" />
    </div>
    <div className="grid grid-cols-3 gap-3">
      {Array.from({ length: 3 }, (_, index) => (
        <SkeletonBlock key={index} className="h-14 rounded-xl" />
      ))}
    </div>
  </SkeletonGroup>
);
