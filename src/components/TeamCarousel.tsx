import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, MessageCircle, Phone } from 'lucide-react';
import type { Agent } from '../types/realty';
import { PropertyImage } from './PropertyImage';

interface TeamCarouselProps {
  agents: Agent[];
}

export const TeamCarousel: React.FC<TeamCarouselProps> = ({ agents }) => {
  const safeAgents = Array.isArray(agents) ? agents : [];
  const trackRef = useRef<HTMLDivElement>(null);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);
  const [hasOverflow, setHasOverflow] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);

  const updateScrollState = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const overflow = maxScroll > 6;
    setHasOverflow(overflow);
    setCanScrollPrev(el.scrollLeft > 4);
    setCanScrollNext(el.scrollLeft < maxScroll - 4);

    if (!overflow || safeAgents.length <= 1) {
      setActiveIdx(0);
      return;
    }

    const children = Array.from(el.children) as HTMLElement[];
    if (children.length === 0) return;

    const currentLeft = el.scrollLeft;
    let closestIdx = 0;
    let closestDist = Infinity;
    children.forEach((child, idx) => {
      const dist = Math.abs(child.offsetLeft - currentLeft);
      if (dist < closestDist) {
        closestDist = dist;
        closestIdx = idx;
      }
    });
    if (el.scrollLeft >= maxScroll - 6) {
      closestIdx = children.length - 1;
    }
    setActiveIdx(closestIdx);
  }, [safeAgents.length]);

  useEffect(() => {
    updateScrollState();
    const el = trackRef.current;
    if (!el) return;

    const onResize = () => updateScrollState();
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => updateScrollState());
      ro.observe(el);
    }

    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      ro?.disconnect();
    };
  }, [updateScrollState, safeAgents.length]);

  const scrollByDirection = (direction: 'prev' | 'next') => {
    const el = trackRef.current;
    if (!el) return;
    const firstCard = el.firstElementChild as HTMLElement | null;
    const cardWidth = firstCard ? firstCard.getBoundingClientRect().width : 300;
    const styles = window.getComputedStyle(el);
    const gap = parseFloat(styles.columnGap || styles.gap || '16') || 16;
    const step = cardWidth + gap;
    el.scrollBy({
      left: direction === 'next' ? step : -step,
      behavior: 'smooth',
    });
  };

  const scrollToIndex = (index: number) => {
    const el = trackRef.current;
    if (!el) return;
    const target = el.children[index] as HTMLElement | undefined;
    if (!target) return;
    el.scrollTo({
      left: target.offsetLeft,
      behavior: 'smooth',
    });
  };

  const cardWidthClass =
    safeAgents.length === 1
      ? 'w-full max-w-sm'
      : safeAgents.length === 2
        ? 'w-[78vw] max-w-[300px] sm:w-[calc((100%-1.5rem)/2)] sm:max-w-[380px]'
        : safeAgents.length === 3
          ? 'w-[78vw] max-w-[300px] sm:w-[44vw] sm:max-w-[340px] lg:w-[calc((100%-3rem)/3)] lg:max-w-none'
          : 'w-[78vw] max-w-[300px] sm:w-[44vw] sm:max-w-[340px] lg:w-[calc((100%-3rem)/3.2)] lg:max-w-none';

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 className="font-display text-[clamp(1.5rem,2.6vw,2.125rem)] font-medium text-[var(--text-primary)] leading-[1.15]">
          Our team
        </h2>

        {hasOverflow && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => scrollByDirection('prev')}
              disabled={!canScrollPrev}
              aria-label="Scroll team members left"
              className="tap-press h-11 w-11 inline-flex items-center justify-center rounded-full bg-[var(--btn-secondary-bg)] border border-[var(--btn-secondary-border)] text-[var(--btn-secondary-text)] hover:bg-[var(--cta-gold-bg)] hover:border-[var(--cta-gold-bg)] hover:text-[var(--cta-gold-ink)] cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-[var(--btn-secondary-bg)] disabled:hover:border-[var(--btn-secondary-border)] disabled:hover:text-[var(--btn-secondary-text)] transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollByDirection('next')}
              disabled={!canScrollNext}
              aria-label="Scroll team members right"
              className="tap-press h-11 w-11 inline-flex items-center justify-center rounded-full bg-[var(--btn-secondary-bg)] border border-[var(--btn-secondary-border)] text-[var(--btn-secondary-text)] hover:bg-[var(--cta-gold-bg)] hover:border-[var(--cta-gold-bg)] hover:text-[var(--cta-gold-ink)] cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-[var(--btn-secondary-bg)] disabled:hover:border-[var(--btn-secondary-border)] disabled:hover:text-[var(--btn-secondary-text)] transition-colors"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      <div
        ref={trackRef}
        onScroll={updateScrollState}
        tabIndex={hasOverflow ? 0 : undefined}
        aria-label="Our team members"
        onKeyDown={(e) => {
          if (!hasOverflow) return;
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            scrollByDirection('next');
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            scrollByDirection('prev');
          }
        }}
        className="flex flex-nowrap items-stretch gap-4 sm:gap-6 overflow-x-auto snap-x snap-mandatory scroll-smooth no-scrollbar pb-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] rounded-2xl"
      >
        {safeAgents.map((agent) => (
          <article
            key={agent.id}
            className={`group lux-card-hover shrink-0 snap-start min-w-0 flex flex-col space-y-5 rounded-[clamp(1.25rem,3vw,1.75rem)] bg-[var(--bg-surface)] p-4 sm:p-5 border border-[var(--border-hairline)] shadow-[var(--shadow-subtle)] ${cardWidthClass}`}
          >
            <div className="aspect-[3/4] rounded-[clamp(1rem,2.5vw,1.25rem)] bg-[var(--bg-surface-muted)] overflow-hidden shrink-0">
              <PropertyImage
                src={agent.photo_url}
                alt={agent.name}
                className="lux-img-hover w-full h-full object-cover object-top"
                sizes="(max-width: 640px) 78vw, (max-width: 1024px) 44vw, 360px"
              />
            </div>
            <div className="flex-1 flex flex-col space-y-2 min-w-0">
              <h3 className="font-display text-[clamp(1.375rem,2.4vw,1.75rem)] font-medium text-[var(--text-primary)] break-anywhere">
                {agent.name}
              </h3>
              <p className="text-sm font-medium text-[var(--accent-primary)]">
                {agent.position}
              </p>
              {agent.bio && (
                <p className="text-base text-[var(--text-secondary)] leading-relaxed pt-1 fluid-prose">
                  {agent.bio}
                </p>
              )}
              {(agent.phone || agent.whatsapp) && (
                <div className="flex flex-wrap items-center gap-3 pt-3 mt-auto">
                  {agent.phone && (
                    <a
                      href={`tel:${agent.phone.replace(/\s+/g, '')}`}
                      className="tap-press min-h-[44px] px-5 py-2 rounded-full bg-[var(--btn-secondary-bg)] hover:bg-[var(--btn-secondary-hover)] border border-[var(--btn-secondary-border)] text-sm font-medium text-[var(--btn-secondary-text)] inline-flex items-center gap-1.5"
                    >
                      <Phone className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
                      <span>Call</span>
                    </a>
                  )}
                  {agent.whatsapp && (
                    <a
                      href={`https://wa.me/${agent.whatsapp.replace(/[^\d]/g, '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-primary-lux tap-press min-h-[44px] px-5 py-2 rounded-full bg-[var(--cta-gold-bg)] hover:bg-[var(--cta-gold-hover)] text-[var(--cta-gold-ink)] text-sm font-medium inline-flex items-center gap-1.5"
                    >
                      <MessageCircle className="w-4 h-4 shrink-0" />
                      <span>WhatsApp</span>
                    </a>
                  )}
                </div>
              )}
            </div>
          </article>
        ))}
      </div>

      {hasOverflow && safeAgents.length > 1 && (
        <div className="flex items-center justify-center gap-1">
          {safeAgents.map((agent, idx) => (
            <button
              key={agent.id}
              type="button"
              onClick={() => scrollToIndex(idx)}
              aria-label={`Show team member ${agent.name}`}
              className="tap-press min-h-[44px] min-w-[44px] inline-flex items-center justify-center cursor-pointer"
            >
              <span
                className={`block h-2 rounded-full transition-all duration-300 ${
                  idx === activeIdx
                    ? 'w-7 bg-[var(--accent-secondary)]'
                    : 'w-2 bg-[var(--border-input)] hover:bg-[var(--text-muted)]'
                }`}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
