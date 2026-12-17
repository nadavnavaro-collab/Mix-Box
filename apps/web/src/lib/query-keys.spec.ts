import { describe, expect, it } from 'vitest';
import { boxEditorKeys } from '../features/box-editor/query-keys';
import { cartKeys } from '../features/cart/query-keys';
import { questionnaireKeys } from '../features/build-your-box/query-keys';
import { catalogKeys } from '../features/catalog/query-keys';
import { viewerScoped } from './query-keys';

const underViewer = (key: readonly unknown[]) =>
  viewerScoped.every((part, i) => key[i] === part);

// covers review: the age feature invalidates one root, so every key whose
// answer depends on the viewer's age must sit under it
describe('viewerScoped', () => {
  it('holds every catalog key (alcohol is hidden from a guest)', () => {
    expect(underViewer(catalogKeys.all)).toBe(true);
    expect(underViewer(catalogKeys.categories())).toBe(true);
    expect(underViewer(catalogKeys.products({}))).toBe(true);
    expect(underViewer(catalogKeys.product('cola'))).toBe(true);
    expect(underViewer(catalogKeys.similar('cola'))).toBe(true);
  });

  it("holds the packed boxes (contents and price follow the viewer's age)", () => {
    expect(underViewer(questionnaireKeys.recommendation('pre-game', 6))).toBe(
      true,
    );
    expect(underViewer(questionnaireKeys.box('chill', 4))).toBe(true);
  });

  it("holds the box editor's keys (what may be added and the quote)", () => {
    expect(underViewer(boxEditorKeys.categories())).toBe(true);
    expect(underViewer(boxEditorKeys.product('cola'))).toBe(true);
    expect(underViewer(boxEditorKeys.products({}))).toBe(true);
  });

  // covers persistent-cart AC3, T12: the cart's prices and hidden lines follow the 18+ answer
  it('holds the cart (what it shows depends on the age answer)', () => {
    expect(underViewer(cartKeys.all)).toBe(true);
    expect(underViewer(cartKeys.cart())).toBe(true);
  });

  it('leaves out what is the same for every viewer', () => {
    expect(underViewer(questionnaireKeys.eventTypes())).toBe(false);
  });
});
