/** A box's price after the box discount; all amounts in agorot. */
export interface BoxPricing {
  /** The tier shown (10 / 12 / 15); 0 when the box is not full. */
  percent: number;
  discount: number;
  finalPrice: number;
  /** The price floor, not the full percentage, sets the price. */
  floorApplies: boolean;
  /** The next discount in full and how much more the box needs for it. */
  next: { percent: number; add: number } | null;
}
