import {
  Check,
  Copy,
  ExternalLink,
  Gamepad2,
  Instagram,
  Mail,
  Send,
  Users,
} from 'lucide-react';
import { useState } from 'react';

export function ContactSection() {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard blocked silently
    }
  };

  const directChannels = [
    {
      key: 'telegram',
      label: 'Telegram',
      value: '@lenzy_dev',
      href: 'https://t.me/lenzy_dev',
      icon: Send,
    },
    {
      key: 'gmail',
      label: 'Gmail',
      value: 'lenzydev@gmail.com',
      href: 'mailto:lenzydev@gmail.com',
      icon: Mail,
    },
    {
      key: 'instagram',
      label: 'Instagram',
      value: '@lenzy_dev',
      href: 'https://instagram.com/lenzy_dev',
      icon: Instagram,
    },
    {
      key: 'roblox',
      label: 'Roblox',
      value: 'lenzy_dev',
      href: 'https://www.roblox.com/users/11153983871/profile',
      icon: Gamepad2,
    },
    {
      key: 'roblox-community',
      label: 'Roblox Community',
      value: 'LENZY BLOX STUDIO',
      href: 'https://www.roblox.com/communities/792884757/LENZY-BLOX-STUDIO',
      icon: Users,
    },
  ];

  return (
    <section id="contact" className="py-20 sm:py-28 px-4 sm:px-6 border-t border-white/[0.06]">
      <div className="max-w-[1200px] mx-auto">
        <div className="max-w-2xl mb-12">
          <p className="text-xs font-medium text-blue-400 tracking-wide mb-2">Contact Us</p>
          <h2 className="text-3xl sm:text-4xl font-display font-bold tracking-tight text-white mb-3">
            Loyihangizni muhokama qilaylik
          </h2>
          <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
            O‘zingizga qulay ilovani tanlang va to‘g‘ridan-to‘g‘ri xabar yuboring.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left: Direct Channels Card */}
          <div className="lg:col-span-5 glass-panel rounded-2xl p-6 sm:p-8 flex flex-col justify-start">
            <h3 className="text-lg font-display font-semibold text-white mb-2">
              To‘g‘ridan-to‘g‘ri aloqa
            </h3>
            <p className="text-sm text-zinc-400 mb-6">
              Barcha rasmiy platformalarda bir xil username bilan faolman.
            </p>

            <div className="space-y-3">
              {directChannels.map((channel) => {
                const Icon = channel.icon;
                return (
                  <div
                    key={channel.key}
                    className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#06070B]/85 border border-white/[0.08]"
                  >
                    <a
                      href={channel.href}
                      target={channel.key === 'gmail' ? undefined : '_blank'}
                      rel={channel.key === 'gmail' ? undefined : 'noopener noreferrer'}
                      className="flex items-center gap-3 min-w-0 group"
                    >
                      <div className="w-10 h-10 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-blue-400 shrink-0">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs text-zinc-400">{channel.label}</p>
                        <p className="text-sm font-medium text-white group-hover:text-blue-400 transition-colors truncate flex items-center gap-1.5">
                          <span>{channel.value}</span>
                          <ExternalLink className="w-3 h-3 opacity-60 shrink-0" />
                        </p>
                      </div>
                    </a>

                    <button
                      type="button"
                      onClick={() => void handleCopy(channel.key, channel.value)}
                      aria-label={`${channel.label} nusxalash`}
                      className="w-9 h-9 rounded-lg border border-white/10 bg-white/[0.03] hover:bg-white/[0.08] text-zinc-400 hover:text-white flex items-center justify-center transition-colors shrink-0"
                    >
                      {copiedKey === channel.key ? (
                        <Check className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Two Direct App Messaging Buttons */}
          <div className="lg:col-span-7 glass-panel rounded-2xl p-6 sm:p-8 flex flex-col justify-center">
            <div className="mb-8">
              <h3 className="text-xl sm:text-2xl font-display font-semibold text-white mb-2">
                Xabar yuborish
              </h3>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Kerakli ilovani tanlang — tugma bosilganda to‘g‘ridan-to‘g‘ri chat yoki pochta
                oynasi ochiladi.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <a
                href="https://t.me/lenzy_dev"
                target="_blank"
                rel="noopener noreferrer"
                className="group min-h-[140px] rounded-2xl p-6 bg-blue-600 hover:bg-blue-500 text-white transition-all duration-200 hover:-translate-y-0.5 shadow-[0_12px_36px_-10px_rgba(37,99,235,0.75)] flex flex-col justify-between"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                    <Send className="w-5 h-5" />
                  </div>
                  <ExternalLink className="w-4 h-4 opacity-80 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                </div>
                <div className="mt-5">
                  <p className="text-base font-display font-semibold">Telegram orqali yozish</p>
                  <p className="text-xs font-mono text-blue-100 mt-1">@lenzy_dev</p>
                </div>
              </a>

              <a
                href="mailto:lenzydev@gmail.com"
                className="group min-h-[140px] rounded-2xl p-6 bg-white/[0.04] hover:bg-white/[0.08] border border-white/12 hover:border-blue-500/40 text-white transition-all duration-200 hover:-translate-y-0.5 flex flex-col justify-between"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="w-11 h-11 rounded-xl bg-white/[0.06] border border-white/10 text-blue-400 flex items-center justify-center shrink-0">
                    <Mail className="w-5 h-5" />
                  </div>
                  <ExternalLink className="w-4 h-4 text-zinc-400 group-hover:text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                </div>
                <div className="mt-5">
                  <p className="text-base font-display font-semibold">Gmail orqali yozish</p>
                  <p className="text-xs font-mono text-zinc-400 mt-1 truncate">
                    lenzydev@gmail.com
                  </p>
                </div>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
