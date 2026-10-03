export interface ChatgptSession {
  sessionToken: string;
  accountId: string;
  userId: string;
  userName: string;
}

/** Chrome rejects cookie values larger than ~4KB, so big tokens are chunked. */
export const CHUNK_SIZE = 3900;

/**
 * ChatGPT cookie names. These are implementation details of chatgpt.com and
 * may change on OpenAI's side; keep them here, documented, so breakage is
 * easy to locate and patch.
 */
export const CHATGPT_COOKIES = {
  /** NextAuth session JWT (chunked with a `.N` suffix when > CHUNK_SIZE). */
  sessionToken: '__Secure-next-auth.session-token',
  /** Selected workspace/account id. */
  account: '_account',
  /** Per-user id. */
  puid: '_puid',
  /** Display name hint. */
  guestName: 'oai-gn',
} as const;

/** How long applied ChatGPT cookies should live (computed dynamically). */
export const COOKIE_TTL_DAYS = 180;

/** A fresh far-future expiration (epoch seconds), COOKIE_TTL_DAYS from now. */
export function freshExpiration(now: number = Date.now()): number {
  return Math.floor(now / 1000) + COOKIE_TTL_DAYS * 24 * 60 * 60;
}

/**
 * Parse a ChatGPT session payload. Accepts the parsed session object (from the
 * versioned envelope), the full JSON string from `/api/auth/session`, or loose
 * text (regex fallback). Returns null when the required fields are missing.
 */
export function parseChatgptSession(raw: unknown): ChatgptSession | null {
  let sessionToken = '';
  let accountId = '';
  let userId = '';
  let userName = '';

  const fromObject = (data: {
    sessionToken?: unknown;
    account?: { id?: unknown };
    user?: { id?: unknown; name?: unknown };
  }) => {
    sessionToken = typeof data.sessionToken === 'string' ? data.sessionToken : '';
    accountId = typeof data.account?.id === 'string' ? data.account.id : '';
    userId = typeof data.user?.id === 'string' ? data.user.id : '';
    userName = typeof data.user?.name === 'string' ? data.user.name : '';
  };

  if (typeof raw === 'object' && raw !== null) {
    fromObject(raw);
  } else if (typeof raw === 'string') {
    try {
      fromObject(JSON.parse(raw));
    } catch {
      sessionToken = raw.match(/"sessionToken"\s*:\s*"([^"]+)"/)?.[1] ?? '';
      accountId = raw.match(/"account"\s*:\s*\{[^}]*"id"\s*:\s*"([^"]+)"/)?.[1] ?? '';
      userId = raw.match(/"user"\s*:\s*\{[^}]*"id"\s*:\s*"([^"]+)"/)?.[1] ?? '';
      userName = raw.match(/"name"\s*:\s*"([^"]+)"/)?.[1] ?? '';
    }
  }

  if (!sessionToken || !accountId || !userId) return null;
  return { sessionToken, accountId, userId, userName };
}

/** Split a string into fixed-size chunks. */
export function chunkString(str: string, size: number = CHUNK_SIZE): string[] {
  if (size <= 0) return [str];
  const chunks: string[] = [];
  for (let i = 0; i < str.length; i += size) {
    chunks.push(str.substring(i, i + size));
  }
  return chunks;
}
