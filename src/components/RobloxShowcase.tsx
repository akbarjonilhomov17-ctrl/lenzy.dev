import {
  Check,
  Copy,
  ExternalLink,
  Gamepad2,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

interface RobloxGameItem {
  id: number;
  name: string;
  description?: string;
  placeVisits: number;
  rootPlaceId: number | null;
  url?: string;
  iconUrl?: string | null;
}

interface RobloxCommunityData {
  available: boolean;
  id: number;
  name: string;
  description: string;
  memberCount: number | null;
  publicEntryAllowed: boolean;
  hasVerifiedBadge: boolean;
  iconUrl: string | null;
  owner: {
    userId: number;
    username: string;
    displayName: string;
  } | null;
  games: RobloxGameItem[];
  shareUrl: string;
  communityUrl: string;
}

interface RobloxProfileData {
  available: boolean;
  username: string;
  displayName: string;
  userId: number | null;
  description: string;
  created: string | null;
  hasVerifiedBadge: boolean;
  isBanned: boolean;
  avatarUrl: string | null;
  followersCount: number | null;
  friendsCount: number | null;
  games: RobloxGameItem[];
  profileUrl: string;
  fetchedAt: string;
  community?: RobloxCommunityData;
}

const DEFAULT_PROFILE_URL = 'https://www.roblox.com/users/11153983871/profile';
const DEFAULT_COMMUNITY_URL = 'https://www.roblox.com/communities/792884757/LENZY-BLOX-STUDIO';
const LOCAL_AVATAR_FALLBACK = '/assets/roblox_avatar.png';
const LOCAL_STUDIO_ICON_FALLBACK = '/assets/roblox_studio_icon.png';

// Verified baseline data captured from official Roblox API so cards work reliably
// even in static previews or browsers where the backend proxy is unreachable.
const VERIFIED_BASELINE_DATA: RobloxProfileData = {
  available: true,
  username: 'lenzy_dev',
  displayName: 'lenzy_dev',
  userId: 11153983871,
  description: '',
  created: '2026-06-21T16:19:39.57Z',
  hasVerifiedBadge: false,
  isBanned: false,
  avatarUrl: LOCAL_AVATAR_FALLBACK,
  followersCount: 1,
  friendsCount: 20,
  games: [
    {
      id: 10774655285,
      name: 'Devs country',
      description: '',
      placeVisits: 2,
      rootPlaceId: 125218045317365,
      url: 'https://www.roblox.com/games/125218045317365/Devs-country',
      iconUrl: null,
    },
  ],
  profileUrl: DEFAULT_PROFILE_URL,
  fetchedAt: '2026-12-23T13:02:57.307Z',
  community: {
    available: true,
    id: 792884757,
    name: 'LENZY BLOX STUDIO',
    description:
      'Official community hub for Lenzy Blox Studio.\nPlay our games, catch early sneak peeks, report bugs, and suggest new features. Every update is shaped with the community.\n📌 Featured Game: [Game Name]\n📢 Latest Patch: [Update / Version]\n💬 Rules: Be respectful, no spam, no begging for roles or Robux.',
    memberCount: 48,
    publicEntryAllowed: true,
    hasVerifiedBadge: false,
    iconUrl: LOCAL_STUDIO_ICON_FALLBACK,
    owner: {
      userId: 7175847816,
      username: 'Akbarjon487',
      displayName: 'LENZY',
    },
    games: [
      {
        id: 10117462466,
        name: 'Realistic American RolePlay',
        description:
          'SALOM HAMMAGA OYIN OZBEKLAR OCHUN BOSHQA DAVLAT ZAVQINI OLISHGA YARATILGAN',
        placeVisits: 3,
        rootPlaceId: 74634880709928,
        url: 'https://www.roblox.com/games/74634880709928/Realistic-American-RolePlay',
        iconUrl: '/assets/roblox_rp_icon.png',
      },
    ],
    shareUrl: DEFAULT_COMMUNITY_URL,
    communityUrl: DEFAULT_COMMUNITY_URL,
  },
};

const UZ_MONTHS = [
  'yanvar',
  'fevral',
  'mart',
  'aprel',
  'may',
  'iyun',
  'iyul',
  'avgust',
  'sentabr',
  'oktabr',
  'noyabr',
  'dekabr',
];

function formatUzDate(isoDate: string | null | undefined): string | null {
  if (!isoDate) return null;
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return null;
  const day = date.getUTCDate();
  const month = UZ_MONTHS[date.getUTCMonth()] ?? '';
  const year = date.getUTCFullYear();
  return `${day}-${month}, ${year}`;
}

function getSafeRobloxUrl(raw: string | undefined, fallback: string): string {
  if (!raw) return fallback;
  try {
    const parsed = new URL(raw);
    if (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'www.roblox.com' || parsed.hostname === 'roblox.com')
    ) {
      return parsed.toString();
    }
  } catch {
    // Fallback below
  }
  return fallback;
}

function getGameUrl(game: RobloxGameItem): string {
  const placeTarget = game.rootPlaceId ?? game.id;
  const slug =
    game.name
      .trim()
      .replace(/[^a-zA-Z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || 'Experience';
  const fallback = `https://www.roblox.com/games/${placeTarget}/${encodeURIComponent(slug)}`;
  return getSafeRobloxUrl(game.url, fallback);
}

function mergeWithBaseline(live: RobloxProfileData): RobloxProfileData {
  const baseCommunity = VERIFIED_BASELINE_DATA.community!;
  const liveCommunity = live.community;

  const mergedCommunity: RobloxCommunityData =
    liveCommunity && liveCommunity.available
      ? {
          ...baseCommunity,
          ...liveCommunity,
          description: liveCommunity.description || baseCommunity.description,
          memberCount: liveCommunity.memberCount ?? baseCommunity.memberCount,
          iconUrl: liveCommunity.iconUrl || baseCommunity.iconUrl,
          owner: liveCommunity.owner ?? baseCommunity.owner,
          games:
            Array.isArray(liveCommunity.games) && liveCommunity.games.length > 0
              ? liveCommunity.games
              : baseCommunity.games,
        }
      : baseCommunity;

  if (!live.available) {
    return {
      ...VERIFIED_BASELINE_DATA,
      community: mergedCommunity,
    };
  }

  return {
    ...VERIFIED_BASELINE_DATA,
    ...live,
    created: live.created || VERIFIED_BASELINE_DATA.created,
    avatarUrl: live.avatarUrl || VERIFIED_BASELINE_DATA.avatarUrl,
    followersCount: live.followersCount ?? VERIFIED_BASELINE_DATA.followersCount,
    friendsCount: live.friendsCount ?? VERIFIED_BASELINE_DATA.friendsCount,
    games:
      Array.isArray(live.games) && live.games.length > 0
        ? live.games
        : VERIFIED_BASELINE_DATA.games,
    community: mergedCommunity,
  };
}

export function RobloxShowcase() {
  const [profile, setProfile] = useState<RobloxProfileData>(VERIFIED_BASELINE_DATA);
  const [loading, setLoading] = useState(false);
  const [liveSynced, setLiveSynced] = useState(false);
  const [avatarStep, setAvatarStep] = useState<0 | 1 | 2>(0);
  const [communityIconStep, setCommunityIconStep] = useState<0 | 1 | 2>(0);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const loadProfile = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    try {
      const endpoint = forceRefresh ? '/api/roblox/profile?refresh=1' : '/api/roblox/profile';
      const res = await fetch(endpoint, { cache: 'no-store' });
      const contentType = res.headers.get('content-type') ?? '';
      if (!res.ok || !contentType.includes('application/json')) {
        setLiveSynced(false);
        return;
      }
      const data = (await res.json()) as RobloxProfileData;
      const merged = mergeWithBaseline(data);
      setProfile(merged);
      setAvatarStep(0);
      setCommunityIconStep(0);
      setLiveSynced(Boolean(data.available));
    } catch {
      setLiveSynced(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProfile(false);
  }, [loadProfile]);

  const handleCopyUrl = async (key: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard blocked silently
    }
  };

  const formattedJoinDate = formatUzDate(profile.created);
  const profileUrl = getSafeRobloxUrl(profile.profileUrl, DEFAULT_PROFILE_URL);
  const community = profile.community ?? VERIFIED_BASELINE_DATA.community!;
  const communityLink = getSafeRobloxUrl(community.communityUrl, DEFAULT_COMMUNITY_URL);

  const activeAvatarSrc =
    avatarStep === 0 && profile.avatarUrl
      ? profile.avatarUrl
      : avatarStep < 2
        ? LOCAL_AVATAR_FALLBACK
        : null;

  const activeCommunityIconSrc =
    communityIconStep === 0 && community.iconUrl
      ? community.iconUrl
      : communityIconStep < 2
        ? LOCAL_STUDIO_ICON_FALLBACK
        : null;

  const hasFollowers = profile.followersCount !== null && profile.followersCount !== undefined;
  const hasFriends = profile.friendsCount !== null && profile.friendsCount !== undefined;
  const thirdStatLabel = hasFollowers ? 'Kuzatuvchilar' : hasFriends ? 'Do‘stlar' : 'Kuzatuvchilar';
  const thirdStatValue = hasFollowers
    ? profile.followersCount!.toLocaleString('en-US')
    : hasFriends
      ? profile.friendsCount!.toLocaleString('en-US')
      : '—';

  return (
    <section id="roblox" className="py-20 sm:py-28 px-4 sm:px-6 border-t border-white/[0.06]">
      <div className="max-w-[1200px] mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-4">
          <div>
            <p className="text-xs font-medium text-blue-400 tracking-wide mb-2">
              Rasmiy Roblox Profili &amp; Community
            </p>
            <h2 className="text-3xl sm:text-4xl font-display font-bold tracking-tight text-white">
              Roblox: lenzy_dev &amp; Studio
            </h2>
          </div>

          <button
            type="button"
            onClick={() => void loadProfile(true)}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-white/10 bg-white/[0.03] hover:bg-white/[0.06] text-xs font-medium text-zinc-200 transition-colors self-start sm:self-auto whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Yangilash</span>
          </button>
        </div>

        {/* 1. Personal Roblox Account Card */}
        <div className="glass-panel rounded-2xl p-6 sm:p-8 lg:p-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col xl:flex-row items-start sm:items-center lg:items-start xl:items-center gap-5">
              <div className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-2xl overflow-hidden border border-white/15 bg-[#0A0C12] shrink-0 flex items-center justify-center">
                {activeAvatarSrc ? (
                  <img
                    src={activeAvatarSrc}
                    alt="lenzy_dev Roblox avatari"
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setAvatarStep((prev) => (prev === 0 && activeAvatarSrc !== LOCAL_AVATAR_FALLBACK ? 1 : 2))
                    }
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-900 via-[#0C101B] to-blue-950/50 p-3 text-center">
                    <Gamepad2 className="w-9 h-9 text-blue-400 mb-1.5" />
                    <span className="text-[11px] font-mono text-zinc-300">lenzy_dev</span>
                  </div>
                )}
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-zinc-400 mb-1.5">
                  <span>Roblox Developer</span>
                  {profile.hasVerifiedBadge && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 text-blue-400">
                        <UserCheck className="w-3.5 h-3.5" />
                        Tasdiqlangan
                      </span>
                    </>
                  )}
                </div>

                <h3 className="text-2xl font-display font-bold text-white truncate">
                  {profile.displayName || 'lenzy_dev'}
                </h3>
                <p className="text-sm font-mono text-zinc-400 mt-0.5">
                  @{profile.username || 'lenzy_dev'}
                </p>

                <div className="mt-4 flex items-center gap-2">
                  <a
                    href={profileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Roblox Profilni Ochish</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleCopyUrl('profile', profileUrl)}
                    aria-label="Roblox profil havolasini nusxalash"
                    title="Havolani nusxalash"
                    className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-white/10 bg-white/[0.03] hover:bg-white/[0.08] text-zinc-300 hover:text-white transition-colors shrink-0"
                  >
                    {copiedKey === 'profile' ? (
                      <Check className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <div className="rounded-xl bg-[#06070B]/85 border border-white/[0.08] p-4">
                  <p className="text-xs text-zinc-400 mb-1">Username</p>
                  <p className="text-sm sm:text-base font-mono font-medium text-white truncate">
                    {profile.username || 'lenzy_dev'}
                  </p>
                </div>

                <div className="rounded-xl bg-[#06070B]/85 border border-white/[0.08] p-4">
                  <p className="text-xs text-zinc-400 mb-1">User ID</p>
                  <p className="text-sm sm:text-base font-mono tabular-nums font-medium text-white truncate">
                    {String(profile.userId ?? 11153983871)}
                  </p>
                </div>

                <div className="col-span-2 sm:col-span-1 rounded-xl bg-[#06070B]/85 border border-white/[0.08] p-4">
                  <p className="text-xs text-zinc-400 mb-1">{thirdStatLabel}</p>
                  <p className="text-sm sm:text-base font-mono tabular-nums font-medium text-white">
                    {thirdStatValue}
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-[#06070B]/85 border border-white/[0.08] p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-medium text-zinc-400">
                    Roblox Studio Mutaxassisligi
                  </span>
                  {formattedJoinDate && (
                    <span className="text-xs font-mono text-zinc-500 tabular-nums">
                      Ro‘yxatdan o‘tgan: {formattedJoinDate}
                    </span>
                  )}
                </div>
                <p className="text-sm text-zinc-300 leading-relaxed">
                  {profile.description
                    ? profile.description
                    : 'Luau skriptlash, server-authoritative o‘yin mexanikasi, optimallashtirilgan UI/UX tizimlari va ko‘p o‘yinchili Roblox loyihalari.'}
                </p>

                {profile.games && profile.games.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-white/[0.07]">
                    <p className="text-xs font-medium text-zinc-400 mb-2.5">
                      Shaxsiy Roblox Loyihalari
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {profile.games.slice(0, 4).map((game) => (
                        <a
                          key={game.id}
                          href={getGameUrl(game)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.06] text-xs text-zinc-200 transition-colors"
                        >
                          <span className="truncate font-medium">{game.name}</span>
                          <span className="font-mono tabular-nums text-zinc-400 shrink-0 flex items-center gap-1">
                            <span>{game.placeVisits.toLocaleString('en-US')}</span>
                            <ExternalLink className="w-3 h-3 opacity-60" />
                          </span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-4 pt-3 border-t border-white/[0.06] flex items-center gap-2 text-xs text-zinc-400">
                  <ShieldCheck className="w-4 h-4 text-blue-400 shrink-0" />
                  <span>
                    {liveSynced
                      ? 'Ma’lumotlar to‘g‘ridan-to‘g‘ri rasmiy Roblox API orqali yangilandi.'
                      : 'Tasdiqlangan rasmiy Roblox ma’lumotlari va havolalari faol.'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 2. Live Roblox Community Card (LENZY BLOX STUDIO - 792884757) */}
        <div className="glass-panel rounded-2xl p-6 sm:p-8 lg:p-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col xl:flex-row items-start sm:items-center lg:items-start xl:items-center gap-5">
              <div className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-2xl overflow-hidden border border-white/15 bg-[#0A0C12] shrink-0 flex items-center justify-center">
                {activeCommunityIconSrc ? (
                  <img
                    src={activeCommunityIconSrc}
                    alt={`${community.name} Roblox community logotipi`}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setCommunityIconStep((prev) =>
                        prev === 0 && activeCommunityIconSrc !== LOCAL_STUDIO_ICON_FALLBACK ? 1 : 2,
                      )
                    }
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-900 via-[#0C101B] to-blue-950/50 p-3 text-center">
                    <Users className="w-9 h-9 text-blue-400 mb-1.5" />
                    <span className="text-[11px] font-mono text-zinc-300">STUDIO</span>
                  </div>
                )}
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-zinc-400 mb-1.5">
                  <span>Roblox Community</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-zinc-400">
                    ID {community.id}
                  </span>
                </div>

                <h3 className="text-2xl font-display font-bold text-white truncate">
                  {community.name}
                </h3>
                <p className="text-sm text-zinc-400 mt-0.5">
                  {community.owner
                    ? `Asoschi: ${community.owner.displayName} (@${community.owner.username})`
                    : 'Rasmiy Roblox Studio guruhi'}
                </p>

                <div className="mt-4 flex items-center gap-2">
                  <a
                    href={communityLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Community’ga Qo‘shilish</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleCopyUrl('community', communityLink)}
                    aria-label="Community havolasini nusxalash"
                    title="Havolani nusxalash"
                    className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-white/10 bg-white/[0.03] hover:bg-white/[0.08] text-zinc-300 hover:text-white transition-colors shrink-0"
                  >
                    {copiedKey === 'community' ? (
                      <Check className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <div className="rounded-xl bg-[#06070B]/85 border border-white/[0.08] p-4">
                  <p className="text-xs text-zinc-400 mb-1">A’zolar soni</p>
                  <p className="text-sm sm:text-base font-mono tabular-nums font-medium text-white">
                    {community.memberCount !== null && community.memberCount !== undefined
                      ? community.memberCount.toLocaleString('en-US')
                      : '—'}
                  </p>
                </div>

                <div className="rounded-xl bg-[#06070B]/85 border border-white/[0.08] p-4">
                  <p className="text-xs text-zinc-400 mb-1">Kirish tartibi</p>
                  <p className="text-sm sm:text-base font-medium text-white">
                    {community.publicEntryAllowed === false ? 'Tasdiq bilan' : 'Ochiq guruh'}
                  </p>
                </div>

                <div className="col-span-2 sm:col-span-1 rounded-xl bg-[#06070B]/85 border border-white/[0.08] p-4">
                  <p className="text-xs text-zinc-400 mb-1">O‘yinlar</p>
                  <p className="text-sm sm:text-base font-mono tabular-nums font-medium text-white">
                    {String(community.games?.length ?? 0)}
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-[#06070B]/85 border border-white/[0.08] p-4 sm:p-5">
                <span className="block text-xs font-medium text-zinc-400 mb-2">
                  Community haqida
                </span>
                <p className="text-sm text-zinc-300 leading-relaxed whitespace-pre-line">
                  {community.description}
                </p>

                {community.games && community.games.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-white/[0.07]">
                    <p className="text-xs font-medium text-zinc-400 mb-2.5">
                      Community O‘yinlari
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {community.games.map((game) => (
                        <a
                          key={game.id}
                          href={getGameUrl(game)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.06] text-xs text-zinc-200 transition-colors"
                        >
                          <span className="truncate font-medium">{game.name}</span>
                          <span className="font-mono tabular-nums text-zinc-400 shrink-0 flex items-center gap-1">
                            <span>{game.placeVisits.toLocaleString('en-US')} tashrif</span>
                            <ExternalLink className="w-3 h-3 opacity-60" />
                          </span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
