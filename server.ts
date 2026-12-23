import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OWNER_EMAILS = new Set([
  'akbarjonilhomov17@gmail.com',
  'lenzydev@gmail.com',
]);

// Read public Firebase client config to verify ID tokens via Identity Toolkit
interface FirebaseAppletConfig {
  apiKey?: string;
  projectId?: string;
}

function loadFirebaseConfig(): FirebaseAppletConfig {
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      return JSON.parse(fs.readFileSync(configPath, 'utf8')) as FirebaseAppletConfig;
    }
  } catch {
    // Fallback handled gracefully below
  }
  return {};
}

const firebaseConfig = loadFirebaseConfig();

// AES-256-GCM key derivation: uses process.env.CONTACT_ENCRYPTION_SECRET when configured,
// with a runtime-random 256-bit in-memory fallback (never hardcoded).
const EPHEMERAL_FALLBACK_KEY = crypto.randomBytes(32);

function getEncryptionKey(): { key: Buffer; persistent: boolean } {
  const configuredSecret = process.env.CONTACT_ENCRYPTION_SECRET?.trim();
  if (configuredSecret && configuredSecret.length >= 16) {
    return {
      key: crypto.scryptSync(configuredSecret, 'lenzy-dev-aes256-gcm-v1', 32),
      persistent: true,
    };
  }
  return {
    key: EPHEMERAL_FALLBACK_KEY,
    persistent: false,
  };
}

// Simple sliding-window in-memory rate limiter per IP
const rateLimitBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const bucket = rateLimitBuckets.get(ip);
  if (!bucket || now > bucket.resetAt) {
    rateLimitBuckets.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= maxRequests) {
    return false;
  }
  bucket.count += 1;
  return true;
}

function normalizeTelegram(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed.length < 3 || trimmed.length > 40) return null;
  const withoutAt = trimmed.startsWith('@') ? trimmed.slice(1) : trimmed;
  if (!/^[a-zA-Z0-9_]{3,32}$/.test(withoutAt)) {
    return null;
  }
  return `@${withoutAt}`;
}

function normalizeEmail(raw: string): string | null {
  const trimmed = raw.trim().toLowerCase();
  if (trimmed.length < 6 || trimmed.length > 120) return null;
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(trimmed)) {
    return null;
  }
  return trimmed;
}

interface EncryptedEnvelope {
  ciphertext: string;
  iv: string;
  authTag: string;
  integrityHash: string;
  algorithm: 'AES-256-GCM';
  keyVersion: string;
}

function sealContactPayload(telegram: string, gmail: string): EncryptedEnvelope {
  const { key } = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plaintext = JSON.stringify({
    telegram,
    gmail,
    sealedAt: new Date().toISOString(),
  });

  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  const ciphertextB64 = encrypted.toString('base64');
  const ivB64 = iv.toString('base64');
  const authTagB64 = authTag.toString('base64');

  const integrityHash = crypto
    .createHash('sha256')
    .update(`${ivB64}.${ciphertextB64}.${authTagB64}`)
    .digest('hex');

  return {
    ciphertext: ciphertextB64,
    iv: ivB64,
    authTag: authTagB64,
    integrityHash,
    algorithm: 'AES-256-GCM',
    keyVersion: 'v1',
  };
}

function openContactPayload(envelope: {
  ciphertext: string;
  iv: string;
  authTag: string;
  integrityHash: string;
}): { telegram: string; gmail: string; sealedAt: string; verifiedIntegrity: boolean } {
  const { key } = getEncryptionKey();
  const expectedHash = crypto
    .createHash('sha256')
    .update(`${envelope.iv}.${envelope.ciphertext}.${envelope.authTag}`)
    .digest('hex');

  const verifiedIntegrity = crypto.timingSafeEqual(
    Buffer.from(expectedHash, 'hex'),
    Buffer.from(envelope.integrityHash, 'hex'),
  );

  if (!verifiedIntegrity) {
    throw new Error('Integrity verification failed');
  }

  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    key,
    Buffer.from(envelope.iv, 'base64'),
  );
  decipher.setAuthTag(Buffer.from(envelope.authTag, 'base64'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(envelope.ciphertext, 'base64')),
    decipher.final(),
  ]).toString('utf8');

  const parsed = JSON.parse(decrypted) as {
    telegram?: string;
    gmail?: string;
    sealedAt?: string;
  };

  return {
    telegram: String(parsed.telegram ?? ''),
    gmail: String(parsed.gmail ?? ''),
    sealedAt: String(parsed.sealedAt ?? ''),
    verifiedIntegrity,
  };
}

async function verifyOwnerFirebaseToken(idToken: string): Promise<{ email: string } | null> {
  if (!firebaseConfig.apiKey || !idToken || idToken.length > 4096) {
    return null;
  }
  const resp = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    },
  );
  if (!resp.ok) {
    return null;
  }
  const data = (await resp.json()) as {
    users?: Array<{ email?: string; emailVerified?: boolean }>;
  };
  const user = data.users?.[0];
  if (!user || !user.emailVerified || !user.email) {
    return null;
  }
  const normalizedEmail = user.email.toLowerCase();
  if (!OWNER_EMAILS.has(normalizedEmail)) {
    return null;
  }
  return { email: normalizedEmail };
}

const ROBLOX_FETCH_HEADERS = {
  Accept: 'application/json',
  'User-Agent': 'lenzy-dev-portfolio/1.0',
};

function toRobloxSlug(name: string): string {
  return (
    name
      .trim()
      .replace(/[^a-zA-Z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || 'Experience'
  );
}

// Cached Roblox profile lookup for lenzy_dev
interface RobloxGameItem {
  id: number;
  name: string;
  description: string;
  placeVisits: number;
  rootPlaceId: number | null;
  url: string;
  iconUrl: string | null;
}

async function fetchRobloxGameIcons(universeIds: number[]): Promise<Map<number, string>> {
  const map = new Map<number, string>();
  if (universeIds.length === 0) return map;
  try {
    const res = await fetch(
      `https://thumbnails.roblox.com/v1/games/icons?universeIds=${universeIds.join(',')}&returnPolicy=PlaceHolder&size=512x512&format=Png&isCircular=false`,
      { headers: ROBLOX_FETCH_HEADERS, signal: AbortSignal.timeout(7000) },
    );
    if (!res.ok) return map;
    const json = (await res.json()) as {
      data?: Array<{ targetId?: number; state?: string; imageUrl?: string }>;
    };
    for (const item of json.data ?? []) {
      if (item.targetId && item.state === 'Completed' && item.imageUrl) {
        map.set(item.targetId, item.imageUrl);
      }
    }
  } catch {
    // Non-fatal; frontend falls back cleanly
  }
  return map;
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
}

let robloxCache: { data: RobloxProfileData; expiresAt: number; fetchedAtMs: number } | null =
  null;
let lastGoodRobloxProfile: RobloxProfileData | null = null;

async function fetchLiveRobloxProfile(
  username: string,
  forceRefresh = false,
): Promise<RobloxProfileData> {
  const now = Date.now();
  if (robloxCache && ((!forceRefresh && now < robloxCache.expiresAt) || now - robloxCache.fetchedAtMs < 10_000)) {
    return robloxCache.data;
  }

  const fallback: RobloxProfileData = lastGoodRobloxProfile ?? {
    available: false,
    username,
    displayName: username,
    userId: 11153983871,
    description: '',
    created: null,
    hasVerifiedBadge: false,
    isBanned: false,
    avatarUrl: null,
    followersCount: null,
    friendsCount: null,
    games: [],
    profileUrl: 'https://www.roblox.com/users/11153983871/profile',
    fetchedAt: new Date().toISOString(),
  };

  try {
    const lookupRes = await fetch('https://users.roblox.com/v1/usernames/users', {
      method: 'POST',
      headers: { ...ROBLOX_FETCH_HEADERS, 'Content-Type': 'application/json' },
      body: JSON.stringify({ usernames: [username], excludeBannedUsers: false }),
      signal: AbortSignal.timeout(7000),
    });

    if (!lookupRes.ok) {
      return fallback;
    }

    const lookupData = (await lookupRes.json()) as {
      data?: Array<{ id: number; name: string; displayName: string; hasVerifiedBadge?: boolean }>;
    };
    const match = lookupData.data?.[0];
    if (!match?.id) {
      return fallback;
    }

    const userId = match.id;
    const [detailRes, thumbRes, followersRes, friendsRes, gamesRes] = await Promise.allSettled([
      fetch(`https://users.roblox.com/v1/users/${userId}`, {
        headers: ROBLOX_FETCH_HEADERS,
        signal: AbortSignal.timeout(7000),
      }),
      fetch(
        `https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${userId}&size=420x420&format=Png&isCircular=false`,
        { headers: ROBLOX_FETCH_HEADERS, signal: AbortSignal.timeout(7000) },
      ),
      fetch(`https://friends.roblox.com/v1/users/${userId}/followers/count`, {
        headers: ROBLOX_FETCH_HEADERS,
        signal: AbortSignal.timeout(7000),
      }),
      fetch(`https://friends.roblox.com/v1/users/${userId}/friends/count`, {
        headers: ROBLOX_FETCH_HEADERS,
        signal: AbortSignal.timeout(7000),
      }),
      fetch(
        `https://games.roblox.com/v2/users/${userId}/games?accessFilter=2&limit=10&sortOrder=Desc`,
        { headers: ROBLOX_FETCH_HEADERS, signal: AbortSignal.timeout(7000) },
      ),
    ]);

    let description = lastGoodRobloxProfile?.description ?? '';
    let created: string | null = lastGoodRobloxProfile?.created ?? null;
    let isBanned = false;
    let displayName = match.displayName || match.name;
    let hasVerifiedBadge = Boolean(match.hasVerifiedBadge);

    if (detailRes.status === 'fulfilled' && detailRes.value.ok) {
      const detail = (await detailRes.value.json()) as {
        description?: string;
        created?: string;
        isBanned?: boolean;
        displayName?: string;
        hasVerifiedBadge?: boolean;
      };
      description = detail.description ?? '';
      created = detail.created ?? null;
      isBanned = Boolean(detail.isBanned);
      if (detail.displayName) displayName = detail.displayName;
      if (typeof detail.hasVerifiedBadge === 'boolean') {
        hasVerifiedBadge = detail.hasVerifiedBadge;
      }
    }

    let avatarUrl: string | null = lastGoodRobloxProfile?.avatarUrl ?? null;
    if (thumbRes.status === 'fulfilled' && thumbRes.value.ok) {
      const thumbJson = (await thumbRes.value.json()) as {
        data?: Array<{ state?: string; imageUrl?: string }>;
      };
      const thumbEntry = thumbJson.data?.[0];
      if (thumbEntry?.state === 'Completed' && thumbEntry.imageUrl) {
        avatarUrl = thumbEntry.imageUrl;
      }
    }

    let followersCount: number | null =
      lastGoodRobloxProfile?.userId === userId ? lastGoodRobloxProfile.followersCount : null;
    if (followersRes.status === 'fulfilled' && followersRes.value.ok) {
      const fJson = (await followersRes.value.json()) as { count?: number };
      if (typeof fJson.count === 'number') followersCount = fJson.count;
    }

    let friendsCount: number | null =
      lastGoodRobloxProfile?.userId === userId ? lastGoodRobloxProfile.friendsCount : null;
    if (friendsRes.status === 'fulfilled' && friendsRes.value.ok) {
      const frJson = (await friendsRes.value.json()) as { count?: number };
      if (typeof frJson.count === 'number') friendsCount = frJson.count;
    }

    let games: RobloxGameItem[] =
      lastGoodRobloxProfile?.userId === userId ? lastGoodRobloxProfile.games : [];
    if (gamesRes.status === 'fulfilled' && gamesRes.value.ok) {
      const gJson = (await gamesRes.value.json()) as {
        data?: Array<{
          id: number;
          name?: string;
          description?: string | null;
          placeVisits?: number;
          rootPlace?: { id?: number };
        }>;
      };
      if (Array.isArray(gJson.data)) {
        const iconMap = await fetchRobloxGameIcons(gJson.data.map((g) => g.id));
        games = gJson.data.map((g) => {
          const name = g.name ?? 'Roblox Experience';
          const rootPlaceId = g.rootPlace?.id ?? null;
          const placeTarget = rootPlaceId ?? g.id;
          return {
            id: g.id,
            name,
            description: (g.description ?? '').trim(),
            placeVisits: typeof g.placeVisits === 'number' ? g.placeVisits : 0,
            rootPlaceId,
            url: `https://www.roblox.com/games/${placeTarget}/${encodeURIComponent(toRobloxSlug(name))}`,
            iconUrl: iconMap.get(g.id) ?? null,
          };
        });
      }
    }

    const result: RobloxProfileData = {
      available: true,
      username: match.name || username,
      displayName,
      userId,
      description,
      created,
      hasVerifiedBadge,
      isBanned,
      avatarUrl,
      followersCount,
      friendsCount,
      games,
      profileUrl: `https://www.roblox.com/users/${userId}/profile`,
      fetchedAt: new Date().toISOString(),
    };

    lastGoodRobloxProfile = result;
    robloxCache = { data: result, expiresAt: now + 5 * 60 * 1000, fetchedAtMs: now };
    return result;
  } catch {
    return fallback;
  }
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

let communityCache: { data: RobloxCommunityData; expiresAt: number; fetchedAtMs: number } | null =
  null;
let lastGoodCommunity: RobloxCommunityData | null = null;

async function fetchLiveRobloxCommunity(
  groupId: number,
  forceRefresh = false,
): Promise<RobloxCommunityData> {
  const now = Date.now();
  if (
    communityCache &&
    ((!forceRefresh && now < communityCache.expiresAt) || now - communityCache.fetchedAtMs < 10_000)
  ) {
    return communityCache.data;
  }

  const fallback: RobloxCommunityData = lastGoodCommunity ?? {
    available: false,
    id: groupId,
    name: 'LENZY BLOX STUDIO',
    description: '',
    memberCount: null,
    publicEntryAllowed: true,
    hasVerifiedBadge: false,
    iconUrl: null,
    owner: null,
    games: [],
    shareUrl: `https://www.roblox.com/communities/${groupId}/LENZY-BLOX-STUDIO`,
    communityUrl: `https://www.roblox.com/communities/${groupId}/LENZY-BLOX-STUDIO`,
  };

  try {
    const [groupRes, iconRes, gamesRes] = await Promise.allSettled([
      fetch(`https://groups.roblox.com/v1/groups/${groupId}`, {
        headers: ROBLOX_FETCH_HEADERS,
        signal: AbortSignal.timeout(7000),
      }),
      fetch(
        `https://thumbnails.roblox.com/v1/groups/icons?groupIds=${groupId}&size=420x420&format=Png&isCircular=false`,
        { headers: ROBLOX_FETCH_HEADERS, signal: AbortSignal.timeout(7000) },
      ),
      fetch(
        `https://games.roblox.com/v2/groups/${groupId}/games?accessFilter=2&limit=10&sortOrder=Desc`,
        { headers: ROBLOX_FETCH_HEADERS, signal: AbortSignal.timeout(7000) },
      ),
    ]);

    if (groupRes.status !== 'fulfilled' || !groupRes.value.ok) {
      return fallback;
    }

    const groupData = (await groupRes.value.json()) as {
      id?: number;
      name?: string;
      description?: string;
      memberCount?: number;
      publicEntryAllowed?: boolean;
      hasVerifiedBadge?: boolean;
      owner?: { userId: number; username: string; displayName: string } | null;
    };

    let iconUrl: string | null = lastGoodCommunity?.iconUrl ?? null;
    if (iconRes.status === 'fulfilled' && iconRes.value.ok) {
      const iconJson = (await iconRes.value.json()) as {
        data?: Array<{ state?: string; imageUrl?: string }>;
      };
      const entry = iconJson.data?.[0];
      if (entry?.state === 'Completed' && entry.imageUrl) {
        iconUrl = entry.imageUrl;
      }
    }

    let games: RobloxGameItem[] = lastGoodCommunity?.games ?? [];
    if (gamesRes.status === 'fulfilled' && gamesRes.value.ok) {
      const gamesJson = (await gamesRes.value.json()) as {
        data?: Array<{
          id: number;
          name?: string;
          description?: string | null;
          placeVisits?: number;
          rootPlace?: { id?: number };
        }>;
      };
      if (Array.isArray(gamesJson.data)) {
        const iconMap = await fetchRobloxGameIcons(gamesJson.data.map((g) => g.id));
        games = gamesJson.data.map((g) => {
          const name = g.name ?? 'Roblox Experience';
          const rootPlaceId = g.rootPlace?.id ?? null;
          const placeTarget = rootPlaceId ?? g.id;
          return {
            id: g.id,
            name,
            description: (g.description ?? '').trim(),
            placeVisits: typeof g.placeVisits === 'number' ? g.placeVisits : 0,
            rootPlaceId,
            url: `https://www.roblox.com/games/${placeTarget}/${encodeURIComponent(toRobloxSlug(name))}`,
            iconUrl: iconMap.get(g.id) ?? null,
          };
        });
      }
    }

    const resolvedId = groupData.id ?? groupId;
    const resolvedName = groupData.name ?? 'LENZY BLOX STUDIO';
    const canonicalCommunityUrl = `https://www.roblox.com/communities/${resolvedId}/${encodeURIComponent(toRobloxSlug(resolvedName))}`;

    const result: RobloxCommunityData = {
      available: true,
      id: resolvedId,
      name: resolvedName,
      description: groupData.description ?? '',
      memberCount: typeof groupData.memberCount === 'number' ? groupData.memberCount : null,
      publicEntryAllowed: Boolean(groupData.publicEntryAllowed),
      hasVerifiedBadge: Boolean(groupData.hasVerifiedBadge),
      iconUrl,
      owner: groupData.owner ?? null,
      games,
      shareUrl: canonicalCommunityUrl,
      communityUrl: canonicalCommunityUrl,
    };

    lastGoodCommunity = result;
    communityCache = { data: result, expiresAt: now + 5 * 60 * 1000, fetchedAtMs: now };
    return result;
  } catch {
    return fallback;
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  // Basic security headers for API responses
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    const { persistent } = getEncryptionKey();
    res.json({ ok: true, encryptionMode: 'AES-256-GCM', persistentKeyConfigured: persistent });
  });

  app.get('/api/roblox/profile', async (req: Request, res: Response) => {
    const forceRefresh = req.query.refresh === '1';
    const [profile, community] = await Promise.all([
      fetchLiveRobloxProfile('lenzy_dev', forceRefresh),
      fetchLiveRobloxCommunity(792884757, forceRefresh),
    ]);
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ...profile, community });
  });

  app.post('/api/contact/encrypt', (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(clientIp, 15, 60_000)) {
      res.status(429).json({ error: 'Juda ko‘p urinish. Iltimos, biroz kuting.' });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    if (!body || typeof body.telegram !== 'string' || typeof body.gmail !== 'string') {
      res.status(400).json({ error: 'Telegram va Gmail maydonlari to‘g‘ri matn bo‘lishi kerak.' });
      return;
    }

    const telegram = normalizeTelegram(body.telegram);
    if (!telegram) {
      res.status(400).json({
        error: 'Telegram username noto‘g‘ri (masalan: @username, kamida 3 ta belgi).',
      });
      return;
    }

    const gmail = normalizeEmail(body.gmail);
    if (!gmail) {
      res.status(400).json({
        error: 'Email manzil noto‘g‘ri (masalan: name@gmail.com).',
      });
      return;
    }

    const envelope = sealContactPayload(telegram, gmail);
    res.json(envelope);
  });

  app.post('/api/contact/decrypt', async (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Avtorizatsiya talab qilinadi.' });
      return;
    }

    const token = authHeader.slice('Bearer '.length).trim();
    const owner = await verifyOwnerFirebaseToken(token);
    if (!owner) {
      res.status(403).json({ error: 'Faqat portfolio egasi ma’lumotlarni ochishi mumkin.' });
      return;
    }

    const body = req.body as { items?: unknown } | undefined;
    if (!body || !Array.isArray(body.items) || body.items.length > 50) {
      res.status(400).json({ error: 'Noto‘g‘ri so‘rov formati.' });
      return;
    }

    const decryptedItems: Array<{
      id: string;
      telegram?: string;
      gmail?: string;
      sealedAt?: string;
      verifiedIntegrity: boolean;
      error?: string;
    }> = [];

    for (const rawItem of body.items) {
      if (!rawItem || typeof rawItem !== 'object') continue;
      const item = rawItem as Record<string, unknown>;
      const id = typeof item.id === 'string' ? item.id : '';
      const ciphertext = typeof item.ciphertext === 'string' ? item.ciphertext : '';
      const iv = typeof item.iv === 'string' ? item.iv : '';
      const authTag = typeof item.authTag === 'string' ? item.authTag : '';
      const integrityHash = typeof item.integrityHash === 'string' ? item.integrityHash : '';

      if (!id || !ciphertext || !iv || !authTag || !integrityHash) continue;

      try {
        const opened = openContactPayload({ ciphertext, iv, authTag, integrityHash });
        decryptedItems.push({ id, ...opened });
      } catch {
        decryptedItems.push({
          id,
          verifiedIntegrity: false,
          error: 'Kalit mos kelmadi yoki ma’lumot o‘zgartirilgan.',
        });
      }
    }

    res.json({ items: decryptedItems, ownerEmail: owner.email });
  });

  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint topilmadi.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`lenzy_dev server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup failed:', err);
  process.exit(1);
});
