import type { BoxDetail, BoxQuoteLineRequest } from '@mixbox/contracts';
import { type EditedLines, stockOf, withinStock } from './reducer';

/**
 * One saved edit per box and participant count, for this browser session.
 * A `scope` keeps another place's edit of the same box apart (the Build Your
 * Box screen's AI tab); without one, the key is the original one.
 */
export const savedEditKey = (
  boxUrlName: string,
  participants: number,
  scope?: string,
) =>
  scope
    ? `mixbox:box-edit:${scope}:${boxUrlName}:${participants}`
    : `mixbox:box-edit:${boxUrlName}:${participants}`;

const isLine = (value: unknown): value is BoxQuoteLineRequest => {
  if (typeof value !== 'object' || value === null) return false;
  const { variantId, packages } = value as Record<string, unknown>;
  return (
    Number.isInteger(variantId) &&
    (variantId as number) > 0 &&
    Number.isInteger(packages) &&
    (packages as number) >= 1
  );
};

/**
 * The saved edit, or null when there is none or it can't be trusted (broken
 * JSON, an old shape, storage blocked). The quote still checks every line.
 */
export function readSavedEdit(
  boxUrlName: string,
  participants: number,
  scope?: string,
  storage: Storage | undefined = globalThis.sessionStorage,
): EditedLines | null {
  try {
    const raw = storage?.getItem(savedEditKey(boxUrlName, participants, scope));
    if (!raw) return null;
    const lines: unknown = JSON.parse(raw);
    return Array.isArray(lines) && lines.every(isLine) ? lines : null;
  } catch {
    return null;
  }
}

/**
 * The saved edit for this packed box, within the stock the box knows now (its
 * items, their options and every size of them): stock may have fallen since
 * the edit was saved, and the quote refuses more than there is. Null when
 * nothing usable was saved.
 */
export function restoredEdit(
  box: BoxDetail,
  scope?: string,
  storage: Storage | undefined = globalThis.sessionStorage,
): EditedLines | null {
  const saved = readSavedEdit(box.urlName, box.participants, scope, storage);
  if (!saved) return null;
  return withinStock(saved, stockOf(box));
}

/** Saves the edit; a full or blocked storage only loses it on reload. */
export function writeSavedEdit(
  boxUrlName: string,
  participants: number,
  lines: EditedLines,
  scope?: string,
  storage: Storage | undefined = globalThis.sessionStorage,
): void {
  try {
    storage?.setItem(
      savedEditKey(boxUrlName, participants, scope),
      JSON.stringify(lines),
    );
  } catch {
    // The edit stays on screen; only a reload would lose it.
  }
}

/** "Back to the recommended box": forget the edit. */
export function clearSavedEdit(
  boxUrlName: string,
  participants: number,
  scope?: string,
  storage: Storage | undefined = globalThis.sessionStorage,
): void {
  try {
    storage?.removeItem(savedEditKey(boxUrlName, participants, scope));
  } catch {
    // Nothing saved that can be reached, so nothing to forget.
  }
}
