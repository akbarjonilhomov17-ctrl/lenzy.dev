import { ArrowDownRight, Code2, Gamepad2, Lock, Shield } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { ContactSection } from './components/ContactSection';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Hero3DCanvas } from './components/Hero3DCanvas';
import { Navbar } from './components/Navbar';
import { OwnerInboxModal } from './components/OwnerInboxModal';
import { ProjectsSection } from './components/ProjectsSection';
import { RobloxShowcase } from './components/RobloxShowcase';

export default function App() {
  const [inboxOpen, setInboxOpen] = useState(false);

  return (
    <ErrorBoundary>
      <div id="top" className="min-h-screen bg-[#050507] text-[#F4F4F6] flex flex-col">
        <Navbar />

        <main className="flex-1">
          {/* Hero Split Section */}
          <section className="pt-10 pb-16 sm:pt-14 sm:pb-24 px-4 sm:px-6">
            <div className="max-w-[1200px] mx-auto">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
                {/* Left Column: Typographic Anchor */}
                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                  className="lg:col-span-6 flex flex-col justify-center py-2"
                >
                  <div className="flex items-center gap-2.5 text-xs font-medium text-blue-400 mb-4">
                    <span>Web &amp; Roblox Developer</span>
                    <span aria-hidden="true" className="text-zinc-600">
                      ·
                    </span>
                    <span className="font-mono text-zinc-400">@lenzy_dev</span>
                  </div>

                  <h1 className="text-4xl sm:text-5xl lg:text-[3.5rem] font-display font-bold tracking-tight text-white leading-[1.08] [text-wrap:balance] mb-5">
                    Realistik Web va Roblox Tizimlarini Yaratuvchi Dasturchi
                  </h1>

                  <p className="text-base text-zinc-400 leading-relaxed max-w-[58ch] mb-8">
                    Men <strong className="text-white font-medium">lenzy_dev</strong> — zamonaviy
                    full-stack web-ilovalar, interaktiv 3D interfeyslar hamda yuqori samarali
                    Roblox Studio Luau tizimlarini ishlab chiqaman.
                  </p>

                  {/* Brand Mark + Primary CTA */}
                  <div className="flex flex-wrap items-center gap-4">
                    <a
                      href="#contact"
                      className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-sm font-semibold text-white transition-colors shadow-[0_10px_32px_-8px_rgba(37,99,235,0.75)] whitespace-nowrap shrink-0"
                    >
                      <span>Bog‘lanish</span>
                      <ArrowDownRight className="w-4 h-4" />
                    </a>

                    <a
                      href="#projects"
                      className="inline-flex items-center justify-center px-5 py-3.5 rounded-xl border border-white/12 bg-white/[0.03] hover:bg-white/[0.07] text-sm font-medium text-zinc-200 hover:text-white transition-colors whitespace-nowrap shrink-0"
                    >
                      Loyihalarni ko‘rish
                    </a>
                  </div>
                </motion.div>

                {/* Right Column: Interactive 3D Studio */}
                <motion.div
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.55, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                  className="lg:col-span-6 w-full min-w-0"
                >
                  <Hero3DCanvas />
                </motion.div>
              </div>

              {/* Full-Width 4-Column Capability Strip Below Hero Split */}
              <div className="mt-10 sm:mt-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  {
                    icon: Code2,
                    title: 'Web Engineering',
                    detail: 'React, TypeScript, Node.js',
                  },
                  {
                    icon: Gamepad2,
                    title: 'Roblox Studio',
                    detail: 'Luau, DataStore, UI/UX',
                  },
                  {
                    icon: Shield,
                    title: 'Realistik 3D & Glass',
                    detail: 'Three.js WebGL2, 60 FPS',
                  },
                  {
                    icon: Lock,
                    title: 'Xavfsiz Saqlash',
                    detail: 'AES-256-GCM Shifrlash',
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="glass-panel-subtle rounded-2xl p-5 flex items-start gap-3.5"
                    >
                      <div className="w-10 h-10 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-blue-400 shrink-0">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-sm font-semibold text-white">{item.title}</h2>
                        <p className="text-xs text-zinc-400 mt-1 truncate">{item.detail}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Editorial Marquee Section Divider */}
          <div
            aria-hidden="true"
            className="border-y border-white/[0.06] bg-white/[0.015] py-3.5 overflow-hidden select-none"
          >
            <div className="flex w-max animate-marquee text-xs font-mono text-zinc-500 tracking-wider">
              {[0, 1].map((dup) => (
                <div key={dup} className="flex items-center gap-6 pr-6 whitespace-nowrap">
                  <span>lenzy_dev</span>
                  <span>·</span>
                  <span>Web Engineering</span>
                  <span>·</span>
                  <span>Roblox Luau Systems</span>
                  <span>·</span>
                  <span>Three.js 3D Architecture</span>
                  <span>·</span>
                  <span>Telegram @lenzy_dev</span>
                  <span>·</span>
                  <span>Instagram @lenzy_dev</span>
                  <span>·</span>
                  <span>Gmail lenzydev@gmail.com</span>
                  <span>·</span>
                </div>
              ))}
            </div>
          </div>

          {/* About & Brand Identity Section */}
          <section id="about" className="py-20 sm:py-28 px-4 sm:px-6">
            <div className="max-w-[1200px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              {/* Brand Emblem Showcase */}
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className="lg:col-span-5"
              >
                <div className="glass-panel rounded-2xl p-6 sm:p-8 flex flex-col items-center text-center">
                  <div className="w-48 h-48 sm:w-56 sm:h-56 rounded-2xl overflow-hidden border border-white/15 bg-[#08090D] shadow-[0_20px_50px_-10px_rgba(0,0,0,0.9)] mb-6">
                    <img
                      src="/assets/aistudio/IMG_20261109_114247_503_e7ccbfff.jpg"
                      alt="lenzy_dev rasmiy logotipi"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <p className="text-lg font-display font-bold text-white">lenzy_dev</p>
                  <p className="text-xs text-zinc-400 mt-1">
                    Telegram · Instagram · Roblox
                  </p>
                </div>
              </motion.div>

              {/* Engineering Disciplines */}
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.45, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                className="lg:col-span-7 space-y-6"
              >
                <div>
                  <p className="text-xs font-medium text-blue-400 tracking-wide mb-2">
                    Men haqimda
                  </p>
                  <h2 className="text-3xl sm:text-4xl font-display font-bold tracking-tight text-white mb-4">
                    Web va Roblox Ekotizimida Mukammal Yechimlar
                  </h2>
                  <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
                    Har bir loyihada tezlik, toza arxitektura va haqiqiy foydalanuvchi tajribasi
                    ustuvor. Web-ilovalarda himoyalangan backend va realistik 3D interfeyslar,
                    Roblox Studio’da esa barqaror server-side Luau mexanikalarini yarataman.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2">
                  <div className="glass-panel-subtle rounded-2xl p-5 sm:p-6">
                    <h3 className="text-base font-display font-semibold text-white mb-2">
                      01. Full-Stack Web Development
                    </h3>
                    <p className="text-sm text-zinc-400 leading-relaxed">
                      React, TypeScript, Express API, Firebase, WebGL/Three.js 3D sahnalar va
                      barcha qurilmalarga moslashuvchan zamonaviy interfeyslar.
                    </p>
                  </div>

                  <div className="glass-panel-subtle rounded-2xl p-5 sm:p-6">
                    <h3 className="text-base font-display font-semibold text-white mb-2">
                      02. Roblox Game Systems
                    </h3>
                    <p className="text-sm text-zinc-400 leading-relaxed">
                      Luau arxitekturasi, anti-exploit himoyasi, DataStore saqlash, zamonaviy
                      o‘yin UI va yuqori FPS optimizatsiyasi.
                    </p>
                  </div>
                </div>
              </motion.div>
            </div>
          </section>

          <ProjectsSection />
          <RobloxShowcase />
          <ContactSection />
        </main>

        {/* Minimal Clean Footer */}
        <footer className="border-t border-white/[0.07] py-8 px-4 sm:px-6 bg-[#040406]">
          <div className="max-w-[1200px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
            <div className="flex items-center gap-3">
              <span className="font-display font-semibold text-zinc-300">lenzy_dev</span>
              <span aria-hidden="true">·</span>
              <span>Web &amp; Roblox Developer</span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-5">
              <a
                href="https://t.me/lenzy_dev"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-zinc-200 transition-colors"
              >
                Telegram
              </a>
              <a
                href="https://instagram.com/lenzy_dev"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-zinc-200 transition-colors"
              >
                Instagram
              </a>
              <a
                href="mailto:lenzydev@gmail.com"
                className="hover:text-zinc-200 transition-colors"
              >
                lenzydev@gmail.com
              </a>
              <button
                type="button"
                onClick={() => setInboxOpen(true)}
                className="text-zinc-400 hover:text-white transition-colors underline underline-offset-4"
              >
                Xabarlar Ombori
              </button>
            </div>
          </div>
        </footer>

        <OwnerInboxModal open={inboxOpen} onClose={() => setInboxOpen(false)} />
      </div>
    </ErrorBoundary>
  );
}
