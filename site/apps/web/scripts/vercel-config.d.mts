// Types for vercel-config.mjs (imported by the verify tests).
export interface VercelRoute {
  src?: string;
  dest?: string;
  status?: number;
  headers?: Record<string, string>;
  continue?: boolean;
  handle?: string;
}
export interface VercelPage {
  file: string;
  hashes: string[];
  csp: string;
}
export const VERCEL_LIMITS: { routes: number; headerValueBytes: number; responseHeaderBytes: number };
export const API_FUNCTION: string;
export function vercelPaths(file: string, allFiles?: string[]): { match: string[]; pretty: [string, string][]; redirect: [string, string] | null };
export function vercelConfig(options: {
  pages: VercelPage[];
  shared: Record<string, string>;
  immutable: string;
  noCache: string;
  unionCsp: string;
  limits?: typeof VERCEL_LIMITS;
}): { config: { version: 3; routes: VercelRoute[] }; mode: "per-page" | "union"; routeCount: number };
