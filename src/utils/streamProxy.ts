export function buildProxyUrl(
  targetUrl: string,
  options?: { userAgent?: string; referrer?: string; rewrite?: boolean }
): string {
  const params = new URLSearchParams({ url: targetUrl });
  if (options?.rewrite) {
    params.set('rewrite', '1');
  }
  if (options?.userAgent) {
    params.set('ua', options.userAgent);
  }
  if (options?.referrer) {
    params.set('ref', options.referrer);
  }
  return `/api/proxy?${params.toString()}`;
}

export function needsServerProxy(
  url: string,
  options?: { userAgent?: string; referrer?: string }
): boolean {
  const isHttpOnHttps =
    url.toLowerCase().startsWith('http://') &&
    typeof window !== 'undefined' &&
    window.location.protocol === 'https:';
  const hasCustomNonBrowserUa =
    Boolean(options?.userAgent) && !/^mozilla\/5\.0/i.test(options!.userAgent!.trim());
  return (
    url.toLowerCase().startsWith('http://') ||
    isHttpOnHttps ||
    hasCustomNonBrowserUa ||
    Boolean(options?.referrer)
  );
}

export function buildPlaybackUrl(
  rawUrl: string,
  useProxy: boolean,
  options?: { userAgent?: string; referrer?: string }
): { playbackUrl: string; viaProxy: boolean; autoHttpProxy: boolean } {
  if (rawUrl.startsWith('blob:') || rawUrl.startsWith('/api/')) {
    return { playbackUrl: rawUrl, viaProxy: false, autoHttpProxy: false };
  }

  const mustProxy = needsServerProxy(rawUrl, options);
  if (!useProxy && !mustProxy) {
    return { playbackUrl: rawUrl, viaProxy: false, autoHttpProxy: false };
  }

  return {
    playbackUrl: buildProxyUrl(rawUrl, {
      userAgent: options?.userAgent,
      referrer: options?.referrer,
      rewrite: true,
    }),
    viaProxy: true,
    autoHttpProxy: !useProxy && mustProxy,
  };
}
