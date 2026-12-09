import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  Channel,
  HlsVariantInfo,
  PlayerLogEntry,
  PlaylistSource,
  ProbeDiagnostic,
} from '../types/iptv';
import { BroadcastImage } from './BroadcastImage';
import { ChannelMonogram } from './ChannelMonogram';
import { CastProbeInspector } from './CastProbeInspector';
import { buildPlaybackUrl } from '../utils/streamProxy';
import { extractHlsVariants, formatBitrate } from '../utils/m3uParser';

interface PlayerViewProps {
  activePlaylist: PlaylistSource;
  activeChannel: Channel;
  onSelectChannel: (channel: Channel) => void;
  onOpenEpg: () => void;
}

interface QualityOption {
  index: number;
  label: string;
  height: number;
  bitrate: number;
}

interface AudioTrackOption {
  id: number;
  name: string;
}

function nowTimeString(): string {
  return new Date().toTimeString().slice(0, 8);
}

export const PlayerView: React.FC<PlayerViewProps> = ({
  activePlaylist,
  activeChannel,
  onSelectChannel,
  onOpenEpg,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [isMuted, setIsMuted] = useState<boolean>(true);
  const [showSubtitles, setShowSubtitles] = useState<boolean>(false);
  const [videoReady, setVideoReady] = useState<boolean>(false);
  const [playbackState, setPlaybackState] = useState<
    'loading' | 'playing' | 'paused' | 'error'
  >('loading');
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [proxyMode, setProxyMode] = useState<'auto' | 'proxy' | 'direct'>('auto');
  const [streamRetryCount, setStreamRetryCount] = useState<number>(0);

  // CastProbe engine & diagnostic states
  const [showDiagnostics, setShowDiagnostics] = useState<boolean>(false);
  const [engineLabel, setEngineLabel] = useState<string>('HLS.js');
  const [qualities, setQualities] = useState<QualityOption[]>([]);
  const [selectedQuality, setSelectedQuality] = useState<number>(-1);
  const [activeLevelIndex, setActiveLevelIndex] = useState<number>(-1);
  const [audioTracks, setAudioTracks] = useState<AudioTrackOption[]>([]);
  const [selectedAudioTrack, setSelectedAudioTrack] = useState<number>(0);
  const [resolutionText, setResolutionText] = useState<string>('—');
  const [bitrateText, setBitrateText] = useState<string>('—');
  const [codecsText, setCodecsText] = useState<string>('—');
  const [bufferSeconds, setBufferSeconds] = useState<string>('—');
  const [droppedFramesText, setDroppedFramesText] = useState<string>('—');
  const [manifestText, setManifestText] = useState<string>('');
  const [variants, setVariants] = useState<HlsVariantInfo[]>([]);
  const [lastProbe, setLastProbe] = useState<ProbeDiagnostic | null>(null);
  const [isProbing, setIsProbing] = useState<boolean>(false);
  const [logs, setLogs] = useState<PlayerLogEntry[]>([]);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);

  const channels = activePlaylist.channels;

  const appendLog = useCallback(
    (entry: Omit<PlayerLogEntry, 'id' | 'time'>) => {
      setLogs((prev) => [
        {
          ...entry,
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          time: nowTimeString(),
        },
        ...prev.slice(0, 120),
      ]);
    },
    []
  );

  const drawerCategories = useMemo(() => {
    const cats = ['All', 'Sports', 'News', 'Documentary'];
    const extra = Array.from(
      new Set(channels.map((c) => c.category).filter((cat) => !cats.includes(cat)))
    );
    return [...cats, ...extra];
  }, [channels]);

  const filteredChannels = useMemo(() => {
    if (selectedCategory === 'All') return channels;
    return channels.filter(
      (c) => c.category.toLowerCase() === selectedCategory.toLowerCase()
    );
  }, [channels, selectedCategory]);

  const currentIdx = channels.findIndex((c) => c.id === activeChannel.id);

  const handlePrevChannel = () => {
    if (channels.length === 0) return;
    const prevIdx = currentIdx <= 0 ? channels.length - 1 : currentIdx - 1;
    onSelectChannel(channels[prevIdx]);
  };

  const handleNextChannel = () => {
    if (channels.length === 0) return;
    const nextIdx = currentIdx >= channels.length - 1 ? 0 : currentIdx + 1;
    onSelectChannel(channels[nextIdx]);
  };

  // Real-time video telemetry sampler (CastProbe)
  useEffect(() => {
    const timer = window.setInterval(() => {
      const video = videoRef.current;
      if (!video) return;

      if (video.videoWidth > 0 && video.videoHeight > 0) {
        setResolutionText(`${video.videoWidth} × ${video.videoHeight}`);
      }

      try {
        if (video.buffered.length > 0) {
          const ct = video.currentTime;
          let ahead = 0;
          for (let i = 0; i < video.buffered.length; i += 1) {
            if (video.buffered.start(i) <= ct + 0.5 && video.buffered.end(i) >= ct) {
              ahead = Math.max(0, video.buffered.end(i) - ct);
              break;
            }
          }
          setBufferSeconds(`${ahead.toFixed(1)} s`);
        }
      } catch {
        // Ignore buffered read errors
      }

      if (typeof video.getVideoPlaybackQuality === 'function') {
        const quality = video.getVideoPlaybackQuality();
        if (quality.totalVideoFrames > 0) {
          setDroppedFramesText(
            `${quality.droppedVideoFrames} / ${quality.totalVideoFrames}`
          );
        }
      }
    }, 900);

    return () => window.clearInterval(timer);
  }, [activeChannel.id]);

  // Dual HLS.js + dynamic MPEG-TS.js + HTML5 video playback engine ported from CastProbe
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    setVideoReady(false);
    setPlaybackState('loading');
    setPlaybackError(null);
    setIsPlaying(true);
    setQualities([]);
    setSelectedQuality(-1);
    setActiveLevelIndex(-1);
    setAudioTracks([]);
    setSelectedAudioTrack(0);
    setResolutionText('—');
    setBitrateText('—');
    setCodecsText('—');
    setBufferSeconds('—');
    setDroppedFramesText('—');
    setManifestText('');
    setVariants([]);
    setLastProbe(null);

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    const rawUrl = activeChannel.streamUrl;
    if (!rawUrl) return;

    const headerOpts = {
      userAgent: activeChannel.userAgent,
      referrer: activeChannel.referrer,
    };

    let cancelled = false;
    let recoveredMediaOnce = false;
    let mpegtsPlayer: {
      attachMediaElement: (el: HTMLMediaElement) => void;
      load: () => void;
      play: () => Promise<void> | void;
      pause: () => void;
      unload: () => void;
      detachMediaElement: () => void;
      destroy: () => void;
      on: (event: string, listener: (...args: unknown[]) => void) => void;
    } | null = null;

    const destroyMpegTs = () => {
      const current = mpegtsPlayer;
      mpegtsPlayer = null;
      if (!current) return;
      try {
        current.pause();
      } catch {
        // ignore
      }
      try {
        current.unload();
      } catch {
        // ignore
      }
      try {
        current.detachMediaElement();
      } catch {
        // ignore
      }
      try {
        current.destroy();
      } catch {
        // ignore
      }
    };

    const forceProxyInitial = proxyMode === 'proxy';
    const allowAutoFallbackToProxy = proxyMode === 'auto';
    const initialRoute =
      proxyMode === 'direct'
        ? { playbackUrl: rawUrl, viaProxy: false, autoHttpProxy: false }
        : buildPlaybackUrl(rawUrl, forceProxyInitial, headerOpts);

    let triedProxyFallback = initialRoute.viaProxy || proxyMode === 'direct';

    appendLog({
      level: 'info',
      event: 'LOAD_START',
      detail: `${activeChannel.name} (${
        initialRoute.autoHttpProxy
          ? 'HTTP Auto-Proxy'
          : initialRoute.viaProxy
            ? 'Server Proxy'
            : 'Direct'
      })`,
    });

    const startMpegTsPlayback = async (sourceUrl: string, reason: string) => {
      try {
        const mpegtsModule = await import('mpegts.js');
        const mpegts = mpegtsModule.default;
        if (cancelled || !mpegts.isSupported()) {
          setPlaybackError('MPEG-TS playback is not supported in this browser.');
          setPlaybackState('error');
          return;
        }

        if (mpegts.LoggingControl) {
          mpegts.LoggingControl.enableError = false;
          mpegts.LoggingControl.enableWarn = false;
        }

        const absoluteUrl =
          sourceUrl.startsWith('/') && typeof window !== 'undefined'
            ? `${window.location.origin}${sourceUrl}`
            : sourceUrl;
        const streamType = /\.flv(\?|$)/i.test(rawUrl) ? 'flv' : 'mpegts';

        setEngineLabel(streamType.toUpperCase());
        appendLog({
          level: 'info',
          event: 'MPEGTS_ATTACH',
          detail: `${reason} -> using ${streamType.toUpperCase()} player`,
        });

        const player = mpegts.createPlayer(
          {
            type: streamType,
            isLive: true,
            url: absoluteUrl,
          },
          {
            enableWorker: false,
            liveBufferLatencyChasing: true,
            statisticsInfoReportInterval: 2147483647,
          }
        );

        if (cancelled) {
          player.destroy();
          return;
        }

        mpegtsPlayer = player;
        player.on(mpegts.Events.STATISTICS_INFO, (stats: unknown) => {
          if (cancelled || !mpegtsPlayer || !stats || typeof stats !== 'object') return;
          const s = stats as { speed?: number };
          if (typeof s.speed === 'number' && s.speed > 0) {
            setBitrateText(formatBitrate(s.speed * 1024 * 8));
          }
        });

        player.on(mpegts.Events.ERROR, (errorType: unknown, errorDetail: unknown) => {
          destroyMpegTs();
          if (cancelled) return;
          const detailStr = `${String(errorType)}: ${String(errorDetail)}`;
          appendLog({
            level: 'error',
            event: 'MPEGTS_ERROR',
            detail: detailStr,
          });
          setPlaybackError(`MPEG-TS stream failed (${detailStr}).`);
          setPlaybackState('error');
          setVideoReady(false);
        });

        player.attachMediaElement(video);
        player.load();
        Promise.resolve(player.play()).catch(() => {
          if (!cancelled) setPlaybackState('paused');
        });
      } catch (err) {
        destroyMpegTs();
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : 'Failed to initialize MPEG-TS player.';
        setPlaybackError(msg);
        setPlaybackState('error');
      }
    };

    const verifyAndFallbackFromNonHls = async (
      currentSourceUrl: string,
      networkDetails: unknown
    ) => {
      if (
        networkDetails &&
        typeof networkDetails === 'object' &&
        'responseText' in networkDetails &&
        typeof networkDetails.responseText === 'string'
      ) {
        const snippet = networkDetails.responseText.trim().slice(0, 64).toLowerCase();
        if (
          snippet.startsWith('<!doctype') ||
          snippet.startsWith('<html') ||
          snippet.startsWith('<xml') ||
          snippet.startsWith('{')
        ) {
          setPlaybackError(
            'Stream returned HTML/JSON text instead of an HLS playlist or media stream.'
          );
          setPlaybackState('error');
          return;
        }
      }

      if (!/^https?:\/\//i.test(rawUrl)) {
        setPlaybackError('Invalid stream URL format.');
        setPlaybackState('error');
        return;
      }

      try {
        const probeRes = await fetch('/api/check-stream', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: rawUrl,
            userAgent: activeChannel.userAgent,
            referrer: activeChannel.referrer,
          }),
        });
        if (cancelled) return;
        const probe = (await probeRes.json()) as ProbeDiagnostic & { ok?: boolean };
        setLastProbe({ ...probe, url: rawUrl });

        if (!probe.ok || probe.kind !== 'media') {
          const reason =
            probe.error ||
            'URL did not return a valid HLS (.m3u8) playlist or MPEG-TS stream.';
          appendLog({
            level: 'error',
            event: 'FORMAT_UNSUPPORTED',
            detail: reason,
          });
          setPlaybackError(reason);
          setPlaybackState('error');
          return;
        }

        const ct = (probe.contentType || '').toLowerCase();
        if (
          ct.includes('mp4') ||
          ct.includes('webm') ||
          ct.includes('ogg') ||
          ct.startsWith('audio/')
        ) {
          setEngineLabel('HTML5');
          video.src = currentSourceUrl;
          video.load();
          video.play().catch(() => {
            if (!cancelled) setPlaybackState('paused');
          });
          return;
        }

        await startMpegTsPlayback(currentSourceUrl, 'Confirmed binary MPEG-TS/FLV stream');
      } catch {
        if (cancelled) return;
        setPlaybackError('Stream format could not be verified as HLS or MPEG-TS.');
        setPlaybackState('error');
      }
    };

    const isDirectNonHls =
      /\.(mp4|webm|ogg|mp3|aac)(\?|$)/i.test(rawUrl) &&
      !rawUrl.toLowerCase().includes('.m3u8');
    const isExplicitTsOrFlv = /\.(ts|flv)(\?|$)/i.test(rawUrl);

    if (isExplicitTsOrFlv) {
      const tsPlaybackUrl =
        proxyMode === 'direct'
          ? rawUrl
          : buildPlaybackUrl(rawUrl, true, headerOpts).playbackUrl;
      void verifyAndFallbackFromNonHls(tsPlaybackUrl, null);
      return () => {
        cancelled = true;
        destroyMpegTs();
      };
    }

    const attachHls = (sourceUrl: string) => {
      if (cancelled) return;

      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }

      if (!isDirectNonHls && Hls.isSupported()) {
        setEngineLabel('HLS.js');
        const hls = new Hls({
          enableWorker: true,
          lowLatencyMode: true,
          backBufferLength: 30,
          maxBufferLength: 30,
        });
        hlsRef.current = hls;

        hls.on(Hls.Events.MANIFEST_LOADED, (_evt, data) => {
          const details = data.networkDetails;
          if (
            details &&
            typeof details === 'object' &&
            'responseText' in details &&
            typeof details.responseText === 'string'
          ) {
            setManifestText(details.responseText);
            const foundVariants = extractHlsVariants(details.responseText, rawUrl);
            if (foundVariants.length > 0) {
              setVariants(foundVariants);
            }
          }
        });

        hls.on(Hls.Events.MANIFEST_PARSED, (_evt, data) => {
          if (cancelled) return;
          const mapped: QualityOption[] = data.levels.map((lvl, idx) => {
            const res = lvl.height ? `${lvl.height}p` : `Level ${idx + 1}`;
            const rate = formatBitrate(lvl.bitrate);
            return {
              index: idx,
              label: rate !== '—' ? `${res} · ${rate}` : res,
              bitrate: lvl.bitrate,
              height: lvl.height,
            };
          });
          setQualities(mapped);
          appendLog({
            level: 'info',
            event: 'MANIFEST_PARSED',
            detail: `Detected ${data.levels.length} quality level(s)`,
          });
          video.play().catch(() => {
            if (!cancelled) setPlaybackState('paused');
          });
        });

        hls.on(Hls.Events.LEVEL_SWITCHED, (_evt, data) => {
          if (cancelled) return;
          setActiveLevelIndex(data.level);
          const lvl = hls.levels[data.level];
          if (lvl) {
            setBitrateText(formatBitrate(lvl.bitrate));
            if (lvl.width && lvl.height) {
              setResolutionText(`${lvl.width} × ${lvl.height}`);
            }
            const codecs = [lvl.videoCodec, lvl.audioCodec].filter(Boolean).join(' / ');
            if (codecs) setCodecsText(codecs);
            appendLog({
              level: 'info',
              event: 'LEVEL_SWITCHED',
              detail: `Level ${data.level} (${lvl.height ? `${lvl.height}p` : 'stream'}, ${formatBitrate(lvl.bitrate)})`,
            });
          }
        });

        hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, (_evt, data) => {
          if (cancelled) return;
          const tracks = data.audioTracks.map((t, idx) => ({
            id: idx,
            name: t.name || t.lang || `Audio ${idx + 1}`,
          }));
          setAudioTracks(tracks);
        });

        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (cancelled) return;
          if (!data.fatal) {
            appendLog({
              level: 'warn',
              event: 'HLS_NON_FATAL',
              detail: `${data.type}: ${data.details}`,
            });
            return;
          }

          if (data.details === Hls.ErrorDetails.MANIFEST_PARSING_ERROR) {
            hls.destroy();
            hlsRef.current = null;
            const fallbackUrl = buildPlaybackUrl(rawUrl, true, headerOpts).playbackUrl;
            void verifyAndFallbackFromNonHls(fallbackUrl, data.networkDetails);
            return;
          }

          if (allowAutoFallbackToProxy && !triedProxyFallback) {
            triedProxyFallback = true;
            const proxyUrl = buildPlaybackUrl(rawUrl, true, headerOpts).playbackUrl;
            appendLog({
              level: 'warn',
              event: 'AUTO_PROXY_RETRY',
              detail: `Direct load failed (${data.details}); retrying via Server Proxy`,
            });
            attachHls(proxyUrl);
            return;
          }

          if (data.type === Hls.ErrorTypes.MEDIA_ERROR && !recoveredMediaOnce) {
            recoveredMediaOnce = true;
            appendLog({
              level: 'warn',
              event: 'MEDIA_RECOVERY',
              detail: 'Attempting automatic media error recovery',
            });
            hls.recoverMediaError();
            return;
          }

          appendLog({
            level: 'error',
            event: 'HLS_FATAL_ERROR',
            detail: `${data.type}: ${data.details}${data.response?.code ? ` (HTTP ${data.response.code})` : ''}`,
          });
          setVideoReady(false);
          setPlaybackState('error');
          setPlaybackError(
            `Playback failed (${data.details}${data.response?.code ? ` · HTTP ${data.response.code}` : ''}).`
          );
          hls.destroy();
          hlsRef.current = null;
        });

        hls.loadSource(sourceUrl);
        hls.attachMedia(video);
      } else {
        setEngineLabel('HTML5');
        video.src = sourceUrl;
        video.play().catch(() => {
          if (!cancelled) setPlaybackState('paused');
        });
      }
    };

    attachHls(initialRoute.playbackUrl);

    return () => {
      cancelled = true;
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      destroyMpegTs();
      video.removeAttribute('src');
      video.load();
    };
  }, [
    activeChannel.id,
    activeChannel.streamUrl,
    activeChannel.userAgent,
    activeChannel.referrer,
    activeChannel.name,
    proxyMode,
    streamRetryCount,
    appendLog,
  ]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = isMuted;
  }, [isMuted]);

  const handleRunProbe = async () => {
    if (!activeChannel.streamUrl) return;
    setIsProbing(true);
    try {
      const res = await fetch('/api/check-stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: activeChannel.streamUrl,
          userAgent: activeChannel.userAgent,
          referrer: activeChannel.referrer,
        }),
      });
      const data = (await res.json()) as ProbeDiagnostic;
      setLastProbe({ ...data, url: activeChannel.streamUrl });
      if (data.manifestPreview && !manifestText) {
        setManifestText(data.manifestPreview);
        const foundVariants = extractHlsVariants(
          data.manifestPreview,
          data.finalUrl || activeChannel.streamUrl
        );
        if (foundVariants.length > 0) setVariants(foundVariants);
      }
      appendLog({
        level: data.status && data.status >= 200 && data.status < 400 ? 'info' : 'error',
        event: 'HTTP_PROBE',
        detail: `${data.kind || 'unknown'} · HTTP ${data.status || 0} (${data.latencyMs ?? 0} ms)`,
      });
    } catch {
      appendLog({
        level: 'error',
        event: 'HTTP_PROBE_ERROR',
        detail: 'Probe request failed.',
      });
    } finally {
      setIsProbing(false);
    }
  };

  const handleQualityChange = (levelIndex: number) => {
    setSelectedQuality(levelIndex);
    if (hlsRef.current) {
      hlsRef.current.currentLevel = levelIndex;
    }
  };

  const handleAudioTrackChange = (trackId: number) => {
    setSelectedAudioTrack(trackId);
    if (hlsRef.current) {
      hlsRef.current.audioTrack = trackId;
    }
  };

  const togglePlayPause = () => {
    const video = videoRef.current;
    const nextState = !isPlaying;
    setIsPlaying(nextState);
    if (video) {
      if (nextState) {
        if (!videoReady || playbackState === 'error') {
          setStreamRetryCount((c) => c + 1);
        } else {
          video.play().catch(() => {});
        }
      } else {
        video.pause();
      }
    }
  };

  const toggleFullscreen = async () => {
    const el = stageRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial in restricted iframes
    }
  };

  const togglePiP = async () => {
    const video = videoRef.current;
    if (!video || !document.pictureInPictureEnabled) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (videoReady) {
        await video.requestPictureInPicture();
      }
    } catch {
      // Ignore PiP error if stream is not active yet
    }
  };

  const progressPct = activeChannel.programs.now.progressPercent ?? 68;
  const qualityBadge =
    activeLevelIndex >= 0 && qualities[activeLevelIndex]?.height
      ? `${qualities[activeLevelIndex].height}p`
      : activeChannel.quality === '4K UHD'
        ? '4K'
        : '1080p';

  return (
    <main className="flex-1 px-4 pb-4 md:p-6 lg:px-8 lg:py-6 flex flex-col lg:grid lg:grid-cols-12 gap-4 md:gap-6 items-start">
      {/* Left: Video Player, Program Details & Collapsible CastProbe Diagnostics */}
      <div className="w-full lg:col-span-8 flex flex-col gap-4">
        {/* Unified Responsive Video Stage */}
        <section
          aria-label="Widescreen video player"
          className="-mx-4 md:mx-0 bg-inverse-surface md:rounded-lg md:border md:border-outline-variant overflow-hidden"
        >
          <div ref={stageRef} className="relative aspect-video w-full">
            <BroadcastImage
              src={activeChannel.posterUrl}
              alt={`${activeChannel.programs.now.title} on ${activeChannel.name}`}
              monogram={activeChannel.monogram}
              category={activeChannel.category}
              logoUrl={activeChannel.logoUrl}
              fallbackLogoUrl={activeChannel.fallbackLogoUrl}
            />
            <video
              ref={videoRef}
              muted={isMuted}
              playsInline
              onLoadedData={() => {
                setVideoReady(true);
                setPlaybackState('playing');
                setPlaybackError(null);
              }}
              onCanPlay={() => {
                setVideoReady(true);
                setPlaybackState('playing');
                setPlaybackError(null);
              }}
              onPlaying={() => {
                setVideoReady(true);
                setPlaybackState('playing');
                setPlaybackError(null);
              }}
              onPause={() => setPlaybackState((s) => (s === 'error' ? 'error' : 'paused'))}
              onError={() => {
                if (proxyMode === 'direct') {
                  setVideoReady(false);
                }
              }}
              className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-200 ${
                videoReady && isPlaying ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
            />

            {/* Stream Error Overlay with CastProbe Proxy/Retry Actions */}
            {playbackState === 'error' && playbackError && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-scrim/85 p-5 text-center">
                <span className="material-symbols-outlined text-[32px] text-error mb-2">
                  signal_disconnected
                </span>
                <p className="font-headline text-title-md text-on-primary">
                  Unable to Play Stream
                </p>
                <p className="mt-1 max-w-md font-body text-body-md text-on-primary/80">
                  {playbackError}
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setStreamRetryCount((c) => c + 1)}
                    className="px-4 py-2 rounded-full bg-surface-container-lowest text-on-surface font-body text-label-lg hover:bg-surface-container cursor-pointer"
                  >
                    Retry Stream
                  </button>
                  {proxyMode !== 'proxy' ? (
                    <button
                      type="button"
                      onClick={() => {
                        setProxyMode('proxy');
                        setStreamRetryCount((c) => c + 1);
                      }}
                      className="px-4 py-2 rounded-full bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container cursor-pointer"
                    >
                      Retry via Server Proxy
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setProxyMode('direct');
                        setStreamRetryCount((c) => c + 1);
                      }}
                      className="px-4 py-2 rounded-full border border-outline-variant bg-scrim/60 text-on-primary font-body text-label-lg hover:bg-scrim cursor-pointer"
                    >
                      Try Direct
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="absolute inset-0 bg-gradient-to-t from-scrim/85 via-scrim/15 to-scrim/35 flex flex-col justify-between p-4 lg:p-6">
              {/* Top OSD */}
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-secondary text-on-secondary font-body text-label-sm">
                  <span className="material-symbols-outlined text-[14px]">sensors</span>
                  <span className="md:hidden">{isPlaying ? 'LIVE' : 'PAUSED'}</span>
                  <span className="hidden md:inline">{isPlaying ? 'ON NOW' : 'PAUSED'}</span>
                </span>

                <div className="flex items-center gap-1.5">
                  {qualities.length > 1 ? (
                    <select
                      value={selectedQuality}
                      onChange={(e) => handleQualityChange(Number(e.target.value))}
                      aria-label="Stream quality level"
                      className="px-2.5 py-1 rounded-full bg-scrim/80 text-on-primary font-mono text-mono-sm tabular-nums border border-on-primary/20 focus:outline-none cursor-pointer"
                    >
                      <option value={-1}>
                        {engineLabel} · Auto ({qualityBadge})
                      </option>
                      {qualities.map((q) => (
                        <option key={q.index} value={q.index}>
                          {q.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="px-2 py-1 rounded-full bg-scrim/75 text-on-primary font-mono text-mono-sm tabular-nums">
                      <span className="md:hidden">{qualityBadge}</span>
                      <span className="hidden md:inline lg:hidden">
                        {activeChannel.quality} · {engineLabel}
                      </span>
                      <span className="hidden lg:inline">
                        {engineLabel} · {qualityBadge}
                      </span>
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowSubtitles((s) => !s)}
                    aria-label="Audio and subtitles"
                    aria-pressed={showSubtitles}
                    className={`md:hidden w-8 h-8 rounded-full flex items-center justify-center cursor-pointer ${
                      showSubtitles ? 'bg-primary text-on-primary' : 'bg-scrim/75 text-on-primary'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[18px]">subtitles</span>
                  </button>
                </div>
              </div>

              {/* Mobile Center Play/Pause + Zap Controls */}
              {playbackState !== 'error' && (
                <div className="flex md:hidden items-center justify-center gap-6">
                  <button
                    type="button"
                    onClick={handlePrevChannel}
                    aria-label="Previous channel"
                    className="w-10 h-10 rounded-full bg-scrim/70 text-on-primary flex items-center justify-center cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[22px]">skip_previous</span>
                  </button>
                  <button
                    type="button"
                    onClick={togglePlayPause}
                    aria-label={isPlaying ? 'Pause stream' : 'Play stream'}
                    className="w-12 h-12 rounded-full bg-primary text-on-primary flex items-center justify-center cursor-pointer"
                  >
                    <span
                      className="material-symbols-outlined text-[26px]"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      {isPlaying ? 'pause' : 'play_arrow'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handleNextChannel}
                    aria-label="Next channel"
                    className="w-10 h-10 rounded-full bg-scrim/70 text-on-primary flex items-center justify-center cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[22px]">skip_next</span>
                  </button>
                </div>
              )}

              {/* Subtitle Caption Preview (if toggled) */}
              {showSubtitles && (
                <div className="mx-auto px-3 py-1.5 rounded-md bg-scrim/80 text-on-primary font-body text-label-sm md:text-body-md text-center">
                  [CC: English · Stereo] {activeChannel.programs.now.title}
                </div>
              )}

              {/* Bottom OSD */}
              <div className="flex items-center justify-between gap-4">
                <span className="md:hidden font-mono text-mono-sm text-on-primary tabular-nums">
                  {activeChannel.programs.now.timeRange}
                </span>

                <div className="hidden md:flex items-center gap-2">
                  <button
                    type="button"
                    onClick={togglePlayPause}
                    aria-label={isPlaying ? 'Pause' : 'Play'}
                    className="w-11 h-11 lg:w-12 lg:h-12 rounded-full bg-primary text-on-primary flex items-center justify-center hover:bg-primary-container transition-colors cursor-pointer"
                  >
                    <span
                      className="material-symbols-outlined text-[22px] lg:text-[24px]"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      {isPlaying ? 'pause' : 'play_arrow'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handlePrevChannel}
                    aria-label="Previous channel"
                    className="w-9 h-9 lg:w-10 lg:h-10 rounded-full bg-scrim/75 text-on-primary flex items-center justify-center hover:bg-scrim transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[20px]">skip_previous</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleNextChannel}
                    aria-label="Next channel"
                    className="w-9 h-9 lg:w-10 lg:h-10 rounded-full bg-scrim/75 text-on-primary flex items-center justify-center hover:bg-scrim transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[20px]">skip_next</span>
                  </button>
                  <span className="font-mono md:text-mono-sm lg:text-mono-md text-on-primary tabular-nums ml-1">
                    {activeChannel.programs.now.timeRange}
                  </span>
                </div>

                {/* Bottom Right Utility Controls */}
                <div className="flex items-center gap-1 md:gap-1.5 lg:gap-2">
                  {audioTracks.length > 1 && (
                    <select
                      value={selectedAudioTrack}
                      onChange={(e) => handleAudioTrackChange(Number(e.target.value))}
                      aria-label="Audio track"
                      className="hidden md:block px-2.5 py-1.5 rounded-full bg-scrim/80 text-on-primary font-body text-label-sm border border-on-primary/20 focus:outline-none max-w-[120px] cursor-pointer"
                    >
                      {audioTracks.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowSubtitles((s) => !s)}
                    aria-label="Subtitles and audio"
                    aria-pressed={showSubtitles}
                    className={`hidden md:flex w-9 h-9 lg:w-10 lg:h-10 rounded-full items-center justify-center cursor-pointer transition-colors ${
                      showSubtitles
                        ? 'bg-primary text-on-primary'
                        : 'bg-scrim/75 text-on-primary hover:bg-scrim'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[18px] lg:text-[20px]">
                      subtitles
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={togglePiP}
                    aria-label="Picture in picture"
                    className="hidden lg:flex w-10 h-10 rounded-full bg-scrim/75 text-on-primary items-center justify-center hover:bg-scrim transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[20px]">
                      picture_in_picture_alt
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsMuted((m) => !m)}
                    aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
                    className="w-8 h-8 md:w-9 md:h-9 lg:w-10 lg:h-10 rounded-full bg-scrim/75 text-on-primary flex items-center justify-center hover:bg-scrim transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px] lg:text-[20px]">
                      {isMuted ? 'volume_off' : 'volume_up'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={toggleFullscreen}
                    aria-label="Fullscreen"
                    className="w-8 h-8 md:w-9 md:h-9 lg:w-10 lg:h-10 rounded-full bg-scrim/75 text-on-primary flex items-center justify-center hover:bg-scrim transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px] lg:text-[20px]">
                      fullscreen
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="h-1 md:h-1.5 w-full bg-surface-container">
            <div
              className="h-full bg-secondary-container"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </section>

        {/* Program Details Card */}
        <section
          aria-label="Program details"
          className="rounded-lg bg-surface-container-lowest border border-outline-variant p-4 lg:p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-3 md:gap-4 lg:gap-6"
        >
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex items-center justify-between md:justify-start gap-2">
              <span className="font-mono text-mono-sm text-primary tabular-nums">
                CH {activeChannel.number} · {activeChannel.name}
              </span>
              <span className="md:hidden font-mono text-mono-sm text-on-surface-variant tabular-nums">
                {progressPct}% elapsed
              </span>
            </div>
            <h1 className="font-headline text-headline-lg-mobile md:text-headline-sm lg:text-headline-md text-on-surface">
              <span className="md:hidden">{activeChannel.programs.now.title}</span>
              <span className="hidden md:inline">
                {activeChannel.category === 'Sports' ? 'Premier League: ' : ''}
                {activeChannel.programs.now.title}
              </span>
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">
              Up Next at {activeChannel.programs.next.timeRange.split('–')[0].trim()}:{' '}
              {activeChannel.programs.next.description || activeChannel.programs.next.title}
              <span className="hidden lg:inline">
                {' '}
                · Followed by {activeChannel.programs.later.title} at{' '}
                {activeChannel.programs.later.timeRange.split('–')[0].trim()}.
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowDiagnostics((s) => !s)}
              aria-expanded={showDiagnostics}
              className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full border font-body text-label-sm md:text-label-lg cursor-pointer whitespace-nowrap transition-colors ${
                showDiagnostics
                  ? 'bg-primary-soft text-primary border-primary'
                  : 'bg-surface-container-lowest text-on-surface-variant border-outline-variant hover:text-on-surface'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">monitoring</span>
              <span>Stream Diagnostics</span>
            </button>
            <button
              type="button"
              onClick={onOpenEpg}
              className="hidden md:inline-flex shrink-0 items-center justify-center gap-2 px-4 lg:px-5 py-2 rounded-full bg-surface-container-lowest text-on-surface border border-outline-variant font-body text-label-lg hover:bg-surface-container-low cursor-pointer whitespace-nowrap"
            >
              <span className="lg:hidden">Open EPG</span>
              <span className="hidden lg:inline">Full EPG Guide</span>
            </button>
          </div>
        </section>

        {/* Collapsible CastProbe Inspector */}
        {showDiagnostics && (
          <CastProbeInspector
            activeChannel={activeChannel}
            engineLabel={engineLabel}
            playbackState={playbackState}
            resolutionText={resolutionText}
            bitrateText={bitrateText}
            codecsText={codecsText}
            bufferSeconds={bufferSeconds}
            droppedFramesText={droppedFramesText}
            proxyMode={proxyMode}
            onChangeProxyMode={(next) => {
              setProxyMode(next);
              setStreamRetryCount((c) => c + 1);
            }}
            manifestText={manifestText}
            variants={variants}
            lastProbe={lastProbe}
            isProbing={isProbing}
            onRunProbe={handleRunProbe}
            logs={logs}
            onClearLogs={() => setLogs([])}
          />
        )}
      </div>

      {/* Right / Docked Channel Drawer */}
      <aside
        aria-label="Channel drawer"
        className="w-full lg:col-span-4 md:rounded-lg lg:bg-surface-container-lowest lg:border lg:border-outline-variant lg:p-4 flex flex-col gap-3 md:gap-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-headline-sm text-on-surface">Channel Drawer</h2>
          <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
            <span className="md:hidden">{activePlaylist.reportedChannelCount} channels</span>
            <span className="hidden md:inline lg:hidden">Tap to switch channel</span>
            <span className="hidden lg:inline">{activePlaylist.reportedChannelCount} CH</span>
          </span>
        </div>

        {/* Filter Chips */}
        <div className="flex md:hidden lg:flex items-center lg:flex-wrap gap-2 lg:gap-1.5 overflow-x-auto pb-1 lg:pb-0">
          {drawerCategories.map((cat) => {
            const label = cat === 'Documentary' ? 'Docs' : cat;
            const isSelected = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setSelectedCategory(cat)}
                className={`shrink-0 inline-flex items-center px-3 py-1 rounded-full font-body text-label-lg lg:text-label-sm transition-colors duration-100 cursor-pointer whitespace-nowrap ${
                  isSelected
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-lowest lg:bg-surface-container-low text-on-surface-variant border border-outline-variant hover:border-primary'
                }`}
              >
                <span className="lg:hidden">{cat}</span>
                <span className="hidden lg:inline">{label}</span>
              </button>
            );
          })}
        </div>

        {/* Channel Zap List */}
        <div className="flex flex-col md:grid md:grid-cols-2 lg:flex lg:flex-col gap-2 lg:max-h-[540px] lg:overflow-y-auto lg:pr-1">
          {filteredChannels.map((ch) => {
            const isCurrent = ch.id === activeChannel.id;
            return (
              <div
                key={ch.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectChannel(ch)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectChannel(ch);
                  }
                }}
                className={`p-3 lg:p-4 rounded-lg lg:rounded-md flex items-center justify-between gap-2 cursor-pointer transition-colors duration-100 ${
                  isCurrent
                    ? 'bg-primary-soft border-2 border-primary'
                    : 'bg-surface-container-lowest lg:bg-surface-container-low border border-outline-variant hover:border-primary'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <ChannelMonogram channel={ch} size="md" active={isCurrent} />
                  <div className="flex flex-col min-w-0">
                    <span
                      className={`font-mono text-mono-sm tabular-nums ${
                        isCurrent ? 'text-on-primary-soft' : 'text-on-surface-variant'
                      }`}
                    >
                      CH {ch.number} · {ch.quality}
                      {ch.healthStatus === 'online' && typeof ch.latencyMs === 'number'
                        ? ` · ${ch.latencyMs}ms`
                        : ch.healthStatus === 'offline'
                          ? ' · Offline'
                          : ''}
                    </span>
                    <span
                      className={`font-body text-title-md truncate ${
                        isCurrent ? 'text-on-primary-soft' : 'text-on-surface'
                      }`}
                    >
                      {ch.name}
                    </span>
                    <span
                      className={`md:hidden lg:block font-body text-body-md truncate ${
                        isCurrent ? 'text-on-primary-soft' : 'text-on-surface-variant'
                      }`}
                    >
                      {ch.programs.now.title}
                    </span>
                  </div>
                </div>

                {isCurrent ? (
                  <span className="shrink-0 px-2 py-1 rounded-full bg-primary text-on-primary font-body text-label-sm">
                    <span className="md:hidden">PLAYING</span>
                    <span className="hidden md:inline">LIVE</span>
                  </span>
                ) : (
                  <span className="material-symbols-outlined text-[20px] text-on-surface-variant shrink-0">
                    play_circle
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </aside>
    </main>
  );
};
