import { Channel, PlaylistSource } from '../types/iptv';
import beinLogoFallback from '../assets/logos/bein-sports-1.svg';
import cnnLogoFallback from '../assets/logos/cnn.svg';
import natgeoLogoFallback from '../assets/logos/natgeo.svg';
import kompasLogoFallback from '../assets/logos/kompastv.svg';
import nhkLogoFallback from '../assets/logos/nhk-world.svg';
import cinemaLogoFallback from '../assets/logos/cinema-premiere.svg';
import eurosportLogoFallback from '../assets/logos/eurosport.svg';
import f1LogoFallback from '../assets/logos/gp-f1.svg';

export const OFFICIAL_LOGOS = {
  bein: {
    url: 'https://upload.wikimedia.org/wikipedia/commons/4/44/BeIN_Sports_1_logo.svg',
    fallback: beinLogoFallback,
  },
  cnn: {
    url: 'https://upload.wikimedia.org/wikipedia/commons/b/b1/CNN.svg',
    fallback: cnnLogoFallback,
  },
  natgeo: {
    url: 'https://upload.wikimedia.org/wikipedia/commons/5/53/National_Geographic_Logo.svg',
    fallback: natgeoLogoFallback,
  },
  kompas: {
    url: 'https://upload.wikimedia.org/wikipedia/commons/3/3f/KOMPAS_TV_%282017%29.svg',
    fallback: kompasLogoFallback,
  },
  nhk: {
    url: 'https://upload.wikimedia.org/wikipedia/commons/7/7b/NHK_World.svg',
    fallback: nhkLogoFallback,
  },
  hbo: {
    url: 'https://upload.wikimedia.org/wikipedia/commons/d/de/HBO_logo.svg',
    fallback: cinemaLogoFallback,
  },
  eurosport: {
    url: 'https://upload.wikimedia.org/wikipedia/commons/1/17/Eurosport_Logo_2015.svg',
    fallback: eurosportLogoFallback,
  },
  f1: {
    url: 'https://upload.wikimedia.org/wikipedia/commons/3/33/F1.svg',
    fallback: f1LogoFallback,
  },
  cnbc: {
    url: 'https://upload.wikimedia.org/wikipedia/commons/5/51/CNBC_Indonesia_2025.svg',
    fallback: cnnLogoFallback,
  },
  cnnIndonesia: {
    url: 'https://upload.wikimedia.org/wikipedia/commons/6/67/CNN_Indonesia_logo_%282023%29.svg',
    fallback: cnnLogoFallback,
  },
};

export const CHANNEL_LOGO_BY_ID: Record<string, { url: string; fallback: string }> = {
  'ch-101': OFFICIAL_LOGOS.bein,
  'ch-104': OFFICIAL_LOGOS.cnn,
  'ch-202': OFFICIAL_LOGOS.natgeo,
  'ch-210': OFFICIAL_LOGOS.kompas,
  'ch-312': OFFICIAL_LOGOS.nhk,
  'ch-405': OFFICIAL_LOGOS.hbo,
  'sp-108': OFFICIAL_LOGOS.eurosport,
  'sp-112': OFFICIAL_LOGOS.f1,
  'nd-208': OFFICIAL_LOGOS.cnnIndonesia,
  'nd-212': OFFICIAL_LOGOS.cnbc,
};

export const STITCH_IMAGES = {
  football:
    'https://lh3.googleusercontent.com/aida/ALJJyrAAtIS07cMTjazphhG-bPbQA7SOcajEMCHKvIl0YU_Dj_Qv-NZUwgkLD1ySQ88TBVOTMae5A9znXai68BFOIMoDSZnekdQKXEf-kBbp3b1dTReAnw7S1H_Dyg8OnGLbFFPA6rPW6NeMOVD_-gTWjIHyYUeKOjnA8aLV4p-E9NDO9fSJ3doE2fYc0y6iakoIK96PmHNyaSKS9NMWcNc7FWLAz-jGBEnzxM_qBuJn7t1AF_HUT-bwV9k-vpk8whw',
  news:
    'https://lh3.googleusercontent.com/aida/ALJJyrAziv-Wjr7GXlUfcJ7Kf5Rkv_OZjtHc7dQT-XVKMmbSli_6CV86YsZGylJ2itbeDAepJZH4Zh8CXe69SYxhGfRGmDXb3L_yP7xvUXgtkgKZrMQXC1CdQNTXOBKRQxr16JT6VlQsThZxwMJwnKfJlbBC4MIiV5QjK2g9pZ3N7zJd6Bq6LSCLdXmCFvDn5TEuQyddmX7S7Nqb1TrNulOVDB-CdvX4UkhvNbjtJokgmwAE973ezXdDYvvnlA',
  nature:
    'https://lh3.googleusercontent.com/aida/ALJJyrAlLDhML1rGMMRFde853biqPssBtbaGlGHbsgmgQFAJ1Ge73lQFVja5DKQG2uU4gSWVsjdWripPVdUpMjyblPB2etUcTcpI1Ch3uLnZpNKFmn_YqtoI7NTbaEV0ueNbPgweVIcF9hUGXljeQCSOJujvULFZN8ehsfDtt0QxMleF5dntuivbCsD64HISaJN6iSA7D4ivAm_u5bv636o1jBB3jORX7dUGh-NzqIiyq_YMOIqHwStU3Ih0wg',
};

export const IPTV_ORG_SOURCES = [
  {
    label: 'Indonesia (iptv-org)',
    name: 'Indonesia Live TV (iptv-org)',
    url: 'https://iptv-org.github.io/iptv/countries/id.m3u',
    epgUrl: 'https://iptv-org.github.io/epg/guides/id.xml',
  },
  {
    label: 'Sports (iptv-org)',
    name: 'Global Sports (iptv-org)',
    url: 'https://iptv-org.github.io/iptv/categories/sports.m3u',
  },
  {
    label: 'News (iptv-org)',
    name: 'World News (iptv-org)',
    url: 'https://iptv-org.github.io/iptv/categories/news.m3u',
  },
  {
    label: 'Movies (iptv-org)',
    name: 'Cinema & Movies (iptv-org)',
    url: 'https://iptv-org.github.io/iptv/categories/movies.m3u',
  },
];

// Real verified CORS-enabled live HLS (.m3u8) sources from iptv-org
export const CHANNEL_STREAM_BY_ID: Record<string, string> = {
  'ch-101': 'https://bein-xtra-bein.amagi.tv/playlist.m3u8',
  'ch-104': 'https://livea2cnn.digicom.al/live/smil:a2cnnweb.stream.smil/playlist.m3u8',
  'ch-202': 'https://bamusa-naturetime-emea-eng-rakuten.amagi.tv/playlist.m3u8',
  'ch-210': 'https://edge.medcom.id/live-edge/smil:metro.smil/playlist.m3u8',
  'ch-312': 'https://cdn.pishow.tv/ott/live/455/master.m3u8',
  'ch-405': 'https://cdnbarinas.tvzamora.com/hbohd/index.m3u8',
  'sp-108': 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/eurosport_1/live.livx/playlist.m3u8',
  'sp-112': 'https://3ea22335.wurl.com/master/f36d25e7e52f1ba8d7e56eb859c636563214f541/UmFrdXRlblRWLWdiX1JlZEJ1bGxUVl9ITFM/playlist.m3u8',
  'sp-115': 'https://95cedebd.wurl.com/master/f36d25e7e52f1ba8d7e56eb859c636563214f541/Vml6aW9fRklGQVBsdXNFbmdsaXNoX0hMUw/playlist.m3u8',
  'nd-205': 'https://live-hls-apps-aje-fa.getaj.net/AJE/index.m3u8',
  'nd-208': 'https://video.detik.com/livecnn/smil:cnntv/playlist.m3u8',
  'nd-212': 'https://video.detik.com/livecnbc/smil:cnbctv/playlist.m3u8',
};

export const PLAYLIST_META_BY_ID: Record<
  string,
  { sourceLabel: string; sourceUrl: string; epgUrl?: string; targetCount: number }
> = {
  'pl-home': {
    sourceLabel: 'iptv-org/id.m3u',
    sourceUrl: 'https://iptv-org.github.io/iptv/countries/id.m3u',
    epgUrl: 'https://iptv-org.github.io/epg/guides/id.xml',
    targetCount: 48,
  },
  'pl-sports': {
    sourceLabel: 'iptv-org/sports.m3u',
    sourceUrl: 'https://iptv-org.github.io/iptv/categories/sports.m3u',
    targetCount: 16,
  },
  'pl-news': {
    sourceLabel: 'iptv-org/news.m3u',
    sourceUrl: 'https://iptv-org.github.io/iptv/categories/news.m3u',
    targetCount: 22,
  },
};

export const HOME_CHANNELS: Channel[] = [
  {
    id: 'ch-101',
    number: '101',
    monogram: 'B1',
    monogramTone: 'primary',
    name: 'beIN Sports 1 HD',
    category: 'Sports',
    quality: '1080p',
    streamUrl: CHANNEL_STREAM_BY_ID['ch-101'],
    posterUrl: STITCH_IMAGES.football,
    logoUrl: OFFICIAL_LOGOS.bein.url,
    fallbackLogoUrl: OFFICIAL_LOGOS.bein.fallback,
    isFeatured: true,
    isFavorite: true,
    programs: {
      now: {
        id: 'p-101-now',
        title: 'Arsenal vs. Liverpool',
        timeRange: '19:30 – 21:30',
        description:
          'Live Premier League coverage with real-time match telemetry and post-game tactical breakdown.',
        progressPercent: 68,
        slotType: 'now',
      },
      next: {
        id: 'p-101-next',
        title: 'Post-Game Analysis',
        timeRange: '21:30 – 22:30',
        description: 'Matchday Post-Game Analysis',
        slotType: 'next',
      },
      later: {
        id: 'p-101-later',
        title: 'UCL Highlights',
        timeRange: '22:30 – 23:30',
        description: 'UEFA Champions League matchday recap.',
        slotType: 'later',
      },
    },
  },
  {
    id: 'ch-104',
    number: '104',
    monogram: 'CNN',
    monogramTone: 'neutral',
    name: 'CNN International',
    category: 'News',
    quality: 'HD',
    streamUrl: CHANNEL_STREAM_BY_ID['ch-104'],
    posterUrl: STITCH_IMAGES.news,
    logoUrl: OFFICIAL_LOGOS.cnn.url,
    fallbackLogoUrl: OFFICIAL_LOGOS.cnn.fallback,
    isFavorite: true,
    programs: {
      now: {
        id: 'p-104-now',
        title: 'Global Newsroom Live',
        timeRange: '19:00 – 20:30',
        description: 'Live global headlines, correspondents, and market updates.',
        progressPercent: 82,
        slotType: 'now',
      },
      next: {
        id: 'p-104-next',
        title: 'Markets & Tech Tonight',
        timeRange: '20:30 – 21:30',
        slotType: 'next',
      },
      later: {
        id: 'p-104-later',
        title: 'World Sport Report',
        timeRange: '21:30 – 22:30',
        slotType: 'later',
      },
    },
  },
  {
    id: 'ch-202',
    number: '202',
    monogram: 'NAT',
    monogramTone: 'secondary-soft',
    name: 'National Geographic',
    category: 'Documentary',
    quality: '4K UHD',
    streamUrl: CHANNEL_STREAM_BY_ID['ch-202'],
    posterUrl: STITCH_IMAGES.nature,
    logoUrl: OFFICIAL_LOGOS.natgeo.url,
    fallbackLogoUrl: OFFICIAL_LOGOS.natgeo.fallback,
    isFavorite: true,
    programs: {
      now: {
        id: 'p-202-now',
        title: 'Volcanic Islands',
        timeRange: '19:00 – 20:00',
        description: 'Volcanic Islands of Indonesia — expedition across the Ring of Fire.',
        progressPercent: 90,
        slotType: 'now',
      },
      next: {
        id: 'p-202-next',
        title: 'Deep Ocean Explorers',
        timeRange: '20:00 – 21:00',
        slotType: 'next',
      },
      later: {
        id: 'p-202-later',
        title: 'Mega Structures',
        timeRange: '21:00 – 22:00',
        slotType: 'later',
      },
    },
  },
  {
    id: 'ch-210',
    number: '210',
    monogram: 'KTV',
    monogramTone: 'primary-soft',
    name: 'Kompas TV',
    category: 'News',
    quality: 'HD',
    streamUrl: CHANNEL_STREAM_BY_ID['ch-210'],
    logoUrl: OFFICIAL_LOGOS.kompas.url,
    fallbackLogoUrl: OFFICIAL_LOGOS.kompas.fallback,
    isFavorite: true,
    programs: {
      now: {
        id: 'p-210-now',
        title: 'Berita Utama Malam',
        timeRange: '19:30 – 20:30',
        description: 'Laporan berita malam dan wawancara eksklusif.',
        progressPercent: 50,
        slotType: 'now',
      },
      next: {
        id: 'p-210-next',
        title: 'Dialog Ekonomi',
        timeRange: '20:30 – 21:30',
        description: 'Dialog Ekonomi Nasional',
        slotType: 'next',
      },
      later: {
        id: 'p-210-later',
        title: 'Jejak Nusantara',
        timeRange: '21:30 – 22:30',
        slotType: 'later',
      },
    },
  },
  {
    id: 'ch-312',
    number: '312',
    monogram: 'NHK',
    monogramTone: 'neutral',
    name: 'NHK World-Japan',
    category: 'News',
    quality: 'HD',
    streamUrl: CHANNEL_STREAM_BY_ID['ch-312'],
    logoUrl: OFFICIAL_LOGOS.nhk.url,
    fallbackLogoUrl: OFFICIAL_LOGOS.nhk.fallback,
    isFavorite: true,
    programs: {
      now: {
        id: 'p-312-now',
        title: 'Asia 24 Newsline',
        timeRange: '19:30 – 20:30',
        description: 'Regional news and technology coverage from Tokyo.',
        progressPercent: 60,
        slotType: 'now',
      },
      next: {
        id: 'p-312-next',
        title: 'Design Talks Plus',
        timeRange: '20:30 – 21:30',
        slotType: 'next',
      },
      later: {
        id: 'p-312-later',
        title: 'Japanology Plus',
        timeRange: '21:30 – 22:30',
        slotType: 'later',
      },
    },
  },
  {
    id: 'ch-405',
    number: '405',
    monogram: 'HBO',
    monogramTone: 'primary-soft',
    name: 'Cinema Premiere HD',
    category: 'Cinema',
    quality: '1080p',
    streamUrl: CHANNEL_STREAM_BY_ID['ch-405'],
    logoUrl: OFFICIAL_LOGOS.hbo.url,
    fallbackLogoUrl: OFFICIAL_LOGOS.hbo.fallback,
    isFavorite: false,
    programs: {
      now: {
        id: 'p-405-now',
        title: 'The Midnight Meridian',
        timeRange: '19:00 – 21:15',
        description: 'Feature sci-fi thriller presented in Dolby Digital 5.1.',
        progressPercent: 58,
        slotType: 'now',
      },
      next: {
        id: 'p-405-next',
        title: 'Director Spotlight',
        timeRange: '21:15 – 22:00',
        slotType: 'next',
      },
      later: {
        id: 'p-405-later',
        title: 'Late Night Classics',
        timeRange: '22:00 – 00:00',
        slotType: 'later',
      },
    },
  },
  {
    id: 'nd-208',
    number: '208',
    monogram: 'CNI',
    monogramTone: 'primary-soft',
    name: 'CNN Indonesia',
    category: 'News',
    quality: 'HD',
    streamUrl: CHANNEL_STREAM_BY_ID['nd-208'],
    posterUrl: STITCH_IMAGES.news,
    logoUrl: OFFICIAL_LOGOS.cnnIndonesia.url,
    fallbackLogoUrl: OFFICIAL_LOGOS.cnnIndonesia.fallback,
    tvgId: 'CNNIndonesia.id@SD',
    isFavorite: true,
    programs: {
      now: {
        id: 'p-nd-208-now',
        title: 'CNN Indonesia Prime News',
        timeRange: '19:30 – 20:30',
        description: 'Siaran langsung berita nasional, ekonomi, dan politik terkini.',
        progressPercent: 55,
        slotType: 'now',
      },
      next: {
        id: 'p-nd-208-next',
        title: 'The World Tonight',
        timeRange: '20:30 – 21:30',
        slotType: 'next',
      },
      later: {
        id: 'p-nd-208-later',
        title: 'Insight Indonesia',
        timeRange: '21:30 – 22:30',
        slotType: 'later',
      },
    },
  },
];

export const SPORTS_PACK_CHANNELS: Channel[] = [
  HOME_CHANNELS[0],
  {
    id: 'sp-108',
    number: '108',
    monogram: 'ES4',
    monogramTone: 'secondary-soft',
    name: 'Eurosport 4K',
    category: 'Sports',
    quality: '4K UHD',
    streamUrl: CHANNEL_STREAM_BY_ID['sp-108'],
    posterUrl: STITCH_IMAGES.football,
    logoUrl: OFFICIAL_LOGOS.eurosport.url,
    fallbackLogoUrl: OFFICIAL_LOGOS.eurosport.fallback,
    isFavorite: true,
    programs: {
      now: {
        id: 'p-sp-108-now',
        title: 'Grand Tour Cycling Stage 12',
        timeRange: '19:00 – 21:00',
        description: 'Mountain summit finish live coverage.',
        progressPercent: 62,
        slotType: 'now',
      },
      next: {
        id: 'p-sp-108-next',
        title: 'Tennis Masters Highlights',
        timeRange: '21:00 – 22:00',
        slotType: 'next',
      },
      later: {
        id: 'p-sp-108-later',
        title: 'Motorsport Weekly',
        timeRange: '22:00 – 23:00',
        slotType: 'later',
      },
    },
  },
  {
    id: 'sp-112',
    number: '112',
    monogram: 'F1',
    monogramTone: 'primary-soft',
    name: 'GP Motorsport HD',
    category: 'Sports',
    quality: '1080p',
    streamUrl: CHANNEL_STREAM_BY_ID['sp-112'],
    logoUrl: OFFICIAL_LOGOS.f1.url,
    fallbackLogoUrl: OFFICIAL_LOGOS.f1.fallback,
    isFavorite: false,
    programs: {
      now: {
        id: 'p-sp-112-now',
        title: 'Trackside Qualifying Replay',
        timeRange: '19:30 – 20:45',
        description: 'Full qualifying telemetry and driver interviews.',
        progressPercent: 74,
        slotType: 'now',
      },
      next: {
        id: 'p-sp-112-next',
        title: 'Paddock Technical Review',
        timeRange: '20:45 – 21:45',
        slotType: 'next',
      },
      later: {
        id: 'p-sp-112-later',
        title: 'Classic Grands Prix',
        timeRange: '21:45 – 23:00',
        slotType: 'later',
      },
    },
  },
  {
    id: 'sp-115',
    number: '115',
    monogram: 'FIF',
    monogramTone: 'primary',
    name: 'FIFA+ Live',
    category: 'Sports',
    quality: '1080p',
    streamUrl: CHANNEL_STREAM_BY_ID['sp-115'],
    logoUrl: 'https://upload.wikimedia.org/wikipedia/commons/a/aa/FIFA_logo_without_slogan.svg',
    isFavorite: true,
    programs: {
      now: {
        id: 'p-sp-115-now',
        title: 'World Football Archive Live',
        timeRange: '19:00 – 21:00',
        description: 'Official FIFA+ match replays and tournament documentaries.',
        progressPercent: 48,
        slotType: 'now',
      },
      next: {
        id: 'p-sp-115-next',
        title: 'Captains: Road to the Cup',
        timeRange: '21:00 – 22:00',
        slotType: 'next',
      },
      later: {
        id: 'p-sp-115-later',
        title: 'Classic Finals',
        timeRange: '22:00 – 23:30',
        slotType: 'later',
      },
    },
  },
];

export const NEWS_DOCS_CHANNELS: Channel[] = [
  HOME_CHANNELS[1],
  HOME_CHANNELS[2],
  HOME_CHANNELS[3],
  HOME_CHANNELS[4],
  {
    id: 'nd-205',
    number: '205',
    monogram: 'AJE',
    monogramTone: 'secondary-soft',
    name: 'Al Jazeera English',
    category: 'News',
    quality: '1080p',
    streamUrl: CHANNEL_STREAM_BY_ID['nd-205'],
    logoUrl: 'https://upload.wikimedia.org/wikipedia/en/f/f2/Aljazeera_eng.svg',
    isFavorite: true,
    programs: {
      now: {
        id: 'p-nd-205-now',
        title: 'NewsGrid Global Edition',
        timeRange: '19:00 – 20:00',
        description: 'International breaking news and investigative reporting.',
        progressPercent: 64,
        slotType: 'now',
      },
      next: {
        id: 'p-nd-205-next',
        title: 'Inside Story',
        timeRange: '20:00 – 20:30',
        slotType: 'next',
      },
      later: {
        id: 'p-nd-205-later',
        title: 'Witness Documentary',
        timeRange: '20:30 – 21:30',
        slotType: 'later',
      },
    },
  },
  {
    id: 'nd-208',
    number: '208',
    monogram: 'CNI',
    monogramTone: 'primary-soft',
    name: 'CNN Indonesia',
    category: 'News',
    quality: 'HD',
    streamUrl: CHANNEL_STREAM_BY_ID['nd-208'],
    posterUrl: STITCH_IMAGES.news,
    logoUrl: OFFICIAL_LOGOS.cnnIndonesia.url,
    fallbackLogoUrl: OFFICIAL_LOGOS.cnnIndonesia.fallback,
    tvgId: 'CNNIndonesia.id@SD',
    isFavorite: true,
    programs: {
      now: {
        id: 'p-nd-208-now',
        title: 'CNN Indonesia Prime News',
        timeRange: '19:30 – 20:30',
        description: 'Siaran langsung berita nasional, ekonomi, dan politik terkini.',
        progressPercent: 55,
        slotType: 'now',
      },
      next: {
        id: 'p-nd-208-next',
        title: 'The World Tonight',
        timeRange: '20:30 – 21:30',
        slotType: 'next',
      },
      later: {
        id: 'p-nd-208-later',
        title: 'Insight Indonesia',
        timeRange: '21:30 – 22:30',
        slotType: 'later',
      },
    },
  },
  {
    id: 'nd-212',
    number: '212',
    monogram: 'CNC',
    monogramTone: 'primary',
    name: 'CNBC Indonesia',
    category: 'News',
    quality: 'HD',
    streamUrl: CHANNEL_STREAM_BY_ID['nd-212'],
    posterUrl: STITCH_IMAGES.news,
    logoUrl: OFFICIAL_LOGOS.cnbc.url,
    fallbackLogoUrl: OFFICIAL_LOGOS.cnbc.fallback,
    tvgId: 'CNBCIndonesia.id@SD',
    isFavorite: true,
    programs: {
      now: {
        id: 'p-nd-212-now',
        title: 'Squawk Box Indonesia',
        timeRange: '19:30 – 20:30',
        description: 'Berita pasar modal, bisnis, makroekonomi, dan investasi terkini.',
        progressPercent: 62,
        slotType: 'now',
      },
      next: {
        id: 'p-nd-212-next',
        title: 'Closing Bell Indonesia',
        timeRange: '20:30 – 21:30',
        slotType: 'next',
      },
      later: {
        id: 'p-nd-212-later',
        title: 'Evening Up',
        timeRange: '21:30 – 22:30',
        slotType: 'later',
      },
    },
  },
];

export const DEFAULT_PLAYLISTS: PlaylistSource[] = [
  {
    id: 'pl-home',
    name: 'My Home M3U',
    sourceLabel: PLAYLIST_META_BY_ID['pl-home'].sourceLabel,
    importType: 'url',
    sourceUrl: PLAYLIST_META_BY_ID['pl-home'].sourceUrl,
    epgUrl: PLAYLIST_META_BY_ID['pl-home'].epgUrl,
    reportedChannelCount: HOME_CHANNELS.length,
    lastSyncedLabel: 'EPG synced 5m ago',
    iconName: 'playlist_add_check',
    isBuiltIn: true,
    channels: HOME_CHANNELS,
  },
  {
    id: 'pl-sports',
    name: 'Sports Pack',
    sourceLabel: PLAYLIST_META_BY_ID['pl-sports'].sourceLabel,
    importType: 'url',
    sourceUrl: PLAYLIST_META_BY_ID['pl-sports'].sourceUrl,
    reportedChannelCount: SPORTS_PACK_CHANNELS.length,
    lastSyncedLabel: 'Synced 2h ago',
    iconName: 'sports_soccer',
    isBuiltIn: true,
    channels: SPORTS_PACK_CHANNELS,
  },
  {
    id: 'pl-news',
    name: 'News & Docs',
    sourceLabel: PLAYLIST_META_BY_ID['pl-news'].sourceLabel,
    importType: 'url',
    sourceUrl: PLAYLIST_META_BY_ID['pl-news'].sourceUrl,
    reportedChannelCount: NEWS_DOCS_CHANNELS.length,
    lastSyncedLabel: 'Synced yesterday',
    iconName: 'newspaper',
    isBuiltIn: true,
    channels: NEWS_DOCS_CHANNELS,
  },
];
