import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

export const SESSION_COOKIE_NAME = "bolform_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

function getJwtSecretKey() {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret) {
    throw new Error("JWT_SECRET environment variable is not configured.");
  }
  return new TextEncoder().encode(secret);
}

/**
 * Signs an HS256 JWT session token for an authenticated user.
 */
export async function createSessionToken(user) {
  return new SignJWT({
    sub: String(user.id || user._id),
    email: user.email,
    name: user.name,
    preferredLanguage: user.preferredLanguage === "ur" ? "ur" : "en",
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(getJwtSecretKey());
}

/**
 * Verifies a JWT session token and returns normalized user claims or null.
 */
export async function verifySessionToken(token) {
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getJwtSecretKey(), {
      algorithms: ["HS256"],
    });
    if (!payload?.sub || !payload?.email) {
      return null;
    }
    return {
      userId: String(payload.sub),
      email: String(payload.email),
      name: String(payload.name || ""),
      preferredLanguage: payload.preferredLanguage === "ur" ? "ur" : "en",
    };
  } catch {
    return null;
  }
}

/**
 * Returns secure httpOnly cookie settings for the session cookie.
 */
export function getSessionCookieOptions(maxAge = SESSION_MAX_AGE_SECONDS) {
  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge,
  };
}

/**
 * Reads and verifies the session cookie inside Next.js Server Components and Route Handlers.
 */
export async function getServerSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}
