import {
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
  placeVisits: number;
  rootPlaceId: number | null;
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

export function RobloxShowcase() {
  const [profile, setProfile] = useState<RobloxProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [avatarError, setAvatarError] = useState(false);
  const [communityIconError, setCommunityIconError] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setAvatarError(false);
    setCommunityIconError(false);
    try {
      const res = await fetch('/api/roblox/profile');
      if (res.ok) {
        const data = (await res.json()) as RobloxProfileData;
        setProfile(data);
      }
    } catch {
      // Fallback handled cleanly below
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const formattedJoinDate = profile?.created
    ? new Date(profile.created).toLocaleDateString('uz-UZ', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : null;

  const profileUrl =
    profile?.profileUrl ?? 'https://www.roblox.com/search/users?keyword=lenzy_dev';
  const community = profile?.community;
  const communityLink =
    community?.shareUrl ?? 'https://www.roblox.com/share/g/792884757';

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
            onClick={() => void loadProfile()}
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
                {profile?.avatarUrl && !avatarError ? (
                  <img
                    src={profile.avatarUrl}
                    alt="lenzy_dev Roblox avatari"
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarError(true)}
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
                  {profile?.hasVerifiedBadge && (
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
                  {profile?.displayName || 'lenzy_dev'}
                </h3>
                <p className="text-sm font-mono text-zinc-400 mt-0.5">
                  @{profile?.username || 'lenzy_dev'}
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <a
                    href={profileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Roblox Profilni Ochish</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <div className="rounded-xl bg-[#06070B]/85 border border-white/[0.08] p-4">
                  <p className="text-xs text-zinc-400 mb-1">Username</p>
                  <p className="text-sm sm:text-base font-mono font-medium text-white truncate">
                    {profile?.username || 'lenzy_dev'}
                  </p>
                </div>

                <div className="rounded-xl bg-[#06070B]/85 border border-white/[0.08] p-4">
                  <p className="text-xs text-zinc-400 mb-1">User ID</p>
                  <p className="text-sm sm:text-base font-mono tabular-nums font-medium text-white truncate">
                    {loading
                      ? 'Yuklanmoqda...'
                      : profile?.userId
                        ? String(profile.userId)
                        : 'lenzy_dev'}
                  </p>
                </div>

                <div className="col-span-2 sm:col-span-1 rounded-xl bg-[#06070B]/85 border border-white/[0.08] p-4">
                  <p className="text-xs text-zinc-400 mb-1">Kuzatuvchilar</p>
                  <p className="text-sm sm:text-base font-mono tabular-nums font-medium text-white">
                    {loading
                      ? '...'
                      : profile?.followersCount !== null && profile?.followersCount !== undefined
                        ? profile.followersCount.toLocaleString('en-US')
                        : 'Jonli profil'}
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
                  {profile?.description
                    ? profile.description
                    : 'Luau skriptlash, server-authoritative o‘yin mexanikasi, optimallashtirilgan UI/UX tizimlari va ko‘p o‘yinchili Roblox loyihalari.'}
                </p>

                {profile?.games && profile.games.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-white/[0.07]">
                    <p className="text-xs font-medium text-zinc-400 mb-2.5">
                      Shaxsiy Roblox Loyihalari
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {profile.games.slice(0, 4).map((game) => (
                        <a
                          key={game.id}
                          href={`https://www.roblox.com/games/${game.rootPlaceId ?? game.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.06] text-xs text-zinc-200 transition-colors"
                        >
                          <span className="truncate font-medium">{game.name}</span>
                          <span className="font-mono tabular-nums text-zinc-400 shrink-0">
                            {game.placeVisits.toLocaleString('en-US')}
                          </span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-4 pt-3 border-t border-white/[0.06] flex items-center gap-2 text-xs text-zinc-400">
                  <ShieldCheck className="w-4 h-4 text-blue-400 shrink-0" />
                  <span>
                    {profile?.available
                      ? 'Ma’lumotlar to‘g‘ridan-to‘g‘ri rasmiy Roblox API orqali olindi.'
                      : 'Roblox profil havolasi faol — tugma orqali ochishingiz mumkin.'}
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
                {community?.iconUrl && !communityIconError ? (
                  <img
                    src={community.iconUrl}
                    alt={`${community.name} Roblox community logotipi`}
                    referrerPolicy="no-referrer"
                    onError={() => setCommunityIconError(true)}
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
                    ID {community?.id ?? 792884757}
                  </span>
                </div>

                <h3 className="text-2xl font-display font-bold text-white truncate">
                  {community?.name || 'LENZY BLOX STUDIO'}
                </h3>
                <p className="text-sm text-zinc-400 mt-0.5">
                  {community?.owner
                    ? `Asoschi: ${community.owner.displayName} (@${community.owner.username})`
                    : 'Rasmiy Roblox Studio guruhi'}
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <a
                    href={communityLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Community’ga Qo‘shilish</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <div className="rounded-xl bg-[#06070B]/85 border border-white/[0.08] p-4">
                  <p className="text-xs text-zinc-400 mb-1">A’zolar soni</p>
                  <p className="text-sm sm:text-base font-mono tabular-nums font-medium text-white">
                    {loading
                      ? '...'
                      : community?.memberCount !== null && community?.memberCount !== undefined
                        ? community.memberCount.toLocaleString('en-US')
                        : 'Ochiq'}
                  </p>
                </div>

                <div className="rounded-xl bg-[#06070B]/85 border border-white/[0.08] p-4">
                  <p className="text-xs text-zinc-400 mb-1">Kirish tartibi</p>
                  <p className="text-sm sm:text-base font-medium text-white">
                    {community?.publicEntryAllowed === false ? 'Tasdiq bilan' : 'Ochiq guruh'}
                  </p>
                </div>

                <div className="col-span-2 sm:col-span-1 rounded-xl bg-[#06070B]/85 border border-white/[0.08] p-4">
                  <p className="text-xs text-zinc-400 mb-1">O‘yinlar</p>
                  <p className="text-sm sm:text-base font-mono tabular-nums font-medium text-white">
                    {loading ? '...' : String(community?.games?.length ?? 0)}
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-[#06070B]/85 border border-white/[0.08] p-4 sm:p-5">
                <span className="block text-xs font-medium text-zinc-400 mb-2">
                  Community haqida
                </span>
                <p className="text-sm text-zinc-300 leading-relaxed">
                  {community?.description
                    ? community.description
                    : 'LENZY BLOX STUDIO rasmiy Roblox hamjamiyati — yangi o‘yinlar, yangilanishlar va tajribalar markazi.'}
                </p>

                {community?.games && community.games.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-white/[0.07]">
                    <p className="text-xs font-medium text-zinc-400 mb-2.5">
                      Community O‘yinlari
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {community.games.map((game) => (
                        <a
                          key={game.id}
                          href={`https://www.roblox.com/games/${game.rootPlaceId ?? game.id}`}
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
