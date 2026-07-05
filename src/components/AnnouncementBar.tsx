import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { AnnouncementBarConfigV1, AnnouncementPage } from '@/utils/announcementBar';

export const AnnouncementBar: React.FC<{
  config: AnnouncementBarConfigV1;
  page: AnnouncementPage;
}> = ({ config, page }) => {
  const shouldShow = Boolean(config.enabled && config.message.trim() && config.showOn?.[page]);
  const barRef = useRef<HTMLDivElement | null>(null);
  const [height, setHeight] = useState(0);

  const style = useMemo<React.CSSProperties>(() => {
    return {
      backgroundColor: config.backgroundColor,
      color: config.textColor,
      backgroundImage: `
        linear-gradient(
          135deg,
          rgba(255,255,255,0.08) 25%,
          transparent 25%,
          transparent 50%,
          rgba(255,255,255,0.08) 50%,
          rgba(255,255,255,0.08) 75%,
          transparent 75%,
          transparent
        )
      `,
      backgroundSize: '16px 16px',
    };
  }, [config.backgroundColor, config.textColor]);

  useEffect(() => {
    if (!shouldShow) {
      // When this banner is not shown, clear the global offset so pages
      // without a banner don't reserve empty space.
      document.documentElement.style.setProperty('--announcement-offset', '0px');
      setHeight(0);
      return;
    }

    const el = barRef.current;
    if (!el) return;

    const update = () => {
      const h = el.getBoundingClientRect().height;
      setHeight(h);
      document.documentElement.style.setProperty('--announcement-offset', `${h}px`);
    };

    update();

    // Older browsers may not support ResizeObserver
    const RO = (window as any).ResizeObserver as typeof ResizeObserver | undefined;
    let ro: ResizeObserver | undefined;

    if (RO) {
      ro = new RO(() => update());
      ro.observe(el);
    }

    window.addEventListener('resize', update);
    return () => {
      if (ro) {
        ro.disconnect();
      }
      window.removeEventListener('resize', update);
      // On unmount, also reset the offset. We only ever mount one banner
      // per route, so this is safe and prevents stale spacing on other pages.
      document.documentElement.style.setProperty('--announcement-offset', '0px');
      setHeight(0);
    };
  }, [shouldShow]);

  if (!shouldShow) return null;

  const hasLink = Boolean(config.linkText?.trim() && config.linkUrl?.trim());

  return (
    <>
      <div
        ref={barRef}
        className="fixed top-0 left-0 right-0 z-[60] px-3 sm:px-4 py-2 text-sm sm:text-xs md:text-sm font-medium text-center"
        style={{
          ...style,
          paddingTop: 'calc(env(safe-area-inset-top, 0px) + 0.5rem)',
        }}
      >
        <span className="block leading-snug sm:leading-snug md:leading-snug">
          {config.message}
        </span>
        {hasLink && (
          <>
            {' '}
            <a
              href={config.linkUrl}
              className="underline underline-offset-2 opacity-95 hover:opacity-100"
              target="_blank"
              rel="noreferrer"
              style={{ color: config.textColor }}
            >
              {config.linkText}
            </a>
          </>
        )}
      </div>
      {/* Spacer so fixed content doesn't overlap */}
      <div style={{ height }} />
    </>
  );
};

