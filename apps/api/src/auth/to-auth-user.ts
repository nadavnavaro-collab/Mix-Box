import type { AuthUser } from '@mixbox/contracts';
import type { User } from '../users/user.entity';

/** The user as the web app sees it: our id, the names, the email and the role; nothing else. */
export const toAuthUser = ({
  id,
  firstName,
  lastName,
  email,
  role,
}: User): AuthUser => ({ id, firstName, lastName, email, role });
