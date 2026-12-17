/** Drops below the greeting, aligned to its end (the left edge in RTL). */
export const accountMenuClass =
  'absolute end-0 top-full z-50 mt-2 flex min-w-56 flex-col rounded-xl border border-line bg-white p-1 shadow-card';

export const menuItemClass = 'w-full text-start';

/** A link among the menu's buttons: lined up with them at the start. */
export const menuLinkClass = 'w-full justify-start';

/** Below the greeting like the menu, in the error box's colours (as FormAlert), after a failed logout. */
export const logoutErrorClass =
  'absolute end-0 top-full z-50 mt-2 min-w-56 rounded-xl bg-danger-soft px-3.5 py-2.5 text-body font-semibold text-danger-ink shadow-card';
