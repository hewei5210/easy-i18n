import { IsEmail, IsString, MinLength, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

/**
 * 用户注册 DTO
 */
export class RegisterDto {
  @ApiProperty({ description: '邮箱', example: 'user@easy-i18n.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ description: '密码（最少 6 位）', example: 'password123' })
  @IsString()
  @MinLength(6)
  @MaxLength(64)
  password: string;

  @ApiProperty({ description: '用户名', example: '张三' })
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  name: string;
}
