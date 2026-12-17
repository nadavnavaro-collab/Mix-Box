import type { VariantProps } from 'class-variance-authority';
import { wordmarkVariants } from './constants';

export type WordmarkProps = Required<
  VariantProps<(typeof wordmarkVariants)['mix']>
>;

/** "MIXBOX" in the brand type; the caller sets its size. */
export function Wordmark({ tone }: WordmarkProps) {
  return (
    <>
      <span className={wordmarkVariants.mix({ tone })}>MIX</span>
      <span className={wordmarkVariants.box({ tone })}>BOX</span>
    </>
  );
}
