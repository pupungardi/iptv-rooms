import React from 'react';
import { Channel, PlaylistSource, ViewId } from '../types/iptv';

interface AppShellProps {
  activeView: ViewId;
  onSelectView: (view: ViewId) => void;
  playlists: PlaylistSource[];
  activePlaylist: PlaylistSource;
  onSelectPlaylist: (playlistId: string) => void;
  onOpenUploadModal: () => void;
  onOpenSearchModal: () => void;
  activeChannel: Channel;
  totalChannelsCount: number;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: ViewId; label: string; icon: string }[] = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'live', label: 'Live TV', icon: 'live_tv' },
  { id: 'player', label: 'Player', icon: 'smart_display' },
  { id: 'playlists', label: 'Playlists', icon: 'playlist_play' },
];

export const AppShell: React.FC<AppShellProps> = ({
  activeView,
  onSelectView,
  playlists,
  activePlaylist,
  onSelectPlaylist,
  onOpenUploadModal,
  onOpenSearchModal,
  activeChannel,
  totalChannelsCount,
  children,
}) => {
  const headerConfig = (() => {
    switch (activeView) {
      case 'home':
        return {
          title: 'Home & Featured Channels',
          badge: `${activePlaylist.name} Active`,
          tabletSub: `${activePlaylist.name} · 20:15 WIB`,
          rightMeta: '20:15 WIB',
          searchAria: 'Search channels',
        };
      case 'live':
        return {
          title: 'Live TV & EPG Guide',
          badge: `${activePlaylist.name} Synced`,
          tabletSub: `Active: ${activePlaylist.name} · 20:15 WIB`,
          rightMeta: '20:15 WIB · 3-Hour Guide',
          searchAria: 'Search channels',
        };
      case 'player':
        return {
          title: 'Live Player',
          badge: `${activeChannel.quality === '4K UHD' ? '4K UHD' : '1080p'} · 50fps Locked`,
          tabletSub: `CH ${activeChannel.number} · ${activeChannel.name} · ${activeChannel.quality}`,
          rightMeta: `CH ${activeChannel.number} · ${activeChannel.name}`,
          searchAria: 'Search channels',
        };
      case 'playlists':
        return {
          title: 'Playlists & M3U Setup',
          badge: `${playlists.length} Sources Loaded · ${totalChannelsCount} Channels`,
          tabletSub: `${playlists.length} Sources · ${totalChannelsCount} Total Channels`,
          rightMeta: 'XMLTV EPG Auto-Sync Enabled',
          searchAria: 'Search playlists',
        };
    }
  })();

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-surface text-on-surface font-body pb-16 md:pb-0">
      {/* Mobile Top App Bar (< md) */}
      <header className="md:hidden sticky top-0 z-20 bg-surface border-b border-outline-variant px-4 py-2 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onSelectView('home')}
          className="flex items-center gap-2 text-left min-w-0"
        >
          <div className="w-8 h-8 rounded-md bg-primary flex items-center justify-center text-on-primary shrink-0">
            <span className="material-symbols-outlined text-[20px]">live_tv</span>
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-headline text-headline-sm text-on-surface leading-none">
              TunerFlow
            </span>
            <span className="font-mono text-mono-sm text-on-surface-variant truncate tabular-nums">
              {activePlaylist.name} · {activePlaylist.reportedChannelCount} CH
            </span>
          </div>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenUploadModal}
            className="shrink-0 inline-flex items-center justify-center gap-1 px-3 py-1.5 min-h-[36px] rounded-full bg-primary text-on-primary font-body text-label-sm transition-colors duration-100 hover:bg-primary-container cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              upload_file
            </span>
            <span>Upload M3U</span>
          </button>

          <button
            type="button"
            onClick={onOpenSearchModal}
            aria-label={headerConfig.searchAria}
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container-lowest text-on-surface border border-outline-variant transition-colors duration-100 hover:bg-surface-container-low cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">search</span>
          </button>
        </div>
      </header>

      {/* Persistent Tablet / Widescreen Sidebar (md+) */}
      <aside className="hidden md:flex sticky top-0 h-screen md:w-52 lg:w-60 shrink-0 bg-surface-container-low border-r border-outline-variant md:p-4 lg:p-6 flex-col justify-between gap-6 lg:gap-8 overflow-y-auto">
        <div className="flex flex-col gap-6 lg:gap-8">
          <button
            type="button"
            onClick={() => onSelectView('home')}
            className="flex items-center gap-2 px-1 text-left cursor-pointer"
          >
            <div className="w-9 h-9 lg:w-10 lg:h-10 rounded-md bg-primary flex items-center justify-center text-on-primary shrink-0">
              <span className="material-symbols-outlined text-[20px] lg:text-[22px]">live_tv</span>
            </div>
            <div className="flex flex-col">
              <span className="font-headline text-headline-sm text-on-surface leading-tight">
                TunerFlow
              </span>
              <span className="hidden lg:block font-mono text-mono-sm text-on-surface-variant">
                Widescreen TV
              </span>
            </div>
          </button>

          <nav aria-label="Primary navigation" className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectView(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex items-center gap-2 px-4 py-2 rounded-full font-body text-label-lg transition-colors duration-100 cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                  }`}
                >
                  <span
                    className="material-symbols-outlined text-[20px]"
                    style={isActive ? { fontVariationSettings: "'FILL' 1" } : undefined}
                  >
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex flex-col gap-1.5 lg:gap-2 pt-4 border-t border-outline-variant">
            <span className="px-2 lg:px-2 font-body text-label-sm text-on-surface-variant uppercase tracking-wide">
              <span className="lg:hidden">LOADED PLAYLISTS</span>
              <span className="hidden lg:inline">M3U SOURCES</span>
            </span>

            {playlists.map((pl) => {
              const isSelected = pl.id === activePlaylist.id;
              return (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => onSelectPlaylist(pl.id)}
                  className={`flex items-center justify-between md:px-2 md:py-1.5 lg:px-4 lg:py-2 rounded-md font-body md:text-label-sm lg:text-label-lg transition-colors duration-100 cursor-pointer text-left ${
                    isSelected
                      ? 'bg-surface-container-lowest border border-primary text-on-surface'
                      : 'text-on-surface-variant hover:bg-surface-container border border-transparent'
                  }`}
                >
                  <span className="truncate pr-2">{pl.name}</span>
                  <span
                    className={`font-mono text-mono-sm tabular-nums shrink-0 ${
                      isSelected ? 'text-primary' : ''
                    }`}
                  >
                    {pl.reportedChannelCount}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenUploadModal}
          className="w-full inline-flex items-center justify-center gap-2 px-4 lg:px-6 py-2.5 rounded-full bg-primary text-on-primary font-body text-label-lg transition-colors duration-100 hover:bg-primary-container cursor-pointer whitespace-nowrap shrink-0"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            upload_file
          </span>
          <span>Upload M3U</span>
        </button>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Tablet & Desktop Sticky Top Utility Bar */}
        <header className="hidden md:flex sticky top-0 z-10 bg-surface border-b border-outline-variant md:px-6 lg:px-8 py-4 items-center justify-between gap-6">
          <div className="flex flex-col lg:flex-row lg:items-center lg:gap-6 min-w-0">
            <h1 className="font-headline text-headline-md text-on-surface truncate">
              {headerConfig.title}
            </h1>
            <span className="lg:hidden font-mono text-mono-sm text-on-surface-variant tabular-nums">
              {headerConfig.tabletSub}
            </span>
            <div className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-success-container text-on-success-container font-body text-label-sm whitespace-nowrap shrink-0">
              <span className="material-symbols-outlined text-[14px]">check_circle</span>
              <span>{headerConfig.badge}</span>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden lg:inline font-mono text-mono-md text-on-surface-variant tabular-nums whitespace-nowrap">
              {headerConfig.rightMeta}
            </span>
            <button
              type="button"
              onClick={onOpenSearchModal}
              aria-label={headerConfig.searchAria}
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface-container-lowest text-on-surface border border-outline-variant transition-colors duration-100 hover:bg-surface-container-low cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">search</span>
            </button>
          </div>
        </header>

        {children}
      </div>

      {/* Mobile Fixed Bottom Navigation Bar (< md) */}
      <nav
        aria-label="Main navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-20 bg-surface-container-lowest border-t border-outline-variant px-4 py-2 grid grid-cols-4 gap-1"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 py-0.5 cursor-pointer transition-colors duration-100 ${
                isActive ? 'text-primary' : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <span
                className="material-symbols-outlined text-[22px]"
                style={isActive ? { fontVariationSettings: "'FILL' 1" } : undefined}
              >
                {item.icon}
              </span>
              <span className="font-body text-label-sm">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
