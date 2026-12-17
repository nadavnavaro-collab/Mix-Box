import { BOX_ENTITIES } from '../boxes/entities';
import { CART_ENTITIES } from '../cart/entities';
import { CATALOG_ENTITIES } from '../catalog/entities';
import { ORDER_ENTITIES } from '../orders/entities';
import { QUESTIONNAIRE_ENTITIES } from '../questionnaire/entities';
import { User } from '../users/user.entity';

/**
 * Every TypeORM entity, listed once. The app and the migration CLI both read
 * this list, so an entity can't be visible to one and missing from the other.
 */
export const ENTITIES: (new () => object)[] = [
  ...CATALOG_ENTITIES,
  ...BOX_ENTITIES,
  ...QUESTIONNAIRE_ENTITIES,
  User,
  ...CART_ENTITIES,
  ...ORDER_ENTITIES,
];
