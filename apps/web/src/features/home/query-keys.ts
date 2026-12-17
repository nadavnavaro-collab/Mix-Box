export const homeKeys = {
  all: ['home'] as const,
  boxes: () => [...homeKeys.all, 'boxes'] as const,
};
