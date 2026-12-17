import type { ReactNode } from 'react';
import { AgeDialog } from './components/age-dialog';
import { useAgeQuestion, useAgeStatus } from './hooks';

export type AgeGateProps = { children: ReactNode };

/**
 * The catalog with the age question on top: until this browser answers yes
 * or no, the shop shows dimmed behind the modal and can't be used. Before an
 * answer the API treats the visitor as a guest, so alcohol is never behind it.
 */
export function AgeGate({ children }: AgeGateProps) {
  const ageStatus = useAgeStatus();
  const { question } = useAgeQuestion();
  return (
    <>
      {children}
      <AgeDialog open={ageStatus.data?.age === 'unknown'} {...question} />
    </>
  );
}
