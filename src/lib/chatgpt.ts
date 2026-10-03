export interface ChatgptSession {
  sessionToken: string;
  accountId: string;
  userId: string;
  userName: string;
}

/** Chrome rejects cookie values larger than ~4KB, so big tokens are chunked. */
export const CHUNK_SIZE = 3900;

/**
 * Parse a ChatGPT session payload. Accepts either the full JSON from
 * `/api/auth/session` or loose text, falling back to regex extraction.
 * Returns null when the required fields are missing.
 */
export function parseChatgptSession(raw: string): ChatgptSession | null {
  let sessionToken = '';
  let accountId = '';
  let userId = '';
  let userName = '';

  try {
    const data = JSON.parse(raw);
    sessionToken = data.sessionToken ?? '';
    accountId = data.account?.id ?? '';
    userId = data.user?.id ?? '';
    userName = data.user?.name ?? '';
  } catch {
    sessionToken = raw.match(/"sessionToken"\s*:\s*"([^"]+)"/)?.[1] ?? '';
    accountId = raw.match(/"account"\s*:\s*\{[^}]*"id"\s*:\s*"([^"]+)"/)?.[1] ?? '';
    userId = raw.match(/"user"\s*:\s*\{[^}]*"id"\s*:\s*"([^"]+)"/)?.[1] ?? '';
    userName = raw.match(/"name"\s*:\s*"([^"]+)"/)?.[1] ?? '';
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
