import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Channel, PlaylistSource } from '../types/iptv';
import { ChannelMonogram } from './ChannelMonogram';

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  playlists: PlaylistSource[];
  activePlaylist: PlaylistSource;
  onSelectChannel: (channel: Channel, playlistId: string) => void;
}

export const SearchModal: React.FC<SearchModalProps> = ({
  isOpen,
  onClose,
  playlists,
  activePlaylist,
  onSelectChannel,
}) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const seen = new Set<string>();
    const items: { channel: Channel; playlist: PlaylistSource }[] = [];

    // Prioritize active playlist first
    const ordered = [
      activePlaylist,
      ...playlists.filter((p) => p.id !== activePlaylist.id),
    ];

    for (const pl of ordered) {
      for (const ch of pl.channels) {
        const key = `${pl.id}-${ch.id}`;
        if (seen.has(key)) continue;
        if (
          !q ||
          ch.name.toLowerCase().includes(q) ||
          ch.number.toLowerCase().includes(q) ||
          ch.category.toLowerCase().includes(q) ||
          ch.programs.now.title.toLowerCase().includes(q)
        ) {
          seen.add(key);
          items.push({ channel: ch, playlist: pl });
        }
      }
    }
    return items.slice(0, 12);
  }, [query, playlists, activePlaylist]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-40 bg-scrim/50 flex items-start justify-center p-4 md:p-8 pt-12 md:pt-20"
      role="dialog"
      aria-modal="true"
      aria-label="Search channels and programs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-xl bg-surface-container-lowest border border-outline-variant overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-outline-variant">
          <span className="material-symbols-outlined text-[20px] text-primary">search</span>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search channels, numbers, categories, or live programs..."
            className="flex-1 bg-transparent border-none p-0 font-body text-body-lg text-on-surface placeholder:text-outline focus:outline-none focus:ring-0"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="w-8 h-8 rounded-full bg-surface-container text-on-surface flex items-center justify-center hover:bg-surface-container-high cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-3 flex flex-col gap-2">
          {results.length === 0 ? (
            <div className="py-8 text-center font-body text-body-md text-on-surface-variant">
              No channels or programs found matching "{query}".
            </div>
          ) : (
            results.map(({ channel, playlist }) => (
              <button
                key={`${playlist.id}-${channel.id}`}
                type="button"
                onClick={() => {
                  onSelectChannel(channel, playlist.id);
                  onClose();
                }}
                className="w-full p-3 rounded-lg bg-surface-container-low hover:bg-primary-soft border border-outline-variant hover:border-primary flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <ChannelMonogram channel={channel} size="md" />
                  <div className="flex flex-col min-w-0">
                    <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                      CH {channel.number} · {channel.category} · {playlist.name}
                    </span>
                    <span className="font-body text-title-md text-on-surface truncate">
                      {channel.name}
                    </span>
                    <span className="font-body text-body-md text-on-surface-variant truncate">
                      On Now: {channel.programs.now.title}
                    </span>
                  </div>
                </div>
                <span className="material-symbols-outlined text-[22px] text-primary shrink-0">
                  play_circle
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
