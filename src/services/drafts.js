/** Half-typed answers, kept so a reload or a phone call does not lose them. Each person has their own. */
import { account } from './account.js';
import { readLocal, removeLocal, writeLocal } from './storage.js';

const KEY = `drafts:${account?.getUserId() ?? 'local'}`;
/** `drafts` is where everybody's were kept before. */
const drafts = readLocal(KEY) || readLocal('drafts') || {};
removeLocal('drafts');

function keep() {
  if (!account || account.isSamePerson()) writeLocal(KEY, drafts);
}

export const getDraft = (name) => drafts[name];

export function setDraft(name, value) {
  drafts[name] = value;
  keep();
}

export function clearDrafts(...names) {
  names.forEach((name) => delete drafts[name]);
  keep();
}
