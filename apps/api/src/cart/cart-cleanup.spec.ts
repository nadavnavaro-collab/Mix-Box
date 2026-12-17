import { Logger } from '@nestjs/common';
import { ScheduleModule, SchedulerRegistry } from '@nestjs/schedule';
import { Test } from '@nestjs/testing';
import { CartCleanup, GUEST_CART_CLEANUP } from './cart-cleanup';
import { CartService } from './cart.service';

describe('the daily guest cart cleanup (persistent-cart AC8, T11)', () => {
  const carts = { deleteExpiredGuestCarts: jest.fn() };

  async function start() {
    const moduleRef = await Test.createTestingModule({
      imports: [ScheduleModule.forRoot()],
      providers: [CartCleanup, { provide: CartService, useValue: carts }],
    }).compile();
    await moduleRef.init();
    return moduleRef;
  }

  afterEach(() => jest.restoreAllMocks());

  it('runs once a day', async () => {
    const moduleRef = await start();
    try {
      const job = moduleRef
        .get(SchedulerRegistry)
        .getCronJob(GUEST_CART_CLEANUP);
      const [first, second] = job.nextDates(2).map((date) => date.toJSDate());
      for (const run of [first, second]) {
        expect([run.getHours(), run.getMinutes()]).toEqual([3, 0]);
      }
      // A day apart; 23 or 25 hours across a clock change
      const hours = (second.getTime() - first.getTime()) / 3_600_000;
      expect(hours).toBeGreaterThanOrEqual(23);
      expect(hours).toBeLessThanOrEqual(25);
    } finally {
      await moduleRef.close();
    }
  });

  it('deletes the expired guest carts and logs how many', async () => {
    const log = jest
      .spyOn(Logger.prototype, 'log')
      .mockImplementation(() => undefined);
    carts.deleteExpiredGuestCarts.mockResolvedValue(3);
    await new CartCleanup(carts as unknown as CartService).run();
    expect(carts.deleteExpiredGuestCarts).toHaveBeenCalled();
    expect(log).toHaveBeenCalledWith('Deleted 3 expired guest carts');
  });

  it('a failure is logged, never thrown into the scheduler', async () => {
    const error = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    carts.deleteExpiredGuestCarts.mockRejectedValue(new Error('db down'));
    await expect(
      new CartCleanup(carts as unknown as CartService).run(),
    ).resolves.toBeUndefined();
    expect(error).toHaveBeenCalled();
  });
});
