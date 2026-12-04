import jwt, { type SignOptions } from "jsonwebtoken";

export interface AccessTokenPayload {
  sub: string;
}

export class TokenExpiredAuthError extends Error {
  constructor() {
    super("Session expired. Please sign in again.");
    this.name = "TokenExpiredAuthError";
  }
}

export class InvalidTokenAuthError extends Error {
  constructor() {
    super("Invalid authentication token.");
    this.name = "InvalidTokenAuthError";
  }
}

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret || secret.length < 16) {
    throw new Error(
      "JWT_SECRET environment variable must be configured with at least 16 characters."
    );
  }
  return secret;
}

export function getJwtExpiresIn(): SignOptions["expiresIn"] {
  const raw = process.env.JWT_EXPIRES_IN?.trim();
  return (raw && raw.length > 0 ? raw : "1h") as SignOptions["expiresIn"];
}

export function signAccessToken(
  userId: string,
  expiresIn: SignOptions["expiresIn"] = getJwtExpiresIn()
): string {
  return jwt.sign({ sub: userId }, getJwtSecret(), {
    algorithm: "HS256",
    expiresIn,
  });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  try {
    const decoded = jwt.verify(token, getJwtSecret(), {
      algorithms: ["HS256"],
    });
    if (
      typeof decoded !== "object" ||
      decoded === null ||
      typeof decoded.sub !== "string" ||
      decoded.sub.length === 0
    ) {
      throw new InvalidTokenAuthError();
    }
    return { sub: decoded.sub };
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      throw new TokenExpiredAuthError();
    }
    if (
      error instanceof TokenExpiredAuthError ||
      error instanceof InvalidTokenAuthError
    ) {
      throw error;
    }
    throw new InvalidTokenAuthError();
  }
}

