import dns from 'node:dns/promises';
import net from 'node:net';

export class UrlValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UrlValidationError';
  }
}

export class UpstreamFetchError extends Error {
  code?: string;

  constructor(message: string, code?: string) {
    super(message);
    this.name = 'UpstreamFetchError';
    this.code = code;
  }
}

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
  'metadata.google.internal',
  'metadata',
]);

function isPrivateIPv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local & cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 private
  if (a === 192 && b === 0 && parts[2] === 0) return true; // 192.0.0.0/24
  if (a === 192 && b === 0 && parts[2] === 2) return true; // 192.0.2.0/24 TEST-NET-1
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 private
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 benchmarking
  if (a >= 224) return true; // Multicast & reserved
  return false;
}

function isPrivateIPv6(ip: string): boolean {
  const normalized = ip.toLowerCase().split('%')[0];
  if (normalized === '::' || normalized === '::1') return true;
  if (normalized.startsWith('::ffff:')) {
    const v4 = normalized.slice(7);
    if (net.isIPv4(v4)) return isPrivateIPv4(v4);
  }
  if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true; // fc00::/7 ULA
  if (
    normalized.startsWith('fe8') ||
    normalized.startsWith('fe9') ||
    normalized.startsWith('fea') ||
    normalized.startsWith('feb')
  ) {
    return true; // fe80::/10 link-local
  }
  if (normalized.startsWith('ff')) return true; // ff00::/8 multicast
  return false;
}

export function isBlockedIp(ip: string): boolean {
  const ipType = net.isIP(ip);
  if (ipType === 4) return isPrivateIPv4(ip);
  if (ipType === 6) return isPrivateIPv6(ip);
  return true;
}

export async function validateExternalUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new UrlValidationError('Invalid URL format.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new UrlValidationError('Only HTTP and HTTPS stream URLs are supported.');
  }

  if (parsed.username || parsed.password) {
    throw new UrlValidationError('URLs with embedded username:password credentials are not permitted.');
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!hostname) {
    throw new UrlValidationError('URL hostname is missing.');
  }

  if (
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname.endsWith('.localhost')
  ) {
    throw new UrlValidationError('Local or internal network addresses cannot be accessed.');
  }

  if (net.isIP(hostname) !== 0) {
    if (isBlockedIp(hostname)) {
      throw new UrlValidationError('Private or local network IP addresses cannot be accessed from the server.');
    }
    return parsed;
  }

  try {
    const records = await dns.lookup(hostname, { all: true });
    if (!records || records.length === 0) {
      throw new UpstreamFetchError(`Hostname "${hostname}" could not be resolved.`, 'ENOTFOUND');
    }
    for (const record of records) {
      if (isBlockedIp(record.address)) {
        throw new UrlValidationError('Resolved address points to a private or restricted network.');
      }
    }
  } catch (err) {
    if (err instanceof UrlValidationError || err instanceof UpstreamFetchError) {
      throw err;
    }
    throw new UpstreamFetchError(`Unable to resolve hostname "${hostname}".`, 'ENOTFOUND');
  }

  return parsed;
}

export const BROWSER_FALLBACK_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

export interface SafeFetchResult {
  response: globalThis.Response;
  finalUrl: string;
}

export async function safeFetch(
  rawUrl: string,
  options: {
    headers?: Record<string, string>;
    timeoutMs?: number;
    maxRedirects?: number;
  } = {}
): Promise<SafeFetchResult> {
  const timeoutMs = options.timeoutMs ?? 12000;
  const maxRedirects = options.maxRedirects ?? 5;
  let currentUrl = (await validateExternalUrl(rawUrl)).toString();

  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    let response: globalThis.Response;
    try {
      response = await fetch(currentUrl, {
        method: 'GET',
        redirect: 'manual',
        headers: {
          'User-Agent': 'VLC/3.0.20 LibVLC/3.0.20',
          Accept: '*/*',
          ...(options.headers ?? {}),
        },
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'TimeoutError') {
        throw err;
      }
      const cause =
        err instanceof Error && 'cause' in err && err.cause && typeof err.cause === 'object'
          ? (err.cause as { code?: string; message?: string })
          : undefined;
      const code = cause?.code;
      const detail = code
        ? `Upstream connection failed (${code}).`
        : err instanceof Error
          ? err.message
          : 'Upstream connection failed.';
      throw new UpstreamFetchError(detail, code);
    }

    if (
      response.status >= 300 &&
      response.status < 400 &&
      response.headers.get('location')
    ) {
      const location = response.headers.get('location')!;
      await response.body?.cancel().catch(() => {});
      const nextParsed = new URL(location, currentUrl);
      const validated = await validateExternalUrl(nextParsed.toString());
      currentUrl = validated.toString();
      continue;
    }

    return { response, finalUrl: currentUrl };
  }

  throw new UpstreamFetchError('Too many redirects while fetching stream URL.');
}

const RETRY_STATUSES = new Set([400, 403, 406, 418, 429]);

export async function safeFetchWithBrowserFallback(
  rawUrl: string,
  options: {
    headers?: Record<string, string>;
    timeoutMs?: number;
    maxRedirects?: number;
  } = {}
): Promise<SafeFetchResult> {
  const hasExplicitUa = Boolean(
    options.headers &&
      Object.keys(options.headers).some((k) => k.toLowerCase() === 'user-agent')
  );

  try {
    const first = await safeFetch(rawUrl, options);
    if (!hasExplicitUa && RETRY_STATUSES.has(first.response.status)) {
      await first.response.body?.cancel().catch(() => {});
      return await safeFetch(rawUrl, {
        ...options,
        headers: {
          ...(options.headers ?? {}),
          'User-Agent': BROWSER_FALLBACK_UA,
        },
      });
    }
    return first;
  } catch (err) {
    if (
      !hasExplicitUa &&
      err instanceof UpstreamFetchError &&
      err.code !== 'ENOTFOUND'
    ) {
      return await safeFetch(rawUrl, {
        ...options,
        headers: {
          ...(options.headers ?? {}),
          'User-Agent': BROWSER_FALLBACK_UA,
        },
      });
    }
    throw err;
  }
}
