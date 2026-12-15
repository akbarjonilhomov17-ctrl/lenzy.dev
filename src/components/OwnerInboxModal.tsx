import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  updateDoc,
} from 'firebase/firestore';
import { CheckCircle2, Lock, LogIn, LogOut, ShieldCheck, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  auth,
  db,
  handleFirestoreError,
  onAuthStateChanged,
  OperationType,
  signInOwnerWithGoogle,
  signOutOwner,
  type User,
} from '../firebase';

interface EncryptedSubmissionDoc {
  id: string;
  ciphertext: string;
  iv: string;
  authTag: string;
  integrityHash: string;
  algorithm: string;
  keyVersion: string;
  status: 'unread' | 'reviewed';
  createdAt?: { seconds?: number };
}

interface DecryptedRow {
  id: string;
  telegram?: string;
  gmail?: string;
  sealedAt?: string;
  verifiedIntegrity: boolean;
  error?: string;
  status: 'unread' | 'reviewed';
}

interface OwnerInboxModalProps {
  open: boolean;
  onClose: () => void;
}

export function OwnerInboxModal({ open, onClose }: OwnerInboxModalProps) {
  const [user, setUser] = useState<User | null>(auth.currentUser);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [rows, setRows] = useState<DecryptedRow[]>([]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return unsub;
  }, []);

  const loadAndDecrypt = useCallback(async (activeUser: User) => {
    setLoading(true);
    setErrorMsg('');
    try {
      const q = query(
        collection(db, 'contact_submissions'),
        orderBy('createdAt', 'desc'),
        limit(25),
      );

      let snap;
      try {
        snap = await getDocs(q);
      } catch (fsErr) {
        handleFirestoreError(fsErr, OperationType.LIST, 'contact_submissions');
      }

      const encryptedList: EncryptedSubmissionDoc[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<EncryptedSubmissionDoc, 'id'>),
      }));

      if (encryptedList.length === 0) {
        setRows([]);
        return;
      }

      const idToken = await activeUser.getIdToken();
      const resp = await fetch('/api/contact/decrypt', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ items: encryptedList }),
      });

      const data = (await resp.json()) as {
        items?: Array<{
          id: string;
          telegram?: string;
          gmail?: string;
          sealedAt?: string;
          verifiedIntegrity: boolean;
          error?: string;
        }>;
        error?: string;
      };

      if (!resp.ok) {
        setErrorMsg(data.error || 'Ma’lumotlarni ochishga ruxsat berilmadi.');
        return;
      }

      const statusMap = new Map(encryptedList.map((e) => [e.id, e.status]));
      const merged: DecryptedRow[] = (data.items ?? []).map((item) => ({
        ...item,
        status: statusMap.get(item.id) ?? 'unread',
      }));
      setRows(merged);
    } catch (err) {
      setErrorMsg(
        err instanceof Error && err.message.includes('Missing or insufficient permissions')
          ? 'Sizda ushbu omborni ko‘rish huquqi yo‘q (faqat portfolio egasi).'
          : 'Ma’lumotlarni yuklashda xatolik yuz berdi.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open && user) {
      void loadAndDecrypt(user);
    }
  }, [open, user, loadAndDecrypt]);

  const handleSignIn = async () => {
    setErrorMsg('');
    try {
      await signInOwnerWithGoogle();
    } catch {
      setErrorMsg('Google orqali kirish bekor qilindi yoki xatolik yuz berdi.');
    }
  };

  const handleMarkReviewed = async (id: string) => {
    try {
      await updateDoc(doc(db, 'contact_submissions', id), { status: 'reviewed' });
      setRows((prev) => prev.map((r) => (r.id === id ? { ...r, status: 'reviewed' } : r)));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `contact_submissions/${id}`);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'contact_submissions', id));
      setRows((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `contact_submissions/${id}`);
    }
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="owner-inbox-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="glass-panel rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col p-6 sm:p-8 relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Oynani yopish"
          className="absolute top-5 right-5 w-10 h-10 rounded-xl border border-white/10 bg-white/[0.04] text-zinc-300 hover:text-white flex items-center justify-center transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2.5 mb-2">
          <Lock className="w-4 h-4 text-blue-400" />
          <h3 id="owner-inbox-title" className="text-xl font-display font-bold text-white">
            Shifrlangan Xabarlar Ombori
          </h3>
        </div>
        <p className="text-xs text-zinc-400 mb-6">
          Faqat portfolio egasi Google hisobi orqali kirib, shifrlangan murojaatlarni ochishi
          mumkin.
        </p>

        {!user ? (
          <div className="rounded-xl bg-[#06070B] border border-white/[0.08] p-6 text-center space-y-4">
            <p className="text-sm text-zinc-300">
              Xabarlarni deshifrlash va ko‘rish uchun egasi sifatida tizimga kiring.
            </p>
            <button
              type="button"
              onClick={() => void handleSignIn()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-sm font-semibold text-white transition-colors"
            >
              <LogIn className="w-4 h-4" />
              <span>Google bilan kirish</span>
            </button>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto space-y-4 pr-1">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.08]">
              <span className="text-xs font-mono text-zinc-300 truncate">{user.email}</span>
              <button
                type="button"
                onClick={() => void signOutOwner()}
                className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Chiqish</span>
              </button>
            </div>

            {errorMsg && (
              <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-200">
                {errorMsg}
              </div>
            )}

            {loading ? (
              <p className="text-sm text-zinc-400 py-8 text-center">
                Shifrlangan xabarlar ochilmoqda...
              </p>
            ) : rows.length === 0 ? (
              <p className="text-sm text-zinc-400 py-8 text-center">
                Hozircha yangi xabarlar mavjud emas.
              </p>
            ) : (
              <div className="space-y-3">
                {rows.map((row) => (
                  <div
                    key={row.id}
                    className="rounded-xl bg-[#06070B]/90 border border-white/[0.08] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="min-w-0 space-y-1">
                      {row.error ? (
                        <p className="text-xs text-amber-300">{row.error}</p>
                      ) : (
                        <>
                          <div className="flex items-center gap-2 text-sm font-medium text-white">
                            <span>{row.telegram}</span>
                            <span aria-hidden="true" className="text-zinc-600">
                              ·
                            </span>
                            <span className="text-zinc-300 truncate">{row.gmail}</span>
                          </div>
                          <div className="flex items-center gap-2 text-[11px] font-mono text-zinc-500">
                            {row.verifiedIntegrity && (
                              <span className="inline-flex items-center gap-1 text-emerald-400">
                                <ShieldCheck className="w-3 h-3" />
                                SHA-256 Tasdiqlangan
                              </span>
                            )}
                            <span aria-hidden="true">·</span>
                            <span>{row.status === 'reviewed' ? 'Ko‘rib chiqilgan' : 'Yangi'}</span>
                          </div>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {row.status === 'unread' && !row.error && (
                        <button
                          type="button"
                          onClick={() => void handleMarkReviewed(row.id)}
                          aria-label="Ko‘rib chiqilgan deb belgilash"
                          className="p-2 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 hover:text-emerald-400 transition-colors"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleDelete(row.id)}
                        aria-label="Xabarni o‘chirish"
                        className="p-2 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-red-500/20 text-zinc-300 hover:text-red-300 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
