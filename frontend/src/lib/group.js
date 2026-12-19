import { CATEGORIES } from '../features/produk/lib/catalog.js';

export function groupByCategory(items, categoryOf = (item) => item.category) {
  const groups = new Map();
  for (const item of items) {
    const key = categoryOf(item) || 'Lain-lain';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  const order = (name) => {
    const i = CATEGORIES.indexOf(name);
    return i === -1 ? CATEGORIES.length : i;
  };
  return [...groups.entries()]
    .sort(([a], [b]) => order(a) - order(b))
    .map(([category, list]) => ({ category, items: list }));
}
