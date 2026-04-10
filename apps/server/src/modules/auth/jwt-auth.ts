import jwt from "jsonwebtoken";

export interface AuthUser {
  userId: string;
}

export class JwtAuthService {
  constructor(private readonly secret: string) {}

  issueAccessToken(userId: string): string {
    return jwt.sign({ userId, tokenType: "access" }, this.secret, {
      algorithm: "HS256",
      expiresIn: "30m"
    });
  }

  issueRefreshToken(userId: string): string {
    return jwt.sign({ userId, tokenType: "refresh" }, this.secret, {
      algorithm: "HS256",
      expiresIn: "14d"
    });
  }

  verifyToken(token: string): AuthUser | null {
    try {
      const decoded = jwt.verify(token, this.secret) as { userId?: string; tokenType?: string };
      if (!decoded.userId || decoded.tokenType !== "access") return null;
      return { userId: decoded.userId };
    } catch {
      return null;
    }
  }

  verifyRefreshToken(token: string): AuthUser | null {
    try {
      const decoded = jwt.verify(token, this.secret) as { userId?: string; tokenType?: string };
      if (!decoded.userId || decoded.tokenType !== "refresh") return null;
      return { userId: decoded.userId };
    } catch {
      return null;
    }
  }
}
