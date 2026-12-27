/**
 * Resolves a public or copied-asset path relative to Vite's configured base URL.
 * Works both at "/" (AI Studio / custom domain) and at "/Black-Hole-Incremental/" (GitHub Pages).
 */
export function assetUrl(path: string): string {
  const clean = path.replace(/^\/+/, '');
  return `${import.meta.env.BASE_URL}${clean}`;
}
