import type { Sound } from "../lib/catalog";
function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}
export function searchFor(query: string) {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  const matches = (text: string) => {
    if (!terms.length) return true;
    const normalized = normalize(text);
    return terms.every((term) => normalized.includes(term));
  };
  return {
    matches,
    sound: (s: Sound) => matches([s.name, s.tags, s.category].join(" ")),
  };
}
