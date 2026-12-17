import { BadRequestException } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { quoteVariantsQuery, essentialsUnavailable } from './box-quote.queries';
import { BoxQuoteService } from './box-quote.service';
import { priceLines } from './price-lines';

jest.mock('./box-quote.queries');
jest.mock('./price-lines');
const variantsQuery = jest.mocked(quoteVariantsQuery);
const essentials = jest.mocked(essentialsUnavailable);
const price = jest.mocked(priceLines);

const manager = {} as EntityManager;
const service = new BoxQuoteService(manager);
const variants = [{ id: 10 }];

beforeEach(() => {
  jest.clearAllMocks();
  variantsQuery.mockReturnValue({
    getMany: () => Promise.resolve(variants),
  } as unknown as ReturnType<typeof quoteVariantsQuery>);
  price.mockReturnValue({} as ReturnType<typeof priceLines>);
});

describe('BoxQuoteService', () => {
  const lines = [{ variantId: 10, packages: 2 }];

  it('loads the sizes for the viewer and prices them, no essentials excused without a box', async () => {
    await service.quote({ age: 'adult' }, { lines });
    expect(variantsQuery).toHaveBeenCalledWith(manager, [10], { age: 'adult' });
    expect(essentials).not.toHaveBeenCalled();
    expect(price).toHaveBeenCalledWith({ lines }, variants, {
      essentialsUnavailable: false,
    });
  });

  it('asks the ready-made box whether its essentials are all sold out', async () => {
    essentials.mockResolvedValue(true);
    await service.quote({ age: 'unknown' }, { boxUrlName: 'pre-game', lines });
    expect(essentials).toHaveBeenCalledWith(manager, 'pre-game');
    expect(price).toHaveBeenCalledWith(expect.anything(), variants, {
      essentialsUnavailable: true,
    });
  });

  it('refuses an unknown box with a 400', async () => {
    essentials.mockResolvedValue(null);
    await expect(
      service.quote({ age: 'unknown' }, { boxUrlName: 'nope', lines }),
    ).rejects.toThrow(
      new BadRequestException('boxUrlName: box "nope" not found'),
    );
  });

  it('runs no query for an empty box', async () => {
    await service.quote({ age: 'unknown' }, { lines: [] });
    expect(variantsQuery).not.toHaveBeenCalled();
    expect(price).toHaveBeenCalledWith({ lines: [] }, [], {
      essentialsUnavailable: false,
    });
  });
});
