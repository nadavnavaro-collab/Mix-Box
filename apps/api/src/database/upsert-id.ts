import type { EntityManager } from 'typeorm';

/**
 * Upserts one seed row by its unique columns and returns its id. A row whose
 * values didn't change isn't rewritten, and then the insert returns no id, so
 * it's looked up by the same columns.
 */
export async function upsertId<T extends { id: number }>(
  manager: EntityManager,
  entity: new () => T,
  values: Partial<T>,
  conflictPaths: (keyof T & string)[],
): Promise<number> {
  const result = await manager.upsert(entity, values as never, {
    conflictPaths,
    skipUpdateIfNoValuesChanged: true,
  });
  if (result.identifiers[0]?.id) return result.identifiers[0].id;
  const where = Object.fromEntries(
    conflictPaths.map((key) => [key, values[key]]),
  );
  const row = await manager.findOneByOrFail(entity, where as never);
  return row.id;
}
