import { NotFoundException } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import type { BoxesService } from '../boxes/boxes.service';
import { QuestionnaireService } from './questionnaire.service';

const box = (urlName: string, fixedParticipants: number | null = null) => ({
  urlName,
  name: `${urlName} box`,
  imagePath: `/boxes/${urlName}.svg`,
  fixedParticipants,
  isActive: true,
});
const dateNight = {
  urlName: 'date-night',
  title: 'ערב זוגי',
  reason: 'משחק שיחה לזוגות.',
  box: box('date-night', 2),
  alternativeBox: box('couples-games', 2),
};
const chill = {
  urlName: 'chill',
  title: 'ערב צ׳יל',
  reason: 'משחק קלפים קליל.',
  box: box('chill'),
  alternativeBox: null,
};

function setup(rows = [chill, dateNight]) {
  const manager = {
    find: jest.fn().mockResolvedValue(rows),
    findOne: jest.fn(
      (_entity: unknown, { where }: { where: { urlName: string } }) =>
        Promise.resolve(rows.find((r) => r.urlName === where.urlName) ?? null),
    ),
  };
  const boxes = {
    getBox: jest.fn((_viewer: unknown, urlName: string) =>
      Promise.resolve({ urlName, participants: 2 }),
    ),
    findSummary: jest.fn(
      (
        _viewer: unknown,
        urlName: string,
      ): Promise<{ urlName: string; fromPrice: number } | null> =>
        Promise.resolve({ urlName, fromPrice: 29515 }),
    ),
  };
  const service = new QuestionnaireService(
    manager as unknown as EntityManager,
    boxes as unknown as BoxesService,
  );
  return { service, manager, boxes };
}

describe('QuestionnaireService', () => {
  it('lists the active event types in order, with their box and its fixed count', async () => {
    const { service, manager } = setup();
    expect(await service.listEventTypes()).toEqual([
      {
        urlName: 'chill',
        title: 'ערב צ׳יל',
        reason: 'משחק קלפים קליל.',
        fixedParticipants: null,
        box: {
          urlName: 'chill',
          name: 'chill box',
          imagePath: '/boxes/chill.svg',
        },
      },
      {
        urlName: 'date-night',
        title: 'ערב זוגי',
        reason: 'משחק שיחה לזוגות.',
        fixedParticipants: 2,
        box: {
          urlName: 'date-night',
          name: 'date-night box',
          imagePath: '/boxes/date-night.svg',
        },
      },
    ]);
    expect(manager.find).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        where: { isActive: true, box: { isActive: true } },
        order: { id: 'ASC' },
      }),
    );
  });

  it('packs the event’s box through the boxes service, for the viewer and the count', async () => {
    const { service, boxes } = setup();
    const viewer = { age: 'adult' } as const;
    const result = await service.recommend(viewer, 'chill', 9);
    expect(boxes.getBox).toHaveBeenCalledWith(viewer, 'chill', 9);
    expect(result).toEqual({
      box: { urlName: 'chill', participants: 2 },
      alternative: null,
    });
    expect(boxes.findSummary).not.toHaveBeenCalled();
  });

  it('asks the boxes service for the alternative box’s summary for Date Night', async () => {
    const { service, boxes } = setup();
    const viewer = { age: 'unknown' } as const;
    const result = await service.recommend(viewer, 'date-night');
    expect(boxes.findSummary).toHaveBeenCalledWith(viewer, 'couples-games');
    expect(result.alternative).toEqual({
      urlName: 'couples-games',
      fromPrice: 29515,
    });
  });

  it('drops an alternative that is no longer on sale', async () => {
    const { service, boxes } = setup();
    boxes.findSummary.mockResolvedValue(null);
    expect(
      (await service.recommend({ age: 'unknown' }, 'date-night')).alternative,
    ).toBeNull();
  });

  it('an unknown or inactive event type is a 404', async () => {
    const { service, boxes } = setup();
    await expect(
      service.recommend({ age: 'unknown' }, 'wedding'),
    ).rejects.toThrow(NotFoundException);
    expect(boxes.getBox).not.toHaveBeenCalled();
  });
});
