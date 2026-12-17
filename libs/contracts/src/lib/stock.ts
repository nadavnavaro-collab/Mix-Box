/**
 * The one sold-out rule, shared by the API (product in stock, default size)
 * and the web (badges, pickers, Add to Cart). Reserved stock changes it here.
 */
export const isSoldOut = (variant: { inStock: number }) => variant.inStock <= 0;
