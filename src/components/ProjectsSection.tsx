import { ArrowUpRight, Code2, Gamepad2, X } from 'lucide-react';
import { useEffect, useState } from 'react';

type Category = 'all' | 'web' | 'roblox';

interface ProjectItem {
  id: string;
  category: 'web' | 'roblox';
  categoryLabel: string;
  year: string;
  title: string;
  summary: string;
  architecture: string;
  stack: string[];
  accentColor: string;
  blueprintLines: string[];
}

const PROJECTS: ProjectItem[] = [
  {
    id: 'web-realtime-commerce',
    category: 'web',
    categoryLabel: 'Web Engineering',
    year: '2026',
    title: 'Real-Time SaaS & Payment Architecture',
    summary:
      'Yuqori yuklamali React va TypeScript web-ilova, tezkor server API va himoyalangan autentifikatsiya tizimi.',
    architecture:
      'Client-side virtualizatsiya, optimistik UI yangilanishlar, server-side validatsiya va shifrlangan sessiyalar bilan qurilgan.',
    stack: ['React 19', 'TypeScript', 'Node.js', 'Tailwind CSS'],
    accentColor: '#3B82F6',
    blueprintLines: [
      'POST /api/v1/checkout -> HMAC-SHA256',
      'Edge Cache TTL: 60s · Latency < 45ms',
      'AES-256-GCM Encrypted Payload Vault',
    ],
  },
  {
    id: 'roblox-combat-framework',
    category: 'roblox',
    categoryLabel: 'Roblox Studio',
    year: '2026',
    title: 'Server-Authoritative Luau Combat & Inventory',
    summary:
      'Roblox Studio uchun kechikishsiz (low-latency) jangovar tizim, anti-exploit tekshiruvlari va DataStore saqlash mexanikasi.',
    architecture:
      'RemoteEvent rate-limiting, server-side hitbox verifikatsiyasi, ProfileService uslubidagi sessiya qulflash va modulli Knit arxitekturasi.',
    stack: ['Luau', 'Roblox Engine', 'DataStore2', 'Raycast'],
    accentColor: '#60A5FA',
    blueprintLines: [
      'Server Hitbox Validation · 60Hz Heartbeat',
      'Session-Locked DataStore Auto-Save',
      'Client Predicted VFX + Smooth Tween',
    ],
  },
  {
    id: 'web-3d-configurator',
    category: 'web',
    categoryLabel: 'Web Engineering',
    year: '2025',
    title: 'Interactive WebGL 3D Glass Configurator',
    summary:
      'Brauzer ichida 60 FPS tezlikda ishlovchi PBR materiallar, dinamik yoritish va moslashuvchan 3D vitrina.',
    architecture:
      'Three.js PMREM studiya yoritilishi, dasturiy WebGL aniqlash va xotiradan toza foydalanuvchi geometriya boshqaruvi.',
    stack: ['Three.js', 'WebGL2', 'GLSL', 'Vite'],
    accentColor: '#94A3B8',
    blueprintLines: [
      'ACESFilmic ToneMapping + RoomEnvironment',
      'InstancedMesh Draw-Call Optimization',
      'Responsive Orbit + Touch Controls',
    ],
  },
  {
    id: 'roblox-procedural-ui',
    category: 'roblox',
    categoryLabel: 'Roblox Studio',
    year: '2025',
    title: 'Modular Roblox UI & Economy Systems',
    summary:
      'Har qanday ekran o‘lchamiga moslashuvchi zamonaviy Roblox GUI, do‘kon tizimi va balanslangan o‘yin iqtisodiyoti.',
    architecture:
      'Reaktiv komponentlar, TweenService silliq animatsiyalari, xavfsiz MarketplaceService tranzaksiya qayta ishlovi.',
    stack: ['Luau', 'UI/UX', 'MarketplaceService', 'Roact'],
    accentColor: '#38BDF8',
    blueprintLines: [
      'Scale + UIAspectRatioConstraint Grid',
      'ProcessReceipt Idempotent Ledger',
      'Spring-Damped Glassmorphic HUD',
    ],
  },
];

export function ProjectsSection() {
  const [filter, setFilter] = useState<Category>('all');
  const [activeProject, setActiveProject] = useState<ProjectItem | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveProject(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const filtered =
    filter === 'all' ? PROJECTS : PROJECTS.filter((item) => item.category === filter);

  return (
    <section id="projects" className="py-20 sm:py-28 px-4 sm:px-6 border-t border-white/[0.06]">
      <div className="max-w-[1200px] mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div>
            <p className="text-xs font-medium text-blue-400 tracking-wide mb-2">
              Tanlangan yo‘nalishlar
            </p>
            <h2 className="text-3xl sm:text-4xl font-display font-bold tracking-tight text-white">
              Web &amp; Roblox Loyihalar
            </h2>
          </div>

          {/* Interactive Segmented Filter Controls */}
          <div
            role="tablist"
            aria-label="Loyiha turlari"
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-white/[0.03] border border-white/[0.08] self-start md:self-auto"
          >
            {(
              [
                { id: 'all', label: 'Hammasi' },
                { id: 'web', label: 'Web Engineering' },
                { id: 'roblox', label: 'Roblox Studio' },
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

        {/* 2-Column Glass Bento Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filtered.map((project) => (
            <article
              key={project.id}
              className="glass-panel rounded-2xl p-6 sm:p-7 flex flex-col justify-between transition-transform duration-200 hover:-translate-y-1 group"
            >
              <div>
                {/* Unboxed metadata with typographic separator */}
                <div className="flex items-center justify-between gap-4 mb-4">
                  <div className="flex items-center gap-2 text-xs text-zinc-400">
                    {project.category === 'web' ? (
                      <Code2 className="w-3.5 h-3.5 text-blue-400" />
                    ) : (
                      <Gamepad2 className="w-3.5 h-3.5 text-blue-400" />
                    )}
                    <span>{project.categoryLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{project.year}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveProject(project)}
                    aria-label={`${project.title} tafsilotlarini ochish`}
                    className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-white/10 bg-white/[0.03] text-zinc-300 group-hover:text-white group-hover:border-blue-500/40 transition-colors"
                  >
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                </div>

                <h3 className="text-xl font-display font-semibold text-white mb-2.5">
                  {project.title}
                </h3>
                <p className="text-sm text-zinc-400 leading-relaxed mb-6">{project.summary}</p>

                {/* Architectural Schematic Preview */}
                <div className="rounded-xl bg-[#06070B]/90 border border-white/[0.07] p-4 mb-6 font-mono text-xs text-zinc-300 space-y-2">
                  {project.blueprintLines.map((line) => (
                    <div key={line} className="flex items-center gap-2.5 truncate">
                      <span
                        className="w-1.5 h-1.5 rounded-sm shrink-0"
                        style={{ backgroundColor: project.accentColor }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{line}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 pt-4 border-t border-white/[0.06]">
                <p className="text-xs text-zinc-400 truncate">
                  {project.stack.join(' · ')}
                </p>
                <button
                  type="button"
                  onClick={() => setActiveProject(project)}
                  className="text-xs font-medium text-blue-400 hover:text-blue-300 whitespace-nowrap shrink-0 transition-colors"
                >
                  Batafsil
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>

      {/* Project Architecture Modal */}
      {activeProject && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="project-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
          onClick={() => setActiveProject(null)}
        >
          <div
            className="glass-panel rounded-2xl max-w-xl w-full p-6 sm:p-8 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setActiveProject(null)}
              aria-label="Oynani yopish"
              className="absolute top-5 right-5 w-10 h-10 rounded-xl border border-white/10 bg-white/[0.04] text-zinc-300 hover:text-white flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2 text-xs text-zinc-400 mb-3">
              <span>{activeProject.categoryLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{activeProject.year}</span>
            </div>

            <h3
              id="project-modal-title"
              className="text-2xl font-display font-bold text-white pr-10 mb-3"
            >
              {activeProject.title}
            </h3>

            <p className="text-sm text-zinc-300 leading-relaxed mb-5">{activeProject.summary}</p>

            <div className="rounded-xl bg-[#06070B] border border-white/[0.08] p-4 mb-5">
              <p className="text-xs font-medium text-zinc-400 mb-2">Arxitektura yondashuvi</p>
              <p className="text-sm text-zinc-200 leading-relaxed">{activeProject.architecture}</p>
            </div>

            <div className="rounded-xl bg-[#06070B] border border-white/[0.08] p-4 font-mono text-xs text-zinc-300 space-y-2 mb-6">
              {activeProject.blueprintLines.map((line) => (
                <div key={line} className="flex items-center gap-2.5">
                  <span
                    className="w-1.5 h-1.5 rounded-sm shrink-0"
                    style={{ backgroundColor: activeProject.accentColor }}
                    aria-hidden="true"
                  />
                  <span>{line}</span>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-white/[0.08]">
              <p className="text-xs text-zinc-400">{activeProject.stack.join(' · ')}</p>
              <a
                href="#contact"
                onClick={() => setActiveProject(null)}
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-blue-600 hover:bg-blue-500 text-white transition-colors whitespace-nowrap"
              >
                Loyiha buyurtma qilish
              </a>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
