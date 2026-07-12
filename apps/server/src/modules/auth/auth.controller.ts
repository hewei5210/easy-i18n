import { Controller, Post, Body, Get, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { RegisterDto, LoginDto } from './dto';
import type { ApiResponse as ApiResponseType } from '@easy-i18n/shared-types';

/**
 * 认证控制器
 * 提供注册、登录、获取当前用户信息接口
 */
@ApiTags('认证')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @ApiOperation({ summary: '用户注册' })
  @ApiResponse({ status: 201, description: '注册成功' })
  @ApiResponse({ status: 409, description: '邮箱已被注册' })
  async register(@Body() dto: RegisterDto): Promise<ApiResponseType<{ id: string; email: string }>> {
    const data = await this.authService.register(dto.email, dto.password, dto.name);
    return { code: 0, message: '注册成功', data };
  }

  @Post('login')
  @ApiOperation({ summary: '用户登录' })
  @ApiResponse({ status: 200, description: '登录成功，返回 JWT Token' })
  @ApiResponse({ status: 401, description: '邮箱或密码错误' })
  async login(@Body() dto: LoginDto): Promise<ApiResponseType<{ accessToken: string; user: { id: string; email: string; name: string; role: string } }>> {
    const data = await this.authService.login(dto.email, dto.password);
    return { code: 0, message: '登录成功', data };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: '获取当前登录用户信息' })
  @ApiResponse({ status: 200, description: '返回当前用户信息' })
  async getProfile(@Request() req: { user: { id: string } }): Promise<ApiResponseType<{ id: string; email: string; name: string; role: string; createdAt: Date }>> {
    const data = await this.authService.getUserById(req.user.id);
    return { code: 0, message: 'success', data };
  }
}
