import React, { useState } from 'react';
import {
  Channel,
  HlsVariantInfo,
  PlayerLogEntry,
  ProbeDiagnostic,
} from '../types/iptv';
import { formatBitrate } from '../utils/m3uParser';

interface CastProbeInspectorProps {
  activeChannel: Channel;
  engineLabel: string;
  playbackState: 'loading' | 'playing' | 'paused' | 'error';
  resolutionText: string;
  bitrateText: string;
  codecsText: string;
  bufferSeconds: string;
  droppedFramesText: string;
  proxyMode: 'auto' | 'proxy' | 'direct';
  onChangeProxyMode: (next: 'auto' | 'proxy' | 'direct') => void;
  manifestText: string;
  variants: HlsVariantInfo[];
  lastProbe: ProbeDiagnostic | null;
  isProbing: boolean;
  onRunProbe: () => void;
  logs: PlayerLogEntry[];
  onClearLogs: () => void;
}

export const CastProbeInspector: React.FC<CastProbeInspectorProps> = ({
  activeChannel,
  engineLabel,
  playbackState,
  resolutionText,
  bitrateText,
  codecsText,
  bufferSeconds,
  droppedFramesText,
  proxyMode,
  onChangeProxyMode,
  manifestText,
  variants,
  lastProbe,
  isProbing,
  onRunProbe,
  logs,
  onClearLogs,
}) => {
  const [activeTab, setActiveTab] = useState<'diagnostics' | 'manifest' | 'logs'>('diagnostics');
  const [copiedManifest, setCopiedManifest] = useState(false);

  const lineCount = manifestText ? manifestText.split(/\r?\n/).length : 0;

  const handleCopyManifest = async () => {
    if (!manifestText) return;
    try {
      await navigator.clipboard.writeText(manifestText);
      setCopiedManifest(true);
      window.setTimeout(() => setCopiedManifest(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <section
      aria-label="CastProbe stream diagnostics"
      className="rounded-lg bg-surface-container-lowest border border-outline-variant overflow-hidden"
    >
      {/* Live Telemetry Strip */}
      <dl className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-px bg-outline-variant border-b border-outline-variant">
        <div className="bg-surface-container-lowest px-3.5 py-2.5">
          <dt className="font-body text-label-sm text-on-surface-variant">Engine · State</dt>
          <dd className="mt-0.5 font-mono text-mono-sm text-on-surface tabular-nums truncate">
            {engineLabel} · {playbackState.toUpperCase()}
          </dd>
        </div>
        <div className="bg-surface-container-lowest px-3.5 py-2.5">
          <dt className="font-body text-label-sm text-on-surface-variant">Resolution</dt>
          <dd className="mt-0.5 font-mono text-mono-sm text-on-surface tabular-nums">
            {resolutionText}
          </dd>
        </div>
        <div className="bg-surface-container-lowest px-3.5 py-2.5">
          <dt className="font-body text-label-sm text-on-surface-variant">Bitrate</dt>
          <dd className="mt-0.5 font-mono text-mono-sm text-on-surface tabular-nums">
            {bitrateText}
          </dd>
        </div>
        <div className="bg-surface-container-lowest px-3.5 py-2.5">
          <dt className="font-body text-label-sm text-on-surface-variant">Codecs</dt>
          <dd
            className="mt-0.5 font-mono text-mono-sm text-on-surface truncate"
            title={codecsText}
          >
            {codecsText}
          </dd>
        </div>
        <div className="bg-surface-container-lowest px-3.5 py-2.5">
          <dt className="font-body text-label-sm text-on-surface-variant">Buffer Ahead</dt>
          <dd className="mt-0.5 font-mono text-mono-sm text-on-surface tabular-nums">
            {bufferSeconds}
          </dd>
        </div>
        <div className="bg-surface-container-lowest px-3.5 py-2.5">
          <dt className="font-body text-label-sm text-on-surface-variant">Dropped Frames</dt>
          <dd className="mt-0.5 font-mono text-mono-sm text-on-surface tabular-nums">
            {droppedFramesText}
          </dd>
        </div>
      </dl>

      {/* Tabs + Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-outline-variant px-4 py-3 bg-surface-container-low">
        <div className="inline-flex items-center gap-1 rounded-full bg-surface-container p-1">
          {(
            [
              { id: 'diagnostics', label: 'Probe & Variants' },
              { id: 'manifest', label: 'Manifest' },
              { id: 'logs', label: `Events (${logs.length})` },
            ] as const
          ).map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1 rounded-full font-body text-label-sm transition-colors cursor-pointer whitespace-nowrap ${
                  isSelected
                    ? 'bg-surface-container-lowest text-primary border border-outline-variant'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 font-body text-label-sm text-on-surface-variant">
            <span>Route:</span>
            <select
              value={proxyMode}
              onChange={(e) =>
                onChangeProxyMode(e.target.value as 'auto' | 'proxy' | 'direct')
              }
              aria-label="Stream proxy routing mode"
              className="rounded-full border border-outline-variant bg-surface-container-lowest px-3 py-1 font-mono text-mono-sm text-on-surface focus:border-primary focus:outline-none cursor-pointer"
            >
              <option value="auto">Auto (Proxy HTTP)</option>
              <option value="proxy">Always Proxy</option>
              <option value="direct">Direct Browser</option>
            </select>
          </label>

          <button
            type="button"
            disabled={isProbing}
            onClick={onRunProbe}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary text-on-primary font-body text-label-sm hover:bg-primary-container disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[15px]">
              {isProbing ? 'sync' : 'troubleshoot'}
            </span>
            <span>{isProbing ? 'Probing...' : 'Probe HTTP'}</span>
          </button>

          {activeTab === 'manifest' && manifestText && (
            <button
              type="button"
              onClick={handleCopyManifest}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-outline-variant bg-surface-container-lowest font-body text-label-sm text-on-surface hover:border-primary cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[15px]">
                {copiedManifest ? 'check' : 'content_copy'}
              </span>
              <span>{copiedManifest ? `Copied (${lineCount})` : 'Copy'}</span>
            </button>
          )}

          {activeTab === 'logs' && logs.length > 0 && (
            <button
              type="button"
              onClick={onClearLogs}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-outline-variant bg-surface-container-lowest font-body text-label-sm text-on-surface-variant hover:text-error cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[15px]">delete_sweep</span>
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === 'diagnostics' && (
        <div className="p-4 flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <h3 className="font-body text-title-md text-on-surface">
              HTTP Probe Summary
            </h3>
            {lastProbe ? (
              <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 rounded-md border border-outline-variant bg-surface-container-low p-3.5 text-xs">
                <div>
                  <dt className="font-body text-label-sm text-on-surface-variant">HTTP Status</dt>
                  <dd className="mt-1 font-mono text-mono-sm text-on-surface tabular-nums">
                    {lastProbe.status
                      ? `${lastProbe.status} ${lastProbe.statusText || ''}`.trim()
                      : lastProbe.error || 'Unreachable'}
                  </dd>
                </div>
                <div>
                  <dt className="font-body text-label-sm text-on-surface-variant">Latency</dt>
                  <dd className="mt-1 font-mono text-mono-sm text-on-surface tabular-nums">
                    {typeof lastProbe.latencyMs === 'number'
                      ? `${lastProbe.latencyMs} ms`
                      : '—'}
                  </dd>
                </div>
                <div>
                  <dt className="font-body text-label-sm text-on-surface-variant">
                    Detected Kind · CORS
                  </dt>
                  <dd className="mt-1 font-mono text-mono-sm text-on-surface">
                    {lastProbe.kind || 'unknown'} ·{' '}
                    {lastProbe.corsEnabled === undefined
                      ? '—'
                      : lastProbe.corsEnabled
                        ? 'CORS Open'
                        : 'No CORS (Proxy safe)'}
                  </dd>
                </div>
                <div>
                  <dt className="font-body text-label-sm text-on-surface-variant">Content-Type</dt>
                  <dd
                    className="mt-1 font-mono text-mono-sm text-on-surface truncate"
                    title={lastProbe.contentType}
                  >
                    {lastProbe.contentType || '—'}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="font-body text-body-md text-on-surface-variant">
                Stream URL:{' '}
                <span className="font-mono text-mono-sm text-on-surface break-all">
                  {activeChannel.streamUrl}
                </span>
                . Click <strong>Probe HTTP</strong> to inspect status, latency, and CORS headers.
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <h3 className="font-body text-title-md text-on-surface">
              HLS Stream Variants (#EXT-X-STREAM-INF)
            </h3>
            {variants.length > 0 ? (
              <div className="overflow-x-auto rounded-md border border-outline-variant">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-outline-variant bg-surface-container-low text-on-surface-variant font-body text-label-sm">
                      <th className="px-3 py-2 font-medium">Resolution</th>
                      <th className="px-3 py-2 font-medium">Bandwidth</th>
                      <th className="px-3 py-2 font-medium">FPS</th>
                      <th className="px-3 py-2 font-medium">Codecs</th>
                      <th className="px-3 py-2 font-medium">Variant URI</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant font-mono text-mono-sm">
                    {variants.map((v, idx) => (
                      <tr key={`${v.uri}-${idx}`} className="hover:bg-surface-container-low">
                        <td className="px-3 py-2 text-on-surface tabular-nums whitespace-nowrap">
                          {v.resolution || '—'}
                        </td>
                        <td className="px-3 py-2 text-on-surface tabular-nums whitespace-nowrap">
                          {formatBitrate(v.bandwidth)}
                        </td>
                        <td className="px-3 py-2 text-on-surface-variant tabular-nums whitespace-nowrap">
                          {v.frameRate || '—'}
                        </td>
                        <td className="px-3 py-2 text-on-surface-variant whitespace-nowrap">
                          {v.codecs || '—'}
                        </td>
                        <td
                          className="px-3 py-2 text-on-surface-variant max-w-xs truncate"
                          title={v.uri}
                        >
                          {v.uri}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="font-body text-body-md text-on-surface-variant">
                No adaptive #EXT-X-STREAM-INF variants detected in the current playlist.
              </p>
            )}
          </div>
        </div>
      )}

      {activeTab === 'manifest' && (
        <div className="p-4">
          {manifestText ? (
            <pre className="max-h-72 overflow-auto rounded-md border border-outline-variant bg-surface-container-low p-3 font-mono text-mono-sm text-on-surface whitespace-pre-wrap break-all">
              {manifestText}
            </pre>
          ) : (
            <p className="py-6 text-center font-body text-body-md text-on-surface-variant">
              Waiting for manifest payload (HLS streams populate automatically once loaded).
            </p>
          )}
        </div>
      )}

      {activeTab === 'logs' && (
        <div className="p-4">
          {logs.length === 0 ? (
            <p className="py-6 text-center font-body text-body-md text-on-surface-variant">
              No player events recorded yet.
            </p>
          ) : (
            <div className="max-h-72 overflow-auto rounded-md border border-outline-variant bg-surface-container-low divide-y divide-outline-variant font-mono text-mono-sm">
              {logs.map((entry) => (
                <div
                  key={entry.id}
                  className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3 px-3 py-2"
                >
                  <span className="text-on-surface-variant tabular-nums shrink-0">
                    {entry.time}
                  </span>
                  <span
                    className={`sm:w-36 shrink-0 font-semibold ${
                      entry.level === 'error'
                        ? 'text-error'
                        : entry.level === 'warn'
                          ? 'text-tertiary'
                          : 'text-primary'
                    }`}
                  >
                    {entry.event}
                  </span>
                  <span className="text-on-surface break-all">{entry.detail}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
