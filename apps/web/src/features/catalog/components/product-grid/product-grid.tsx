import type { ReactNode } from 'react';

export type ProductGridProps = { children: ReactNode };

/** The responsive grid of product cards. */
export function ProductGrid({ children }: ProductGridProps) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-5">
      {children}
    </div>
  );
}
