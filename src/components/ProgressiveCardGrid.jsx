import { useEffect, useRef, useState } from 'react';

const INITIAL_VISIBLE_COUNT = 9;
const LOAD_BATCH_SIZE = 6;

export default function ProgressiveCardGrid({
  items,
  className,
  renderItem,
  emptyState,
}) {
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_COUNT);
  const loadMoreRef = useRef(null);
  const supportsIntersectionObserver =
    typeof IntersectionObserver !== 'undefined';
  const hasMoreItems = visibleCount < items.length;

  useEffect(() => {
    const sentinel = loadMoreRef.current;
    if (
      !sentinel ||
      !supportsIntersectionObserver ||
      !hasMoreItems
    ) {
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleCount((currentCount) =>
            Math.min(currentCount + LOAD_BATCH_SIZE, items.length)
          );
        }
      },
      { rootMargin: '320px 0px' }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMoreItems, items.length, supportsIntersectionObserver, visibleCount]);

  if (items.length === 0) {
    return <div className={className}>{emptyState}</div>;
  }

  return (
    <>
      <div className={className}>
        {items.slice(0, visibleCount).map((item, index) => {
          const itemKey = item?.id ?? item?.eventId ?? item?._id ?? index;

          return (
            <div
              key={itemKey}
              className="animate-fade-in motion-reduce:animate-none"
            >
              {renderItem(item, index)}
            </div>
          );
        })}
        {hasMoreItems && supportsIntersectionObserver && (
          <div
            ref={loadMoreRef}
            className="col-span-full h-1"
            aria-hidden="true"
          />
        )}
      </div>

      {hasMoreItems && !supportsIntersectionObserver && (
        <button
          type="button"
          onClick={() =>
            setVisibleCount((currentCount) =>
              Math.min(currentCount + LOAD_BATCH_SIZE, items.length)
            )
          }
          className="mx-auto mt-6 block rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-xs font-bold uppercase tracking-wider text-cyan-300 transition hover:bg-cyan-500/20"
        >
          Weitere Karten laden
        </button>
      )}
    </>
  );
}
