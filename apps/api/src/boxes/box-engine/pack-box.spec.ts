import { BoxGroup, BoxQuantityType, ContentUnit } from '@mixbox/contracts';
import { perPerson, product, size } from './engine.fixtures';
import { packBox } from './pack-box';
import { PackNoticeKind } from './types';

const SNACKS = { group: BoxGroup.SNACKS, contentUnit: ContentUnit.G };
const chips = product(10, 'צ׳יפס מלוח', [size(200, { price: 1290 })], {
  ...SNACKS,
  subcategoryId: 5,
  categoryId: 3,
});
const pretzels = product(11, 'בייגלה שטוח', [size(250, { price: 1190 })], {
  ...SNACKS,
  subcategoryId: 5,
  categoryId: 3,
});
const gummies = product(12, 'סוכריות גומי', [size(400, { price: 590 })], {
  ...SNACKS,
  subcategoryId: 6,
  categoryId: 3,
});
const beer = product(
  20,
  'בירה לאגר',
  [size(330, { itemsPerPack: 6, price: 5490 })],
  {
    isAlcoholic: true,
    subcategoryId: 7,
    categoryId: 2,
  },
);
const wheatBeer = product(21, 'בירת חיטה', [size(330, { itemsPerPack: 6 })], {
  isAlcoholic: true,
  subcategoryId: 7,
  categoryId: 2,
});
const freeBeer = product(22, 'בירה ללא אלכוהול', [
  size(330, { itemsPerPack: 6, price: 3990 }),
]);
const cups = product(
  30,
  'כוסות חד־פעמיות',
  [size(1, { itemsPerPack: 20, inStock: 0 })],
  {
    group: BoxGroup.ESSENTIALS,
    contentUnit: ContentUnit.PIECE,
  },
);
const beerRule = perPerson(beer.id, 495, {
  maxPerPerson: 660,
  alternativeProductId: freeBeer.id,
});

const soldOut = (p: typeof chips) => ({
  ...p,
  variants: p.variants.map((v) => ({ ...v, inStock: 0 })),
});

describe('packBox', () => {
  it('packs every line and sums the regular total', () => {
    const box = packBox({
      rules: [perPerson(chips.id, 50), beerRule],
      participants: 8,
      adult: true,
      catalog: [chips, beer, freeBeer],
    });
    expect(
      box.lines.map((l) => [
        l.items[0].product.name,
        l.group,
        l.items[0].packages,
        l.lineTotal,
      ]),
    ).toEqual([
      ['צ׳יפס מלוח', BoxGroup.SNACKS, 2, 2580],
      ['בירה לאגר', BoxGroup.DRINKS, 2, 10980],
    ]);
    expect(box.regularTotal).toBe(13560);
    expect(box.notices).toEqual([]);
  });

  it('packs the cheapest mix of sizes, even when it holds more than needed', () => {
    const bottle = size(500, { price: 350 });
    const sixPack = size(1500, { itemsPerPack: 6, price: 1490 });
    const water = product(80, 'מים', [bottle, sixPack]);
    const pack = (participants: number) =>
      packBox({
        rules: [perPerson(80, 500)],
        participants,
        adult: true,
        catalog: [water],
      }).lines[0].items.map((i) => [i.variant, i.packages]);
    // 1.5 L: three bottles (10.50) beat a six-pack (14.90)
    expect(pack(3)).toEqual([[bottle, 3]]);
    // 3.5 L: a six-pack (14.90, 9 L) beats seven bottles (24.50)
    expect(pack(7)).toEqual([[sixPack, 1]]);
    // 9.5 L: a six-pack and a bottle (18.40) beat two six-packs (29.80)
    expect(pack(19)).toEqual([
      [bottle, 1],
      [sixPack, 1],
    ]);
  });

  it('quietly uses an in-stock size close in price to a sold-out cheaper one', () => {
    const twoLitre = size(2000, { price: 1090, inStock: 0 });
    const bottle = size(1500, { price: 890 });
    const cola = product(81, 'קולה', [bottle, twoLitre]);
    const line = packBox({
      rules: [perPerson(81, 750)],
      participants: 30,
      adult: true,
      catalog: [cola],
    }).lines[0];
    // 15 × 1.5 L (133.50) is within 20% of 12 × 2 L (130.80): no notice
    expect(line.items).toEqual([
      expect.objectContaining({ variant: bottle, packages: 15 }),
    ]);
    expect(line.notices).toEqual([]);
  });

  it('treats a much dearer in-stock size as a shortage, and offers it', () => {
    const bottle = size(1500, { price: 890, inStock: 0 });
    const cans = size(330, { itemsPerPack: 6, price: 2490 });
    const cola = product(82, 'קולה', [bottle, cans], { subcategoryId: 1 });
    const lemon = product(83, 'לימונדה', [size(1500, { price: 1190 })], {
      subcategoryId: 1,
    });
    const line = packBox({
      rules: [perPerson(82, 750)],
      participants: 30,
      adult: true,
      catalog: [cola, lemon],
    }).lines[0];
    // cans (298.80) are more than 20% over the bottles (133.50): lemonade goes
    // in, the cans are offered
    expect(line.items[0].product).toBe(lemon);
    expect(line.options.map((o) => o.product)).toEqual([cola]);
  });

  it('gives a viewer without an 18+ declaration the alcohol-free alternative', () => {
    const box = packBox({
      rules: [beerRule],
      participants: 8,
      adult: false,
      catalog: [beer, freeBeer],
    });
    expect(box.lines).toEqual([
      expect.objectContaining({
        items: [expect.objectContaining({ product: freeBeer, packages: 2 })],
        notices: [
          {
            kind: PackNoticeKind.ALTERNATIVE,
            productName: 'בירה לאגר',
            replacementName: 'בירה ללא אלכוהול',
          },
        ],
      }),
    ]);
  });

  it('leaves alcohol out, with a notice, when it has no alternative', () => {
    const box = packBox({
      rules: [perPerson(beer.id, 495)],
      participants: 4,
      adult: false,
      catalog: [beer, wheatBeer],
    });
    expect(box.lines).toEqual([]);
    expect(box.notices).toEqual([
      { kind: PackNoticeKind.LEFT_OUT, productName: 'בירה לאגר' },
    ]);
  });

  it('never returns an alcoholic product to a viewer without a declaration', () => {
    const box = packBox({
      rules: [beerRule, perPerson(chips.id, 50)],
      participants: 6,
      adult: false,
      catalog: [beer, wheatBeer, soldOut(freeBeer), chips],
    });
    expect(
      box.lines.some((l) => l.items.some((i) => i.product.isAlcoholic)),
    ).toBe(false);
  });

  it('names the recipe item when the alternative is out of stock and a substitute stands in', () => {
    const lemonade = product(24, 'לימונדה', [size(1000)], { categoryId: 1 });
    const box = packBox({
      rules: [beerRule],
      participants: 2,
      adult: false,
      catalog: [beer, soldOut(freeBeer), lemonade],
    });
    expect(box.lines).toEqual([
      expect.objectContaining({
        items: [expect.objectContaining({ product: lemonade })],
        notices: [
          {
            kind: PackNoticeKind.ALTERNATIVE,
            productName: 'בירה לאגר',
            replacementName: 'בירה ללא אלכוהול',
          },
          {
            kind: PackNoticeKind.SUBSTITUTED,
            productName: 'בירה ללא אלכוהול',
            replacementName: 'לימונדה',
          },
        ],
      }),
    ]);
  });

  it('leaves the recipe item out when its alternative is out of stock with no substitute', () => {
    const box = packBox({
      rules: [beerRule],
      participants: 2,
      adult: false,
      catalog: [beer, soldOut(freeBeer)],
    });
    expect(box.lines).toEqual([]);
    expect(box.notices).toEqual([
      { kind: PackNoticeKind.LEFT_OUT, productName: 'בירה לאגר' },
    ]);
  });

  it('fills the remainder with a substitute too short for the whole rest', () => {
    // 30 people need 22.5 L of cola; 4 × 1.5 L and 2 six-packs of cans are
    // left. Lemonade has only 12 bottles: not enough for the whole 16.5 L
    // rest, enough for what the cans leave.
    const shortCola = product(
      84,
      'קולה',
      [
        size(1500, { price: 890, inStock: 4 }),
        size(330, { itemsPerPack: 6, price: 990, inStock: 2 }),
      ],
      { subcategoryId: 1 },
    );
    const fewLemonades = product(
      85,
      'לימונדה',
      [size(1500, { price: 1190, inStock: 12 })],
      { subcategoryId: 1 },
    );
    const line = packBox({
      rules: [perPerson(84, 750)],
      participants: 30,
      adult: true,
      catalog: [shortCola, fewLemonades],
    }).lines[0];
    expect(line.items.map((i) => i.product.name)).toEqual([
      'קולה',
      'קולה',
      'לימונדה',
    ]);
    expect(line.notices.map((n) => n.kind)).not.toContain(PackNoticeKind.SHORT);
  });

  it('never offers a product another line already uses', () => {
    const shortCola = product(
      86,
      'קולה',
      [size(1500, { price: 890, inStock: 0 })],
      {
        subcategoryId: 1,
      },
    );
    const lemon = product(87, 'לימונדה', [size(1500, { price: 1190 })], {
      subcategoryId: 1,
    });
    const soda = product(88, 'סודה', [size(1500, { price: 690 })], {
      subcategoryId: 1,
    });
    const box = packBox({
      rules: [perPerson(86, 750), perPerson(88, 750)],
      participants: 4,
      adult: true,
      catalog: [shortCola, lemon, soda],
    });
    expect(box.lines[0].items[0].product).toBe(lemon);
    expect(box.lines[0].options.map((o) => o.product)).not.toContain(soda);
  });

  it('drops an option a later line takes for itself', () => {
    const outCola = product(
      97,
      'קולה',
      [size(1500, { price: 890, inStock: 0 })],
      {
        subcategoryId: 1,
        categoryId: 1,
      },
    );
    const lemon = product(98, 'לימונדה', [size(1500, { price: 1190 })], {
      subcategoryId: 1,
      categoryId: 1,
    });
    const soda = product(99, 'סודה', [size(1500, { price: 690 })], {
      subcategoryId: 2,
      categoryId: 1,
    });
    const outSprite = product(
      100,
      'ספרייט',
      [size(1500, { price: 890, inStock: 0 })],
      {
        subcategoryId: 2,
        categoryId: 1,
      },
    );
    const box = packBox({
      rules: [perPerson(97, 750), perPerson(100, 750)],
      participants: 4,
      adult: true,
      catalog: [outCola, lemon, soda, outSprite],
    });
    // line 1 takes lemonade and would offer soda; line 2 then takes soda
    expect(box.lines.map((l) => l.items[0].product.name)).toEqual([
      'לימונדה',
      'סודה',
    ]);
    expect(box.lines[0].options.map((o) => o.product.name)).not.toContain(
      'סודה',
    );
  });

  it('fills a flexible line from its subcategory without a notice', () => {
    const outCola = product(
      89,
      'קולה',
      [size(1500, { price: 890, inStock: 0 })],
      {
        subcategoryId: 1,
      },
    );
    const lemon = product(90, 'לימונדה', [size(1500, { price: 1190 })], {
      subcategoryId: 1,
    });
    const line = packBox({
      rules: [perPerson(89, 750, { isFlexible: true })],
      participants: 4,
      adult: true,
      catalog: [outCola, lemon],
    }).lines[0];
    expect(line.items[0].product).toBe(lemon);
    expect(line.notices).toEqual([]);
  });

  it('still notes a flexible line filled from another subcategory', () => {
    const outCola = product(
      91,
      'קולה',
      [size(1500, { price: 890, inStock: 0 })],
      {
        subcategoryId: 1,
      },
    );
    const soda = product(92, 'סודה', [size(1500, { price: 690 })], {
      subcategoryId: 2,
    });
    const line = packBox({
      rules: [perPerson(91, 750, { isFlexible: true })],
      participants: 4,
      adult: true,
      catalog: [outCola, soda],
    }).lines[0];
    expect(line.notices.map((n) => n.kind)).toEqual([
      PackNoticeKind.SUBSTITUTED,
    ]);
  });

  it('picks a substitute by price per unit, then id', () => {
    const outChips = product(
      93,
      'צ׳יפס',
      [size(200, { price: 1290, inStock: 0 })],
      {
        group: BoxGroup.SNACKS,
        contentUnit: ContentUnit.G,
        subcategoryId: 5,
      },
    );
    // the 500 g bag (3.00 per 100 g) beats the 200 g one (4.00 per 100 g):
    // cheaper per gram, though the line costs more
    const smallBag = product(94, 'קטן', [size(200, { price: 800 })], {
      group: BoxGroup.SNACKS,
      contentUnit: ContentUnit.G,
      subcategoryId: 5,
    });
    const bigBag = product(95, 'גדול', [size(500, { price: 1500 })], {
      group: BoxGroup.SNACKS,
      contentUnit: ContentUnit.G,
      subcategoryId: 5,
    });
    const line = packBox({
      rules: [perPerson(93, 50)],
      participants: 4,
      adult: true,
      catalog: [outChips, smallBag, bigBag],
    }).lines[0];
    expect(line.items[0].product).toBe(bigBag);
  });

  it('notes alcohol rounded up above its per-person maximum', () => {
    const vodka = product(96, 'וודקה', [size(700, { price: 8990 })], {
      isAlcoholic: true,
    });
    const line = (participants: number) =>
      packBox({
        rules: [perPerson(96, 116.66, { maxPerPerson: 140 })],
        participants,
        adult: true,
        catalog: [vodka],
      }).lines[0];
    // 6 people: 1 bottle = 116.7 ml each, under 140
    expect(line(6).notices).toEqual([]);
    // 7 people: 2 bottles = 200 ml each, over 140 — rounded up, and said
    expect(line(7).items[0].packages).toBe(2);
    expect(line(7).notices).toEqual([
      { kind: PackNoticeKind.ROUNDED_UP, productName: 'וודקה' },
    ]);
  });

  describe('a drinking game', () => {
    const PIECES = { group: BoxGroup.GAMES, contentUnit: ContentUnit.PIECE };
    const drinkingGame = product(90, 'משחק שתייה', [size(1, { price: 7900 })], {
      ...PIECES,
      isAdultThemed: true,
    });
    const trivia = product(91, 'טריוויה', [size(1, { price: 12900 })], PIECES);
    const rule = perPerson(90, 1, {
      quantityType: BoxQuantityType.FIXED,
      alternativeProductId: 91,
    });

    it('goes to a viewer with an 18+ declaration', () => {
      const box = packBox({
        rules: [rule],
        participants: 4,
        adult: true,
        catalog: [drinkingGame, trivia],
      });
      expect(box.lines[0].items[0].product).toBe(drinkingGame);
    });

    it('is swapped for its alternative without a declaration', () => {
      const box = packBox({
        rules: [rule],
        participants: 4,
        adult: false,
        catalog: [drinkingGame, trivia],
      });
      expect(box.lines[0].items[0].product).toBe(trivia);
      expect(box.lines[0].notices[0]).toEqual({
        kind: PackNoticeKind.ALTERNATIVE,
        productName: 'משחק שתייה',
        replacementName: 'טריוויה',
      });
    });

    it('is never used as an alternative', () => {
      const beerToGame = perPerson(beer.id, 495, { alternativeProductId: 90 });
      const box = packBox({
        rules: [beerToGame],
        participants: 4,
        adult: false,
        catalog: [beer, drinkingGame],
      });
      expect(box.notices[0].kind).toBe(PackNoticeKind.LEFT_OUT);
    });
  });

  it('never uses an alternative that is itself alcoholic', () => {
    const box = packBox({
      rules: [perPerson(beer.id, 495, { alternativeProductId: wheatBeer.id })],
      participants: 2,
      adult: false,
      catalog: [beer, wheatBeer],
    });
    expect(box.lines).toEqual([]);
    expect(box.notices).toEqual([
      { kind: PackNoticeKind.LEFT_OUT, productName: 'בירה לאגר' },
    ]);
  });

  it('replaces an out-of-stock snack with one from the same subcategory first', () => {
    const box = packBox({
      rules: [perPerson(chips.id, 50)],
      participants: 4,
      adult: true,
      catalog: [soldOut(chips), gummies, pretzels],
    });
    expect(box.lines).toEqual([
      expect.objectContaining({
        items: [expect.objectContaining({ product: pretzels, packages: 1 })],
        group: BoxGroup.SNACKS,
        notices: [
          {
            kind: PackNoticeKind.SUBSTITUTED,
            productName: 'צ׳יפס מלוח',
            replacementName: 'בייגלה שטוח',
          },
        ],
      }),
    ]);
  });

  it('falls back to the same category when the subcategory has nothing', () => {
    const box = packBox({
      rules: [perPerson(chips.id, 50)],
      participants: 4,
      adult: true,
      catalog: [soldOut(chips), soldOut(pretzels), gummies],
    });
    expect(box.lines.map((l) => l.items[0].product)).toEqual([gummies]);
  });

  it('does not substitute with a product the recipe already has', () => {
    const box = packBox({
      rules: [perPerson(chips.id, 50), perPerson(pretzels.id, 50)],
      participants: 4,
      adult: true,
      catalog: [soldOut(chips), pretzels, gummies],
    });
    expect(box.lines.map((l) => l.items[0].product.name)).toEqual([
      'סוכריות גומי',
      'בייגלה שטוח',
    ]);
  });

  it('keeps the quantity rule on a substitute, including the alcohol cap', () => {
    // 800 ml a person is capped at 660: 8 × 660 = 5280 ml → 3 six-packs (not 4)
    const box = packBox({
      rules: [perPerson(beer.id, 800, { maxPerPerson: 660 })],
      participants: 8,
      adult: true,
      catalog: [soldOut(beer), wheatBeer],
    });
    expect(box.lines).toEqual([
      expect.objectContaining({
        items: [expect.objectContaining({ product: wheatBeer, packages: 3 })],
      }),
    ]);
  });

  it('uses a substitute for one line only', () => {
    const box = packBox({
      rules: [perPerson(chips.id, 50), perPerson(pretzels.id, 50)],
      participants: 4,
      adult: true,
      catalog: [soldOut(chips), soldOut(pretzels), gummies],
    });
    expect(box.lines.map((l) => l.items[0].product)).toEqual([gummies]);
    expect(box.notices).toEqual([
      { kind: PackNoticeKind.MISSING, productName: 'בייגלה שטוח' },
    ]);
  });

  it('may substitute with an alternative an adult does not get', () => {
    const cola = product(23, 'קולה', [size(1500)], { categoryId: 1 });
    const box = packBox({
      rules: [beerRule, perPerson(cola.id, 1980)],
      participants: 2,
      adult: true,
      catalog: [beer, soldOut(cola), freeBeer],
    });
    expect(box.lines.map((l) => l.items[0].product.name)).toEqual([
      'בירה לאגר',
      'בירה ללא אלכוהול',
    ]);
  });

  it('notes an out-of-stock essential and does not replace it', () => {
    const plates = product(31, 'צלחות', [size(1, { itemsPerPack: 20 })], {
      group: BoxGroup.ESSENTIALS,
      contentUnit: ContentUnit.PIECE,
    });
    const box = packBox({
      rules: [perPerson(cups.id, 2)],
      participants: 6,
      adult: true,
      catalog: [cups, plates],
    });
    expect(box.lines).toEqual([]);
    expect(box.notices).toEqual([
      { kind: PackNoticeKind.OUT_OF_STOCK, productName: 'כוסות חד־פעמיות' },
    ]);
  });

  describe('essentialsUnavailable: the recipe has essentials and none is in stock', () => {
    const essential = (id: number, name: string, inStock: number) =>
      product(id, name, [size(1, { itemsPerPack: 20, inStock })], {
        group: BoxGroup.ESSENTIALS,
        contentUnit: ContentUnit.PIECE,
      });
    const packWith = (rules: number[], catalog: ReturnType<typeof product>[]) =>
      packBox({
        rules: rules.map((id) => perPerson(id, 2)),
        participants: 6,
        adult: true,
        catalog,
      });

    it('is true when every essential of the recipe is sold out', () => {
      const plates = essential(32, 'צלחות', 0);
      const box = packWith(
        [cups.id, plates.id, chips.id],
        [cups, plates, chips],
      );
      expect(box.essentialsUnavailable).toBe(true);
    });

    it('is false when one essential is still in stock (cups out, napkins in)', () => {
      const napkins = essential(33, 'מפיות', 50);
      const box = packWith([cups.id, napkins.id], [cups, napkins]);
      expect(box.essentialsUnavailable).toBe(false);
    });

    it('is false when an essential ran short but some of it is in the box', () => {
      // 12 napkins asked for, one pack of 20 left: short, not sold out
      const lastPack = essential(35, 'מפיות', 1);
      const box = packWith([lastPack.id], [lastPack]);
      expect(box.lines[0].items).toHaveLength(1);
      expect(box.essentialsUnavailable).toBe(false);
    });

    it('is false for a recipe without essentials, whatever is missing', () => {
      const box = packWith([chips.id], [soldOut(chips)]);
      expect(box.essentialsUnavailable).toBe(false);
    });
  });

  it('marks an item missing when nothing can replace it', () => {
    const box = packBox({
      rules: [perPerson(chips.id, 50)],
      participants: 4,
      adult: true,
      catalog: [soldOut(chips)],
    });
    expect(box.lines).toEqual([]);
    expect(box.notices).toEqual([
      { kind: PackNoticeKind.MISSING, productName: 'צ׳יפס מלוח' },
    ]);
  });

  it('substitutes with the cheapest product of the first step that has one', () => {
    const cheapCrisps = product(14, 'קרקרים', [size(200, { price: 690 })], {
      ...SNACKS,
      subcategoryId: 5,
      categoryId: 3,
    });
    const box = packBox({
      rules: [perPerson(chips.id, 50)],
      participants: 4,
      adult: true,
      catalog: [soldOut(chips), pretzels, cheapCrisps, gummies],
    });
    expect(box.lines[0].items[0].product).toBe(cheapCrisps);
  });

  describe('when the regular size runs short', () => {
    // Cola for 30: 22.5 L. The 1.5 L bottle (8.90) is the cheapest way.
    const bottle = (inStock: number) => size(1500, { price: 890, inStock });
    const cans = size(330, { itemsPerPack: 6, price: 2490, inStock: 50 });
    const cola = (inStock: number) =>
      product(50, 'קולה', [bottle(inStock), cans], { subcategoryId: 1 });
    const lemonade = product(51, 'לימונדה', [size(1500, { price: 1190 })], {
      subcategoryId: 1,
    });
    const colaFor30 = perPerson(50, 750);

    it('takes all the regular size there is and makes up the rest with another product', () => {
      const shortCola = cola(4);
      const box = packBox({
        rules: [colaFor30],
        participants: 30,
        adult: true,
        catalog: [shortCola, lemonade],
      });
      // 4 × 1.5 L = 6 L of cola, the other 16.5 L as 11 × 1.5 L of lemonade
      expect(box.lines[0].items).toEqual([
        expect.objectContaining({ product: shortCola, packages: 4 }),
        expect.objectContaining({ product: lemonade, packages: 11 }),
      ]);
      expect(box.lines[0].notices).toEqual([
        {
          kind: PackNoticeKind.SUBSTITUTED,
          productName: 'קולה',
          replacementName: 'לימונדה',
        },
      ]);
      expect(box.lines[0].lineTotal).toBe(4 * 890 + 11 * 1190);
    });

    it('uses what is left of a size before making up the rest, even when a cheaper size is out', () => {
      const outTwoLitre = size(2000, { price: 1090, inStock: 0 });
      const shortCola = product(59, 'קולה', [bottle(4), outTwoLitre], {
        subcategoryId: 1,
      });
      const box = packBox({
        rules: [perPerson(59, 750)],
        participants: 30,
        adult: true,
        catalog: [shortCola, lemonade],
      });
      expect(box.lines[0].items[0]).toEqual(
        expect.objectContaining({ product: shortCola, packages: 4 }),
      );
    });

    it('offers other products for the remainder after taking all that is left', () => {
      const outTwoLitre = size(2000, { price: 1090, inStock: 0 });
      const shortCola = product(64, 'קולה', [bottle(4), outTwoLitre], {
        subcategoryId: 1,
      });
      const juice = product(65, 'מיץ תפוזים', [size(1000, { price: 1290 })], {
        subcategoryId: 1,
      });
      const soda = product(66, 'סודה', [size(1500, { price: 690 })], {
        subcategoryId: 2,
      });
      const box = packBox({
        rules: [perPerson(64, 750)],
        participants: 30,
        adult: true,
        catalog: [shortCola, juice, soda, lemonade],
      });
      // 4 bottles of cola, then 16.5 L: lemonade, the cheapest of the same
      // subcategory, goes in; soda (75.90) and juice (219.30) are offered
      expect(box.lines[0].items.map((i) => i.product.name)).toEqual([
        'קולה',
        'לימונדה',
      ]);
      expect(box.lines[0].options.map((o) => o.product.name)).toEqual([
        'סודה',
        'מיץ תפוזים',
      ]);
    });

    it('leaves out a leftover size dearer than another product, and offers it', () => {
      const outTwoLitre = size(2000, { price: 1090, inStock: 0 });
      const pricyCans = size(330, { itemsPerPack: 6, price: 4990, inStock: 2 });
      const shortCola = product(
        67,
        'קולה',
        [bottle(4), outTwoLitre, pricyCans],
        {
          subcategoryId: 1,
        },
      );
      const box = packBox({
        rules: [perPerson(67, 750)],
        participants: 30,
        adult: true,
        catalog: [shortCola, lemonade],
      });
      // the 4 bottles (8.90 / 1.5 L) are cheaper than lemonade (11.90): in;
      // the cans (49.90 / 1.98 L) are dearer: out, and offered instead
      expect(box.lines[0].items.map((i) => [i.variant, i.packages])).toEqual([
        [shortCola.variants[0], 4],
        [lemonade.variants[0], 11],
      ]);
      expect(box.lines[0].options).toEqual([
        expect.objectContaining({
          product: shortCola,
          items: [
            expect.objectContaining({ variant: pricyCans, packages: 2 }),
            expect.objectContaining({ product: lemonade, packages: 9 }),
          ],
        }),
      ]);
    });

    it('keeps a leftover size that costs no more than another product', () => {
      const outTwoLitre = size(2000, { price: 1090, inStock: 0 });
      const cheapCans = size(330, { itemsPerPack: 6, price: 990, inStock: 2 });
      const shortCola = product(
        68,
        'קולה',
        [bottle(4), outTwoLitre, cheapCans],
        {
          subcategoryId: 1,
        },
      );
      const box = packBox({
        rules: [perPerson(68, 750)],
        participants: 30,
        adult: true,
        catalog: [shortCola, lemonade],
      });
      // the cans are now the cheapest size, so the regular one, and go in
      // first; the 1.5 L bottles are cheaper per litre than lemonade, so in too
      expect(box.lines[0].items.map((i) => i.variant)).toEqual([
        cheapCans,
        shortCola.variants[0],
        lemonade.variants[0],
      ]);
      // lemonade for the whole rest stays on offer
      expect(box.lines[0].options).toEqual([
        expect.objectContaining({ product: lemonade, total: 13 * 1190 }),
      ]);
    });

    it('offers at most three other ways, cheapest first', () => {
      const shortCola = cola(0);
      const others = [1, 2, 3, 4].map((n) =>
        product(70 + n, `שתייה ${n}`, [size(1500, { price: 1000 + n })], {
          subcategoryId: 1,
        }),
      );
      const box = packBox({
        rules: [colaFor30],
        participants: 30,
        adult: true,
        catalog: [shortCola, ...others],
      });
      expect(box.lines[0].options.map((o) => o.total)).toEqual(
        [...box.lines[0].options.map((o) => o.total)].sort((a, b) => a - b),
      );
      expect(box.lines[0].options).toHaveLength(3);
    });

    it('offers the same product in other sizes for the rest instead', () => {
      const shortCola = cola(4);
      const box = packBox({
        rules: [colaFor30],
        participants: 30,
        adult: true,
        catalog: [shortCola, lemonade],
      });
      // 16.5 L of cans: 9 six-packs (17.82 L)
      expect(box.lines[0].options).toEqual([
        {
          product: shortCola,
          items: [expect.objectContaining({ packages: 9 })],
          total: 9 * 2490,
        },
      ]);
    });

    it('uses other sizes of the product when nothing can replace it', () => {
      const shortCola = cola(0);
      const box = packBox({
        rules: [colaFor30],
        participants: 30,
        adult: true,
        catalog: [shortCola],
      });
      expect(box.lines[0].items).toEqual([
        expect.objectContaining({ product: shortCola, packages: 12 }),
      ]);
      expect(box.lines[0].notices.map((n) => n.kind)).toEqual([
        PackNoticeKind.SIZE_CHANGED,
      ]);
      expect(box.lines[0].options).toEqual([]);
    });

    it('keeps what there is, noted as short, when nothing makes up the rest', () => {
      const scarce = product(52, 'קולה', [bottle(4)], { subcategoryId: 1 });
      const box = packBox({
        rules: [perPerson(52, 750)],
        participants: 30,
        adult: true,
        catalog: [scarce],
      });
      expect(box.lines[0].items).toEqual([
        expect.objectContaining({ product: scarce, packages: 4 }),
      ]);
      expect(box.lines[0].notices.map((n) => n.kind)).toEqual([
        PackNoticeKind.SHORT,
      ]);
    });

    it('makes up the rest with the same product when that is cheaper, offering the other product', () => {
      const cheapCans = size(330, {
        itemsPerPack: 6,
        price: 1290,
        inStock: 50,
      });
      const shortCola = product(55, 'קולה', [bottle(4), cheapCans], {
        subcategoryId: 1,
      });
      const box = packBox({
        rules: [perPerson(55, 750)],
        participants: 30,
        adult: true,
        catalog: [shortCola, lemonade],
      });
      // bottles stay the regular size (15 × 8.90 < 12 × 12.90), but for the rest,
      // 16.5 L, 9 six-packs of cans (116.10) beat 11 lemonades (130.90)
      expect(box.lines[0].items).toEqual([
        expect.objectContaining({ product: shortCola, packages: 4 }),
        expect.objectContaining({ variant: cheapCans, packages: 9 }),
      ]);
      expect(box.lines[0].notices[0].kind).toBe(PackNoticeKind.SIZE_CHANGED);
      expect(box.lines[0].options).toEqual([
        expect.objectContaining({ product: lemonade, total: 11 * 1190 }),
      ]);
    });

    it('on an equal price keeps the same product, as closer to the recipe', () => {
      const evenCans = size(1500, {
        itemsPerPack: 1,
        price: 1190,
        inStock: 50,
      });
      const shortCola = product(56, 'קולה', [bottle(0), evenCans], {
        subcategoryId: 1,
      });
      const lemonadeSame = product(
        57,
        'לימונדה',
        [size(1500, { price: 1190 })],
        {
          subcategoryId: 1,
        },
      );
      const box = packBox({
        rules: [perPerson(56, 750)],
        participants: 2,
        adult: true,
        catalog: [shortCola, lemonadeSame],
      });
      expect(box.lines[0].items[0].variant).toBe(evenCans);
      expect(box.lines[0].options.map((o) => o.product)).toEqual([
        lemonadeSame,
      ]);
    });

    it('substitutes with no option when the product has no other size', () => {
      const onlyBottle = product(58, 'קולה', [bottle(0)], { subcategoryId: 1 });
      const box = packBox({
        rules: [perPerson(58, 750)],
        participants: 2,
        adult: true,
        catalog: [onlyBottle, lemonade],
      });
      expect(box.lines[0].items[0].product).toBe(lemonade);
      expect(box.lines[0].options).toEqual([]);
    });

    it('keeps alcohol to the same drink in another bottle, before another drink', () => {
      const fewSmall = size(700, { inStock: 1, price: 8990 });
      const liter = size(1000, { price: 11990 });
      const vodka = product(60, 'וודקה', [fewSmall, liter], {
        isAlcoholic: true,
        subcategoryId: 9,
      });
      const cheapRum = product(61, 'רום', [size(700, { price: 4990 })], {
        isAlcoholic: true,
        subcategoryId: 9,
      });
      const box = packBox({
        rules: [perPerson(60, 116.66)],
        participants: 12,
        adult: true,
        catalog: [vodka, cheapRum],
      });
      // 1400 ml: the one 700 ml bottle, the rest as a 1 L bottle of the same vodka
      expect(box.lines[0].items).toEqual([
        expect.objectContaining({ variant: fewSmall, packages: 1 }),
        expect.objectContaining({ variant: liter, packages: 1 }),
      ]);
      expect(box.lines[0].options.map((o) => o.product)).toEqual([cheapRum]);
    });

    it('offers a sold-out vodka only as other spirits, never a cheaper beer', () => {
      const soldOut = product(
        63,
        'וודקה',
        [size(700, { price: 8990, inStock: 0 })],
        { isAlcoholic: true, subcategoryId: 9, categoryId: 4 },
      );
      const spirit = (id: number, name: string, price: number) =>
        product(id, name, [size(700, { price })], {
          isAlcoholic: true,
          subcategoryId: 9,
          categoryId: 4,
        });
      const arak = spirit(64, 'ערק', 6990);
      const rum = spirit(65, 'רום', 8990);
      const liqueur = spirit(66, 'ליקר', 9490);
      const lager = product(
        67,
        'בירה',
        [size(330, { itemsPerPack: 6, price: 2990 })],
        {
          isAlcoholic: true,
          subcategoryId: 10,
          categoryId: 4,
        },
      );
      const box = packBox({
        rules: [perPerson(63, 116.66)],
        participants: 7,
        adult: true,
        catalog: [soldOut, arak, rum, liqueur, lager],
      });
      // the same kind of drink in, the same kind offered; the beer is cheaper but another drink
      expect(box.lines[0].items.map((i) => i.product)).toEqual([arak]);
      expect(box.lines[0].options.map((o) => o.product)).toEqual([
        rum,
        liqueur,
      ]);
    });

    it('for a viewer without a declaration, notes both the swap and how its stock was made up', () => {
      const fewFree = product(62, 'בירה ללא אלכוהול', [
        size(330, { itemsPerPack: 6, price: 3990, inStock: 1 }),
      ]);
      const box = packBox({
        rules: [perPerson(beer.id, 495, { alternativeProductId: 62 })],
        participants: 8,
        adult: false,
        catalog: [beer, fewFree, lemonade],
      });
      expect(box.lines[0].notices.map((n) => n.kind)).toEqual([
        PackNoticeKind.ALTERNATIVE,
        PackNoticeKind.SUBSTITUTED,
      ]);
      expect(box.lines[0].items.map((i) => i.product)).toEqual([
        fewFree,
        lemonade,
      ]);
    });

    it('for a viewer without a declaration, notes an alternative that falls short', () => {
      const fewFree = product(63, 'בירה ללא אלכוהול', [
        size(330, { itemsPerPack: 6, price: 3990, inStock: 1 }),
      ]);
      const box = packBox({
        rules: [perPerson(beer.id, 495, { alternativeProductId: 63 })],
        participants: 8,
        adult: false,
        catalog: [beer, fewFree],
      });
      expect(box.lines[0].notices.map((n) => n.kind)).toEqual([
        PackNoticeKind.ALTERNATIVE,
        PackNoticeKind.SHORT,
      ]);
    });

    it('gives an essential the rest in other sizes, never another product', () => {
      const fewPacks = size(1, { itemsPerPack: 20, inStock: 1, price: 1490 });
      const singles = size(1, { itemsPerPack: 1, price: 100 });
      const someCups = product(53, 'כוסות', [fewPacks, singles], {
        group: BoxGroup.ESSENTIALS,
        contentUnit: ContentUnit.PIECE,
      });
      const plates = product(54, 'צלחות', [size(1, { itemsPerPack: 20 })], {
        group: BoxGroup.ESSENTIALS,
        contentUnit: ContentUnit.PIECE,
      });
      const box = packBox({
        rules: [perPerson(53, 2)],
        participants: 15,
        adult: true,
        catalog: [someCups, plates],
      });
      // 30 cups: the one pack of 20, and 10 single cups
      expect(box.lines[0].items).toEqual([
        expect.objectContaining({ variant: fewPacks, packages: 1 }),
        expect.objectContaining({ variant: singles, packages: 10 }),
      ]);
      expect(box.lines[0].notices.map((n) => n.kind)).toEqual([
        PackNoticeKind.SIZE_CHANGED,
      ]);
    });

    describe("tells how many leading items are the product's own stock", () => {
      // The editor swaps an option in for the items after `kept`: the
      // option replaces the make-up, never the product's own stock.
      it('keeps the regular size taken and counts it, before the make-up', () => {
        const box = packBox({
          rules: [colaFor30],
          participants: 30,
          adult: true,
          catalog: [cola(4), lemonade],
        });
        expect(box.lines[0].items.map((i) => i.product.name)).toEqual([
          'קולה',
          'לימונדה',
        ]);
        expect(box.lines[0].kept).toBe(1);
      });

      it('counts none when nothing of the product is left (an option replaces all)', () => {
        // bachelor party, 6 adults: sparkling wine sold out completely
        const wine = (id: number, name: string, price: number, inStock = 20) =>
          product(id, name, [size(750, { price, inStock })], {
            isAlcoholic: true,
            subcategoryId: 8,
            categoryId: 2,
          });
        const sparkling = wine(19, 'יין מבעבע', 5990, 0);
        const box = packBox({
          rules: [perPerson(19, 125)],
          participants: 6,
          adult: true,
          catalog: [
            sparkling,
            wine(20, 'יין אדום', 6990),
            wine(21, 'יין לבן', 4990),
            wine(22, 'יין רוזה', 5490),
          ],
        });
        const [line] = box.lines;
        expect(line.items.map((i) => [i.product.name, i.packages])).toEqual([
          ['יין לבן', 1],
        ]);
        expect(line.options.map((o) => o.product.name)).toEqual([
          'יין רוזה',
          'יין אדום',
        ]);
        expect(line.kept).toBe(0);
      });

      it('counts only the regular size when a leftover size is part of the make-up', () => {
        const outTwoLitre = size(2000, { price: 1090, inStock: 0 });
        const cheapCans = size(330, {
          itemsPerPack: 6,
          price: 990,
          inStock: 2,
        });
        const shortCola = product(
          69,
          'קולה',
          [bottle(4), outTwoLitre, cheapCans],
          {
            subcategoryId: 1,
          },
        );
        const box = packBox({
          rules: [perPerson(69, 750)],
          participants: 30,
          adult: true,
          catalog: [shortCola, lemonade],
        });
        const [line] = box.lines;
        // cans (regular) kept; the bottles and lemonade are the make-up, and
        // the lemonade-for-the-whole-rest option replaces both
        expect(line.items.map((i) => i.variant)).toEqual([
          cheapCans,
          shortCola.variants[0],
          lemonade.variants[0],
        ]);
        expect(line.kept).toBe(1);
        expect(line.options[0].items.map((i) => i.product.name)).toEqual([
          'לימונדה',
        ]);
      });

      it('counts every item when stock covers the line in a mix of sizes', () => {
        const bottle500 = size(500, { price: 350 });
        const sixPack = size(1500, { itemsPerPack: 6, price: 1490 });
        const water = product(81, 'מים', [bottle500, sixPack]);
        const [line] = packBox({
          rules: [perPerson(81, 500)],
          participants: 19,
          adult: true,
          catalog: [water],
        }).lines;
        expect(line.items).toHaveLength(2);
        expect(line.kept).toBe(2);
      });

      it('counts every item of a short line that nothing could make up', () => {
        const scarce = product(55, 'קולה', [bottle(4)], { subcategoryId: 1 });
        const [line] = packBox({
          rules: [perPerson(55, 750)],
          participants: 30,
          adult: true,
          catalog: [scarce],
        }).lines;
        expect(line.kept).toBe(line.items.length);
      });

      it('counts the other sizes of an essential, which offers no option', () => {
        const fewPacks = size(1, { itemsPerPack: 20, inStock: 1, price: 1490 });
        const singles = size(1, { itemsPerPack: 1, price: 100 });
        const someCups = product(56, 'כוסות', [fewPacks, singles], {
          group: BoxGroup.ESSENTIALS,
          contentUnit: ContentUnit.PIECE,
        });
        const [line] = packBox({
          rules: [perPerson(56, 2)],
          participants: 15,
          adult: true,
          catalog: [someCups],
        }).lines;
        // the pack of 20 is the regular size; the singles make up the rest
        expect(line.items).toHaveLength(2);
        expect(line.kept).toBe(1);
        expect(line.options).toEqual([]);
      });
    });
  });

  it("fails when a rule's product is not in the catalog it was given", () => {
    expect(() =>
      packBox({
        rules: [perPerson(chips.id, 50)],
        participants: 4,
        adult: true,
        catalog: [],
      }),
    ).toThrow('Box rule product 10 is not in the catalog');
  });

  it('only substitutes with products in the same unit', () => {
    const popcorn = product(13, 'פופקורן', [size(1)], {
      ...SNACKS,
      contentUnit: ContentUnit.PIECE,
      subcategoryId: 5,
      categoryId: 3,
    });
    const box = packBox({
      rules: [perPerson(chips.id, 50)],
      participants: 4,
      adult: true,
      catalog: [soldOut(chips), popcorn],
    });
    expect(box.lines).toEqual([]);
    expect(box.notices[0].kind).toBe(PackNoticeKind.MISSING);
  });

  it('uses a per-group rule for the participants', () => {
    const cards = product(40, 'קלפי שוברי קרח', [size(1)], {
      group: BoxGroup.GAMES,
      contentUnit: ContentUnit.PIECE,
    });
    const box = packBox({
      rules: [
        perPerson(cards.id, 1, {
          quantityType: BoxQuantityType.PER_GROUP,
          groupSize: 8,
        }),
      ],
      participants: 9,
      adult: true,
      catalog: [cards],
    });
    expect(box.lines[0].items[0].packages).toBe(2);
  });
});
