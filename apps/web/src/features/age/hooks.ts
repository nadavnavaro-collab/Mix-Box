import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { viewerScoped } from '../../lib/query-keys';
import { ageApi } from './api';
import { ageKeys } from './query-keys';

/** This browser's answer to the age question (the cookie is httpOnly, so the API tells us). */
export function useAgeStatus() {
  return useQuery({
    queryKey: ageKeys.status(),
    queryFn: ({ signal }) => ageApi.status({ signal }),
  });
}

/**
 * Saves "yes" or "no", then refreshes every answer that depends on the viewer
 * (the catalog, the packed boxes, and whatever else sits under `viewerScoped`).
 */
export function useAnswerAge() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ageApi.answer,
    onSuccess: async (status) => {
      queryClient.setQueryData(ageKeys.status(), status);
      await queryClient.invalidateQueries({ queryKey: viewerScoped });
    },
  });
}

/**
 * The age question for every place that asks it: `question` is ready to
 * spread on <AgeDialog>, `reset` clears a failed answer when it is closed.
 */
export function useAgeQuestion(onAnswered?: () => void) {
  const answer = useAnswerAge();
  return {
    question: {
      onAnswer: (adult: boolean) =>
        answer.mutate(adult, { onSuccess: onAnswered }),
      pendingAnswer: answer.isPending ? answer.variables : undefined,
      isError: answer.isError,
    },
    reset: answer.reset,
  };
}
