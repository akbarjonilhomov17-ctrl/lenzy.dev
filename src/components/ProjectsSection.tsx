import { ExternalLink, Gamepad2, Send } from 'lucide-react';
import { useEffect, useState } from 'react';

type Category = 'all' | 'telegram' | 'roblox';

interface CommunityGameApi {
  id: number;
  name: string;
  description?: string;
  placeVisits: number;
  rootPlaceId: number | null;
  url?: string;
  iconUrl?: string | null;
}

interface RealProjectCard {
  id: string;
  category: 'telegram' | 'roblox';
  categoryLabel: string;
  title: string;
  subtitle: string;
  description: string;
  imageUrl: string;
  fallbackImageUrl?: string;
  href: string;
  actionLabel: string;
  metaText: string;
}

const LENZY_COIN_PROJECT: RealProjectCard = {
  id: 'lenzycoin-bot',
  category: 'telegram',
  categoryLabel: 'Telegram Bot · O‘yin',
  title: 'LENZY COIN',
  subtitle: '@lenzycoin_bot',
  description: 'Tangalarni yig‘ing, darajangizni oshiring va bonuslarga ega bo‘ling.',
  imageUrl: '/assets/lenzycoin_bot.jpg',
  href: 'https://t.me/lenzycoin_bot',
  actionLabel: 'Botni ochish',
  metaText: 'Telegram · @lenzycoin_bot',
};

const DEFAULT_COMMUNITY_GAME: RealProjectCard = {
  id: 'roblox-10117462466',
  category: 'roblox',
  categoryLabel: 'Roblox Community · LENZY BLOX STUDIO',
  title: 'Realistic American RolePlay',
  subtitle: 'LENZY BLOX STUDIO',
  description: 'O‘zbek o‘yinchilari uchun yaratilgan realistik Amerika roleplay o‘yini.',
  imageUrl: '/assets/roblox_rp_icon.png',
  fallbackImageUrl: '/assets/roblox_rp_icon.png',
  href: 'https://www.roblox.com/games/74634880709928/Realistic-American-RolePlay',
  actionLabel: 'O‘yinni ochish',
  metaText: 'Roblox Community',
};

function getSafeHref(raw: string | undefined, fallback: string): string {
  if (!raw) return fallback;
  try {
    const parsed = new URL(raw);
    if (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'www.roblox.com' ||
        parsed.hostname === 'roblox.com' ||
        parsed.hostname === 't.me')
    ) {
      return parsed.toString();
    }
  } catch {
    // Fallback below
  }
  return fallback;
}

function getGameFallbackImage(gameId: number): string | undefined {
  if (gameId === 10117462466) {
    return '/assets/roblox_rp_icon.png';
  }
  return undefined;
}

export function ProjectsSection() {
  const [filter, setFilter] = useState<Category>('all');
  const [communityGames, setCommunityGames] = useState<RealProjectCard[]>([
    DEFAULT_COMMUNITY_GAME,
  ]);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let active = true;
    const loadCommunityGames = async () => {
      try {
        const res = await fetch('/api/roblox/profile', { cache: 'no-store' });
        const contentType = res.headers.get('content-type') ?? '';
        if (!res.ok || !contentType.includes('application/json')) return;
        const data = (await res.json()) as {
          community?: {
            name?: string;
            games?: CommunityGameApi[];
          };
        };

        const games = data.community?.games;
        if (!active || !Array.isArray(games) || games.length === 0) return;

        const communityName = data.community?.name || 'LENZY BLOX STUDIO';
        const mapped: RealProjectCard[] = games.map((game) => {
          const fallbackImg = getGameFallbackImage(game.id);
          const placeTarget = game.rootPlaceId ?? game.id;
          const fallbackUrl = `https://www.roblox.com/games/${placeTarget}`;
          return {
            id: `roblox-${game.id}`,
            category: 'roblox',
            categoryLabel: `Roblox Community · ${communityName}`,
            title: game.name,
            subtitle: communityName,
            description:
              game.description && game.description.length > 0
                ? game.description
                : 'LENZY BLOX STUDIO hamjamiyatida yaratilgan Roblox o‘yini.',
            imageUrl: game.iconUrl || fallbackImg || '',
            fallbackImageUrl: fallbackImg,
            href: getSafeHref(game.url, fallbackUrl),
            actionLabel: 'O‘yinni ochish',
            metaText: `${game.placeVisits.toLocaleString('en-US')} tashrif`,
          };
        });

        setCommunityGames(mapped);
      } catch {
        // Keep verified fallback community game card
      }
    };

    void loadCommunityGames();
    return () => {
      active = false;
    };
  }, []);

  const allProjects: RealProjectCard[] = [LENZY_COIN_PROJECT, ...communityGames];
  const filtered =
    filter === 'all' ? allProjects : allProjects.filter((item) => item.category === filter);

  return (
    <section id="projects" className="py-20 sm:py-28 px-4 sm:px-6 border-t border-white/[0.06]">
      <div className="max-w-[1200px] mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div>
            <p className="text-xs font-medium text-blue-400 tracking-wide mb-2">
              Haqiqiy loyihalar
            </p>
            <h2 className="text-3xl sm:text-4xl font-display font-bold tracking-tight text-white">
              Loyihalar
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Loyiha turlari"
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-white/[0.03] border border-white/[0.08] self-start md:self-auto"
          >
            {(
              [
                { id: 'all', label: 'Hammasi' },
                { id: 'telegram', label: 'Telegram Bot' },
                { id: 'roblox', label: 'Roblox Community' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={filter === tab.id}
                onClick={() => setFilter(tab.id)}
                className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[36px] ${
                  filter === tab.id
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filtered.map((project) => {
            const showFallback = failedImages[project.id] || !project.imageUrl;
            const imgSrc = showFallback ? project.fallbackImageUrl : project.imageUrl;

            return (
              <article
                key={project.id}
                className="glass-panel rounded-2xl overflow-hidden flex flex-col justify-between transition-transform duration-200 hover:-translate-y-1 group"
              >
                <div>
                  {/* Real Project Artwork */}
                  <a
                    href={project.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`block relative aspect-[4/3] w-full overflow-hidden border-b border-white/[0.07] ${
                      project.category === 'telegram'
                        ? 'bg-[radial-gradient(circle_at_center,rgba(99,102,241,0.16),#06070B_72%)] flex items-center justify-center p-6'
                        : 'bg-[#06070B]'
                    }`}
                  >
                    {imgSrc ? (
                      <img
                        src={imgSrc}
                        alt={project.title}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [project.id]: true }))
                        }
                        className={
                          project.category === 'telegram'
                            ? 'w-full h-full max-w-[290px] max-h-[290px] object-contain rounded-full shadow-[0_20px_50px_-10px_rgba(0,0,0,0.85)] transition-transform duration-300 group-hover:scale-[1.04]'
                            : 'w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]'
                        }
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-900 via-[#0A0D16] to-blue-950/50">
                        {project.category === 'telegram' ? (
                          <Send className="w-10 h-10 text-blue-400 mb-2" />
                        ) : (
                          <Gamepad2 className="w-10 h-10 text-blue-400 mb-2" />
                        )}
                        <span className="text-xs font-mono text-zinc-300">{project.title}</span>
                      </div>
                    )}
                  </a>

                  <div className="p-6 sm:p-7">
                    <div className="flex items-center gap-2 text-xs text-zinc-400 mb-3">
                      {project.category === 'telegram' ? (
                        <Send className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                      ) : (
                        <Gamepad2 className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                      )}
                      <span className="truncate">{project.categoryLabel}</span>
                    </div>

                    <h3 className="text-xl sm:text-2xl font-display font-bold text-white mb-1">
                      {project.title}
                    </h3>
                    <p className="text-xs font-mono text-blue-400 mb-3">{project.subtitle}</p>
                    <p className="text-sm text-zinc-400 leading-relaxed whitespace-pre-line">
                      {project.description}
                    </p>
                  </div>
                </div>

                <div className="px-6 sm:px-7 pb-6 sm:pb-7 pt-4 border-t border-white/[0.06] flex items-center justify-between gap-4">
                  <span className="text-xs font-mono tabular-nums text-zinc-400 truncate">
                    {project.metaText}
                  </span>

                  <a
                    href={project.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>{project.actionLabel}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
