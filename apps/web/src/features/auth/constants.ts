/** Every auth form: one column of fields, the submit button at the bottom. */
export const authFormClass = 'flex flex-col gap-5';

/** The demo's submit is 54px tall, a touch under the shared `lg` button. */
export const authSubmitClass = 'h-13.5';

/** Email and phone are typed left to right but line up with the RTL labels. */
export const ltrInputClass = 'text-right';

/** A static illustration from public/; decorative, so the image has no alt text. */
export const WELCOME_IMAGE = '/auth/welcome.svg';

/**
 * The welcome panel and the form card side by side, wrapping on a narrow
 * screen. 1016px is the demo's 1080 less the page padding the layout adds.
 */
export const loginLayoutClass =
  'mx-auto flex w-full max-w-254 flex-wrap gap-10 pt-2';

export const welcomePanelClass = 'flex grow basis-80 flex-col gap-4 pt-6';

export const formCardClass =
  'flex grow basis-115 flex-col gap-5 rounded-panel bg-white p-8 shadow-panel';
