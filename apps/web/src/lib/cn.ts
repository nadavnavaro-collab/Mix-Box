import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

/**
 * tailwind-merge only knows Tailwind's own scales. Without these entries a
 * custom size token (`text-body`) would be read as a colour and survive next
 * to `text-lg`, so every size, radius and shadow token in styles.css is
 * registered here.
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: [
        'micro',
        'caption',
        'body',
        'message',
        'control',
        'lead',
        'price',
        'heading',
        'section',
        'headline',
        'display',
        'hero',
      ],
      radius: ['card', 'hero', 'panel', 'segment', 'tab', 'alert'],
      shadow: ['header', 'card', 'panel', 'tab', 'alert'],
    },
  },
});

/** Joins classes; a later class wins over an earlier one of the same kind. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
