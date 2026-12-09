import { Channel, ChannelCategory, HlsVariantInfo } from '../types/iptv';
import { STITCH_IMAGES } from '../data/defaultData';
import { resolveKnownLogo } from './logoResolver';

const MONOGRAM_TONES: Channel['monogramTone'][] = [
  'primary',
  'primary-soft',
  'secondary-soft',
  'neutral',
];

function makeMonogram(name: string): string {
  const cleaned = name.replace(/[^a-zA-Z0-9\s]/g, ' ').trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0] + (words[2]?.[0] || '')).toUpperCase().slice(0, 3);
  }
  return cleaned.slice(0, 3).toUpperCase() || 'TV';
}

function normalizeCategory(raw?: string, name?: string): ChannelCategory {
  const firstSegment = raw
    ?.split(';')
    .map((s) => s.trim())
    .find((s) => s && s.toLowerCase() !== 'undefined');
  const candidate = (firstSegment || '').toLowerCase();
  const nameLower = (name || '').toLowerCase();

  if (candidate.includes('sport') || candidate.includes('football') || candidate.includes('soccer')) return 'Sports';
  if (candidate.includes('news') || candidate.includes('berita') || candidate.includes('world') || candidate.includes('business')) return 'News';
  if (candidate.includes('doc') || candidate.includes('nature') || candidate.includes('science') || candidate.includes('history')) return 'Documentary';
  if (candidate.includes('movie') || candidate.includes('cinema') || candidate.includes('film')) return 'Cinema';
  if (firstSegment) return firstSegment;

  if (nameLower.includes('sport') || nameLower.includes('football')) return 'Sports';
  if (
    nameLower.includes('news') ||
    nameLower.includes('berita') ||
    nameLower.includes('cnn') ||
    nameLower.includes('cnbc')
  ) {
    return 'News';
  }
  if (nameLower.includes('hbo') || nameLower.includes('cinema') || nameLower.includes('movie')) return 'Cinema';
  return 'General';
}

function resolveCategoryPoster(category: ChannelCategory, explicitPoster?: string): string | undefined {
  if (explicitPoster) return explicitPoster;
  const lower = category.toLowerCase();
  if (lower === 'sports') return STITCH_IMAGES.football;
  if (lower === 'news') return STITCH_IMAGES.news;
  if (lower === 'documentary') return STITCH_IMAGES.nature;
  return undefined;
}

function extractAttr(extinfLine: string, attrName: string): string | undefined {
  const quoted = new RegExp(`${attrName}\\s*=\\s*["']([^"']*)["']`, 'i').exec(extinfLine);
  if (quoted?.[1]?.trim()) return quoted[1].trim();
  const unquoted = new RegExp(`${attrName}\\s*=\\s*([^\\s,]+)`, 'i').exec(extinfLine);
  return unquoted?.[1]?.trim() || undefined;
}

function parseHlsStreamInfAttributes(line: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const payload = line.replace(/^#EXT-X-STREAM-INF:/i, '');
  const regex = /([A-Z0-9-]+)=("([^"]*)"|[^,]*)/gi;
  let match: RegExpExecArray | null = regex.exec(payload);
  while (match !== null) {
    const key = match[1].toUpperCase();
    const val = match[3] !== undefined ? match[3] : match[2];
    attrs[key] = val.trim();
    match = regex.exec(payload);
  }
  return attrs;
}

function resolveMaybeRelativeUrl(rawUri: string, baseUrl?: string): string {
  const trimmed = rawUri.trim();
  if (!baseUrl || /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed)) {
    return trimmed;
  }
  try {
    return new URL(trimmed, baseUrl).toString();
  } catch {
    return trimmed;
  }
}

function inferNameFromUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const parts = parsed.pathname.split('/').filter(Boolean);
    const candidate = parts.find(
      (p) => !/^(index|playlist|master|live|hls|chunklist|mono)(\.m3u8?)?$/i.test(p)
    );
    if (candidate) {
      return candidate
        .replace(/\.(m3u8?|ts|flv)$/i, '')
        .replace(/[-_]+/g, ' ')
        .replace(/\bhbohd\b/i, 'HBO HD')
        .replace(/\bhbo2\b/i, 'HBO 2')
        .replace(/\bhbo\b/i, 'HBO')
        .replace(/\b\w/g, (c) => c.toUpperCase());
    }
    return parsed.hostname.replace(/^www\./, '');
  } catch {
    return 'Live Stream';
  }
}

export function normalizeStreamUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed)) {
    return trimmed;
  }
  return `http://${trimmed}`;
}

export function isHlsManifestText(rawText: string): boolean {
  const cleaned = rawText.replace(/^\uFEFF/, '').trimStart();
  return (
    cleaned.includes('#EXT-X-STREAM-INF') ||
    cleaned.includes('#EXT-X-TARGETDURATION') ||
    cleaned.includes('#EXT-X-MEDIA-SEQUENCE') ||
    cleaned.includes('#EXT-X-ENDLIST')
  );
}

export function extractHlsVariants(rawText: string, baseUrl?: string): HlsVariantInfo[] {
  const lines = rawText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim());
  const variants: HlsVariantInfo[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.startsWith('#EXT-X-STREAM-INF:')) {
      const attrs = parseHlsStreamInfAttributes(line);
      let uriLine = '';
      for (let j = i + 1; j < lines.length; j += 1) {
        if (lines[j] && !lines[j].startsWith('#')) {
          uriLine = lines[j];
          break;
        }
      }
      if (uriLine) {
        variants.push({
          bandwidth: attrs.BANDWIDTH ? Number(attrs.BANDWIDTH) : undefined,
          averageBandwidth: attrs['AVERAGE-BANDWIDTH']
            ? Number(attrs['AVERAGE-BANDWIDTH'])
            : undefined,
          resolution: attrs.RESOLUTION,
          frameRate: attrs['FRAME-RATE'],
          codecs: attrs.CODECS,
          uri: resolveMaybeRelativeUrl(uriLine, baseUrl),
        });
      }
    }
  }

  return variants;
}

export function formatBitrate(bps?: number): string {
  if (!bps || bps <= 0) return '—';
  if (bps >= 1_000_000) return `${(bps / 1_000_000).toFixed(2)} Mbps`;
  return `${Math.round(bps / 1_000)} kbps`;
}

export function serializeChannelsToM3u(channels: Channel[]): string {
  const lines: string[] = ['#EXTM3U'];
  for (const ch of channels) {
    const attrs: string[] = [];
    if (ch.tvgId) attrs.push(`tvg-id="${ch.tvgId}"`);
    if (ch.number) attrs.push(`tvg-chno="${ch.number}"`);
    if (ch.logoUrl) attrs.push(`tvg-logo="${ch.logoUrl}"`);
    if (ch.category && ch.category !== 'General') attrs.push(`group-title="${ch.category}"`);
    const attrStr = attrs.length > 0 ? ` ${attrs.join(' ')}` : '';
    lines.push(`#EXTINF:-1${attrStr},${ch.name}`);
    if (ch.userAgent) lines.push(`#EXTVLCOPT:http-user-agent=${ch.userAgent}`);
    if (ch.referrer) lines.push(`#EXTVLCOPT:http-referrer=${ch.referrer}`);
    lines.push(ch.streamUrl);
  }
  return lines.join('\n');
}

export function rewriteLocalM3u8ForProxy(
  manifestText: string,
  options: { proxyAll?: boolean; origin?: string } = {}
): string {
  const origin = options.origin || '';
  const shouldProxy = (target: string): boolean => {
    if (!/^https?:\/\//i.test(target)) return false;
    if (options.proxyAll) return true;
    return target.toLowerCase().startsWith('http://');
  };

  const toProxy = (target: string, isPlaylist: boolean): string => {
    const params = new URLSearchParams({ url: target });
    if (isPlaylist) params.set('rewrite', '1');
    return `${origin}/api/proxy?${params.toString()}`;
  };

  return manifestText
    .split(/\r?\n/)
    .map((rawLine) => {
      const line = rawLine.trim();
      if (!line) return rawLine;

      if (line.startsWith('#')) {
        if (line.includes('URI="')) {
          return rawLine.replace(/URI="([^"]+)"/g, (_, uriValue: string) => {
            if (!shouldProxy(uriValue)) return `URI="${uriValue}"`;
            const isSub =
              uriValue.toLowerCase().includes('.m3u8') ||
              line.startsWith('#EXT-X-MEDIA') ||
              line.startsWith('#EXT-X-I-FRAME-STREAM-INF');
            return `URI="${toProxy(uriValue, isSub)}"`;
          });
        }
        return rawLine;
      }

      if (!shouldProxy(line)) return rawLine;
      const isPlaylist =
        line.toLowerCase().includes('.m3u8') || line.toLowerCase().includes('.m3u');
      return toProxy(line, isPlaylist);
    })
    .join('\n');
}

export function buildSingleStreamChannel(
  streamUrl: string,
  nameHint?: string,
  idPrefix = `stream-${Date.now()}`
): Channel {
  const cleanName = (nameHint || '').trim() || inferNameFromUrl(streamUrl);
  const category = normalizeCategory(undefined, cleanName);
  const knownLogo = resolveKnownLogo(cleanName);
  const quality = cleanName.toLowerCase().includes('4k') || cleanName.toLowerCase().includes('uhd')
    ? '4K UHD'
    : '1080p';

  return {
    id: `${idPrefix}-0`,
    number: '101',
    monogram: makeMonogram(cleanName),
    monogramTone: 'primary',
    name: cleanName,
    category,
    quality,
    streamUrl,
    logoUrl: knownLogo?.url,
    fallbackLogoUrl: knownLogo?.fallback,
    posterUrl: resolveCategoryPoster(category),
    isFavorite: true,
    isFeatured: true,
    programs: {
      now: {
        id: `p-now-${idPrefix}-0`,
        title: `${cleanName} Live Broadcast`,
        timeRange: '19:30 – 21:00',
        description: `Live ${category.toLowerCase()} stream from ${cleanName}.`,
        progressPercent: 60,
        slotType: 'now',
      },
      next: {
        id: `p-next-${idPrefix}-0`,
        title: `${category} Primetime Special`,
        timeRange: '21:00 – 22:00',
        slotType: 'next',
      },
      later: {
        id: `p-later-${idPrefix}-0`,
        title: `Late Night ${category} Replay`,
        timeRange: '22:00 – 23:30',
        slotType: 'later',
      },
    },
  };
}

export interface ParseM3UOptions {
  browserPlayableOnly?: boolean;
  skipGeoBlocked?: boolean;
  maxChannels?: number;
  startChannelNumber?: number;
  idPrefix?: string;
  sourceUrl?: string;
  fallbackChannelName?: string;
}

export function parseM3UContent(
  content: string,
  fallbackPoster?: string,
  options: ParseM3UOptions = {}
): { channels: Channel[]; epgUrl?: string; variants: HlsVariantInfo[] } {
  const {
    browserPlayableOnly = false,
    skipGeoBlocked = false,
    maxChannels,
    startChannelNumber = 101,
    idPrefix = `m3u-${Date.now()}`,
    sourceUrl,
    fallbackChannelName,
  } = options;

  const normalized = content.replace(/^\uFEFF/, '');
  const lines = normalized.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  let epgUrl: string | undefined;
  const channels: Channel[] = [];
  const seenUrls = new Set<string>();

  if (lines.length === 0) {
    return { channels, variants: [] };
  }

  const variants = extractHlsVariants(normalized, sourceUrl);

  // Detect direct HLS master/media manifest (e.g., pasted .m3u8 stream link)
  const hasChannelExtinf = lines.some(
    (l) =>
      /^#EXTINF:\s*-?\d+[^,]*,/i.test(l) &&
      !/^\d+(\.\d+)?,$/.test(l.replace(/^#EXTINF:/, '').trim())
  );
  const isHlsManifest = isHlsManifestText(normalized);

  if (isHlsManifest && !hasChannelExtinf) {
    if (sourceUrl) {
      return {
        channels: [buildSingleStreamChannel(sourceUrl, fallbackChannelName, idPrefix)],
        variants,
      };
    }
    if (variants.length > 0) {
      const variantChannels = variants
        .filter((v) => /^https?:\/\//i.test(v.uri))
        .map((v, idx) =>
          buildSingleStreamChannel(
            v.uri,
            v.resolution ? `${fallbackChannelName || 'HLS Stream'} (${v.resolution})` : `${fallbackChannelName || 'HLS Variant'} ${idx + 1}`,
            `${idPrefix}-var-${idx}`
          )
        );
      if (variantChannels.length > 0) {
        return { channels: variantChannels, variants };
      }
    }
  }

  const headerLine = lines.find((l) => l.startsWith('#EXTM3U'));
  if (headerLine) {
    epgUrl = extractAttr(headerLine, 'url-tvg') || extractAttr(headerLine, 'x-tvg-url');
  }

  let pendingExtinf: string | null = null;
  let pendingGroupOverride: string | undefined;
  let pendingReferrer: string | undefined;
  let pendingUserAgent: string | undefined;

  for (const line of lines) {
    if (maxChannels && channels.length >= maxChannels) {
      break;
    }

    if (line.startsWith('#EXTINF:')) {
      pendingExtinf = line;
      pendingReferrer = extractAttr(line, 'http-referrer');
      pendingUserAgent = extractAttr(line, 'http-user-agent');
      continue;
    }

    if (line.startsWith('#EXTGRP:')) {
      pendingGroupOverride = line.slice('#EXTGRP:'.length).trim();
      continue;
    }

    if (line.startsWith('#EXTVLCOPT:')) {
      const opt = line.slice('#EXTVLCOPT:'.length).trim();
      if (/^http-referrer=/i.test(opt)) {
        pendingReferrer = opt.slice('http-referrer='.length).trim();
      } else if (/^http-user-agent=/i.test(opt)) {
        pendingUserAgent = opt.slice('http-user-agent='.length).trim();
      }
      continue;
    }

    if (line.startsWith('#')) {
      continue;
    }

    const unquotedLine = line.replace(/^["']|["']$/g, '').trim();
    const pipeIdx = unquotedLine.indexOf('|');
    const rawStreamPart = pipeIdx !== -1 ? unquotedLine.slice(0, pipeIdx).trim() : unquotedLine;

    if (
      pendingExtinf ||
      /^https?:\/\//i.test(rawStreamPart) ||
      /\.(m3u8?|ts|flv)(\?|$)/i.test(rawStreamPart)
    ) {
      let localUa = pendingUserAgent;
      let localRef = pendingReferrer;

      // Support Kodi/IPTV pipe parameters: http://host/stream.ts|User-Agent=VLC&Referer=https://site
      if (pipeIdx !== -1) {
        const pipeParams = unquotedLine.slice(pipeIdx + 1);
        for (const pair of pipeParams.split('&')) {
          const eqIdx = pair.indexOf('=');
          if (eqIdx === -1) continue;
          const k = pair.slice(0, eqIdx).trim().toLowerCase();
          const rawVal = pair.slice(eqIdx + 1).trim();
          let v = rawVal;
          try {
            v = decodeURIComponent(rawVal);
          } catch {
            v = rawVal;
          }
          if (k === 'user-agent' && v && !localUa) {
            localUa = v;
          } else if ((k === 'referer' || k === 'referrer') && v && !localRef) {
            localRef = v;
          }
        }
      }

      const streamUrl = resolveMaybeRelativeUrl(rawStreamPart, sourceUrl);
      const commaIdx = pendingExtinf ? pendingExtinf.lastIndexOf(',') : -1;
      const rawTitle =
        commaIdx >= 0 && pendingExtinf
          ? pendingExtinf.slice(commaIdx + 1).trim()
          : `Channel ${channels.length + 1}`;
      const isGeoBlocked = /\[geo-blocked\]/i.test(rawTitle);

      const shouldSkip =
        seenUrls.has(streamUrl) ||
        ((browserPlayableOnly || skipGeoBlocked) && isGeoBlocked) ||
        (browserPlayableOnly && (Boolean(localRef) || !streamUrl.startsWith('https://')));

      if (shouldSkip) {
        pendingExtinf = null;
        pendingGroupOverride = undefined;
        pendingReferrer = undefined;
        pendingUserAgent = undefined;
        continue;
      }

      seenUrls.add(streamUrl);
      const idx = channels.length;
      const tvgId = pendingExtinf ? extractAttr(pendingExtinf, 'tvg-id') : undefined;
      const tvgName = pendingExtinf ? extractAttr(pendingExtinf, 'tvg-name') : undefined;
      const rawTvgLogo = pendingExtinf
        ? extractAttr(pendingExtinf, 'tvg-logo') ||
          extractAttr(pendingExtinf, 'logo') ||
          extractAttr(pendingExtinf, 'channel-logo')
        : undefined;
      const tvgChno = pendingExtinf ? extractAttr(pendingExtinf, 'tvg-chno') : undefined;
      const groupTitle =
        (pendingExtinf ? extractAttr(pendingExtinf, 'group-title') : undefined) ||
        pendingGroupOverride;

      const cleanTitle = rawTitle.replace(/\s*\[Not 24\/7\]/gi, '').trim();
      const name = cleanTitle || tvgName || inferNameFromUrl(streamUrl) || `Channel ${idx + 1}`;
      const chNum = tvgChno || String(startChannelNumber + idx);
      const category = normalizeCategory(groupTitle, name);
      const quality =
        name.toLowerCase().includes('4k') || name.toLowerCase().includes('uhd')
          ? '4K UHD'
          : name.toLowerCase().includes('1080')
            ? '1080p'
            : 'HD';

      const knownLogo = resolveKnownLogo(name, tvgId);
      const httpsTvgLogo = rawTvgLogo?.startsWith('https://') ? rawTvgLogo : undefined;
      const primaryLogo = httpsTvgLogo || knownLogo?.url || rawTvgLogo;
      const fallbackLogo =
        httpsTvgLogo && knownLogo?.url && httpsTvgLogo !== knownLogo.url
          ? knownLogo.url
          : knownLogo?.fallback;

      channels.push({
        id: `${idPrefix}-${idx}`,
        number: chNum,
        monogram: makeMonogram(name),
        monogramTone: MONOGRAM_TONES[idx % MONOGRAM_TONES.length],
        name,
        category,
        quality,
        streamUrl,
        tvgId,
        referrer: localRef,
        userAgent: localUa,
        logoUrl: primaryLogo,
        fallbackLogoUrl: fallbackLogo,
        posterUrl: resolveCategoryPoster(category, fallbackPoster),
        isFavorite: idx < 2,
        isFeatured: idx === 0,
        programs: {
          now: {
            id: `p-now-${idPrefix}-${idx}`,
            title: `${name} Live Broadcast`,
            timeRange: '19:30 – 21:00',
            description: `Live ${category.toLowerCase()} stream from ${name}.`,
            progressPercent: 55 + ((idx * 13) % 35),
            slotType: 'now',
          },
          next: {
            id: `p-next-${idPrefix}-${idx}`,
            title: `${category} Primetime Special`,
            timeRange: '21:00 – 22:00',
            slotType: 'next',
          },
          later: {
            id: `p-later-${idPrefix}-${idx}`,
            title: `Late Night ${category} Replay`,
            timeRange: '22:00 – 23:30',
            slotType: 'later',
          },
        },
      });
      pendingExtinf = null;
      pendingGroupOverride = undefined;
      pendingReferrer = undefined;
      pendingUserAgent = undefined;
    }
  }

  return { channels, epgUrl, variants };
}

export const SAMPLE_M3U_TEXT = `#EXTM3U url-tvg="https://iptv-org.github.io/epg/guides/id.xml"
#EXTINF:-1 tvg-id="bein1" tvg-chno="101" group-title="Sports",beIN Sports 1 HD (1080p)
https://bein-xtra-bein.amagi.tv/playlist.m3u8
#EXTINF:-1 tvg-id="cnn" tvg-chno="104" group-title="News",CNN International
https://livea2cnn.digicom.al/live/smil:a2cnnweb.stream.smil/playlist.m3u8
#EXTINF:-1 tvg-id="natgeo" tvg-chno="202" group-title="Documentary",National Geographic 4K
https://bamusa-naturetime-emea-eng-rakuten.amagi.tv/playlist.m3u8
#EXTINF:-1 tvg-id="cinema" tvg-chno="405" group-title="Cinema",HBO HD (Cinema Premiere)
https://cdnbarinas.tvzamora.com/hbohd/index.m3u8`;
