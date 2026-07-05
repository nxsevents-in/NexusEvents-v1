import React, { useEffect, useMemo, useRef, useState } from 'react';

function clamp01(n: number) {
  return Math.max(0, Math.min(1, n));
}

type Slide = { src: string; alt: string };

export const ScrollFramedMockup: React.FC<{
  // Single image mode (backwards compatible)
  src?: string;
  alt?: string;

  // Slider mode
  slides?: Slide[];
  activeIndex?: number; // 0-based

  className?: string;
}> = ({ src, alt, slides, activeIndex = 0, className }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [progress, setProgress] = useState(0); // 0..1

  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        const el = containerRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const viewportH = window.innerHeight || 1;
        // Start animation when section enters bottom 85% of viewport,
        // end when it reaches top 20%.
        const start = viewportH * 0.85;
        const end = viewportH * 0.2;
        const t = (start - rect.top) / (start - end);
        setProgress(clamp01(t));
      });
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const motion = useMemo(() => {
    // “Not fully framed” at start: slightly zoomed + shifted.
    // “Settled/cropped” at end: perfectly centered cover.
    // Keep a tiny residual scale at the end to avoid sub-pixel gaps on some devices.
    const scale = 1.22 - 0.20 * progress; // 1.22 -> 1.02
    // Start slightly shifted UP so the top edge never shows a gap on mobile
    const translateY = -24 + 24 * progress; // -24px -> 0
    const translateX = 12 - 12 * progress; // 12px -> 0
    return { scale, translateX, translateY };
  }, [progress]);

  const isSlider = Boolean(slides && slides.length > 0);
  const safeSlides = (slides && slides.length ? slides : []) as Slide[];
  const clampedIndex = isSlider ? Math.max(0, Math.min(activeIndex, safeSlides.length - 1)) : 0;
  const slideCount = safeSlides.length || 1;
  const slideWidthPct = 100 / slideCount;

  return (
    <div
      ref={containerRef}
      className={[
        'relative overflow-hidden rounded-3xl border border-gray-200/60 dark:border-gray-700/60 bg-white/70 dark:bg-gray-900/50 backdrop-blur-sm shadow-[0_18px_60px_rgba(0,0,0,0.12)]',
        className || '',
      ].join(' ')}
    >
      <div className="absolute inset-0 opacity-60 pointer-events-none bg-[radial-gradient(circle_at_20%_20%,rgba(59,130,246,0.18),transparent_55%),radial-gradient(circle_at_80%_80%,rgba(168,85,247,0.16),transparent_55%)]" />
      {isSlider ? (
        <div
          className="absolute inset-0 flex transition-transform duration-500 ease-out"
          style={{
            width: `${slideCount * 100}%`,
            transform: `translate3d(${-clampedIndex * slideWidthPct}%, 0, 0)`,
            willChange: 'transform',
          }}
        >
          {safeSlides.map((s, idx) => (
            <div
              key={`${s.src}_${idx}`}
              className="h-full flex-shrink-0 overflow-hidden"
              style={{ width: `${slideWidthPct}%` }}
            >
              <img
                src={s.src}
                alt={s.alt}
                className="w-full h-full object-cover"
                style={{
                  transformOrigin: 'center center',
                  // Clip zoom per-slide so neighboring slide never peeks in.
                  transform: `translate3d(0px, ${motion.translateY}px, 0) scale(${motion.scale})`,
                  willChange: 'transform',
                }}
                loading={idx === clampedIndex ? 'eager' : 'lazy'}
                decoding="async"
              />
            </div>
          ))}
        </div>
      ) : (
        <img
          src={src}
          alt={alt}
          className="w-full h-full object-cover"
          style={{
            transformOrigin: 'center center',
            transform: `translate3d(${motion.translateX}px, ${motion.translateY}px, 0) scale(${motion.scale})`,
            willChange: 'transform',
          }}
          loading="lazy"
          decoding="async"
        />
      )}
      <div className="absolute inset-0 pointer-events-none ring-1 ring-white/30 dark:ring-white/10" />
    </div>
  );
};

