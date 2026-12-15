import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  Check,
  Copy,
  ExternalLink,
  Gamepad2,
  Instagram,
  Lock,
  Mail,
  Send,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { db, handleFirestoreError, OperationType } from '../firebase';

interface EncryptedSealResponse {
  ciphertext: string;
  iv: string;
  authTag: string;
  integrityHash: string;
  algorithm: 'AES-256-GCM';
  keyVersion: string;
}

interface ReceiptState {
  id: string;
  integrityPrefix: string;
  algorithm: string;
}

function generateSecureId(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return (
    'msg_' +
    Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
  );
}

export function ContactSection() {
  const [telegram, setTelegram] = useState('');
  const [gmail, setGmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [receipt, setReceipt] = useState<ReceiptState | null>(null);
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

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setReceipt(null);

    const tgTrimmed = telegram.trim();
    const gmTrimmed = gmail.trim().toLowerCase();

    const tgClean = tgTrimmed.startsWith('@') ? tgTrimmed.slice(1) : tgTrimmed;
    if (!/^[a-zA-Z0-9_]{3,32}$/.test(tgClean)) {
      setErrorMsg('Telegram username to‘g‘ri kiriting (masalan: @lenzy_dev).');
      return;
    }

    if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(gmTrimmed)) {
      setErrorMsg('Gmail manzilini to‘g‘ri kiriting (masalan: name@gmail.com).');
      return;
    }

    setSubmitting(true);
    try {
      // 1. Seal contact coordinates on server using AES-256-GCM + SHA-256
      const encryptRes = await fetch('/api/contact/encrypt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          telegram: tgTrimmed,
          gmail: gmTrimmed,
        }),
      });

      const encryptData = (await encryptRes.json()) as EncryptedSealResponse & {
        error?: string;
      };

      if (!encryptRes.ok) {
        setErrorMsg(encryptData.error || 'Shifrlashda xatolik yuz berdi.');
        return;
      }

      // 2. Persist ONLY the encrypted envelope into Firestore
      const submissionId = generateSecureId();
      const docRef = doc(db, 'contact_submissions', submissionId);
      try {
        await setDoc(docRef, {
          ciphertext: encryptData.ciphertext,
          iv: encryptData.iv,
          authTag: encryptData.authTag,
          integrityHash: encryptData.integrityHash,
          algorithm: encryptData.algorithm,
          keyVersion: encryptData.keyVersion,
          status: 'unread',
          createdAt: serverTimestamp(),
        });
      } catch (fsError) {
        handleFirestoreError(fsError, OperationType.CREATE, `contact_submissions/${submissionId}`);
      }

      setReceipt({
        id: submissionId,
        integrityPrefix: encryptData.integrityHash.slice(0, 16),
        algorithm: encryptData.algorithm,
      });
      setTelegram('');
      setGmail('');
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('{')) {
        setErrorMsg('Saqlashda ruxsat xatoligi yuz berdi. Qayta urinib ko‘ring.');
      } else {
        setErrorMsg('Tarmoq xatoligi yuz berdi. Internet aloqasini tekshiring.');
      }
    } finally {
      setSubmitting(false);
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
      href: 'https://www.roblox.com/search/users?keyword=lenzy_dev',
      icon: Gamepad2,
    },
    {
      key: 'roblox-community',
      label: 'Roblox Community',
      value: 'LENZY BLOX STUDIO',
      href: 'https://www.roblox.com/share/g/792884757',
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
            Telegram username va Gmail manzilingizni qoldiring. Ma’lumotlaringiz yuborilishidan
            oldin AES-256-GCM algoritmi bilan shifrlanadi va xavfsiz saqlanadi.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left: Direct Channels Card */}
          <div className="lg:col-span-5 glass-panel rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
            <div>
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

            <div className="mt-6 pt-5 border-t border-white/[0.07] flex items-center gap-2.5 text-xs text-zinc-400">
              <Lock className="w-4 h-4 text-blue-400 shrink-0" />
              <span>End-to-end shifrlangan saqlash: AES-256-GCM &amp; SHA-256</span>
            </div>
          </div>

          {/* Right: 2-Field Contact Form + Submit Button */}
          <div className="lg:col-span-7 glass-panel rounded-2xl p-6 sm:p-8 flex flex-col justify-center">
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5" noValidate>
              <div>
                <label
                  htmlFor="contact-telegram"
                  className="block text-sm font-medium text-zinc-200 mb-2"
                >
                  Telegram username
                </label>
                <input
                  id="contact-telegram"
                  name="telegram"
                  type="text"
                  autoComplete="username"
                  required
                  value={telegram}
                  onChange={(e) => setTelegram(e.target.value)}
                  placeholder="@lenzy_dev"
                  className="glass-input w-full min-h-[48px] px-4 rounded-xl text-sm text-white placeholder:text-zinc-500"
                />
              </div>

              <div>
                <label
                  htmlFor="contact-gmail"
                  className="block text-sm font-medium text-zinc-200 mb-2"
                >
                  Gmail manzil
                </label>
                <input
                  id="contact-gmail"
                  name="gmail"
                  type="email"
                  autoComplete="email"
                  required
                  value={gmail}
                  onChange={(e) => setGmail(e.target.value)}
                  placeholder="lenzydev@gmail.com"
                  className="glass-input w-full min-h-[48px] px-4 rounded-xl text-sm text-white placeholder:text-zinc-500"
                />
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-200"
                >
                  {errorMsg}
                </div>
              )}

              {receipt && (
                <div
                  role="status"
                  className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 space-y-1.5"
                >
                  <div className="flex items-center gap-2 font-semibold text-emerald-300">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>Ma’lumotlar shifrlangan holda muvaffaqiyatli yuborildi!</span>
                  </div>
                  <p className="font-mono text-[11px] text-emerald-200/80">
                    ID: {receipt.id} · {receipt.algorithm} · SHA-256: {receipt.integrityPrefix}...
                  </p>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-sm font-semibold text-white transition-colors flex items-center justify-center gap-2 shadow-[0_8px_30px_-6px_rgba(37,99,235,0.65)]"
              >
                <Send className="w-4 h-4" />
                <span>{submitting ? 'Shifrlanmoqda va yuborilmoqda...' : 'Yuborish'}</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
