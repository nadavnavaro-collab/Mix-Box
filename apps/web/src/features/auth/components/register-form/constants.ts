import { AUTH_COPY } from '../../copy';

/** Two fields side by side on a desktop card, stacked on a narrow screen. */
export const fieldRowClass = 'grid gap-3 sm:grid-cols-2';

/** The address toggle's sign (for the eye only) and name, by whether it is open. */
export const ADDRESS_TOGGLE = {
  closed: { symbol: '+', label: AUTH_COPY.address.open },
  open: { symbol: '−', label: AUTH_COPY.address.close },
} as const;
