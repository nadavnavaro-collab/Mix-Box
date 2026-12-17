import 'reflect-metadata';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '@mixbox/contracts';
import { plainToInstance, Transform, Type } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Length,
  Matches,
  Max,
  Min,
  validateSync,
} from 'class-validator';

export const NODE_ENVS = ['development', 'test', 'production'] as const;
export type NodeEnv = (typeof NODE_ENVS)[number];

/** The web dev server (vite), the origin refresh and logout accept outside production. */
const DEV_APP_ORIGIN = 'http://localhost:4200';

const HTTP_URL = {
  require_tld: false,
  require_protocol: true,
  protocols: ['http', 'https'],
};

/**
 * Every environment variable the API reads. Add a variable here and it is
 * validated at startup; read it through `ConfigService<Env, true>` (or
 * `validateEnv` outside Nest), never from `process.env`.
 */
class EnvironmentVariables {
  @IsString()
  @IsNotEmpty()
  DATABASE_URL!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65535)
  PORT = 3000;

  @IsIn(NODE_ENVS)
  NODE_ENV: NodeEnv = 'development';

  /**
   * The Supabase project; the token issuer and the JWKS URL are built from
   * it, so a trailing slash is dropped.
   */
  @Transform(({ value }) =>
    typeof value === 'string' ? value.replace(/\/+$/, '') : value,
  )
  @IsUrl(HTTP_URL)
  SUPABASE_URL!: string;

  /** For the calls made as the customer: sign up, sign in, refresh. */
  @IsString()
  @IsNotEmpty()
  SUPABASE_PUBLISHABLE_KEY!: string;

  /** Only for the admin calls (signOut, createUser, deleteUser); never leaves the API. */
  @IsString()
  @IsNotEmpty()
  SUPABASE_SECRET_KEY!: string;

  /**
   * The web app's origin, e.g. `https://mixbox.example`: refresh and logout
   * read the cookie, so they accept only a request from this origin.
   */
  @IsUrl(HTTP_URL)
  @Matches(/^https?:\/\/[^/]+$/, {
    message: 'APP_ORIGIN must be an origin, without a path or trailing slash',
  })
  APP_ORIGIN = DEV_APP_ORIGIN;

  /** `seed:admin` only. */
  @IsOptional()
  @IsEmail()
  ADMIN_EMAIL?: string;

  /** `seed:admin` only. */
  @IsOptional()
  @IsString()
  @Length(PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH)
  ADMIN_PASSWORD?: string;

  /** Server only. Without it the API still starts and the box search answers 503. */
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  GEMINI_API_KEY?: string;

  /** Must accept the MINIMAL thinking level that box search asks for; not every model does. */
  @IsString()
  @IsNotEmpty()
  GEMINI_MODEL = 'gemini-3.5-flash-lite';

  /** Proxies in front of the API whose X-Forwarded-For is trusted; 0 locally. */
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(5)
  TRUST_PROXY = 0;
}

export type Env = Readonly<EnvironmentVariables>;

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1']);

/** https, or plain http to this machine only (local Supabase, the vite dev server). */
function isHttpsOrLocal(value: unknown): boolean {
  if (typeof value !== 'string') return true; // reported by the field's own check
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || LOCAL_HOSTS.has(url.hostname);
  } catch {
    return true; // not a URL: reported by the field's own check
  }
}

export function validateEnv(config: Record<string, unknown>): Env {
  const env = plainToInstance(EnvironmentVariables, config, {
    exposeDefaultValues: true,
  });
  const errors = validateSync(env, { skipMissingProperties: false });
  const problems = errors.map((error) =>
    Object.values(error.constraints ?? {}).join(', '),
  );
  // The keys and the refresh cookie never travel over plain http, except locally
  for (const name of ['SUPABASE_URL', 'APP_ORIGIN'] as const) {
    if (!isHttpsOrLocal(env[name])) {
      problems.push(
        `${name} must use https unless it is localhost or 127.0.0.1`,
      );
    }
  }
  // The localhost default is for development only; production names its own.
  if (env.NODE_ENV === 'production' && !config['APP_ORIGIN']) {
    problems.push('APP_ORIGIN must be set in production');
  }
  if (problems.length > 0) {
    throw new Error(
      `Invalid environment: ${problems.join('; ')}. Copy .env.example to .env and fill it in.`,
    );
  }
  return env;
}
