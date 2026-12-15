import { Menu, X } from 'lucide-react';
import { useState } from 'react';

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { href: '#about', label: 'Haqida' },
    { href: '#projects', label: 'Loyihalar' },
    { href: '#roblox', label: 'Roblox' },
    { href: '#contact', label: 'Aloqa' },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#050507]/85 backdrop-blur-xl">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Zone */}
        <a
          href="#top"
          className="flex items-center gap-2.5 text-base sm:text-lg font-display font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-lg"
        >
          <img
            src="/assets/aistudio/IMG_20261109_114247_503_e7ccbfff.jpg"
            alt="lenzy_dev logotipi"
            referrerPolicy="no-referrer"
            className="w-8 h-8 rounded-lg object-cover border border-white/15 shrink-0"
          />
          <span>lenzy_dev</span>
        </a>

        {/* Zone 2: Clean single-line Navigation Links */}
        <nav aria-label="Asosiy navigatsiya" className="hidden md:flex items-center gap-7">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-zinc-400 hover:text-white transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-white/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: 1 Primary CTA + Mobile Toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <a
            href="#contact"
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs font-semibold rounded-xl bg-blue-600 hover:bg-blue-500 text-white transition-colors whitespace-nowrap shrink-0 shadow-[0_0_24px_-4px_rgba(37,99,235,0.65)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
          >
            Bog‘lanish
          </a>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Menyuni yopish' : 'Menyuni ochish'}
            aria-expanded={mobileOpen}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-xl border border-white/10 bg-white/[0.03] text-zinc-200 hover:text-white transition-colors"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Navigation */}
      {mobileOpen && (
        <div className="md:hidden border-t border-white/[0.07] bg-[#07080D]/95 backdrop-blur-xl px-4 py-4 space-y-2">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={() => setMobileOpen(false)}
              className="flex items-center min-h-[44px] px-3 rounded-xl text-sm font-medium text-zinc-200 hover:bg-white/[0.05] hover:text-white transition-colors"
            >
              {link.label}
            </a>
          ))}
          <a
            href="#contact"
            onClick={() => setMobileOpen(false)}
            className="flex items-center justify-center min-h-[44px] w-full rounded-xl bg-blue-600 hover:bg-blue-500 text-sm font-semibold text-white transition-colors mt-2"
          >
            Bog‘lanish
          </a>
        </div>
      )}
    </header>
  );
}
