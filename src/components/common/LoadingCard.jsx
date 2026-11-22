const LoadingCard = ({
  count = 1,
  className = '',
  ...props
}) => {
  const cards = Array.from({ length: count }, (_, i) => i);

  return (
    <div
      role="status"
      aria-label="Loading content"
      className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 ${className}`.trim()}
      {...props}
    >
      {cards.map((index) => (
        <div
          key={index}
          aria-hidden="true"
          className="glass-card animate-pulse motion-reduce:animate-none"
        >
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-full bg-rain-blue/30" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-3/4 rounded bg-rain-blue/30" />
                <div className="h-3 w-1/2 rounded bg-rain-blue/20" />
              </div>
            </div>
            <div className="space-y-3">
              <div className="h-4 w-full rounded bg-rain-blue/30" />
              <div className="h-4 w-5/6 rounded bg-rain-blue/30" />
              <div className="h-4 w-2/3 rounded bg-rain-blue/20" />
            </div>
            <div className="flex items-center gap-3 pt-2 border-t border-rain-mist/20">
              <div className="h-3 w-24 rounded-full bg-rain-blue/30" />
              <div className="h-3 w-24 rounded-full bg-rain-blue/20" />
              <div className="flex-1 h-3 rounded-full bg-rain-blue/10" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

export default LoadingCard;