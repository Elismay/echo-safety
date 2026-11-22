const MapOverview = () => {
  return (
    <section className="min-h-[600px]">
      <div className="glass-surface rounded-xl border border-rain-mist/30 h-full">
        <div className="p-4 border-b border-rain-mist/30">
          <h2 className="text-lg font-medium text-fog-silver">Map Overview</h2>
        </div>
        <div className="flex items-center justify-center h-[calc(100%-60px)]">
          <div className="text-cloud-grey text-center p-8">
            <svg className="w-16 h-16 mx-auto mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M3 6.5L9 3l6 3.5L21 3v15l-6 3.5L9 18l-6 3.5V6.5zM9 3v15M15 6.5v15"
              />
            </svg>
            <p className="text-lg font-medium">Map Placeholder</p>
            <p className="text-sm mt-1">MapLibre integration coming soon</p>
          </div>
        </div>
      </div>
    </section>
  );
};

export default MapOverview;