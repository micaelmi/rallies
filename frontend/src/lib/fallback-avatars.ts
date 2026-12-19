export const FALLBACK_AVATAR_PATHS = [
  "/avatars/a.webp",
  "/avatars/b.webp",
  "/avatars/c.webp",
  "/avatars/d.webp",
  "/avatars/e.webp",
  "/avatars/f.webp",
  "/avatars/g.webp",
  "/avatars/h.webp",
  "/avatars/i.webp",
  "/avatars/j.webp",
  "/avatars/k.webp",
  "/avatars/l.webp"
] as const;

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

/**
 * Returns a deterministic avatar path from `/public/avatars` based on the seed
 * (player name, username, or ID) so fallback avatars are stable across renders.
 */
export function getFallbackAvatarUrl(seed?: string | null): string {
  const key = (seed ?? "rallies-player").trim() || "rallies-player";
  const index = hashString(key) % FALLBACK_AVATAR_PATHS.length;
  return FALLBACK_AVATAR_PATHS[index]!;
}
