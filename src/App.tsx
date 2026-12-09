import React, { useEffect, useMemo, useState } from 'react';
import {
  CHANNEL_LOGO_BY_ID,
  CHANNEL_STREAM_BY_ID,
  DEFAULT_PLAYLISTS,
  PLAYLIST_META_BY_ID,
} from './data/defaultData';
import { Channel, PlaylistSource, ViewId } from './types/iptv';
import { parseM3UContent } from './utils/m3uParser';
import { enrichChannelsWithIptvLogos, resolveKnownLogo } from './utils/logoResolver';
import { buildProxyUrl } from './utils/streamProxy';
import { AppShell } from './components/AppShell';
import { HomeView } from './components/HomeView';
import { LiveTvEpgView } from './components/LiveTvEpgView';
import { PlayerView } from './components/PlayerView';
import { PlaylistsView } from './components/PlaylistsView';
import { UploadM3UModal } from './components/UploadM3UModal';
import { SearchModal } from './components/SearchModal';

const STORAGE_KEY_PLAYLISTS = 'tunerflow_playlists_v1';
const STORAGE_KEY_ACTIVE_PL = 'tunerflow_active_playlist_v1';

function readInitialView(): ViewId {
  const hash = window.location.hash.replace('#', '').toLowerCase();
  if (hash === 'live' || hash === 'player' || hash === 'playlists' || hash === 'home') {
    return hash;
  }
  return 'home';
}

function mergeBuiltInChannels(
  playlistId: string,
  remoteChannels: Channel[],
  targetCount: number
): Channel[] {
  const base =
    DEFAULT_PLAYLISTS.find((d) => d.id === playlistId)?.channels || [];
  const usedUrls = new Set(base.map((c) => c.streamUrl));
  const usedNames = new Set(base.map((c) => c.name.toLowerCase()));
  const extras: Channel[] = [];

  for (const ch of remoteChannels) {
    if (base.length + extras.length >= targetCount) break;
    if (usedUrls.has(ch.streamUrl) || usedNames.has(ch.name.toLowerCase())) {
      continue;
    }
    usedUrls.add(ch.streamUrl);
    usedNames.add(ch.name.toLowerCase());
    extras.push({
      ...ch,
      isFavorite: false,
      isFeatured: false,
    });
  }

  return [...base, ...extras];
}

export default function App() {
  const [playlists, setPlaylists] = useState<PlaylistSource[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_PLAYLISTS);
      if (saved) {
        const parsed = JSON.parse(saved) as PlaylistSource[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((pl) => {
            const meta = PLAYLIST_META_BY_ID[pl.id];
            const baseDefault = DEFAULT_PLAYLISTS.find((d) => d.id === pl.id);
            const existingIds = new Set(pl.channels.map((c) => c.id));
            const existingNames = new Set(pl.channels.map((c) => c.name.trim().toLowerCase()));
            const missingDefaults = baseDefault
              ? baseDefault.channels.filter(
                  (c) => !existingIds.has(c.id) && !existingNames.has(c.name.trim().toLowerCase())
                )
              : [];
            const trimmedExisting =
              meta && missingDefaults.length > 0 && pl.channels.length + missingDefaults.length > meta.targetCount
                ? pl.channels.slice(0, Math.max(0, meta.targetCount - missingDefaults.length))
                : pl.channels;
            const mergedBase = [...trimmedExisting, ...missingDefaults];

            const hydratedRaw = mergedBase.map((ch) => {
              const official = CHANNEL_LOGO_BY_ID[ch.id];
              const realStream = CHANNEL_STREAM_BY_ID[ch.id];
              const known = resolveKnownLogo(ch.name, ch.tvgId);
              const rawStream =
                realStream ||
                (ch.streamUrl?.includes('test-streams.mux.dev')
                  ? CHANNEL_STREAM_BY_ID['ch-101']
                  : ch.streamUrl);
              const normalizedStream = /video\.detik\.com\/livecnbc\/smil:cnbctv\/chunklist_/i.test(
                rawStream || ''
              )
                ? 'https://video.detik.com/livecnbc/smil:cnbctv/playlist.m3u8'
                : /video\.detik\.com\/livecnn\/smil:cnntv\/chunklist_/i.test(rawStream || '')
                  ? 'https://video.detik.com/livecnn/smil:cnntv/playlist.m3u8'
                  : rawStream;
              const isCnnOrCnbcId = /^(cnn|cnbc)\s*indonesia$/i.test(ch.name.trim());
              return {
                ...ch,
                category: isCnnOrCnbcId ? 'News' : ch.category,
                streamUrl: normalizedStream,
                logoUrl: official?.url || ch.logoUrl || known?.url,
                fallbackLogoUrl: official?.fallback || ch.fallbackLogoUrl || known?.url || known?.fallback,
                healthStatus: ch.healthStatus === 'checking' ? 'untested' : ch.healthStatus,
              };
            });

            const hydratedChannels = meta
              ? hydratedRaw.slice(0, meta.targetCount)
              : hydratedRaw;

            return {
              ...pl,
              importType: meta ? 'url' : pl.importType,
              sourceLabel: meta?.sourceLabel || pl.sourceLabel,
              sourceUrl: meta?.sourceUrl || pl.sourceUrl,
              epgUrl: meta?.epgUrl || pl.epgUrl,
              reportedChannelCount: hydratedChannels.length,
              channels: hydratedChannels,
            };
          });
        }
      }
    } catch {
      // Ignore invalid localStorage
    }
    return DEFAULT_PLAYLISTS;
  });

  const [activePlaylistId, setActivePlaylistId] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_ACTIVE_PL);
      if (saved) return saved;
    } catch {
      // Ignore
    }
    return DEFAULT_PLAYLISTS[0].id;
  });

  const [activeView, setActiveView] = useState<ViewId>(readInitialView);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);

  const activePlaylist = useMemo(() => {
    return playlists.find((p) => p.id === activePlaylistId) || playlists[0] || DEFAULT_PLAYLISTS[0];
  }, [playlists, activePlaylistId]);

  const [activeChannelId, setActiveChannelId] = useState<string>(
    () => activePlaylist.channels[0]?.id || DEFAULT_PLAYLISTS[0].channels[0].id
  );

  const activeChannel = useMemo(() => {
    return (
      activePlaylist.channels.find((c) => c.id === activeChannelId) ||
      activePlaylist.channels[0] ||
      DEFAULT_PLAYLISTS[0].channels[0]
    );
  }, [activePlaylist, activeChannelId]);

  const totalChannelsCount = useMemo(
    () => playlists.reduce((acc, p) => acc + p.reportedChannelCount, 0),
    [playlists]
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_PLAYLISTS, JSON.stringify(playlists));
    } catch {
      // Ignore storage quota errors
    }
  }, [playlists]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_ACTIVE_PL, activePlaylist.id);
    } catch {
      // Ignore
    }
  }, [activePlaylist.id]);

  useEffect(() => {
    const onHashChange = () => {
      setActiveView(readInitialView());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const syncBuiltIns = async () => {
      const updates = await Promise.all(
        DEFAULT_PLAYLISTS.map(async (defPl) => {
          const meta = PLAYLIST_META_BY_ID[defPl.id];
          const existing = playlists.find((p) => p.id === defPl.id);
          if (!meta || !existing) return null;
          if (existing.channels.length >= meta.targetCount) return null;

          try {
            const res = await fetch(meta.sourceUrl);
            if (!res.ok) return null;
            const text = await res.text();
            const parsed = parseM3UContent(text, undefined, {
              browserPlayableOnly: true,
              maxChannels: meta.targetCount + 10,
              startChannelNumber: 501,
              idPrefix: `live-${defPl.id}`,
            });
            if (parsed.channels.length === 0) return null;
            const merged = mergeBuiltInChannels(defPl.id, parsed.channels, meta.targetCount);
            const enriched = await enrichChannelsWithIptvLogos(merged);
            return { id: defPl.id, channels: enriched };
          } catch {
            return null;
          }
        })
      );

      if (cancelled) return;

      const byId = new Map(
        updates.filter((u): u is { id: string; channels: Channel[] } => Boolean(u)).map((u) => [u.id, u.channels])
      );

      if (byId.size > 0) {
        setPlaylists((prev) =>
          prev.map((pl) => {
            const nextChannels = byId.get(pl.id);
            if (!nextChannels) return pl;
            return {
              ...pl,
              channels: nextChannels,
              reportedChannelCount: nextChannels.length,
              lastSyncedLabel: 'Synced live · iptv-org',
            };
          })
        );
      }
    };

    syncBuiltIns();

    return () => {
      cancelled = true;
    };
    // Run once on initial mount to populate built-in iptv-org playlists
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectView = (view: ViewId) => {
    setActiveView(view);
    if (window.location.hash !== `#${view}`) {
      window.history.replaceState(null, '', `#${view}`);
    }
  };

  const handleSelectPlaylist = (playlistId: string) => {
    setActivePlaylistId(playlistId);
    const target = playlists.find((p) => p.id === playlistId);
    if (target?.channels[0]) {
      setActiveChannelId(target.channels[0].id);
    }
  };

  const handleWatchChannel = (channel: Channel) => {
    setActiveChannelId(channel.id);
    handleSelectView('player');
  };

  const handleImportPlaylist = (newPlaylist: PlaylistSource) => {
    const normalized: PlaylistSource = {
      ...newPlaylist,
      reportedChannelCount: newPlaylist.channels.length,
    };
    setPlaylists((prev) => [normalized, ...prev]);
    setActivePlaylistId(normalized.id);
    if (normalized.channels[0]) {
      setActiveChannelId(normalized.channels[0].id);
    }

    enrichChannelsWithIptvLogos(normalized.channels).then((enriched) => {
      if (enriched === normalized.channels) return;
      setPlaylists((prev) =>
        prev.map((pl) => (pl.id === normalized.id ? { ...pl, channels: enriched } : pl))
      );
    });
  };

  const handleRefreshPlaylist = async (id: string) => {
    const target = playlists.find((pl) => pl.id === id);
    if (target?.sourceUrl) {
      try {
        let text: string | null = null;
        if (target.sourceUrl.startsWith('http://')) {
          const res = await fetch(buildProxyUrl(target.sourceUrl));
          if (res.ok) text = await res.text();
        } else {
          try {
            const res = await fetch(target.sourceUrl);
            if (res.ok) text = await res.text();
          } catch {
            const proxyRes = await fetch(buildProxyUrl(target.sourceUrl));
            if (proxyRes.ok) text = await proxyRes.text();
          }
        }
        if (text) {
          const meta = PLAYLIST_META_BY_ID[id];
          const parsed = parseM3UContent(text, undefined, {
            browserPlayableOnly: Boolean(meta),
            skipGeoBlocked: true,
            maxChannels: meta ? meta.targetCount + 10 : 60,
            startChannelNumber: meta ? 501 : 101,
            idPrefix: `sync-${id}-${Date.now()}`,
            sourceUrl: target.sourceUrl,
            fallbackChannelName: target.name,
          });
          if (parsed.channels.length > 0) {
            const nextChannels = meta
              ? mergeBuiltInChannels(id, parsed.channels, meta.targetCount)
              : parsed.channels;
            const enriched = await enrichChannelsWithIptvLogos(nextChannels);
            setPlaylists((prev) =>
              prev.map((pl) =>
                pl.id === id
                  ? {
                      ...pl,
                      channels: enriched,
                      reportedChannelCount: enriched.length,
                      lastSyncedLabel: 'Live M3U synced just now',
                    }
                  : pl
              )
            );
            return;
          }
        }
      } catch {
        // Fall through to timestamp sync update
      }
    }

    setPlaylists((prev) =>
      prev.map((pl) =>
        pl.id === id
          ? {
              ...pl,
              reportedChannelCount: pl.channels.length,
              lastSyncedLabel: 'EPG synced just now',
            }
          : pl
      )
    );
  };

  const handleDeletePlaylist = (id: string) => {
    setPlaylists((prev) => {
      const next = prev.filter((pl) => pl.id !== id);
      if (next.length === 0) return DEFAULT_PLAYLISTS;
      if (activePlaylistId === id) {
        setActivePlaylistId(next[0].id);
        if (next[0].channels[0]) {
          setActiveChannelId(next[0].channels[0].id);
        }
      }
      return next;
    });
  };

  const handleUpdatePlaylistChannels = (playlistId: string, nextChannels: Channel[]) => {
    setPlaylists((prev) =>
      prev.map((pl) =>
        pl.id === playlistId
          ? {
              ...pl,
              channels: nextChannels,
              reportedChannelCount: nextChannels.length,
            }
          : pl
      )
    );
  };

  return (
    <AppShell
      activeView={activeView}
      onSelectView={handleSelectView}
      playlists={playlists}
      activePlaylist={activePlaylist}
      onSelectPlaylist={handleSelectPlaylist}
      onOpenUploadModal={() => setUploadModalOpen(true)}
      onOpenSearchModal={() => setSearchModalOpen(true)}
      activeChannel={activeChannel}
      totalChannelsCount={totalChannelsCount}
    >
      {activeView === 'home' && (
        <HomeView
          activePlaylist={activePlaylist}
          activeChannel={activeChannel}
          onWatchChannel={handleWatchChannel}
          onOpenEpg={() => handleSelectView('live')}
        />
      )}

      {activeView === 'live' && (
        <LiveTvEpgView
          activePlaylist={activePlaylist}
          activeChannel={activeChannel}
          onSelectChannel={(ch) => setActiveChannelId(ch.id)}
          onWatchChannel={handleWatchChannel}
        />
      )}

      {activeView === 'player' && (
        <PlayerView
          activePlaylist={activePlaylist}
          activeChannel={activeChannel}
          onSelectChannel={(ch) => setActiveChannelId(ch.id)}
          onOpenEpg={() => handleSelectView('live')}
        />
      )}

      {activeView === 'playlists' && (
        <PlaylistsView
          playlists={playlists}
          activePlaylistId={activePlaylist.id}
          onActivatePlaylist={handleSelectPlaylist}
          onRefreshPlaylist={handleRefreshPlaylist}
          onDeletePlaylist={handleDeletePlaylist}
          onImportPlaylist={handleImportPlaylist}
          onUpdatePlaylistChannels={handleUpdatePlaylistChannels}
          onWatchChannel={handleWatchChannel}
        />
      )}

      <UploadM3UModal
        isOpen={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        onImportPlaylist={handleImportPlaylist}
        onOpenFullSetup={() => handleSelectView('playlists')}
      />

      <SearchModal
        isOpen={searchModalOpen}
        onClose={() => setSearchModalOpen(false)}
        playlists={playlists}
        activePlaylist={activePlaylist}
        onSelectChannel={(ch, plId) => {
          setActivePlaylistId(plId);
          setActiveChannelId(ch.id);
          handleSelectView('player');
        }}
      />
    </AppShell>
  );
}
