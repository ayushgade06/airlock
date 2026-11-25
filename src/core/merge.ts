import type { Entity } from './types';

const RANK: Record<Entity['source'], number> = { manual: 3, pattern: 2, nano: 1 };

/** Union of detections without overlaps: longer span wins; ties prefer manual > pattern > nano. */
export function mergeEntities(...lists: Entity[][]): Entity[] {
  const all = lists.flat().filter((e) => e.end > e.start);
  all.sort((a, b) => b.end - b.start - (a.end - a.start) || RANK[b.source] - RANK[a.source] || a.start - b.start);
  const kept: Entity[] = [];
  for (const e of all) {
    if (!kept.some((k) => e.start < k.end && k.start < e.end)) kept.push(e);
  }
  return kept.sort((a, b) => a.start - b.start);
}
