import React, { useEffect, useMemo, useState } from 'react';
import { Channel, PlaylistSource } from '../types/iptv';
import { BroadcastImage } from './BroadcastImage';
import { ChannelMonogram } from './ChannelMonogram';

interface LiveTvEpgViewProps {
  activePlaylist: PlaylistSource;
  activeChannel: Channel;
  onSelectChannel: (channel: Channel) => void;
  onWatchChannel: (channel: Channel) => void;
}

const DEFAULT_CATEGORIES = ['All Channels', 'Sports', 'News', 'Documentary', 'Cinema'];

export const LiveTvEpgView: React.FC<LiveTvEpgViewProps> = ({
  activePlaylist,
  activeChannel,
  onSelectChannel,
  onWatchChannel,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('All Channels');
  const [mobileTimeMode, setMobileTimeMode] = useState<'now' | 'tonight'>('now');
  const [focusedRowIdx, setFocusedRowIdx] = useState<number>(0);
  const [focusedSlotCol, setFocusedSlotCol] = useState<'now' | 'next' | 'later'>('now');

  const channels = activePlaylist.channels;

  const categories = useMemo(() => {
    const extra = Array.from(
      new Set(
        channels
          .map((c) => c.category)
          .filter((cat) => !DEFAULT_CATEGORIES.includes(cat))
      )
    );
    return [...DEFAULT_CATEGORIES, ...extra];
  }, [channels]);

  const filteredChannels = useMemo(() => {
    if (selectedCategory === 'All Channels') return channels;
    return channels.filter(
      (c) => c.category.toLowerCase() === selectedCategory.toLowerCase()
    );
  }, [channels, selectedCategory]);

  const previewChannel =
    filteredChannels[focusedRowIdx] ||
    channels.find((c) => c.id === activeChannel.id) ||
    channels[0];

  const upNextQuickCards = useMemo(() => {
    if (!previewChannel) return [];
    return channels.filter((c) => c.id !== previewChannel.id).slice(0, 2);
  }, [channels, previewChannel]);

  useEffect(() => {
    setFocusedRowIdx(0);
    setFocusedSlotCol('now');
  }, [selectedCategory, activePlaylist.id]);

  // Arrow key / D-pad guide scrubbing
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if (filteredChannels.length === 0) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setFocusedRowIdx((prev) => Math.min(filteredChannels.length - 1, prev + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setFocusedRowIdx((prev) => Math.max(0, prev - 1));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setFocusedSlotCol((prev) =>
          prev === 'now' ? 'next' : prev === 'next' ? 'later' : 'later'
        );
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setFocusedSlotCol((prev) =>
          prev === 'later' ? 'next' : prev === 'next' ? 'now' : 'now'
        );
      } else if (e.key === 'Enter' && previewChannel) {
        if (document.activeElement === document.body) {
          e.preventDefault();
          onWatchChannel(previewChannel);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [filteredChannels, previewChannel, onWatchChannel]);

  if (!previewChannel) {
    return (
      <main className="flex-1 px-4 md:px-6 lg:px-8 py-6 flex flex-col items-center justify-center text-center gap-3">
        <span className="material-symbols-outlined text-[40px] text-outline">live_tv</span>
        <h2 className="font-headline text-headline-sm text-on-surface">No channels available</h2>
        <p className="font-body text-body-md text-on-surface-variant">
          Import an M3U playlist or choose another category filter.
        </p>
      </main>
    );
  }

  const previewProgress = previewChannel.programs.now.progressPercent ?? 68;

  return (
    <main className="flex-1 px-4 py-4 md:p-6 lg:px-8 lg:py-6 flex flex-col gap-4 md:gap-6">
      {/* Mobile Featured Live Now Card (< md) */}
      <section aria-label="Featured live broadcast" className="md:hidden flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h1 className="font-headline text-headline-lg-mobile text-on-surface">Live TV &amp; Guide</h1>
          <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">20:15 WIB</span>
        </div>

        <article className="rounded-lg bg-surface-container-lowest border border-outline-variant overflow-hidden">
          <div className="relative aspect-video w-full bg-inverse-surface">
            <BroadcastImage
              src={previewChannel.posterUrl}
              alt={`${previewChannel.programs.now.title} on ${previewChannel.name}`}
              monogram={previewChannel.monogram}
              category={previewChannel.category}
              logoUrl={previewChannel.logoUrl}
              fallbackLogoUrl={previewChannel.fallbackLogoUrl}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-scrim/80 via-scrim/25 to-transparent flex flex-col justify-between p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-secondary text-on-secondary font-body text-label-sm">
                  <span className="material-symbols-outlined text-[14px]">sensors</span>
                  <span>ON NOW</span>
                </span>
                <span className="px-2 py-1 rounded-full bg-scrim/70 text-on-primary font-mono text-mono-sm tabular-nums">
                  {previewChannel.quality} HD
                </span>
              </div>
              <div className="flex items-end justify-between gap-2">
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="font-mono text-mono-sm text-primary-soft tabular-nums truncate">
                    CH {previewChannel.number} · {previewChannel.name}
                  </span>
                  <h2 className="font-headline text-headline-sm text-on-primary text-balance">
                    {previewChannel.programs.now.title}
                  </h2>
                  <span className="font-mono text-mono-sm text-on-primary/90 tabular-nums">
                    {previewChannel.programs.now.timeRange} · {previewProgress}% elapsed
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onWatchChannel(previewChannel)}
                  aria-label={`Watch ${previewChannel.name} live`}
                  className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-primary text-on-primary shrink-0 transition-colors duration-100 hover:bg-primary-container cursor-pointer"
                >
                  <span
                    className="material-symbols-outlined text-[24px]"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    play_arrow
                  </span>
                </button>
              </div>
            </div>
          </div>
          <div className="h-1 w-full bg-surface-container">
            <div
              className="h-full bg-secondary-container"
              style={{ width: `${previewProgress}%` }}
            />
          </div>
        </article>
      </section>

      {/* Tablet & Widescreen Active Channel Preview Strip (md+) */}
      <section aria-label="Active channel preview" className="hidden md:grid grid-cols-12 md:gap-4 lg:gap-6">
        <article className="md:col-span-12 lg:col-span-8 grid grid-cols-12 rounded-lg bg-surface-container-lowest border border-outline-variant overflow-hidden">
          <div className="md:col-span-5 lg:col-span-6 relative bg-inverse-surface md:min-h-[180px] lg:min-h-[220px]">
            <BroadcastImage
              src={previewChannel.posterUrl}
              alt={`${previewChannel.programs.now.title} on ${previewChannel.name}`}
              monogram={previewChannel.monogram}
              category={previewChannel.category}
              logoUrl={previewChannel.logoUrl}
              fallbackLogoUrl={previewChannel.fallbackLogoUrl}
            />
            <span className="absolute md:top-2 md:left-2 lg:top-4 lg:left-4 inline-flex items-center gap-1 px-2 py-1 rounded-full bg-secondary text-on-secondary font-body text-label-sm">
              <span className="material-symbols-outlined text-[14px]">sensors</span>
              <span>ON NOW</span>
            </span>
          </div>

          <div className="md:col-span-7 lg:col-span-6 md:p-4 lg:p-6 flex flex-col justify-between gap-2 lg:gap-4">
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-mono-sm text-primary tabular-nums">
                  CH {previewChannel.number} · {previewChannel.name}
                </span>
                <span className="px-2 py-1 rounded-full bg-success-container text-on-success-container font-mono text-mono-sm">
                  {previewChannel.quality}
                </span>
              </div>
              <h2 className="font-headline md:text-headline-sm lg:text-headline-md text-on-surface text-balance">
                {previewChannel.programs[focusedSlotCol].title}
              </h2>
              <p className="font-body text-body-md text-on-surface-variant">
                {previewChannel.programs[focusedSlotCol].description ||
                  `${previewChannel.programs[focusedSlotCol].timeRange} · ${previewChannel.category} broadcast on ${previewChannel.name}.`}
              </p>
            </div>

            <div className="flex items-center justify-between gap-4">
              <div className="flex-1 flex flex-col gap-1">
                <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                  {previewChannel.programs[focusedSlotCol].timeRange}
                  {focusedSlotCol === 'now' ? ` · ${previewProgress}%` : ''}
                </span>
                <div className="h-1.5 w-full rounded-full bg-surface-container overflow-hidden">
                  <div
                    className="h-full bg-secondary-container rounded-full"
                    style={{
                      width: focusedSlotCol === 'now' ? `${previewProgress}%` : '0%',
                    }}
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() => onWatchChannel(previewChannel)}
                className="shrink-0 inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container cursor-pointer whitespace-nowrap"
              >
                <span>Watch Live</span>
              </button>
            </div>
          </div>
        </article>

        {/* Up Next Quick Cards (Desktop 4 cols) */}
        <div className="hidden lg:grid col-span-4 grid-rows-2 gap-4">
          {upNextQuickCards.map((ch) => (
            <article
              key={ch.id}
              onClick={() => onWatchChannel(ch)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onWatchChannel(ch);
                }
              }}
              className="rounded-lg bg-surface-container-lowest border border-outline-variant hover:border-primary p-4 flex items-center gap-4 cursor-pointer transition-colors duration-100"
            >
              <div className="w-24 h-16 rounded-md overflow-hidden shrink-0 bg-inverse-surface">
                <BroadcastImage
                  src={ch.posterUrl}
                  alt={ch.name}
                  monogram={ch.monogram}
                  category={ch.category}
                  logoUrl={ch.logoUrl}
                  fallbackLogoUrl={ch.fallbackLogoUrl}
                />
              </div>
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                  CH {ch.number} · {ch.quality === '4K UHD' ? '4K UHD' : 'LIVE'}
                </span>
                <h3 className="font-body text-title-md text-on-surface truncate">{ch.name}</h3>
                <span className="font-body text-body-md text-on-surface-variant truncate">
                  {ch.programs.now.title}
                </span>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Category Filter Chips */}
      <section
        aria-label="Channel categories"
        className="flex items-center justify-between gap-4 overflow-x-auto pb-1 md:pb-0"
      >
        <div className="flex items-center md:flex-wrap gap-2">
          {categories.map((cat) => {
            const isSelected = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setSelectedCategory(cat)}
                className={`shrink-0 inline-flex items-center gap-1 px-4 py-1.5 rounded-full font-body text-label-lg transition-colors duration-100 cursor-pointer whitespace-nowrap ${
                  isSelected
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-lowest text-on-surface-variant border border-outline-variant hover:bg-surface-container-low'
                }`}
              >
                <span>{cat}</span>
              </button>
            );
          })}
        </div>

        <span className="hidden lg:inline font-body text-label-sm text-on-surface-variant whitespace-nowrap shrink-0">
          Use arrow keys or D-pad to scrub guide
        </span>
      </section>

      {/* Mobile EPG Schedule List (< md) */}
      <section aria-label="Program guide" className="md:hidden flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-headline-sm text-on-surface">EPG Schedule</h2>
          <div className="inline-flex items-center gap-1 p-1 rounded-full bg-surface-container">
            <button
              type="button"
              onClick={() => setMobileTimeMode('now')}
              className={`px-2.5 py-1 rounded-full font-body text-label-sm cursor-pointer transition-colors ${
                mobileTimeMode === 'now'
                  ? 'bg-surface-container-lowest text-primary border border-outline-variant'
                  : 'text-on-surface-variant'
              }`}
            >
              On Now
            </button>
            <button
              type="button"
              onClick={() => setMobileTimeMode('tonight')}
              className={`px-2.5 py-1 rounded-full font-body text-label-sm cursor-pointer transition-colors ${
                mobileTimeMode === 'tonight'
                  ? 'bg-surface-container-lowest text-primary border border-outline-variant'
                  : 'text-on-surface-variant'
              }`}
            >
              Tonight
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          {filteredChannels.length === 0 ? (
            <div className="rounded-lg bg-surface-container-lowest border border-outline-variant p-6 text-center text-body-md text-on-surface-variant">
              No channels match "{selectedCategory}".
            </div>
          ) : (
            filteredChannels.map((ch) => {
              const displaySlot = mobileTimeMode === 'now' ? ch.programs.now : ch.programs.next;
              const pct = ch.programs.now.progressPercent ?? 65;
              return (
                <div
                  key={ch.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onWatchChannel(ch)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onWatchChannel(ch);
                    }
                  }}
                  className="flex flex-col gap-2 p-4 rounded-lg bg-surface-container-lowest border border-outline-variant hover:border-primary transition-colors duration-100 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <ChannelMonogram channel={ch} size="md" />
                      <div className="flex flex-col min-w-0">
                        <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                          CH {ch.number} · {ch.quality}
                        </span>
                        <h3 className="font-body text-title-md text-on-surface truncate">{ch.name}</h3>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-1 rounded-full font-body text-label-sm shrink-0 ${
                        ch.quality.includes('4K')
                          ? 'bg-success-container text-on-success-container'
                          : 'bg-secondary-soft text-on-secondary-soft'
                      }`}
                    >
                      {ch.quality.includes('4K') ? '4K' : 'LIVE'}
                    </span>
                  </div>

                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-body text-body-md text-on-surface font-medium truncate">
                        {displaySlot.title}
                      </span>
                      <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums shrink-0">
                        {displaySlot.timeRange}
                      </span>
                    </div>
                    {mobileTimeMode === 'now' && (
                      <div className="h-1.5 w-full rounded-full bg-surface-container overflow-hidden">
                        <div className="h-full bg-primary rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                    )}
                    <p className="font-body text-body-md text-on-surface-variant">
                      {mobileTimeMode === 'now'
                        ? `Up Next: ${ch.programs.next.title} at ${ch.programs.next.timeRange.split('–')[0].trim()}`
                        : `Later: ${ch.programs.later.title} (${ch.programs.later.timeRange})`}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Tablet 2-Hour / Desktop 3-Hour EPG Matrix (md+) */}
      <section
        aria-label="EPG timeline matrix"
        className="hidden md:block rounded-lg bg-surface-container-lowest border border-outline-variant overflow-hidden"
      >
        <div className="grid grid-cols-12 bg-surface-container-low border-b border-outline-variant px-4 py-2">
          <div className="md:col-span-4 lg:col-span-3 font-body text-label-sm text-on-surface-variant">
            CHANNEL
          </div>
          <div className="md:col-span-4 lg:col-span-3 font-mono text-mono-sm text-secondary tabular-nums">
            19:30 · ON NOW
          </div>
          <div className="md:col-span-4 lg:col-span-3 font-mono text-mono-sm text-on-surface-variant tabular-nums">
            20:30 · UP NEXT
          </div>
          <div className="hidden lg:block lg:col-span-3 font-mono text-mono-sm text-on-surface-variant tabular-nums">
            21:30 · LATER
          </div>
        </div>

        {filteredChannels.length === 0 ? (
          <div className="p-8 text-center font-body text-body-md text-on-surface-variant">
            No channels in "{selectedCategory}". Select All Channels to restore the guide.
          </div>
        ) : (
          filteredChannels.map((ch, idx) => {
            const isRowFocused = idx === focusedRowIdx;
            return (
              <div
                key={ch.id}
                className={`grid grid-cols-12 items-stretch ${
                  idx < filteredChannels.length - 1 ? 'border-b border-outline-variant' : ''
                }`}
              >
                {/* Channel Info Column */}
                <button
                  type="button"
                  onClick={() => {
                    setFocusedRowIdx(idx);
                    onSelectChannel(ch);
                  }}
                  onDoubleClick={() => onWatchChannel(ch)}
                  className={`md:col-span-4 lg:col-span-3 p-4 flex items-center gap-2 border-r border-outline-variant text-left cursor-pointer transition-colors ${
                    isRowFocused ? 'bg-surface-container-low' : 'hover:bg-surface-container-low/60'
                  }`}
                >
                  <ChannelMonogram channel={ch} size="sm" active={isRowFocused} />
                  <div className="flex flex-col min-w-0">
                    <span
                      className={`font-mono text-mono-sm tabular-nums ${
                        isRowFocused ? 'text-primary' : 'text-on-surface-variant'
                      }`}
                    >
                      CH {ch.number}
                      <span className="hidden lg:inline"> · {ch.quality}</span>
                    </span>
                    <span className="font-body text-title-md text-on-surface truncate">{ch.name}</span>
                  </div>
                </button>

                {/* ON NOW Slot */}
                <div className="md:col-span-4 lg:col-span-3 p-2 border-r border-outline-variant">
                  <button
                    type="button"
                    onClick={() => {
                      setFocusedRowIdx(idx);
                      setFocusedSlotCol('now');
                      onSelectChannel(ch);
                    }}
                    onDoubleClick={() => onWatchChannel(ch)}
                    className={`w-full h-full p-3 lg:p-4 rounded-md flex flex-col justify-between gap-1 text-left cursor-pointer transition-colors ${
                      isRowFocused && focusedSlotCol === 'now'
                        ? 'bg-primary-soft border-2 border-primary text-on-primary-soft'
                        : 'bg-surface-container-lowest border border-outline-variant hover:border-primary text-on-surface'
                    }`}
                  >
                    <span className="font-body md:text-label-lg lg:text-title-md leading-snug">
                      {ch.programs.now.title}
                    </span>
                    <span
                      className={`font-mono text-mono-sm tabular-nums ${
                        isRowFocused && focusedSlotCol === 'now'
                          ? 'text-on-primary-soft'
                          : 'text-on-surface-variant'
                      }`}
                    >
                      {ch.programs.now.timeRange}
                    </span>
                  </button>
                </div>

                {/* UP NEXT Slot */}
                <div className="md:col-span-4 lg:col-span-3 p-2 lg:border-r border-outline-variant">
                  <button
                    type="button"
                    onClick={() => {
                      setFocusedRowIdx(idx);
                      setFocusedSlotCol('next');
                      onSelectChannel(ch);
                    }}
                    className={`w-full h-full p-3 lg:p-4 rounded-md flex flex-col justify-between gap-1 text-left cursor-pointer transition-colors ${
                      isRowFocused && focusedSlotCol === 'next'
                        ? 'bg-primary-soft border-2 border-primary text-on-primary-soft'
                        : 'bg-surface-container-low border border-outline-variant hover:border-primary text-on-surface'
                    }`}
                  >
                    <span className="font-body text-body-md leading-snug">{ch.programs.next.title}</span>
                    <span
                      className={`font-mono text-mono-sm tabular-nums ${
                        isRowFocused && focusedSlotCol === 'next'
                          ? 'text-on-primary-soft'
                          : 'text-on-surface-variant'
                      }`}
                    >
                      {ch.programs.next.timeRange}
                    </span>
                  </button>
                </div>

                {/* LATER Slot (Desktop lg+ only) */}
                <div className="hidden lg:block lg:col-span-3 p-2">
                  <button
                    type="button"
                    onClick={() => {
                      setFocusedRowIdx(idx);
                      setFocusedSlotCol('later');
                      onSelectChannel(ch);
                    }}
                    className={`w-full h-full p-4 rounded-md flex flex-col justify-between gap-1 text-left cursor-pointer transition-colors ${
                      isRowFocused && focusedSlotCol === 'later'
                        ? 'bg-primary-soft border-2 border-primary text-on-primary-soft'
                        : 'bg-surface-container-low border border-outline-variant hover:border-primary text-on-surface'
                    }`}
                  >
                    <span className="font-body text-body-md leading-snug">{ch.programs.later.title}</span>
                    <span
                      className={`font-mono text-mono-sm tabular-nums ${
                        isRowFocused && focusedSlotCol === 'later'
                          ? 'text-on-primary-soft'
                          : 'text-on-surface-variant'
                      }`}
                    >
                      {ch.programs.later.timeRange}
                    </span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </section>
    </main>
  );
};
