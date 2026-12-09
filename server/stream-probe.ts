import { safeFetchWithBrowserFallback } from './url-safety.ts';

export type StreamKind = 'playlist' | 'hls-master' | 'hls-media' | 'media' | 'unknown';

export interface ProbeResult {
  ok: boolean;
  status: number;
  statusText: string;
  latencyMs: number;
  contentType?: string;
  contentLength?: string | null;
  serverHeader?: string | null;
  corsEnabled?: boolean;
  finalUrl?: string;
  kind: StreamKind;
  error?: string;
  manifestPreview?: string;
}

function hasBinaryMediaSignature(buf: Buffer): boolean {
  if (buf.length < 4) return false;
  // MPEG-TS sync byte 0x47 (often repeats at +188 bytes)
  if (buf[0] === 0x47 && (buf.length < 189 || buf[188] === 0x47)) {
    return true;
  }
  // FLV signature
  if (buf[0] === 0x46 && buf[1] === 0x4c && buf[2] === 0x56) {
    return true;
  }
  // MP4 / fMP4 'ftyp' or 'moof' or 'styp' box
  const box = buf.subarray(4, 8).toString('ascii');
  if (box === 'ftyp' || box === 'moof' || box === 'styp') {
    return true;
  }
  // Matroska / WebM EBML
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
    return true;
  }
  return false;
}

export function classifyResponse(
  contentType: string,
  textSample: string,
  rawSample: Buffer,
  url: string
): StreamKind {
  const trimmed = textSample.replace(/^\uFEFF/, '').trimStart();
  if (trimmed.startsWith('#EXTM3U')) {
    if (trimmed.includes('#EXT-X-STREAM-INF')) {
      return 'hls-master';
    }
    if (
      trimmed.includes('#EXT-X-TARGETDURATION') ||
      trimmed.includes('#EXT-X-MEDIA-SEQUENCE') ||
      trimmed.includes('#EXT-X-ENDLIST')
    ) {
      return 'hls-media';
    }
    return 'playlist';
  }

  if (hasBinaryMediaSignature(rawSample)) {
    return 'media';
  }

  const ct = contentType.toLowerCase();
  if (
    ct.includes('mpegurl') ||
    ct.startsWith('video/') ||
    ct.startsWith('audio/') ||
    ct.includes('application/octet-stream') ||
    ct.includes('mp2t')
  ) {
    return url.toLowerCase().includes('.m3u8') ? 'hls-media' : 'media';
  }

  return 'unknown';
}

export async function probeStreamUrl(
  rawUrl: string,
  options: {
    timeoutMs?: number;
    maxSniffBytes?: number;
    includePreview?: boolean;
    userAgent?: string;
    referrer?: string;
  } = {}
): Promise<ProbeResult> {
  const timeoutMs = Math.min(Math.max(options.timeoutMs ?? 8000, 1500), 12000);
  const maxSniffBytes = options.maxSniffBytes ?? 256 * 1024;
  const includePreview = options.includePreview ?? true;
  const startedAt = performance.now();

  const requestHeaders: Record<string, string> = {};
  if (options.userAgent) requestHeaders['User-Agent'] = options.userAgent;
  if (options.referrer) {
    requestHeaders.Referer = options.referrer;
    try {
      requestHeaders.Origin = new URL(options.referrer).origin;
    } catch {
      // Ignore invalid referrer origin
    }
  }

  try {
    const { response, finalUrl } = await safeFetchWithBrowserFallback(rawUrl, {
      headers: requestHeaders,
      timeoutMs,
    });

    const contentType = response.headers.get('content-type') || 'application/octet-stream';
    const contentLength = response.headers.get('content-length');
    const serverHeader = response.headers.get('server');
    const accessControl = response.headers.get('access-control-allow-origin');
    const ctLower = contentType.toLowerCase();

    if (!response.ok) {
      await response.body?.cancel().catch(() => {});
      return {
        ok: false,
        status: response.status,
        statusText: response.statusText,
        latencyMs: Math.round(performance.now() - startedAt),
        contentType,
        contentLength,
        serverHeader,
        corsEnabled: Boolean(accessControl),
        finalUrl,
        kind: 'unknown',
        error: `HTTP ${response.status} ${response.statusText}`.trim(),
      };
    }

    const reader = response.body?.getReader();
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;

    if (reader) {
      try {
        while (totalBytes < maxSniffBytes) {
          const { done, value } = await reader.read();
          if (done || !value) break;
          chunks.push(value);
          totalBytes += value.byteLength;

          if (!includePreview && totalBytes >= 4096) {
            break;
          }
          if (
            (ctLower.startsWith('video/') ||
              ctLower.startsWith('audio/') ||
              ctLower.includes('mp2t') ||
              ctLower.includes('octet-stream')) &&
            totalBytes >= 8192
          ) {
            break;
          }
        }
      } finally {
        await reader.cancel().catch(() => {});
      }
    }

    const latencyMs = Math.round(performance.now() - startedAt);
    const merged = Buffer.concat(chunks);
    const isHtmlError = ctLower.includes('text/html');
    const isLikelyText =
      !isHtmlError &&
      (ctLower.includes('text') ||
        ctLower.includes('mpegurl') ||
        ctLower.includes('json') ||
        ctLower.includes('xml') ||
        merged.subarray(0, 16).toString('utf8').replace(/^\uFEFF/, '').trimStart().startsWith('#EXTM3U'));

    const sampleText = isLikelyText ? merged.toString('utf8') : '';
    const kind = isHtmlError
      ? 'unknown'
      : classifyResponse(contentType, sampleText, merged, finalUrl);
    const ok = !isHtmlError && kind !== 'unknown';

    return {
      ok,
      status: response.status,
      statusText: response.statusText,
      latencyMs,
      contentType,
      contentLength,
      serverHeader,
      corsEnabled: Boolean(accessControl),
      finalUrl,
      kind,
      error: isHtmlError
        ? 'URL returned an HTML page instead of a media stream or M3U playlist.'
        : kind === 'unknown'
          ? `Unrecognized stream content type (${contentType}).`
          : undefined,
      manifestPreview:
        includePreview && isLikelyText ? sampleText.slice(0, 200000) : undefined,
    };
  } catch (err) {
    const latencyMs = Math.round(performance.now() - startedAt);
    const message =
      err instanceof Error
        ? err.name === 'TimeoutError'
          ? `Timed out after ${(timeoutMs / 1000).toFixed(1)}s`
          : err.message
        : 'Failed to reach stream URL.';
    return {
      ok: false,
      status: 0,
      statusText: 'Network Error',
      latencyMs,
      kind: 'unknown',
      error: message,
    };
  }
}
