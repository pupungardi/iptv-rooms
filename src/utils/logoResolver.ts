import { Channel } from '../types/iptv';
import { OFFICIAL_LOGOS } from '../data/defaultData';

export interface LogoMatch {
  url: string;
  fallback?: string;
}

const KNOWN_CHANNEL_LOGOS: Array<{ match: RegExp; logo: LogoMatch }> = [
  { match: /\bbein\b/i, logo: OFFICIAL_LOGOS.bein },
  {
    match: /\bcnn\s*indonesia\b/i,
    logo: {
      url: 'https://upload.wikimedia.org/wikipedia/commons/6/67/CNN_Indonesia_logo_%282023%29.svg',
      fallback: OFFICIAL_LOGOS.cnn.fallback,
    },
  },
  { match: /\bcnn\b/i, logo: OFFICIAL_LOGOS.cnn },
  { match: /\bnat(ional)?\s*geo/i, logo: OFFICIAL_LOGOS.natgeo },
  { match: /\bkompas/i, logo: OFFICIAL_LOGOS.kompas },
  { match: /\bnhk\b/i, logo: OFFICIAL_LOGOS.nhk },
  {
    match: /\bhbo\s*2\b/i,
    logo: {
      url: 'https://upload.wikimedia.org/wikipedia/commons/6/6c/HBO2_logo.svg',
      fallback: OFFICIAL_LOGOS.hbo.fallback,
    },
  },
  { match: /\bhbo\b|cinema\s*premiere/i, logo: OFFICIAL_LOGOS.hbo },
  {
    match: /\bcinemax\b/i,
    logo: {
      url: 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/66/Cinemax_2016.svg/960px-Cinemax_2016.svg.png',
    },
  },
  { match: /\beurosport\b/i, logo: OFFICIAL_LOGOS.eurosport },
  { match: /\bf1\b|formula\s*1|motorsport/i, logo: OFFICIAL_LOGOS.f1 },
  {
    match: /\bred\s*bull/i,
    logo: {
      url: 'https://images.pluto.tv/channels/5e7cb84a172a0f0007da69e4/colorLogoPNG.png',
    },
  },
  {
    match: /\bfifa/i,
    logo: {
      url: 'https://upload.wikimedia.org/wikipedia/commons/a/aa/FIFA_logo_without_slogan.svg',
    },
  },
  {
    match: /\bal\s*jazeera/i,
    logo: {
      url: 'https://upload.wikimedia.org/wikipedia/commons/f/f2/Aljazeera_eng.svg',
    },
  },
  {
    match: /\bbbc\b/i,
    logo: {
      url: 'https://upload.wikimedia.org/wikipedia/commons/a/a2/BBC_News_2022_%28Alt%29.svg',
    },
  },
  {
    match: /\bbloomberg\b/i,
    logo: {
      url: 'https://upload.wikimedia.org/wikipedia/commons/6/66/Bloomberg_Television_logo.svg',
    },
  },
  {
    match: /\bfrance\s*24\b/i,
    logo: {
      url: 'https://upload.wikimedia.org/wikipedia/commons/8/8a/France24.png',
    },
  },
  {
    match: /\bcnbc\b/i,
    logo: {
      url: 'https://upload.wikimedia.org/wikipedia/commons/5/51/CNBC_Indonesia_2025.svg',
    },
  },
  {
    match: /\btvri\b/i,
    logo: {
      url: 'https://upload.wikimedia.org/wikipedia/commons/e/eb/TVRILogo2019.svg',
    },
  },
  {
    match: /\bindosiar\b/i,
    logo: {
      url: 'https://upload.wikimedia.org/wikipedia/commons/c/c8/Indosiar_2015.svg',
    },
  },
  {
    match: /\bsctv\b/i,
    logo: {
      url: 'https://upload.wikimedia.org/wikipedia/commons/c/cc/SCTV_Logo.svg',
    },
  },
  {
    match: /\btrans\s*tv\b/i,
    logo: {
      url: 'https://upload.wikimedia.org/wikipedia/en/thumb/6/62/Trans_TV_2013.svg/960px-Trans_TV_2013.svg.png',
    },
  },
  {
    match: /\btrans\s*7\b/i,
    logo: {
      url: 'https://i.imgur.com/fAbGImS.png',
    },
  },
  {
    match: /\bmetro\s*tv\b/i,
    logo: {
      url: 'https://i.imgur.com/QnU70NI.png',
    },
  },
  {
    match: /\brcti\b/i,
    logo: {
      url: 'https://i.imgur.com/iLFx8ia.png',
    },
  },
  {
    match: /\bantv\b/i,
    logo: {
      url: 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/2e/Antv_logo.svg/960px-Antv_logo.svg.png',
    },
  },
  {
    match: /\btvone\b/i,
    logo: {
      url: 'https://upload.wikimedia.org/wikipedia/commons/9/91/TvOne_2023.svg',
    },
  },
  {
    match: /\bdiscovery\b/i,
    logo: {
      url: 'https://upload.wikimedia.org/wikipedia/commons/2/27/Discovery_Channel_-_Logo_2019.svg',
    },
  },
  {
    match: /\bdisney\b/i,
    logo: {
      url: 'https://upload.wikimedia.org/wikipedia/commons/9/9c/2002_Disney_Channel_full_logo.svg',
    },
  },
  {
    match: /\bcartoon\s*network\b/i,
    logo: {
      url: 'https://upload.wikimedia.org/wikipedia/commons/8/80/Cartoon_Network_2010_logo.svg',
    },
  },
  {
    match: /\bnickelodeon\b/i,
    logo: {
      url: 'https://upload.wikimedia.org/wikipedia/commons/7/71/Nickelodeon_2023_logo.svg',
    },
  },
];

export function resolveKnownLogo(name: string, tvgId?: string): LogoMatch | undefined {
  const combined = `${name} ${tvgId || ''}`;
  for (const entry of KNOWN_CHANNEL_LOGOS) {
    if (entry.match.test(combined)) {
      return entry.logo;
    }
  }
  return undefined;
}

interface IptvOrgLogoRecord {
  channel: string;
  url: string;
  format?: string;
}

interface LogoIndex {
  byId: Map<string, string>;
  bySlug: Map<string, string>;
}

let logoIndexPromise: Promise<LogoIndex | null> | null = null;

function logoPriority(url: string, format?: string): number {
  let score = 0;
  if (url.startsWith('https://')) score += 10;
  if (url.includes('upload.wikimedia.org')) score += 5;
  if (url.includes('images.pluto.tv')) score += 4;
  if (format === 'SVG' || url.endsWith('.svg')) score += 3;
  if (url.includes('imgur.com')) score += 1;
  return score;
}

function normalizeSlug(raw: string): string {
  return raw
    .replace(/@.*$/, '')
    .replace(/\.(id|us|uk|sg|au|de|fr|jp|ro|pl|cz|in|my|at|do|dk)$/i, '')
    .replace(/\([^)]*\)/g, '')
    .replace(/[^a-z0-9]/gi, '')
    .toLowerCase();
}

async function getIptvOrgLogoIndex(): Promise<LogoIndex | null> {
  if (!logoIndexPromise) {
    logoIndexPromise = (async () => {
      try {
        const res = await fetch('https://iptv-org.github.io/api/logos.json');
        if (!res.ok) return null;
        const records = (await res.json()) as IptvOrgLogoRecord[];
        const byId = new Map<string, { url: string; score: number }>();
        const bySlug = new Map<string, { url: string; score: number }>();

        for (const rec of records) {
          if (!rec.channel || !rec.url || !rec.url.startsWith('https://')) continue;
          const score = logoPriority(rec.url, rec.format);
          const idKey = rec.channel.toLowerCase();
          const prevId = byId.get(idKey);
          if (!prevId || score > prevId.score) {
            byId.set(idKey, { url: rec.url, score });
          }

          const slug = normalizeSlug(rec.channel);
          if (slug.length >= 3) {
            const prevSlug = bySlug.get(slug);
            if (!prevSlug || score > prevSlug.score) {
              bySlug.set(slug, { url: rec.url, score });
            }
          }
        }

        return {
          byId: new Map(Array.from(byId.entries()).map(([k, v]) => [k, v.url])),
          bySlug: new Map(Array.from(bySlug.entries()).map(([k, v]) => [k, v.url])),
        };
      } catch {
        return null;
      }
    })();
  }
  return logoIndexPromise;
}

export async function enrichChannelsWithIptvLogos(channels: Channel[]): Promise<Channel[]> {
  const needsLookup = channels.some((ch) => !ch.logoUrl || !ch.fallbackLogoUrl);
  if (!needsLookup) return channels;

  const index = await getIptvOrgLogoIndex();
  if (!index) return channels;

  let changed = false;
  const enriched = channels.map((ch) => {
    const known = resolveKnownLogo(ch.name, ch.tvgId);
    const cleanId = ch.tvgId?.replace(/@.*$/, '').toLowerCase();
    const idMatch = cleanId ? index.byId.get(cleanId) : undefined;
    const slugMatch = index.bySlug.get(normalizeSlug(ch.name));
    const resolvedRemote = known?.url || idMatch || slugMatch;

    if (!resolvedRemote && !known?.fallback) {
      return ch;
    }

    const nextLogo = ch.logoUrl || resolvedRemote;
    const nextFallback =
      ch.fallbackLogoUrl ||
      (ch.logoUrl && resolvedRemote && ch.logoUrl !== resolvedRemote
        ? resolvedRemote
        : known?.fallback);

    if (nextLogo !== ch.logoUrl || nextFallback !== ch.fallbackLogoUrl) {
      changed = true;
      return {
        ...ch,
        logoUrl: nextLogo,
        fallbackLogoUrl: nextFallback,
      };
    }
    return ch;
  });

  return changed ? enriched : channels;
}
