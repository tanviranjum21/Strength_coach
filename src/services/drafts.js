/** Half-typed answers, kept so a reload or a phone call does not lose them. */
import { readLocal, writeLocal } from './storage.js';

const drafts = readLocal('drafts') || {};

export const getDraft = (name) => drafts[name];

export function setDraft(name, value) {
  drafts[name] = value;
  writeLocal('drafts', drafts);
}

export function clearDrafts(...names) {
  names.forEach((name) => delete drafts[name]);
  writeLocal('drafts', drafts);
}
