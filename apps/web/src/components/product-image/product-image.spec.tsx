import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ProductImage } from './product-image';

describe('ProductImage', () => {
  it('renders the photo with its alt text', () => {
    render(
      <ProductImage
        image={{ path: '/products/cola.jpg', alt: 'קולה' }}
        name="קולה"
        size="md"
      />,
    );
    expect(screen.getByRole('img', { name: 'קולה' })).toHaveAttribute(
      'src',
      '/products/cola.jpg',
    );
  });

  it('falls back to a letter tile without a photo', () => {
    render(<ProductImage image={null} name="מפיות" size="md" />);
    expect(screen.getByRole('img', { name: 'מפיות' })).toHaveTextContent('מ');
  });
});
