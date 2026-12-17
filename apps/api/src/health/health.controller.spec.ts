import { Logger, ServiceUnavailableException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  async function controllerWith(query: jest.Mock) {
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [{ provide: DataSource, useValue: { query } }],
    }).compile();
    return moduleRef.get(HealthController);
  }

  it('reports the database as up when Postgres answers', async () => {
    const controller = await controllerWith(
      jest.fn().mockResolvedValue([{ '?column?': 1 }]),
    );

    await expect(controller.check()).resolves.toEqual({
      status: 'ok',
      database: 'up',
    });
  });

  it('returns 503 with database down when Postgres does not answer', async () => {
    const log = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    const controller = await controllerWith(
      jest.fn().mockRejectedValue(new Error('connection refused')),
    );

    const error = await controller.check().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ServiceUnavailableException);
    expect((error as ServiceUnavailableException).getStatus()).toBe(503);
    expect((error as ServiceUnavailableException).getResponse()).toEqual({
      status: 'error',
      database: 'down',
    });
    expect(log).toHaveBeenCalledWith(
      'Database health check failed',
      expect.stringContaining('connection refused'),
    );
    log.mockRestore();
  });
});
