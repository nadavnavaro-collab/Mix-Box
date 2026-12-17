export const ageKeys = {
  all: ['age'] as const,
  status: () => [...ageKeys.all, 'status'] as const,
};
