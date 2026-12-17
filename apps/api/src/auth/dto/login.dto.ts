import {
  EMAIL_MAX_LENGTH,
  type LoginRequest,
  PASSWORD_MAX_LENGTH,
} from '@mixbox/contracts';
import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { trimLower } from './normalize';

/**
 * POST /api/auth/login. Only the shape is checked here; whether the
 * password is right is Supabase's answer, and every refusal looks the same.
 */
export class LoginDto implements LoginRequest {
  @Transform(trimLower)
  @IsEmail()
  @MaxLength(EMAIL_MAX_LENGTH)
  email!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(PASSWORD_MAX_LENGTH)
  password!: string;
}
