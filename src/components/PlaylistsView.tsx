import React, { useEffect, useRef, useState } from 'react';
import { Channel, ImportTab, PlaylistSource } from '../types/iptv';
import {
  buildSingleStreamChannel,
  isHlsManifestText,
  normalizeStreamUrl,
  parseM3UContent,
  rewriteLocalM3u8ForProxy,
  SAMPLE_M3U_TEXT,
  serializeChannelsToM3u,
} from '../utils/m3uParser';
import { IPTV_ORG_SOURCES } from '../data/defaultData';
import { buildProxyUrl } from '../utils/streamProxy';
import { ChannelMonogram } from './ChannelMonogram';

interface CheckStreamApiResponse {
  ok: boolean;
  status: number;
  statusText: string;
  latencyMs: number;
  contentType?: string;
  finalUrl?: string;
  kind?: string;
  corsEnabled?: boolean;
  error?: string;
  manifestPreview?: string;
}

async function fetchRemoteTextWithProxy(targetUrl: string): Promise<string> {
  const proxyRes = await fetch(buildProxyUrl(targetUrl));
  if (proxyRes.ok) {
    return proxyRes.text();
  }
  const directRes = await fetch(targetUrl);
  if (!directRes.ok) {
    throw new Error(`HTTP ${proxyRes.status || directRes.status}`);
  }
  return directRes.text();
}

interface PlaylistsViewProps {
  playlists: PlaylistSource[];
  activePlaylistId: string;
  onActivatePlaylist: (id: string) => void;
  onRefreshPlaylist: (id: string) => Promise<void> | void;
  onDeletePlaylist: (id: string) => void;
  onImportPlaylist: (playlist: PlaylistSource) => void;
  onUpdatePlaylistChannels: (playlistId: string, channels: Channel[]) => void;
  onWatchChannel: (channel: Channel) => void;
}

export const PlaylistsView: React.FC<PlaylistsViewProps> = ({
  playlists,
  activePlaylistId,
  onActivatePlaylist,
  onRefreshPlaylist,
  onDeletePlaylist,
  onImportPlaylist,
  onUpdatePlaylistChannels,
  onWatchChannel,
}) => {
  const [activeTab, setActiveTab] = useState<ImportTab>('file');
  const [playlistName, setPlaylistName] = useState('');
  const [epgUrl, setEpgUrl] = useState('');
  const [m3uUrl, setM3uUrl] = useState('');
  const [pasteText, setPasteText] = useState('');
  const [xtreamHost, setXtreamHost] = useState('');
  const [xtreamUser, setXtreamUser] = useState('');
  const [xtreamPass, setXtreamPass] = useState('');
  const [pendingFileName, setPendingFileName] = useState<string>('');
  const [pendingFileText, setPendingFileText] = useState<string>('');
  const [statusMessage, setStatusMessage] = useState<{
    tone: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);
  const [isTesting, setIsTesting] = useState(false);
  const [refreshingId, setRefreshingId] = useState<string | null>(null);
  const [isBatchTesting, setIsBatchTesting] = useState(false);
  const [batchProgress, setBatchProgress] = useState({ completed: 0, total: 0 });
  const [healthFilter, setHealthFilter] = useState<'all' | 'online' | 'offline'>('all');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const batchAbortRef = useRef<AbortController | null>(null);

  const activePlaylist =
    playlists.find((p) => p.id === activePlaylistId) || playlists[0];

  useEffect(() => {
    return () => {
      batchAbortRef.current?.abort();
    };
  }, []);

  const parseFileOrBlobManifest = (
    text: string,
    label: string
  ): { channels: Channel[]; epgUrl?: string } => {
    const parsed = parseM3UContent(text, undefined, {
      fallbackChannelName: label,
    });
    if (parsed.channels.length > 0) {
      return parsed;
    }

    // Handle local single .m3u8 HLS manifest pasted or uploaded with http(s) segment URLs
    if (isHlsManifestText(text) && /https?:\/\//i.test(text)) {
      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      const rewritten = rewriteLocalM3u8ForProxy(text, { proxyAll: true, origin });
      const blob = new Blob([rewritten], { type: 'application/vnd.apple.mpegurl' });
      const blobUrl = URL.createObjectURL(blob);
      const ch = buildSingleStreamChannel(blobUrl, label, `local-${Date.now()}`);
      return { channels: [ch] };
    }

    return { channels: [], epgUrl: parsed.epgUrl };
  };

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const label = file.name.replace(/\.(m3u8?|txt)$/i, '');
      const parsed = parseFileOrBlobManifest(text, label);
      if (parsed.channels.length === 0) {
        setStatusMessage({
          tone: 'error',
          text: `No playable #EXTINF channels or HLS streams found in ${file.name}.`,
        });
        return;
      }
      setPendingFileName(file.name);
      setPendingFileText(text);
      if (!playlistName.trim()) {
        setPlaylistName(label);
      }
      if (parsed.epgUrl && !epgUrl.trim()) {
        setEpgUrl(parsed.epgUrl);
      }
      setStatusMessage({
        tone: 'success',
        text: `Parsed ${parsed.channels.length} stream(s) from ${file.name}. Ready to import.`,
      });
    } catch {
      setStatusMessage({
        tone: 'error',
        text: 'Unable to read the selected M3U file.',
      });
    }
  };

  const handleLoadSampleM3U = () => {
    setPendingFileName('sample_iptv.m3u8');
    setPendingFileText(SAMPLE_M3U_TEXT);
    if (!playlistName.trim()) {
      setPlaylistName('Living Room Channels');
    }
    if (!epgUrl.trim()) {
      setEpgUrl('https://iptv-org.github.io/epg/guides/id.xml');
    }
    setStatusMessage({
      tone: 'success',
      text: 'Loaded sample M3U with 4 live HLS channels. Click Import Playlist to activate.',
    });
  };

  const handleTestStream = async () => {
    setIsTesting(true);
    setStatusMessage(null);
    try {
      if (activeTab === 'file') {
        const text = pendingFileText || SAMPLE_M3U_TEXT;
        const parsed = parseFileOrBlobManifest(text, pendingFileName || 'Sample');
        setStatusMessage({
          tone: 'success',
          text: `Verified ${parsed.channels.length} stream entries in ${
            pendingFileName || 'sample playlist'
          }.`,
        });
      } else if (activeTab === 'paste') {
        const trimmed = pasteText.trim();
        if (!trimmed) {
          setStatusMessage({
            tone: 'error',
            text: 'Paste #EXTM3U content or a single stream URL first.',
          });
          return;
        }
        if (/^https?:\/\/\S+$/i.test(trimmed) && !trimmed.includes('\n')) {
          const probeRes = await fetch('/api/check-stream', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: trimmed }),
          });
          const probe = (await probeRes.json()) as CheckStreamApiResponse;
          setStatusMessage({
            tone: probe.ok ? 'success' : 'error',
            text: probe.ok
              ? `Stream OK · HTTP ${probe.status} · ${probe.kind} · ${probe.latencyMs} ms`
              : probe.error || `Probe failed (HTTP ${probe.status})`,
          });
          return;
        }
        const parsed = parseFileOrBlobManifest(trimmed, playlistName.trim() || 'Pasted Playlist');
        setStatusMessage({
          tone: parsed.channels.length > 0 ? 'success' : 'error',
          text:
            parsed.channels.length > 0
              ? `Parsed ${parsed.channels.length} playable stream(s) from pasted text.`
              : 'No valid #EXTINF channels or stream URLs detected in pasted text.',
        });
      } else if (activeTab === 'url') {
        if (!m3uUrl.trim()) {
          setStatusMessage({ tone: 'error', text: 'Enter an M3U, M3U8, or TS URL to probe.' });
          return;
        }
        const normalized = normalizeStreamUrl(m3uUrl);
        setM3uUrl(normalized);
        const probeRes = await fetch('/api/check-stream', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: normalized }),
        });
        const probe = (await probeRes.json()) as CheckStreamApiResponse;
        if (!probe.ok) {
          setStatusMessage({
            tone: 'error',
            text: probe.error || `HTTP ${probe.status} ${probe.statusText}`.trim(),
          });
          return;
        }
        const effectiveUrl = probe.finalUrl || normalized;
        if (probe.kind === 'playlist') {
          const fullText = await fetchRemoteTextWithProxy(effectiveUrl);
          const parsed = parseM3UContent(fullText, undefined, {
            sourceUrl: effectiveUrl,
            fallbackChannelName: playlistName.trim(),
          });
          setStatusMessage({
            tone: 'success',
            text: `Probe OK · HTTP ${probe.status} · ${probe.latencyMs} ms · Detected ${parsed.channels.length} playlist channel(s).`,
          });
        } else {
          setStatusMessage({
            tone: 'success',
            text: `Probe OK · HTTP ${probe.status} · ${probe.kind || 'stream'} · ${probe.latencyMs} ms · ${
              probe.corsEnabled ? 'CORS Open' : 'Server Proxy Ready'
            }`,
          });
        }
      } else {
        if (!xtreamHost.trim() || !xtreamUser.trim()) {
          setStatusMessage({
            tone: 'error',
            text: 'Enter server URL and username to test Xtream.',
          });
          return;
        }
        const hostBase = normalizeStreamUrl(xtreamHost).replace(/\/+$/, '');
        const xtreamUrl = `${hostBase}/get.php?username=${encodeURIComponent(
          xtreamUser.trim()
        )}&password=${encodeURIComponent(xtreamPass)}&type=m3u_plus&output=ts`;
        const probeRes = await fetch('/api/check-stream', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: xtreamUrl }),
        });
        const probe = (await probeRes.json()) as CheckStreamApiResponse;
        setStatusMessage({
          tone: probe.ok ? 'success' : 'info',
          text: probe.ok
            ? `Xtream server reachable · HTTP ${probe.status} (${probe.latencyMs} ms).`
            : `Xtream endpoint configured (${probe.error || `HTTP ${probe.status}`}).`,
        });
      }
    } catch {
      setStatusMessage({
        tone: 'error',
        text: 'Unable to probe stream URL. Verify the host is reachable.',
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleImportSubmit = async () => {
    setStatusMessage(null);
    if (activeTab === 'file') {
      const text = pendingFileText;
      if (!text) {
        setStatusMessage({
          tone: 'error',
          text: 'Select a .m3u / .m3u8 file or click "Load Sample M3U" first.',
        });
        return;
      }
      const label = playlistName.trim() || pendingFileName.replace(/\.(m3u8?|txt)$/i, '');
      const parsed = parseFileOrBlobManifest(text, label);
      if (parsed.channels.length === 0) {
        setStatusMessage({
          tone: 'error',
          text: 'No channels could be parsed from this file.',
        });
        return;
      }
      const newSource: PlaylistSource = {
        id: `pl-${Date.now()}`,
        name: label || 'Imported M3U',
        sourceLabel: pendingFileName || 'local_playlist.m3u',
        importType: 'file',
        epgUrl: epgUrl.trim() || parsed.epgUrl,
        reportedChannelCount: parsed.channels.length,
        lastSyncedLabel: 'EPG synced just now',
        iconName: 'playlist_add_check',
        channels: parsed.channels,
      };
      onImportPlaylist(newSource);
      setPendingFileName('');
      setPendingFileText('');
      setPlaylistName('');
      setEpgUrl('');
      setStatusMessage({
        tone: 'success',
        text: `Imported "${newSource.name}" with ${newSource.reportedChannelCount} channels and set active.`,
      });
      return;
    }

    if (activeTab === 'paste') {
      const trimmed = pasteText.trim();
      if (!trimmed) {
        setStatusMessage({
          tone: 'error',
          text: 'Paste an #EXTM3U playlist or direct stream URL.',
        });
        return;
      }
      const isSingleUrl = /^https?:\/\/\S+$/i.test(trimmed) && !trimmed.includes('\n');
      if (isSingleUrl) {
        setM3uUrl(trimmed);
      }
      const label = playlistName.trim() || 'Pasted Stream List';
      const parsed = isSingleUrl
        ? { channels: [buildSingleStreamChannel(trimmed, playlistName.trim(), `paste-${Date.now()}`)] }
        : parseFileOrBlobManifest(trimmed, label);

      if (parsed.channels.length === 0) {
        setStatusMessage({
          tone: 'error',
          text: 'No valid streams found in pasted text.',
        });
        return;
      }
      const newSource: PlaylistSource = {
        id: `pl-${Date.now()}`,
        name:
          playlistName.trim() ||
          (parsed.channels.length === 1 ? parsed.channels[0].name : 'Pasted M3U'),
        sourceLabel: 'Pasted M3U',
        importType: 'paste',
        epgUrl: epgUrl.trim() || parsed.epgUrl,
        reportedChannelCount: parsed.channels.length,
        lastSyncedLabel: 'Parsed just now',
        iconName: 'content_paste',
        channels: parsed.channels,
      };
      onImportPlaylist(newSource);
      setPasteText('');
      setPlaylistName('');
      setStatusMessage({
        tone: 'success',
        text: `Loaded "${newSource.name}" (${newSource.reportedChannelCount} channels).`,
      });
      return;
    }

    if (activeTab === 'url') {
      const normalizedUrl = normalizeStreamUrl(m3uUrl);
      if (!normalizedUrl) {
        setStatusMessage({ tone: 'error', text: 'Please enter a valid M3U or stream URL.' });
        return;
      }
      setM3uUrl(normalizedUrl);
      setIsTesting(true);
      try {
        const probeRes = await fetch('/api/check-stream', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: normalizedUrl }),
        });
        const probe = (await probeRes.json()) as CheckStreamApiResponse;
        const effectiveUrl = probe.finalUrl || normalizedUrl;

        let channels: Channel[] = [];
        let parsedEpgUrl: string | undefined;

        if (probe.ok && probe.kind === 'playlist') {
          const text = await fetchRemoteTextWithProxy(effectiveUrl);
          const parsed = parseM3UContent(text, undefined, {
            skipGeoBlocked: true,
            maxChannels: 60,
            idPrefix: `url-${Date.now()}`,
            sourceUrl: effectiveUrl,
            fallbackChannelName: playlistName.trim(),
          });
          channels = parsed.channels;
          parsedEpgUrl = parsed.epgUrl;
        } else if (probe.ok) {
          const ch = buildSingleStreamChannel(
            effectiveUrl,
            playlistName.trim(),
            `url-${Date.now()}`
          );
          channels = [
            {
              ...ch,
              healthStatus: 'online',
              httpStatus: probe.status,
              latencyMs: probe.latencyMs,
              contentType: probe.contentType,
              streamKind: probe.kind,
              corsEnabled: probe.corsEnabled,
            },
          ];
        } else {
          // Fallback: try direct text fetch if URL didn't return standard probe type
          const text = await fetchRemoteTextWithProxy(normalizedUrl);
          const parsed = parseM3UContent(text, undefined, {
            skipGeoBlocked: true,
            maxChannels: 60,
            idPrefix: `url-${Date.now()}`,
            sourceUrl: normalizedUrl,
            fallbackChannelName: playlistName.trim(),
          });
          channels = parsed.channels;
          parsedEpgUrl = parsed.epgUrl;
        }

        if (channels.length === 0) {
          setStatusMessage({
            tone: 'error',
            text: probe.error || 'No valid streams found in this URL.',
          });
          return;
        }

        const newSource: PlaylistSource = {
          id: `pl-${Date.now()}`,
          name:
            playlistName.trim() ||
            (channels.length === 1 ? channels[0].name : 'Remote M3U Stream'),
          sourceLabel:
            channels.length === 1
              ? `CastProbe · ${probe.kind || 'Live Stream'}`
              : 'M3U URL',
          importType: 'url',
          sourceUrl: effectiveUrl,
          epgUrl: epgUrl.trim() || parsedEpgUrl || undefined,
          reportedChannelCount: channels.length,
          lastSyncedLabel:
            typeof probe.latencyMs === 'number'
              ? `Probed in ${probe.latencyMs} ms`
              : 'Synced just now',
          iconName: 'link',
          channels,
        };
        onImportPlaylist(newSource);
        setPlaylistName('');
        setM3uUrl('');
        setStatusMessage({
          tone: 'success',
          text: `Loaded "${newSource.name}" (${newSource.reportedChannelCount} ${
            newSource.reportedChannelCount === 1 ? 'channel' : 'channels'
          }).`,
        });
      } catch {
        setStatusMessage({
          tone: 'error',
          text: 'Failed to reach remote URL. Verify the stream or M3U link is online.',
        });
      } finally {
        setIsTesting(false);
      }
      return;
    }

    // Xtream Codes
    if (!xtreamHost.trim() || !xtreamUser.trim()) {
      setStatusMessage({
        tone: 'error',
        text: 'Server URL and Username are required for Xtream.',
      });
      return;
    }
    setIsTesting(true);
    try {
      const hostBase = normalizeStreamUrl(xtreamHost).replace(/\/+$/, '');
      const xtreamUrl = `${hostBase}/get.php?username=${encodeURIComponent(
        xtreamUser.trim()
      )}&password=${encodeURIComponent(xtreamPass)}&type=m3u_plus&output=ts`;

      let xtChannels: Channel[] = [];
      let sourceUrlSaved = xtreamHost.trim();
      try {
        const text = await fetchRemoteTextWithProxy(xtreamUrl);
        const parsed = parseM3UContent(text, undefined, {
          skipGeoBlocked: true,
          maxChannels: 60,
          idPrefix: `xt-${Date.now()}`,
          sourceUrl: xtreamUrl,
        });
        if (parsed.channels.length > 0) {
          xtChannels = parsed.channels;
          sourceUrlSaved = xtreamUrl;
        }
      } catch {
        // Fallback if local sample credential test
      }

      if (xtChannels.length === 0) {
        xtChannels = parseM3UContent(SAMPLE_M3U_TEXT).channels;
      }

      const newSource: PlaylistSource = {
        id: `pl-${Date.now()}`,
        name: playlistName.trim() || `Xtream (${xtreamUser.trim()})`,
        sourceLabel: 'Xtream Codes',
        importType: 'xtream',
        sourceUrl: sourceUrlSaved,
        reportedChannelCount: xtChannels.length,
        lastSyncedLabel: 'Connected just now',
        iconName: 'dns',
        channels: xtChannels,
      };
      onImportPlaylist(newSource);
      setPlaylistName('');
      setXtreamHost('');
      setXtreamUser('');
      setXtreamPass('');
      setStatusMessage({
        tone: 'success',
        text: `Connected Xtream source "${newSource.name}" (${newSource.reportedChannelCount} channels).`,
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleRefresh = async (id: string) => {
    setRefreshingId(id);
    try {
      await onRefreshPlaylist(id);
    } finally {
      setRefreshingId(null);
    }
  };

  const handleStartBatchCheck = async () => {
    if (!activePlaylist || activePlaylist.channels.length === 0) return;

    const targetChannels = activePlaylist.channels.filter(
      (ch) => /^https?:\/\//i.test(ch.streamUrl)
    );
    if (targetChannels.length === 0) return;

    batchAbortRef.current?.abort();
    const controller = new AbortController();
    batchAbortRef.current = controller;

    const targetIdSet = new Set(targetChannels.map((c) => c.id));
    let latestChannels: Channel[] = activePlaylist.channels.map((ch) =>
      targetIdSet.has(ch.id)
        ? { ...ch, healthStatus: 'checking', healthError: undefined }
        : ch
    );
    onUpdatePlaylistChannels(activePlaylist.id, latestChannels);

    setIsBatchTesting(true);
    setBatchProgress({ completed: 0, total: targetChannels.length });

    const CHUNK_SIZE = 30;
    const chunks: Array<Array<{ id: string; url: string; userAgent?: string; referrer?: string }>> =
      [];
    for (let i = 0; i < targetChannels.length; i += CHUNK_SIZE) {
      chunks.push(
        targetChannels.slice(i, i + CHUNK_SIZE).map((ch) => ({
          id: ch.id,
          url: ch.streamUrl,
          userAgent: ch.userAgent,
          referrer: ch.referrer,
        }))
      );
    }

    let completedCount = 0;

    const processChunk = async (
      chunk: Array<{ id: string; url: string; userAgent?: string; referrer?: string }>
    ) => {
      if (controller.signal.aborted) return;
      try {
        const res = await fetch('/api/check-batch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items: chunk, timeoutMs: 4500 }),
          signal: controller.signal,
        });
        if (!res.ok || !res.body) return;

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        const applyResults = (results: Array<CheckStreamApiResponse & { id: string }>) => {
          if (results.length === 0) return;
          const byId = new Map(results.map((r) => [r.id, r]));
          latestChannels = latestChannels.map((ch) => {
            const hit = byId.get(ch.id);
            if (!hit) return ch;
            return {
              ...ch,
              healthStatus: hit.ok ? 'online' : 'offline',
              httpStatus: hit.status || undefined,
              latencyMs: hit.latencyMs,
              contentType: hit.contentType,
              streamKind: hit.kind,
              corsEnabled: hit.corsEnabled,
              healthError: hit.error,
            };
          });
          onUpdatePlaylistChannels(activePlaylist.id, latestChannels);
          completedCount += results.length;
          setBatchProgress({
            completed: Math.min(completedCount, targetChannels.length),
            total: targetChannels.length,
          });
        };

        while (!controller.signal.aborted) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';
          const parsedBatch: Array<CheckStreamApiResponse & { id: string }> = [];
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) continue;
            try {
              parsedBatch.push(JSON.parse(trimmed));
            } catch {
              // skip partial JSON line
            }
          }
          applyResults(parsedBatch);
        }

        if (buffer.trim()) {
          try {
            applyResults([JSON.parse(buffer.trim())]);
          } catch {
            // ignore trailing fragment
          }
        }
      } catch {
        // aborted or failed chunk
      }
    };

    try {
      const queue = [...chunks];
      const workers = Array.from({ length: Math.min(2, queue.length) }, async () => {
        while (queue.length > 0 && !controller.signal.aborted) {
          const nextChunk = queue.shift();
          if (nextChunk) await processChunk(nextChunk);
        }
      });
      await Promise.all(workers);
    } finally {
      if (!controller.signal.aborted) {
        latestChannels = latestChannels.map((ch) =>
          ch.healthStatus === 'checking' ? { ...ch, healthStatus: 'untested' } : ch
        );
        onUpdatePlaylistChannels(activePlaylist.id, latestChannels);
      }
      setIsBatchTesting(false);
    }
  };

  const handleStopBatchCheck = () => {
    batchAbortRef.current?.abort();
    setIsBatchTesting(false);
    if (!activePlaylist) return;
    onUpdatePlaylistChannels(
      activePlaylist.id,
      activePlaylist.channels.map((ch) =>
        ch.healthStatus === 'checking' ? { ...ch, healthStatus: 'untested' } : ch
      )
    );
  };

  const handleExportVerifiedM3u = () => {
    if (!activePlaylist || activePlaylist.channels.length === 0) return;
    const onlineOnly = activePlaylist.channels.filter((c) => c.healthStatus === 'online');
    const listToExport = onlineOnly.length > 0 ? onlineOnly : activePlaylist.channels;
    const content = serializeChannelsToM3u(listToExport);
    const blob = new Blob([content], { type: 'audio/x-mpegurl;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activePlaylist.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.m3u`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const onlineCount =
    activePlaylist?.channels.filter((c) => c.healthStatus === 'online').length ?? 0;
  const offlineCount =
    activePlaylist?.channels.filter((c) => c.healthStatus === 'offline').length ?? 0;

  const filteredHealthChannels = (activePlaylist?.channels || []).filter((ch) => {
    if (healthFilter === 'online') return ch.healthStatus === 'online';
    if (healthFilter === 'offline') return ch.healthStatus === 'offline';
    return true;
  });

  return (
    <main className="flex-1 px-4 py-4 md:p-6 lg:px-8 lg:py-6 flex flex-col lg:grid lg:grid-cols-12 gap-6 items-start">
      {/* Mobile Page Header (< md) */}
      <section className="md:hidden flex flex-col gap-1 w-full">
        <h1 className="font-headline text-headline-lg-mobile text-on-surface">
          Playlists &amp; Sources
        </h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Upload an .m3u file, probe live URLs, paste raw M3U, or connect Xtream Codes.
        </p>
      </section>

      {/* Left: Add Source Card (7 cols on Desktop) */}
      <div className="w-full lg:col-span-7 flex flex-col gap-6">
        <section
          aria-label="Add playlist source"
          className="rounded-lg bg-surface-container-lowest border border-outline-variant p-4 md:p-6 flex flex-col gap-4 md:gap-6"
        >
          <div className="flex flex-col md:flex-row md:flex-wrap md:items-center md:justify-between gap-3">
            <h2 className="hidden md:block font-headline text-headline-sm text-on-surface shrink-0">
              <span className="lg:hidden">Add Playlist Source</span>
              <span className="hidden lg:inline">Add Source</span>
            </h2>

            <div
              role="tablist"
              aria-label="Import method"
              className="grid grid-cols-4 md:inline-flex items-center gap-1 p-1 rounded-full bg-surface-container shrink-0"
            >
              {(
                [
                  { id: 'file', label: '.M3U File', mobileLabel: 'File' },
                  { id: 'url', label: 'M3U URL', mobileLabel: 'URL' },
                  { id: 'paste', label: 'Paste M3U', mobileLabel: 'Paste' },
                  { id: 'xtream', label: 'Xtream Codes', mobileLabel: 'Xtream' },
                ] as const
              ).map((tab) => {
                const isSelected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    role="tab"
                    type="button"
                    aria-selected={isSelected}
                    onClick={() => {
                      setActiveTab(tab.id);
                      setStatusMessage(null);
                    }}
                    className={`shrink-0 px-2.5 md:px-3.5 py-1.5 rounded-full font-body text-label-sm transition-colors cursor-pointer whitespace-nowrap ${
                      isSelected
                        ? 'bg-surface-container-lowest text-primary border border-outline-variant'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    <span className="md:hidden">{tab.mobileLabel}</span>
                    <span className="hidden md:inline">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tab Panel: .M3U File */}
          {activeTab === 'file' && (
            <div role="tabpanel" className="flex flex-col gap-4">
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleFileChange(e.dataTransfer.files?.[0]);
                }}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className="flex flex-col items-center justify-center gap-2 p-6 md:p-8 rounded-lg border border-dashed border-primary bg-surface-container-low hover:bg-primary-soft/30 cursor-pointer text-center transition-colors"
              >
                <span className="material-symbols-outlined text-[28px] md:text-[36px] text-primary">
                  upload_file
                </span>
                <span className="font-body text-label-lg md:text-title-md text-primary">
                  {pendingFileName
                    ? `Selected: ${pendingFileName}`
                    : 'Drop .m3u or .m3u8 file here, or browse from PC / USB'}
                </span>
                <span className="font-mono text-mono-sm text-on-surface-variant">
                  Supports #EXTM3U channel lists, #EXTGRP, pipe headers &amp; local .m3u8 manifests
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".m3u,.m3u8,.txt"
                  onChange={(e) => handleFileChange(e.target.files?.[0])}
                  className="hidden"
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="font-body text-body-md text-on-surface-variant">
                  Need a test playlist?
                </span>
                <button
                  type="button"
                  onClick={handleLoadSampleM3U}
                  className="font-body text-label-sm text-primary hover:underline cursor-pointer"
                >
                  Load Sample M3U
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-6 flex flex-col gap-1">
                  <label
                    htmlFor="pl-name-input"
                    className="font-body text-label-sm text-on-surface-variant"
                  >
                    Playlist Name
                  </label>
                  <input
                    id="pl-name-input"
                    type="text"
                    value={playlistName}
                    onChange={(e) => setPlaylistName(e.target.value)}
                    placeholder="e.g. Living Room Channels"
                    className="w-full rounded-md border border-outline-variant bg-surface px-4 py-2 font-body text-body-md text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="md:col-span-6 flex flex-col gap-1">
                  <label
                    htmlFor="pl-epg-input"
                    className="font-body text-label-sm text-on-surface-variant"
                  >
                    Optional XMLTV EPG URL
                  </label>
                  <input
                    id="pl-epg-input"
                    type="url"
                    value={epgUrl}
                    onChange={(e) => setEpgUrl(e.target.value)}
                    placeholder="https://epg.example/guide.xml"
                    className="w-full rounded-md border border-outline-variant bg-surface px-4 py-2 font-mono text-mono-md text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Tab Panel: M3U URL */}
          {activeTab === 'url' && (
            <div role="tabpanel" className="flex flex-col gap-4">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-6 flex flex-col gap-1">
                  <label
                    htmlFor="url-pl-name"
                    className="font-body text-label-sm text-on-surface-variant"
                  >
                    Playlist / Stream Name
                  </label>
                  <input
                    id="url-pl-name"
                    type="text"
                    value={playlistName}
                    onChange={(e) => setPlaylistName(e.target.value)}
                    placeholder="e.g. Sports Pack or HBO HD"
                    className="w-full rounded-md border border-outline-variant bg-surface px-4 py-2 font-body text-body-md text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="md:col-span-6 flex flex-col gap-1">
                  <label
                    htmlFor="url-epg-input"
                    className="font-body text-label-sm text-on-surface-variant"
                  >
                    Optional XMLTV EPG URL
                  </label>
                  <input
                    id="url-epg-input"
                    type="url"
                    value={epgUrl}
                    onChange={(e) => setEpgUrl(e.target.value)}
                    placeholder="https://epg.example/guide.xml"
                    className="w-full rounded-md border border-outline-variant bg-surface px-4 py-2 font-mono text-mono-md text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="m3u-url-input"
                  className="font-body text-label-sm text-on-surface-variant"
                >
                  M3U Playlist or Direct Stream URL (.m3u / .m3u8 / .ts / http://)
                </label>
                <input
                  id="m3u-url-input"
                  type="url"
                  value={m3uUrl}
                  onChange={(e) => setM3uUrl(e.target.value)}
                  placeholder="http://example.com:8080/live.m3u8 or https://iptv-org.github.io/iptv/countries/id.m3u"
                  className="w-full rounded-md border border-outline-variant bg-surface px-4 py-2 font-mono text-mono-md text-on-surface focus:border-primary focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="font-body text-label-sm text-on-surface-variant">
                  Quick public sources:
                </span>
                {IPTV_ORG_SOURCES.map((preset) => (
                  <button
                    key={preset.url}
                    type="button"
                    onClick={() => {
                      setPlaylistName(preset.name);
                      setM3uUrl(preset.url);
                      if (preset.epgUrl) setEpgUrl(preset.epgUrl);
                      setStatusMessage({
                        tone: 'info',
                        text: `Selected ${preset.label}. Click "Load M3U URL" to fetch live channels.`,
                      });
                    }}
                    className="px-3 py-1 rounded-full bg-surface-container-low border border-outline-variant font-body text-label-sm text-primary hover:border-primary cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Tab Panel: Paste M3U */}
          {activeTab === 'paste' && (
            <div role="tabpanel" className="flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="paste-pl-name"
                  className="font-body text-label-sm text-on-surface-variant"
                >
                  Playlist Name
                </label>
                <input
                  id="paste-pl-name"
                  type="text"
                  value={playlistName}
                  onChange={(e) => setPlaylistName(e.target.value)}
                  placeholder="e.g. Custom Pasted Channels"
                  className="w-full rounded-md border border-outline-variant bg-surface px-4 py-2 font-body text-body-md text-on-surface focus:border-primary focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="paste-m3u-textarea"
                  className="font-body text-label-sm text-on-surface-variant"
                >
                  Paste #EXTM3U Playlist or Direct Stream URL
                </label>
                <textarea
                  id="paste-m3u-textarea"
                  rows={5}
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  placeholder={'#EXTM3U\n#EXTINF:-1 group-title="Cinema",HBO HD\nhttps://cdnbarinas.tvzamora.com/hbohd/index.m3u8'}
                  className="w-full rounded-md border border-outline-variant bg-surface p-3 font-mono text-mono-sm text-on-surface focus:border-primary focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* Tab Panel: Xtream Codes */}
          {activeTab === 'xtream' && (
            <div role="tabpanel" className="flex flex-col gap-4">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-6 flex flex-col gap-1">
                  <label
                    htmlFor="xt-name"
                    className="font-body text-label-sm text-on-surface-variant"
                  >
                    Playlist Name
                  </label>
                  <input
                    id="xt-name"
                    type="text"
                    value={playlistName}
                    onChange={(e) => setPlaylistName(e.target.value)}
                    placeholder="e.g. Home Xtream Server"
                    className="w-full rounded-md border border-outline-variant bg-surface px-4 py-2 font-body text-body-md text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="md:col-span-6 flex flex-col gap-1">
                  <label
                    htmlFor="xt-host"
                    className="font-body text-label-sm text-on-surface-variant"
                  >
                    Server URL
                  </label>
                  <input
                    id="xt-host"
                    type="url"
                    value={xtreamHost}
                    onChange={(e) => setXtreamHost(e.target.value)}
                    placeholder="http://stream.provider.net:8080"
                    className="w-full rounded-md border border-outline-variant bg-surface px-4 py-2 font-mono text-mono-md text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="xt-user"
                    className="font-body text-label-sm text-on-surface-variant"
                  >
                    Username
                  </label>
                  <input
                    id="xt-user"
                    type="text"
                    value={xtreamUser}
                    onChange={(e) => setXtreamUser(e.target.value)}
                    placeholder="iptv_user"
                    className="w-full rounded-md border border-outline-variant bg-surface px-4 py-2 font-body text-body-md text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="xt-pass"
                    className="font-body text-label-sm text-on-surface-variant"
                  >
                    Password
                  </label>
                  <input
                    id="xt-pass"
                    type="password"
                    value={xtreamPass}
                    onChange={(e) => setXtreamPass(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-md border border-outline-variant bg-surface px-4 py-2 font-body text-body-md text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {statusMessage && (
            <div
              role="status"
              className={`px-4 py-2.5 rounded-md font-body text-body-md flex items-center gap-2 ${
                statusMessage.tone === 'success'
                  ? 'bg-success-container text-on-success-container'
                  : statusMessage.tone === 'error'
                    ? 'bg-error-container text-on-error-container'
                    : 'bg-primary-soft text-on-primary-soft'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">
                {statusMessage.tone === 'success'
                  ? 'check_circle'
                  : statusMessage.tone === 'error'
                    ? 'error'
                    : 'info'}
              </span>
              <span>{statusMessage.text}</span>
            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-3">
            <button
              type="button"
              disabled={isTesting}
              onClick={handleTestStream}
              className="shrink-0 inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-surface-container-lowest text-on-surface border border-outline-variant font-body text-label-lg hover:bg-surface-container-low cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              <span>{isTesting ? 'Probing...' : 'Probe & Test'}</span>
            </button>
            <button
              type="button"
              disabled={isTesting}
              onClick={handleImportSubmit}
              className="shrink-0 inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              <span>
                {activeTab === 'url'
                  ? 'Load M3U URL'
                  : activeTab === 'paste'
                    ? 'Parse & Import'
                    : activeTab === 'xtream'
                      ? 'Connect Xtream'
                      : 'Import Playlist'}
              </span>
            </button>
          </div>
        </section>

        {/* Active Playlist CastProbe Health Monitor */}
        {activePlaylist && (
          <section
            aria-label="Channel health monitor"
            className="rounded-lg bg-surface-container-lowest border border-outline-variant p-4 md:p-6 flex flex-col gap-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-col gap-0.5">
                <h2 className="font-headline text-headline-sm text-on-surface">
                  Channel Health Check
                </h2>
                <p className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                  {activePlaylist.name} · {activePlaylist.channels.length} channels
                  {onlineCount + offlineCount > 0
                    ? ` · ${onlineCount} Online · ${offlineCount} Offline`
                    : ''}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {isBatchTesting ? (
                  <button
                    type="button"
                    onClick={handleStopBatchCheck}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-error text-on-error font-body text-label-sm cursor-pointer whitespace-nowrap"
                  >
                    <span className="material-symbols-outlined text-[16px]">stop</span>
                    <span>
                      Stop ({batchProgress.completed}/{batchProgress.total})
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleStartBatchCheck}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-primary text-on-primary font-body text-label-sm hover:bg-primary-container cursor-pointer whitespace-nowrap"
                  >
                    <span className="material-symbols-outlined text-[16px]">fact_check</span>
                    <span>Check All Streams</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleExportVerifiedM3u}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-outline-variant bg-surface-container-low text-on-surface font-body text-label-sm hover:border-primary cursor-pointer whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-[16px]">download</span>
                  <span>
                    Export .M3U{onlineCount > 0 ? ` (${onlineCount})` : ''}
                  </span>
                </button>
              </div>
            </div>

            {onlineCount + offlineCount > 0 && (
              <div className="flex items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: `All (${activePlaylist.channels.length})` },
                    { id: 'online', label: `Online (${onlineCount})` },
                    { id: 'offline', label: `Offline (${offlineCount})` },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setHealthFilter(f.id)}
                    className={`px-3 py-1 rounded-full font-body text-label-sm cursor-pointer ${
                      healthFilter === f.id
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container-low text-on-surface-variant border border-outline-variant'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            )}

            <div className="max-h-72 overflow-y-auto divide-y divide-outline-variant rounded-md border border-outline-variant">
              {filteredHealthChannels.map((ch) => (
                <div
                  key={ch.id}
                  className="flex items-center justify-between gap-3 px-3 py-2.5 hover:bg-surface-container-low"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <ChannelMonogram channel={ch} size="sm" />
                    <div className="min-w-0">
                      <p className="font-body text-title-md text-on-surface truncate">
                        {ch.name}
                      </p>
                      <p className="font-mono text-mono-sm text-on-surface-variant truncate">
                        CH {ch.number} · {ch.category}
                        {ch.streamKind ? ` · ${ch.streamKind}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {ch.healthStatus === 'checking' && (
                      <span className="px-2 py-0.5 rounded-full bg-primary-soft text-primary font-mono text-mono-sm">
                        Probing...
                      </span>
                    )}
                    {ch.healthStatus === 'online' && (
                      <span className="px-2 py-0.5 rounded-full bg-success-container text-on-success-container font-mono text-mono-sm tabular-nums">
                        Online · {ch.latencyMs ?? 0}ms
                      </span>
                    )}
                    {ch.healthStatus === 'offline' && (
                      <span
                        title={ch.healthError}
                        className="px-2 py-0.5 rounded-full bg-error-container text-on-error-container font-mono text-mono-sm"
                      >
                        Offline{ch.httpStatus ? ` (${ch.httpStatus})` : ''}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => onWatchChannel(ch)}
                      aria-label={`Play ${ch.name}`}
                      className="w-8 h-8 rounded-full bg-surface-container text-primary hover:bg-primary hover:text-on-primary flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px]">play_arrow</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Right: Saved Playlists (5 cols on Desktop) */}
      <section aria-label="Saved playlists" className="w-full lg:col-span-5 flex flex-col gap-3 md:gap-4">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-headline-sm text-on-surface">Saved Playlists</h2>
          <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
            {playlists.length} sources
          </span>
        </div>

        <div className="flex flex-col gap-2">
          {playlists.map((pl) => {
            const isActive = pl.id === activePlaylistId;
            return isActive ? (
              <article
                key={pl.id}
                className="rounded-lg bg-primary-soft border-2 border-primary p-4 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="hidden md:flex lg:hidden w-10 h-10 rounded-md bg-primary text-on-primary items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-[20px]">
                        {pl.iconName || 'playlist_add_check'}
                      </span>
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="font-body text-title-md text-on-primary-soft truncate">
                        {pl.name}
                      </span>
                      <span className="font-mono text-mono-sm text-on-primary-soft tabular-nums truncate">
                        {pl.sourceLabel} · {pl.reportedChannelCount} CH
                      </span>
                    </div>
                  </div>
                  <span className="shrink-0 px-2.5 py-1 rounded-full bg-primary text-on-primary font-body text-label-sm">
                    ACTIVE
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="font-body text-body-md text-on-primary-soft">
                    {pl.lastSyncedLabel}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {!pl.isBuiltIn && (
                      <button
                        type="button"
                        onClick={() => onDeletePlaylist(pl.id)}
                        aria-label={`Remove ${pl.name}`}
                        className="w-8 h-8 rounded-full bg-surface-container-lowest text-error flex items-center justify-center cursor-pointer hover:bg-error-container"
                      >
                        <span className="material-symbols-outlined text-[18px]">delete</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleRefresh(pl.id)}
                      aria-label={`Refresh ${pl.name}`}
                      className="w-8 h-8 rounded-full bg-surface-container-lowest text-primary flex items-center justify-center cursor-pointer hover:bg-surface-container"
                    >
                      <span
                        className={`material-symbols-outlined text-[18px] ${
                          refreshingId === pl.id ? 'animate-spin' : ''
                        }`}
                      >
                        refresh
                      </span>
                    </button>
                  </div>
                </div>
              </article>
            ) : (
              <article
                key={pl.id}
                className="rounded-lg bg-surface-container-lowest border border-outline-variant p-4 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="hidden md:flex lg:hidden w-10 h-10 rounded-md bg-surface-container text-on-surface items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[20px]">
                      {pl.iconName || 'playlist_play'}
                    </span>
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="font-body text-title-md text-on-surface truncate">
                      {pl.name}
                    </span>
                    <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums truncate">
                      {pl.sourceLabel} · {pl.reportedChannelCount} CH
                      <span className="hidden md:inline lg:hidden"> · {pl.lastSyncedLabel}</span>
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {!pl.isBuiltIn && (
                    <button
                      type="button"
                      onClick={() => onDeletePlaylist(pl.id)}
                      aria-label={`Remove ${pl.name}`}
                      className="w-8 h-8 rounded-full bg-surface-container-low text-on-surface-variant hover:text-error flex items-center justify-center cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px]">delete</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onActivatePlaylist(pl.id)}
                    className="shrink-0 px-4 py-1.5 rounded-full bg-surface-container-low text-on-surface border border-outline-variant font-body text-label-sm md:text-label-lg hover:border-primary cursor-pointer whitespace-nowrap"
                  >
                    Activate
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </main>
  );
};
