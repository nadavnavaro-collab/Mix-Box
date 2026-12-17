import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { useSearchParam, useSearchParamsPatch } from './use-search-param';

function Probe() {
  const [category, setCategory] = useSearchParam('category');
  const location = useLocation();
  return (
    <>
      <output>{location.search}</output>
      <span>{category ?? 'none'}</span>
      <button type="button" onClick={() => setCategory('snacks')}>
        set
      </button>
      <button type="button" onClick={() => setCategory(undefined)}>
        clear
      </button>
    </>
  );
}

describe('useSearchParam', () => {
  it('sets and clears one parameter and keeps the others', () => {
    render(
      <MemoryRouter initialEntries={['/shop?sort=price&category=drinks']}>
        <Probe />
      </MemoryRouter>,
    );
    expect(screen.getByText('drinks')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'set' }));
    expect(screen.getByRole('status')).toHaveTextContent(
      '?sort=price&category=snacks',
    );

    fireEvent.click(screen.getByRole('button', { name: 'clear' }));
    expect(screen.getByRole('status')).toHaveTextContent('?sort=price');
  });

  it('changes several parameters in one navigation', () => {
    function PatchProbe() {
      const patch = useSearchParamsPatch();
      const location = useLocation();
      return (
        <>
          <output>{location.search}</output>
          <button
            type="button"
            onClick={() => patch({ q: undefined, category: undefined })}
          >
            clear
          </button>
        </>
      );
    }
    render(
      <MemoryRouter initialEntries={['/shop?q=cola&category=snacks&sort=name']}>
        <PatchProbe />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'clear' }));
    expect(screen.getByRole('status')).toHaveTextContent('?sort=name');
  });
});
