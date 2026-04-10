import { Inject, Injectable } from "@nestjs/common";
import { scryptSync, timingSafeEqual, randomBytes } from "node:crypto";
import { USER_REPOSITORY } from "../../infra/infra.tokens";
import type { UserRepository } from "./user-repository";

interface Credentials {
  email: string;
  password: string;
  nickname?: string;
  avatarUrl?: string;
}

@Injectable()
export class AuthService {
  constructor(@Inject(USER_REPOSITORY) private readonly users: UserRepository) {}

  async register(credentials: Credentials): Promise<{
    userId: string;
    email: string;
    nickname: string;
    avatarUrl: string;
  }> {
    const email = credentials.email.trim().toLowerCase();
    this.validateInput(email, credentials.password);
    const existing = await this.users.getUserByEmail(email);
    if (existing) {
      throw new Error("EMAIL_EXISTS");
    }
    const nickname =
      credentials.nickname?.trim() || email.split("@")[0] || `user-${Math.floor(Math.random() * 10000)}`;
    const avatarUrl =
      credentials.avatarUrl?.trim() ||
      `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(nickname)}`;
    const passwordHash = this.hashPassword(credentials.password);
    const user = await this.users.createUser({ email, passwordHash, nickname, avatarUrl });
    return { userId: user.id, email: user.email, nickname: user.nickname, avatarUrl: user.avatarUrl };
  }

  async login(credentials: Credentials): Promise<{
    userId: string;
    email: string;
    nickname: string;
    avatarUrl: string;
  } | null> {
    const email = credentials.email.trim().toLowerCase();
    const user = await this.users.getUserByEmail(email);
    if (!user) return null;
    if (!this.verifyPassword(credentials.password, user.passwordHash)) return null;
    return { userId: user.id, email: user.email, nickname: user.nickname, avatarUrl: user.avatarUrl };
  }

  async me(
    userId: string
  ): Promise<{ userId: string; email: string; nickname: string; avatarUrl: string } | null> {
    const user = await this.users.getUserById(userId);
    if (!user) return null;
    return { userId: user.id, email: user.email, nickname: user.nickname, avatarUrl: user.avatarUrl };
  }

  private validateInput(email: string, password: string): void {
    // 密码策略：至少 8 位，且包含字母与数字。
    const hasLetter = /[a-zA-Z]/.test(password);
    const hasNumber = /\d/.test(password);
    if (!email.includes("@") || password.length < 8 || !hasLetter || !hasNumber) {
      throw new Error("INVALID_CREDENTIALS");
    }
  }

  private hashPassword(password: string): string {
    const salt = randomBytes(16).toString("hex");
    const hash = scryptSync(password, salt, 64).toString("hex");
    return `${salt}:${hash}`;
  }

  private verifyPassword(password: string, stored: string): boolean {
    const [salt, expectedHash] = stored.split(":");
    if (!salt || !expectedHash) return false;
    const calculated = scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHash, "hex");
    return calculated.length === expected.length && timingSafeEqual(calculated, expected);
  }
}
