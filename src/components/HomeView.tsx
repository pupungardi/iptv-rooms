import React from 'react';
import { Channel, PlaylistSource } from '../types/iptv';
import { BroadcastImage } from './BroadcastImage';
import { ChannelMonogram } from './ChannelMonogram';

interface HomeViewProps {
  activePlaylist: PlaylistSource;
  activeChannel: Channel;
  onWatchChannel: (channel: Channel) => void;
  onOpenEpg: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  activePlaylist,
  activeChannel,
  onWatchChannel,
  onOpenEpg,
}) => {
  const channels = activePlaylist.channels;
  const featured =
    channels.find((c) => c.id === activeChannel.id) ||
    channels.find((c) => c.isFeatured) ||
    channels[0];

  const otherChannels = channels.filter((c) => c.id !== featured?.id);
  const recentCards = otherChannels.slice(0, 2);
  const thirdCard = otherChannels[2];
  const favoriteChannels = channels.filter((c) => c.isFavorite && c.id !== featured?.id).slice(0, 4);
  const mobileFavorites = channels.filter((c) => c.number === '210' || (c.isFavorite && c.id !== featured?.id)).slice(0, 2);

  if (!featured) {
    return (
      <main className="flex-1 px-4 md:px-6 lg:px-8 py-6 flex flex-col items-center justify-center text-center gap-4">
        <span className="material-symbols-outlined text-[40px] text-outline">tv_off</span>
        <h2 className="font-headline text-headline-sm text-on-surface">No channels in this playlist</h2>
        <p className="font-body text-body-md text-on-surface-variant max-w-md">
          Upload an .m3u or .m3u8 playlist or switch to another source from the sidebar.
        </p>
      </main>
    );
  }

  const featuredProgress = featured.programs.now.progressPercent ?? 68;

  return (
    <main className="flex-1 px-4 py-4 md:p-6 lg:px-8 lg:py-6 flex flex-col gap-6 lg:gap-8">
      {/* Mobile Featured Hero (< md) */}
      <section aria-label="Featured live broadcast" className="md:hidden flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h1 className="font-headline text-headline-lg-mobile text-on-surface">Featured Live</h1>
          <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">20:15 WIB</span>
        </div>

        <article className="rounded-lg bg-surface-container-lowest border border-outline-variant overflow-hidden">
          <div className="relative aspect-video w-full bg-inverse-surface">
            <BroadcastImage
              src={featured.posterUrl}
              alt={`${featured.programs.now.title} on ${featured.name}`}
              monogram={featured.monogram}
              category={featured.category}
              logoUrl={featured.logoUrl}
              fallbackLogoUrl={featured.fallbackLogoUrl}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-scrim/85 via-scrim/25 to-transparent flex flex-col justify-between p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-secondary text-on-secondary font-body text-label-sm">
                  <span className="material-symbols-outlined text-[14px]">sensors</span>
                  <span>ON NOW</span>
                </span>
                <span className="px-2 py-1 rounded-full bg-scrim/75 text-on-primary font-mono text-mono-sm tabular-nums">
                  {featured.quality} HD
                </span>
              </div>
              <div className="flex items-end justify-between gap-2">
                <div className="flex flex-col gap-1 min-w-0">
                  <span className="font-mono text-mono-sm text-primary-soft tabular-nums truncate">
                    CH {featured.number} · {featured.name}
                  </span>
                  <h2 className="font-headline text-headline-sm text-on-primary text-balance">
                    {featured.programs.now.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onWatchChannel(featured)}
                  className="shrink-0 inline-flex items-center justify-center px-4 py-1.5 min-h-[36px] rounded-full bg-primary text-on-primary font-body text-label-sm hover:bg-primary-container cursor-pointer whitespace-nowrap"
                >
                  <span>Watch Live</span>
                </button>
              </div>
            </div>
          </div>
          <div className="h-1 w-full bg-surface-container">
            <div
              className="h-full bg-secondary-container"
              style={{ width: `${featuredProgress}%` }}
            />
          </div>
        </article>
      </section>

      {/* Tablet & Widescreen Featured Hero (md+) */}
      <section
        aria-label="Featured live broadcast"
        className="hidden md:grid grid-cols-12 md:gap-4 lg:gap-6 rounded-lg bg-surface-container-lowest border border-outline-variant overflow-hidden"
      >
        <div className="md:col-span-5 lg:col-span-6 relative bg-inverse-surface md:min-h-[200px] lg:min-h-[260px]">
          <BroadcastImage
            src={featured.posterUrl}
            alt={`${featured.programs.now.title} on ${featured.name}`}
            monogram={featured.monogram}
            category={featured.category}
            logoUrl={featured.logoUrl}
            fallbackLogoUrl={featured.fallbackLogoUrl}
          />
          <span className="absolute md:top-2 md:left-2 lg:top-4 lg:left-4 inline-flex items-center gap-1 px-2 py-1 rounded-full bg-secondary text-on-secondary font-body text-label-sm">
            <span className="material-symbols-outlined text-[14px]">sensors</span>
            <span>ON NOW</span>
          </span>
        </div>

        <div className="md:col-span-7 lg:col-span-6 md:p-4 lg:p-6 flex flex-col justify-between gap-2 lg:gap-4">
          <div className="flex flex-col gap-1 lg:gap-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <ChannelMonogram channel={featured} size="sm" />
                <span className="font-mono text-mono-sm text-primary tabular-nums truncate">
                  CH {featured.number} · {featured.name}
                </span>
              </div>
              <span className="px-2 py-1 rounded-full bg-success-container text-on-success-container font-mono text-mono-sm shrink-0">
                <span className="lg:hidden">{featured.quality} HD</span>
                <span className="hidden lg:inline">{featured.quality} · 50fps</span>
              </span>
            </div>
            <h2 className="font-headline md:text-headline-sm lg:text-display-lg text-on-surface text-balance">
              {featured.programs.now.title}
            </h2>
            <p className="font-body md:text-body-md lg:text-body-lg text-on-surface-variant">
              {featured.programs.now.description ||
                `Live ${featured.category.toLowerCase()} broadcast on ${featured.name}.`}
            </p>
          </div>

          <div className="flex items-center justify-between gap-4 pt-1 lg:pt-0">
            <div className="flex-1 flex flex-col gap-1">
              <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                {featured.programs.now.timeRange} · {featuredProgress}%
                <span className="hidden lg:inline"> elapsed</span>
              </span>
              <div className="h-1.5 w-full rounded-full bg-surface-container overflow-hidden">
                <div
                  className="h-full bg-secondary-container rounded-full"
                  style={{ width: `${featuredProgress}%` }}
                />
              </div>
            </div>
            <button
              type="button"
              onClick={() => onWatchChannel(featured)}
              className="shrink-0 inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-primary text-on-primary font-body text-label-lg transition-colors duration-100 hover:bg-primary-container cursor-pointer whitespace-nowrap"
            >
              <span>Watch Live</span>
            </button>
          </div>
        </div>
      </section>

      {/* Mobile Recent Channels (< md) */}
      <section aria-label="Recent channels" className="md:hidden flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-headline-sm text-on-surface">Recent Channels</h2>
          <button
            type="button"
            onClick={onOpenEpg}
            className="font-body text-label-sm text-primary hover:underline cursor-pointer"
          >
            Full EPG
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {recentCards.map((ch) => {
            const pct = ch.programs.now.progressPercent ?? 70;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => onWatchChannel(ch)}
                className="rounded-lg bg-surface-container-lowest border border-outline-variant hover:border-primary overflow-hidden flex flex-col text-left cursor-pointer transition-colors duration-100"
              >
                <div className="relative aspect-video w-full bg-inverse-surface">
                  <BroadcastImage
                    src={ch.posterUrl}
                    alt={ch.name}
                    monogram={ch.monogram}
                    category={ch.category}
                    logoUrl={ch.logoUrl}
                    fallbackLogoUrl={ch.fallbackLogoUrl}
                  />
                  <span className="absolute top-1 left-1 px-2 py-0.5 rounded-full bg-scrim/75 text-on-primary font-mono text-mono-sm tabular-nums">
                    CH {ch.number}
                  </span>
                </div>
                <div className="p-2 flex flex-col gap-1 w-full">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <ChannelMonogram channel={ch} size="sm" />
                    <h3 className="font-body text-title-md text-on-surface truncate">{ch.name}</h3>
                  </div>
                  <span className="font-body text-body-md text-on-surface-variant truncate">
                    {ch.programs.now.title}
                  </span>
                  <div className="h-1 w-full rounded-full bg-surface-container overflow-hidden mt-0.5">
                    <div className="h-full bg-primary" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Mobile Favorite Channels (< md) */}
      <section aria-label="Favorite channels" className="md:hidden flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-headline-sm text-on-surface">Favorites</h2>
          <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
            {channels.filter((c) => c.isFavorite).length} pinned
          </span>
        </div>

        <div className="flex flex-col gap-2">
          {mobileFavorites.map((ch) => (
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
              className="flex items-center justify-between gap-2 p-4 rounded-lg bg-surface-container-lowest border border-outline-variant hover:border-primary cursor-pointer transition-colors duration-100"
            >
              <div className="flex items-center gap-2 min-w-0">
                <ChannelMonogram channel={ch} size="md" />
                <div className="flex flex-col min-w-0">
                  <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                    CH {ch.number} · {ch.quality}
                  </span>
                  <span className="font-body text-title-md text-on-surface truncate">{ch.name}</span>
                  <span className="font-body text-body-md text-on-surface-variant truncate">
                    {ch.programs.now.title} · {ch.programs.now.timeRange}
                  </span>
                </div>
              </div>
              <span className="material-symbols-outlined text-[22px] text-primary shrink-0">
                play_circle
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Tablet & Desktop On Now Grid (md+) */}
      <section aria-label="Featured live channels" className="hidden md:flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-headline-sm text-on-surface">
            <span className="lg:hidden">Recent Channels</span>
            <span className="hidden lg:inline">On Now Across Your Playlist</span>
          </h2>
          <button
            type="button"
            onClick={onOpenEpg}
            className="font-body text-label-lg text-primary hover:underline cursor-pointer"
          >
            <span className="lg:hidden">View EPG Guide</span>
            <span className="hidden lg:inline">Open 3-Hour EPG</span>
          </button>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 md:gap-4 lg:gap-6 items-stretch">
          {recentCards.map((ch) => {
            const pct = ch.programs.now.progressPercent ?? 80;
            return (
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
                className="h-full rounded-lg bg-surface-container-lowest border border-outline-variant hover:border-primary overflow-hidden flex flex-col cursor-pointer transition-colors duration-100 group"
              >
                <div className="relative aspect-video bg-inverse-surface">
                  <BroadcastImage
                    src={ch.posterUrl}
                    alt={ch.name}
                    monogram={ch.monogram}
                    category={ch.category}
                    logoUrl={ch.logoUrl}
                    fallbackLogoUrl={ch.fallbackLogoUrl}
                  />
                  <span className="absolute top-2 left-2 px-2 py-1 rounded-full bg-scrim/75 text-on-primary font-mono text-mono-sm tabular-nums">
                    CH {ch.number} · {ch.quality === '4K UHD' ? '4K UHD' : 'LIVE'}
                  </span>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <ChannelMonogram channel={ch} size="md" />
                    <div className="flex flex-col min-w-0">
                      <h3 className="font-body text-title-md text-on-surface group-hover:text-primary transition-colors truncate">
                        {ch.name}
                      </h3>
                      <p className="font-body text-body-md text-on-surface-variant truncate">
                        {ch.programs.now.title} · {ch.programs.now.timeRange}
                      </p>
                    </div>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-surface-container overflow-hidden">
                    <div className="h-full bg-primary" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              </article>
            );
          })}

          {/* Desktop 3rd card: Clean typographic channel card (matches Stitch Desktop Home) */}
          {thirdCard && (
            <article
              onClick={() => onWatchChannel(thirdCard)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onWatchChannel(thirdCard);
                }
              }}
              className="hidden lg:flex h-full rounded-lg bg-surface-container-lowest border border-outline-variant hover:border-primary p-6 flex-col justify-between gap-4 cursor-pointer transition-colors duration-100 group"
            >
              <div className="flex items-center justify-between gap-2">
                <ChannelMonogram channel={thirdCard} size="lg" />
                <span className="px-2 py-1 rounded-full bg-secondary-soft text-on-secondary-soft font-body text-label-sm">
                  LIVE
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                  CH {thirdCard.number} · {thirdCard.quality}
                </span>
                <h3 className="font-body text-title-md text-on-surface group-hover:text-primary transition-colors">
                  {thirdCard.name}
                </h3>
                <p className="font-body text-body-md text-on-surface-variant">
                  {thirdCard.programs.now.title} · {thirdCard.programs.now.timeRange}
                </p>
              </div>
              <div className="h-1.5 w-full rounded-full bg-surface-container overflow-hidden">
                <div
                  className="h-full bg-primary"
                  style={{ width: `${thirdCard.programs.now.progressPercent ?? 50}%` }}
                />
              </div>
            </article>
          )}
        </div>
      </section>

      {/* Tablet Favorite Channels Grid (md only) */}
      <section aria-label="Favorite channels" className="hidden md:flex lg:hidden flex-col gap-2">
        <h2 className="font-headline text-headline-sm text-on-surface">Favorite Channels</h2>
        <div className="grid grid-cols-2 gap-2">
          {favoriteChannels.slice(0, 2).map((ch) => (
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
              className="flex items-center justify-between gap-2 p-4 rounded-lg bg-surface-container-lowest border border-outline-variant hover:border-primary cursor-pointer transition-colors duration-100"
            >
              <div className="flex items-center gap-2 min-w-0">
                <ChannelMonogram channel={ch} size="md" />
                <div className="flex flex-col min-w-0">
                  <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                    CH {ch.number} · {ch.quality}
                  </span>
                  <span className="font-body text-title-md text-on-surface truncate">{ch.name}</span>
                </div>
              </div>
              <span className="material-symbols-outlined text-[22px] text-primary shrink-0">
                play_circle
              </span>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
};
