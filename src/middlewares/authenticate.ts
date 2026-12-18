import type { Request, Response, NextFunction } from "express";
import { jwtVerify, decodeJwt, JWTPayload } from "jose";
import env from "../config/env.js";
import { User } from "../modules/auth/auth.model.js";

// JWKS cache with TTL
let jwksCache: { keys: JsonWebKey[]; fetchedAt: number } | null = null;
const JWKS_CACHE_TTL = 5 * 60 * 1000; // 5 minutes

interface JsonWebKey {
  kid: string;
  kty: string;
  alg: string;
  use: string;
  n: string;
  e: string;
  [key: string]: unknown;
}

/**
 * Fetch JWKS from Better Auth with caching.
 * Refreshes once if an unknown kid is encountered (key rotation support).
 */
const getJwksKeys = async (forceRefresh = false): Promise<JsonWebKey[]> => {
  const now = Date.now();
  if (!forceRefresh && jwksCache && now - jwksCache.fetchedAt < JWKS_CACHE_TTL) {
    return jwksCache.keys;
  }

  const jwksUrl = `${env.BETTER_AUTH_URL}/api/auth/jwks`;
  const response = await fetch(jwksUrl);

  if (!response.ok) {
    throw new Error(`Failed to fetch JWKS: ${response.status}`);
  }

  const data = await response.json();
  const keys: JsonWebKey[] = data.keys || [];

  jwksCache = { keys, fetchedAt: now };
  return keys;
};

interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: "user" | "seller" | "admin";
  sellerStatus?: "pending" | "approved" | "rejected";
  isBanned: boolean;
}

/**
 * Express authentication middleware.
 *
 * Verifies the Better Auth JWT using JWKS, loads the user from MongoDB,
 * and attaches the fresh database user to the request context.
 *
 * MongoDB values (role, sellerStatus, isBanned) are authoritative —
 * JWT role hints are never trusted for authorization.
 */
export const authenticate = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    // 1. Read Authorization header
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
        code: "UNAUTHENTICATED",
      });
      return;
    }

    const token = authHeader.substring(7);

    // 2. Decode (without verification) to get kid for key selection
    let decoded: { header: { kid?: string } };
    try {
      decoded = decodeJwt(token);
    } catch {
      res.status(401).json({
        success: false,
        message: "Invalid token",
        code: "INVALID_TOKEN",
      });
      return;
    }

    const kid = decoded.header.kid;
    if (!kid) {
      res.status(401).json({
        success: false,
        message: "Invalid token",
        code: "INVALID_TOKEN",
      });
      return;
    }

    // 3. Get JWKS keys and find matching key
    let keys: JsonWebKey[];
    try {
      keys = await getJwksKeys();
    } catch {
      res.status(503).json({
        success: false,
        message: "Authentication provider unavailable",
        code: "AUTH_PROVIDER_UNAVAILABLE",
      });
      return;
    }

    let key = keys.find((k) => k.kid === kid);

    // 4. If key not found, refresh JWKS once (key rotation support)
    if (!key) {
      try {
        keys = await getJwksKeys(true);
        key = keys.find((k) => k.kid === kid);
      } catch {
        // fall through to rejection
      }
    }

    if (!key) {
      res.status(401).json({
        success: false,
        message: "Invalid token",
        code: "INVALID_TOKEN",
      });
      return;
    }

    // 5. Construct JWK for jose verification
    const jwk = {
      kty: key.kty,
      kid: key.kid,
      use: key.use,
      alg: key.alg,
      n: key.n,
      e: key.e,
    };

    // 6. Verify JWT signature and standard claims
    let payload: JWTPayload;
    try {
      const result = await jwtVerify(token, jwk, {
        issuer: env.BETTER_AUTH_URL,
      });
      payload = result.payload;
    } catch (error: unknown) {
      const err = error as Error & { code?: string };
      if (err.code === "ERR_JWT_EXPIRED" || err.message?.includes("expired")) {
        res.status(401).json({
          success: false,
          message: "Token expired",
          code: "TOKEN_EXPIRED",
        });
        return;
      }
      res.status(401).json({
        success: false,
        message: "Invalid token",
        code: "INVALID_TOKEN",
      });
      return;
    }

    // 7. Extract user ID from verified sub claim
    const userId = payload.sub as string | undefined;
    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
        code: "UNAUTHENTICATED",
      });
      return;
    }

    // 8. Load user from MongoDB (source of truth for role/status/ban)
    const user = await User.findById(userId).lean<{
      _id: unknown;
      name: string;
      email: string;
      role: string;
      sellerStatus?: string;
      isBanned: boolean;
    }>();

    if (!user) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
        code: "UNAUTHENTICATED",
      });
      return;
    }

    // 9. Reject banned users
    if (user.isBanned) {
      res.status(403).json({
        success: false,
        message: "Forbidden",
        code: "FORBIDDEN",
      });
      return;
    }

    // 10. Attach fresh database user to request context
    (req as Request & { user?: AuthUser }).user = {
      id: String(user._id),
      name: user.name,
      email: user.email,
      role: user.role as "user" | "seller" | "admin",
      sellerStatus: (user.sellerStatus as
        | "pending"
        | "approved"
        | "rejected"
        | undefined) ?? undefined,
      isBanned: user.isBanned,
    };

    next();
  } catch (error: unknown) {
    res.status(500).json({
      success: false,
      message: "Authentication failed",
      code: "UNAUTHENTICATED",
    });
  }
}

export type { AuthUser };
