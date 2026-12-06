// Types for the parts of csp.mjs the verify tests import.
export function apiTarget(env?: Record<string, string | undefined>): { mode: "none" | "same-origin" | "cross-origin"; origin: string | null };
export function policyFor(hashes: string[], api: string | null): string;
export const SHARED: Record<string, string>;
export const IMMUTABLE: string;
export const NO_CACHE: string;
