/**
 * The root of every query key whose answer depends on who is viewing (today,
 * the 18+ declaration: alcohol, adult-themed products, box contents and
 * prices). A feature whose data changes with the viewer puts its keys under
 * it, and the age feature invalidates the root alone, without knowing them.
 */
export const viewerScoped = ['viewer'] as const;
