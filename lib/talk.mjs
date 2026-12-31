// Questions and answers beside one thing: a report, a move of goods, or one place's copy of a shared page.
import { inside } from './rules.mjs';

export const MOST_IN_TEN_MINUTES = 10;
// 'report:<request>:<place>', 'move:<move>' or 'share:<page>:<place>'. Anything else is nothing.
export function topicOf(raw) {
  const found = /^(?:(report|share):([1-9]\d{0,8}):([1-9]\d{0,8})|(move):([1-9]\d{0,8}))$/.exec(String(raw));
  return found && (found[4] ? { kind: 'move', id: Number(found[5]) } : { kind: found[1], id: Number(found[2]), org: Number(found[3]) });
}
// The places above the ones given, and those places themselves, from the smallest up.
export function upFrom(orgs, ids) {
  const out = new Map();
  for (const id of ids) for (let at = orgs.get(id); at; at = orgs.get(at.parent_id)) out.set(at.id, at.name);
  return [...out.values()];
}
// A person is shown by name up and down their own line. Sideways, only their place is shown.
export const near = (orgs, a, b) => inside(orgs, a, b) || inside(orgs, b, a);
