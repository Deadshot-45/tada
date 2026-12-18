import type { Role } from '@prisma/client';

// Request DTOs
export interface RegisterRequestDto {
  name: string;
  email: string;
  password: string;
}

export interface LoginRequestDto {
  email: string;
  password: string;
}

// Response DTOs
export interface UserResponseDto {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface AuthResponseDto {
  token: string;
  user: UserResponseDto;
}

export function toUserResponseDto(user: {
  id: string;
  name: string;
  email: string;
  role: Role;
}): UserResponseDto {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

export function toAuthResponseDto(
  token: string,
  user: { id: string; name: string; email: string; role: Role },
): AuthResponseDto {
  return {
    token,
    user: toUserResponseDto(user),
  };
}
