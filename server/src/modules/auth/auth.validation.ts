import { IsEmail, IsNotEmpty, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { IsPakistaniPhone } from '../../common/helpers/phone.util';

export class SendOtpDto {
  @IsString()
  @IsPakistaniPhone()
  phone: string;
}

export class VerifyOtpDto {
  @IsString()
  @IsPakistaniPhone()
  phone: string;

  @IsString()
  @Matches(/^\d{6}$/, { message: 'OTP must be exactly 6 digits' })
  otp: string;
}

export class SendWorkerEmailOtpDto {
  @IsString()
  @IsPakistaniPhone()
  phone: string;

  @IsEmail()
  email: string;
}

export class VerifyWorkerEmailOtpDto {
  @IsString()
  @IsPakistaniPhone()
  phone: string;

  @IsEmail()
  email: string;

  @IsString()
  @Matches(/^\d{6}$/, { message: 'OTP must be exactly 6 digits' })
  otp: string;

  @IsString()
  @IsNotEmpty()
  requestId: string;
}

export class RegisterWorkerDto {
  @IsString()
  @IsPakistaniPhone()
  phone: string;

  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password: string;

  @IsString()
  @IsNotEmpty()
  verificationToken: string;
}

export class RegisterCustomerDto extends RegisterWorkerDto {
  @IsOptional()
  @IsString()
  @MinLength(2, { message: 'Name must be at least 2 characters' })
  @MaxLength(100, { message: 'Name cannot exceed 100 characters' })
  name?: string;
}

export class LoginDto {
  @IsString()
  @IsPakistaniPhone()
  phone: string;

  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password: string;
}

export class AdminLoginDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password: string;
}

export class RefreshTokenDto {
  @IsString()
  @IsNotEmpty()
  refreshToken: string;
}

export class ChangePasswordDto {
  @IsString()
  @IsNotEmpty()
  currentPassword: string;

  @IsString()
  @MinLength(8)
  @MaxLength(72)
  newPassword: string;
}
