import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import type { ReadableStream as NodeWebReadableStream } from 'node:stream/web';
import {
  safeFetchWithBrowserFallback,
  UpstreamFetchError,
  UrlValidationError,
} from './server/url-safety.ts';
import { probeStreamUrl } from './server/stream-probe.ts';

const IS_DEV = process.argv.includes('--dev');
const PORT = IS_DEV ? 3000 : Number(process.env.PORT) || 3000;
const MAX_MANIFEST_BYTES = 8 * 1024 * 1024; // 8 MB max playlist size
const MAX_BATCH_ITEMS = 40;
const BATCH_CONCURRENCY = 16;

function sanitizeHeaderValue(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const cleaned = value.replace(/[\r\n\0]/g, '').trim();
  return cleaned ? cleaned.slice(0, 512) : undefined;
}

function toProxyUrl(
  targetUrl: string,
  rewritePlaylists: boolean,
  extraParams?: { ua?: string; ref?: string; orig?: string }
): string {
  const params = new URLSearchParams();
  params.set('url', targetUrl);
  if (rewritePlaylists) {
    params.set('rewrite', '1');
  }
  if (extraParams?.ua) params.set('ua', extraParams.ua);
  if (extraParams?.ref) params.set('ref', extraParams.ref);
  if (extraParams?.orig) params.set('orig', extraParams.orig);
  return `/api/proxy?${params.toString()}`;
}

function isLikelyBinaryMediaUrl(resolved: string): boolean {
  const pathname = resolved.split('?')[0].toLowerCase();
  return (
    pathname.endsWith('.ts') ||
    pathname.endsWith('.m4s') ||
    pathname.endsWith('.mp4') ||
    pathname.endsWith('.aac') ||
    pathname.endsWith('.mp3') ||
    pathname.endsWith('.key')
  );
}

function isChannelListM3u(text: string): boolean {
  const hasChannelExtinf = /#EXTINF:-?\d+[^,]*,/.test(text);
  const hasHlsTags = /#EXT-X-(TARGETDURATION|STREAM-INF|MEDIA-SEQUENCE|ENDLIST)/i.test(text);
  return hasChannelExtinf && !hasHlsTags;
}

function rewriteHlsManifest(
  manifestText: string,
  baseUrl: string,
  extraParams?: { ua?: string; ref?: string; orig?: string }
): string {
  const lines = manifestText.split(/\r?\n/);
  const rewritten = lines.map((rawLine) => {
    const line = rawLine.trim();
    if (!line) return rawLine;

    if (line.startsWith('#')) {
      if (line.includes('URI="')) {
        return rawLine.replace(/URI="([^"]+)"/g, (_match, uriValue: string) => {
          try {
            const resolved = new URL(uriValue, baseUrl).toString();
            const isSubPlaylist =
              !isLikelyBinaryMediaUrl(resolved) &&
              (resolved.toLowerCase().includes('.m3u8') ||
                line.startsWith('#EXT-X-MEDIA') ||
                line.startsWith('#EXT-X-I-FRAME-STREAM-INF'));
            return `URI="${toProxyUrl(resolved, isSubPlaylist, extraParams)}"`;
          } catch {
            return `URI="${uriValue}"`;
          }
        });
      }
      return rawLine;
    }

    try {
      const resolved = new URL(line, baseUrl).toString();
      const shouldRewrite = !isLikelyBinaryMediaUrl(resolved);
      return toProxyUrl(resolved, shouldRewrite, extraParams);
    } catch {
      return rawLine;
    }
  });

  return rewritten.join('\n');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.options('/api/proxy', (_req: Request, res: Response) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', '*');
    res.status(204).end();
  });

  app.get('/api/proxy', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    const rewriteParam = req.query.rewrite === '1';
    const customUa = sanitizeHeaderValue(req.query.ua);
    const customRef = sanitizeHeaderValue(req.query.ref);
    const customOrig = sanitizeHeaderValue(req.query.orig);
    const extraParams =
      customUa || customRef || customOrig
        ? { ua: customUa, ref: customRef, orig: customOrig }
        : undefined;

    if (!rawUrl) {
      res.status(400).json({ error: 'Missing url query parameter.' });
      return;
    }

    try {
      const rangeHeader = typeof req.headers.range === 'string' ? req.headers.range : undefined;
      const requestHeaders: Record<string, string> = {};
      if (rangeHeader) requestHeaders.Range = rangeHeader;
      if (customUa) requestHeaders['User-Agent'] = customUa;
      if (customRef) requestHeaders.Referer = customRef;
      if (customOrig) requestHeaders.Origin = customOrig;

      const { response, finalUrl } = await safeFetchWithBrowserFallback(rawUrl, {
        headers: requestHeaders,
        timeoutMs: 15000,
      });

      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', '*');
      res.setHeader('Access-Control-Expose-Headers', 'X-Final-Url, Content-Type, Content-Length');
      res.setHeader('Cache-Control', 'no-store');

      if (!response.ok && response.status !== 206) {
        await response.body?.cancel().catch(() => {});
        const statusCode = response.status >= 400 && response.status < 600 ? response.status : 502;
        res.status(statusCode).json({
          error: `Upstream server responded with HTTP ${response.status} ${response.statusText}`.trim(),
          status: response.status,
        });
        return;
      }

      const contentType = response.headers.get('content-type') || 'application/octet-stream';
      const ctLower = contentType.toLowerCase();
      const urlLower = finalUrl.toLowerCase();
      const headerLooksLikePlaylist =
        ctLower.includes('mpegurl') ||
        urlLower.endsWith('.m3u8') ||
        urlLower.endsWith('.m3u') ||
        urlLower.includes('.m3u8?') ||
        urlLower.includes('.m3u?');

      const reader = response.body?.getReader();
      if (!reader) {
        res.status(response.status).end();
        return;
      }

      const firstRead = await reader.read();
      if (firstRead.done || !firstRead.value) {
        res.setHeader('Content-Type', contentType);
        res.status(response.status).send('');
        return;
      }

      const firstChunk = firstRead.value;
      const firstTextPrefix = new TextDecoder('utf-8')
        .decode(firstChunk.subarray(0, 64))
        .replace(/^\uFEFF/, '')
        .trimStart();
      const bodyIsExtM3u = firstTextPrefix.startsWith('#EXTM3U');

      if (headerLooksLikePlaylist || bodyIsExtM3u || ctLower.startsWith('text/plain')) {
        const chunks: Uint8Array[] = [firstChunk];
        let totalBytes = firstChunk.byteLength;

        while (totalBytes <= MAX_MANIFEST_BYTES) {
          const next = await reader.read();
          if (next.done || !next.value) break;
          chunks.push(next.value);
          totalBytes += next.value.byteLength;
        }

        if (totalBytes > MAX_MANIFEST_BYTES) {
          await reader.cancel().catch(() => {});
          res.status(413).json({ error: 'Playlist exceeds 8 MB size limit.' });
          return;
        }

        const merged = Buffer.concat(chunks);
        const text = merged.toString('utf-8');
        const cleanedStart = text.replace(/^\uFEFF/, '').trimStart();
        const isExtM3u = cleanedStart.startsWith('#EXTM3U');
        const shouldRewriteHls =
          isExtM3u &&
          !isChannelListM3u(text) &&
          (rewriteParam || /#EXT-X-(STREAM-INF|TARGETDURATION|MEDIA|KEY|MAP|VERSION|ENDLIST)/i.test(text));

        const outputText = shouldRewriteHls
          ? rewriteHlsManifest(text, finalUrl, extraParams)
          : text;

        res.setHeader(
          'Content-Type',
          ctLower.includes('mpegurl')
            ? contentType
            : 'application/vnd.apple.mpegurl; charset=utf-8'
        );
        res.setHeader('X-Final-Url', finalUrl);
        res.status(200).send(outputText);
        return;
      }

      res.setHeader('Content-Type', contentType);
      res.setHeader('X-Final-Url', finalUrl);
      const contentLength = response.headers.get('content-length');
      if (contentLength) res.setHeader('Content-Length', contentLength);
      const contentRange = response.headers.get('content-range');
      if (contentRange) res.setHeader('Content-Range', contentRange);
      const acceptRanges = response.headers.get('accept-ranges');
      if (acceptRanges) res.setHeader('Accept-Ranges', acceptRanges);

      const passthrough = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(firstChunk);
        },
        async pull(controller) {
          try {
            const { done, value } = await reader.read();
            if (done) {
              controller.close();
            } else if (value) {
              controller.enqueue(value);
            }
          } catch {
            controller.close();
          }
        },
        cancel() {
          reader.cancel().catch(() => {});
        },
      });

      const nodeStream = Readable.fromWeb(
        passthrough as unknown as NodeWebReadableStream<Uint8Array>
      );
      nodeStream.on('error', () => {
        if (!res.headersSent) res.status(502);
        res.end();
      });
      res.on('close', () => {
        if (!res.writableEnded) {
          nodeStream.destroy();
        }
      });

      res.status(response.status);
      nodeStream.pipe(res);
    } catch (err) {
      if (res.headersSent) return;
      if (err instanceof UrlValidationError) {
        res.status(400).json({ error: err.message });
        return;
      }
      if (err instanceof Error && err.name === 'TimeoutError') {
        res.status(504).json({ error: 'Upstream stream request timed out after 15s.' });
        return;
      }
      if (err instanceof UpstreamFetchError) {
        res.status(502).json({ error: err.message });
        return;
      }
      const message = err instanceof Error ? err.message : 'Failed to proxy stream.';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/check-stream', async (req: Request, res: Response) => {
    const body = (req.body || {}) as {
      url?: unknown;
      userAgent?: unknown;
      referrer?: unknown;
    };

    if (typeof body.url !== 'string' || !body.url.trim()) {
      res.status(400).json({ ok: false, error: 'Stream URL is required.' });
      return;
    }

    const result = await probeStreamUrl(body.url, {
      timeoutMs: 9000,
      maxSniffBytes: 256 * 1024,
      includePreview: true,
      userAgent: sanitizeHeaderValue(body.userAgent),
      referrer: sanitizeHeaderValue(body.referrer),
    });

    res.status(200).json(result);
  });

  app.post('/api/check-batch', async (req: Request, res: Response) => {
    const body = (req.body || {}) as { items?: unknown; timeoutMs?: unknown };
    if (!Array.isArray(body.items) || body.items.length === 0) {
      res.status(400).json({ error: 'items array is required.' });
      return;
    }

    interface BatchItemInput {
      id: string;
      url: string;
      userAgent?: string;
      referrer?: string;
    }

    const items: BatchItemInput[] = body.items
      .slice(0, MAX_BATCH_ITEMS)
      .filter(
        (item): item is BatchItemInput =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as BatchItemInput).id === 'string' &&
          typeof (item as BatchItemInput).url === 'string'
      );

    if (items.length === 0) {
      res.status(400).json({ error: 'No valid stream items provided.' });
      return;
    }

    const timeoutMs =
      typeof body.timeoutMs === 'number'
        ? Math.min(Math.max(body.timeoutMs, 2000), 10000)
        : 4500;

    res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.status(200);

    const queue = [...items];
    let closed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        closed = true;
      }
    });

    const workerCount = Math.min(BATCH_CONCURRENCY, queue.length);
    const worker = async () => {
      while (queue.length > 0 && !closed) {
        const next = queue.shift();
        if (!next) break;
        const result = await probeStreamUrl(next.url, {
          timeoutMs,
          maxSniffBytes: 8192,
          includePreview: false,
          userAgent: sanitizeHeaderValue(next.userAgent),
          referrer: sanitizeHeaderValue(next.referrer),
        });
        if (closed) break;
        res.write(`${JSON.stringify({ id: next.id, ...result })}\n`);
      }
    };

    try {
      await Promise.all(Array.from({ length: workerCount }, () => worker()));
    } finally {
      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  if (IS_DEV) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TunerFlow + CastProbe server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start TunerFlow server:', err);
  process.exit(1);
});
