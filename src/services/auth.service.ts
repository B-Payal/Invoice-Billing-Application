import prisma from "../config/prisma.js";
import { AppError } from "../utils/appError.js";
import { signAccessToken } from "../utils/jwt.js";
import { verifyPassword } from "../utils/password.js";
import type { LoginDto } from "../validators/auth.validator.js";

const publicUserSelect = {
  id: true,
  email: true,
  createdAt: true,
  updatedAt: true,
} as const;

export async function loginUser(dto: LoginDto) {
  const user = await prisma.user.findUnique({
    where: { email: dto.email },
    select: {
      id: true,
      email: true,
      password: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  if (!user) {
    throw AppError.unauthorized("Invalid email or password");
  }

  const isValid = await verifyPassword(dto.password, user.password);
  if (!isValid) {
    throw AppError.unauthorized("Invalid email or password");
  }

  const token = signAccessToken({ id: user.id, email: user.email });

  return {
    user: {
      id: user.id,
      email: user.email,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    },
    token,
  };
}

export async function getUserProfile(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: publicUserSelect,
  });

  if (!user) {
    throw AppError.notFound("User account not found");
  }

  return user;
}
