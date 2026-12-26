import { compareLines } from "./network.ts";
import type { Line, Network, StopGroup } from "./network.ts";

/** Lets people type "Kombetar" or "cerdhe" without Albanian diacritics. */
export const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

function score(haystack: string, needle: string) {
  if (haystack === needle) return 0;
  if (haystack.startsWith(needle)) return 1;
  if (haystack.includes(` ${needle}`)) return 2;
  if (needle.length > 2 && haystack.includes(needle)) return 3;
  const words = haystack.split(" ");
  return needle.split(" ").every((n) => words.some((w) => w.startsWith(n))) ? 4 : -1;
}

export function searchStops(net: Network, query: string, limit = 30): StopGroup[] {
  const q = fold(query);
  if (!q) return [];
  return net.groups
    .map((g) => ({ g, s: score(fold(g.name), q) }))
    .filter((x) => x.s >= 0)
    .sort((a, b) => a.s - b.s || b.g.lines.length - a.g.lines.length || a.g.name.localeCompare(b.g.name))
    .slice(0, limit)
    .map((x) => x.g);
}

export function searchLines(net: Network, query: string): Line[] {
  const q = fold(query);
  const all = [...net.lines].sort(compareLines);
  if (!q) return all;
  return all
    .map((l) => ({ l, s: pick(score(fold(l.short), q), score(fold(l.long), q)) }))
    .filter((x) => x.s >= 0)
    .sort((a, b) => a.s - b.s || compareLines(a.l, b.l))
    .map((x) => x.l);
}

const pick = (a: number, b: number) => (a < 0 ? b : b < 0 ? a : Math.min(a, b));
