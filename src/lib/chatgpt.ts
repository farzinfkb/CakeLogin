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

/** A JSON string literal's body: any run of non-quote chars or escapes. */
const JSON_STR = '((?:[^"\\\\]|\\\\.)*)';

/** Match `"key": "<string>"` (optionally inside `"parent": { … }`) in loose text. */
function matchString(raw: string, key: string, parent?: string): string {
  const field = `"${key}"\\s*:\\s*"${JSON_STR}"`;
  const re = parent ? new RegExp(`"${parent}"\\s*:\\s*\\{[^}]*?${field}`) : new RegExp(field);
  const m = raw.match(re)?.[1];
  if (m === undefined) return '';
  try {
    return JSON.parse(`"${m}"`) as string;
  } catch {
    return m;
  }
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
      sessionToken = matchString(raw, 'sessionToken');
      accountId = matchString(raw, 'id', 'account');
      userId = matchString(raw, 'id', 'user');
      // Scoped to the `user` object — a bare `"name"` could be any field.
      userName = matchString(raw, 'name', 'user');
    }
  }

  if (!sessionToken || !accountId || !userId) return null;
  return { sessionToken, accountId, userId, userName };
}

/**
 * The minimal session object that import needs, in the same shape as
 * `/api/auth/session`. Export writes only this — never the full response, which
 * also carries the bearer `accessToken`, the email address and other profile
 * data that the import doesn't use.
 */
export function minimalChatgptSession(s: ChatgptSession): {
  sessionToken: string;
  account: { id: string };
  user: { id: string; name?: string };
} {
  return {
    sessionToken: s.sessionToken,
    account: { id: s.accountId },
    user: s.userName ? { id: s.userId, name: s.userName } : { id: s.userId },
  };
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
