export type ViewId = 'home' | 'live' | 'player' | 'playlists';

export type ImportTab = 'file' | 'url' | 'paste' | 'xtream';

export type ChannelCategory = 'Sports' | 'News' | 'Documentary' | 'Cinema' | string;

export interface HlsVariantInfo {
  bandwidth?: number;
  averageBandwidth?: number;
  resolution?: string;
  frameRate?: string;
  codecs?: string;
  uri: string;
}

export interface ProbeDiagnostic {
  url: string;
  finalUrl?: string;
  status?: number;
  statusText?: string;
  latencyMs?: number;
  contentType?: string;
  kind?: string;
  corsEnabled?: boolean;
  error?: string;
  manifestPreview?: string;
}

export interface PlayerLogEntry {
  id: string;
  time: string;
  level: 'info' | 'warn' | 'error';
  event: string;
  detail: string;
}

export interface ProgramSlot {
  id: string;
  title: string;
  timeRange: string;
  description?: string;
  progressPercent?: number;
  slotType: 'now' | 'next' | 'later';
}

export interface Channel {
  id: string;
  number: string;
  monogram: string;
  monogramTone: 'primary' | 'primary-soft' | 'secondary-soft' | 'neutral';
  name: string;
  category: ChannelCategory;
  quality: string;
  streamUrl: string;
  posterUrl?: string;
  logoUrl?: string;
  fallbackLogoUrl?: string;
  tvgId?: string;
  referrer?: string;
  userAgent?: string;
  isFavorite?: boolean;
  isFeatured?: boolean;
  healthStatus?: 'untested' | 'checking' | 'online' | 'offline';
  httpStatus?: number;
  latencyMs?: number;
  contentType?: string;
  streamKind?: string;
  corsEnabled?: boolean;
  healthError?: string;
  programs: {
    now: ProgramSlot;
    next: ProgramSlot;
    later: ProgramSlot;
  };
}

export interface PlaylistSource {
  id: string;
  name: string;
  sourceLabel: string;
  importType: ImportTab;
  epgUrl?: string;
  sourceUrl?: string;
  reportedChannelCount: number;
  lastSyncedLabel: string;
  iconName?: string;
  isBuiltIn?: boolean;
  channels: Channel[];
}
