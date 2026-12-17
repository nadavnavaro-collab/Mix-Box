import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { CartCoreModule } from '../cart/cart-core.module';
import type { Env } from '../config/env.validation';
import { UsersModule } from '../users/users.module';
import { AccessTokenVerifier } from './access-token-verifier';
import { AuthController } from './auth.controller';
import { AuthGuard } from './auth.guard';
import { AuthProvider } from './auth-provider';
import { AuthService } from './auth.service';
import { AUTH_THROTTLERS } from './auth-throttling';
import { JsonOnlyGuard } from './json-only.guard';
import { RolesGuard } from './roles.guard';
import { SameOriginGuard } from './same-origin.guard';
import { SupabaseAuthProvider } from './supabase-auth.provider';

/**
 * Accounts on Supabase Auth. A module that protects a route imports this
 * one and uses `@UseGuards(AuthGuard)` (plus `RolesGuard` and `@Roles()`).
 */
@Module({
  imports: [
    UsersModule,
    CartCoreModule,
    ThrottlerModule.forRoot(AUTH_THROTTLERS),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    AuthGuard,
    RolesGuard,
    SameOriginGuard,
    JsonOnlyGuard,
    { provide: AuthProvider, useClass: SupabaseAuthProvider },
    {
      provide: AccessTokenVerifier,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) =>
        AccessTokenVerifier.forSupabase(
          config.get('SUPABASE_URL', { infer: true }),
        ),
    },
  ],
  exports: [AuthGuard, RolesGuard, AccessTokenVerifier, UsersModule],
})
export class AuthModule {}
