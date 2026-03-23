import crypto from "crypto";
import { Router } from "express";
import { z } from "zod";
import { pool } from "../../config/db.js";
import { env } from "../../config/env.js";
import { authMiddleware } from "../../middleware/authMiddleware.js";
import { comparePassword, hashPassword } from "../../utils/password.js";
import { signAccessToken, signRefreshToken, verifyRefreshToken } from "../../utils/jwt.js";

const router = Router();

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(2).max(120)
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8)
});

const setRefreshCookie = (res: Parameters<typeof router.post>[1], refreshToken: string) => {
  res.cookie("refresh_token", refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    domain: env.COOKIE_DOMAIN || undefined,
    path: "/api/auth",
    maxAge: 30 * 24 * 60 * 60 * 1000
  });
};

router.post("/register", async (req, res, next) => {
  try {
    const payload = registerSchema.parse(req.body);
    const [existing] = await pool.query("SELECT id FROM users WHERE email = ?", [payload.email]);
    if ((existing as any[]).length > 0) {
      return res.status(409).json({ success: false, error: { code: "EMAIL_EXISTS", message: "Email already exists" } });
    }

    const passwordHash = await hashPassword(payload.password);
    const [result] = await pool.query(
      "INSERT INTO users (email, password_hash, name) VALUES (?, ?, ?)",
      [payload.email, passwordHash, payload.name]
    );
    const userId = (result as any).insertId as number;

    const [tokenResult] = await pool.query(
      "INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 30 DAY))",
      [userId, "pending"]
    );
    const tokenId = (tokenResult as any).insertId as number;
    const refreshToken = signRefreshToken({ userId, tokenId });
    const tokenHash = crypto.createHash("sha256").update(refreshToken).digest("hex");
    await pool.query("UPDATE refresh_tokens SET token_hash = ? WHERE id = ?", [tokenHash, tokenId]);

    const accessToken = signAccessToken({ userId, email: payload.email });
    setRefreshCookie(res, refreshToken);
    return res.status(201).json({
      success: true,
      data: { user: { id: userId, email: payload.email, name: payload.name }, access_token: accessToken, expires_in: 900 }
    });
  } catch (error) {
    next(error);
  }
});

router.post("/login", async (req, res, next) => {
  try {
    const payload = loginSchema.parse(req.body);
    const [rows] = await pool.query("SELECT id, email, name, password_hash FROM users WHERE email = ?", [payload.email]);
    const user = (rows as any[])[0];
    if (!user) return res.status(401).json({ success: false, error: { code: "INVALID_CREDENTIALS", message: "Invalid credentials" } });

    const ok = await comparePassword(payload.password, user.password_hash);
    if (!ok) return res.status(401).json({ success: false, error: { code: "INVALID_CREDENTIALS", message: "Invalid credentials" } });

    const [tokenResult] = await pool.query(
      "INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 30 DAY))",
      [user.id, "pending"]
    );
    const tokenId = (tokenResult as any).insertId as number;
    const refreshToken = signRefreshToken({ userId: user.id, tokenId });
    const tokenHash = crypto.createHash("sha256").update(refreshToken).digest("hex");
    await pool.query("UPDATE refresh_tokens SET token_hash = ? WHERE id = ?", [tokenHash, tokenId]);

    const accessToken = signAccessToken({ userId: user.id, email: user.email });
    setRefreshCookie(res, refreshToken);
    return res.json({
      success: true,
      data: { user: { id: user.id, email: user.email, name: user.name }, access_token: accessToken, expires_in: 900 }
    });
  } catch (error) {
    next(error);
  }
});

router.post("/refresh", async (req, res, next) => {
  try {
    const refreshToken = req.cookies?.refresh_token;
    if (!refreshToken) return res.status(401).json({ success: false, error: { code: "INVALID_REFRESH", message: "Missing refresh token" } });
    const payload = verifyRefreshToken(refreshToken);
    const tokenHash = crypto.createHash("sha256").update(refreshToken).digest("hex");

    const [rows] = await pool.query(
      "SELECT rt.id, rt.user_id, u.email FROM refresh_tokens rt JOIN users u ON u.id = rt.user_id WHERE rt.id = ? AND rt.token_hash = ? AND rt.revoked_at IS NULL AND rt.expires_at > NOW()",
      [payload.tokenId, tokenHash]
    );
    const tokenRow = (rows as any[])[0];
    if (!tokenRow) return res.status(401).json({ success: false, error: { code: "INVALID_REFRESH", message: "Refresh token invalid" } });

    await pool.query("UPDATE refresh_tokens SET revoked_at = NOW() WHERE id = ?", [tokenRow.id]);
    const [newTokenResult] = await pool.query(
      "INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 30 DAY))",
      [tokenRow.user_id, "pending"]
    );
    const newTokenId = (newTokenResult as any).insertId as number;
    const newRefresh = signRefreshToken({ userId: tokenRow.user_id, tokenId: newTokenId });
    const newHash = crypto.createHash("sha256").update(newRefresh).digest("hex");
    await pool.query("UPDATE refresh_tokens SET token_hash = ? WHERE id = ?", [newHash, newTokenId]);
    setRefreshCookie(res, newRefresh);

    const accessToken = signAccessToken({ userId: tokenRow.user_id, email: tokenRow.email });
    return res.json({ success: true, data: { access_token: accessToken, expires_in: 900 } });
  } catch (error) {
    return res.status(401).json({ success: false, error: { code: "INVALID_REFRESH", message: "Refresh token invalid" } });
  }
});

router.post("/logout", async (req, res, _next) => {
  const refreshToken = req.cookies?.refresh_token;
  if (refreshToken) {
    try {
      const payload = verifyRefreshToken(refreshToken);
      await pool.query("UPDATE refresh_tokens SET revoked_at = NOW() WHERE id = ?", [payload.tokenId]);
    } catch {
      // ignore invalid token
    }
  }
  res.clearCookie("refresh_token", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    domain: env.COOKIE_DOMAIN || undefined,
    path: "/api/auth"
  });
  return res.json({ success: true, data: { logged_out: true } });
});

router.get("/sessions", authMiddleware, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const [rows] = await pool.query(
      `SELECT id, expires_at, revoked_at, created_at
       FROM refresh_tokens
       WHERE user_id = ?
       ORDER BY created_at DESC`,
      [userId]
    );
    res.json({ success: true, data: rows });
  } catch (error) {
    next(error);
  }
});

router.post("/logout-all", authMiddleware, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    await pool.query("UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = ? AND revoked_at IS NULL", [userId]);
    res.clearCookie("refresh_token", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      domain: env.COOKIE_DOMAIN || undefined,
      path: "/api/auth"
    });
    return res.json({ success: true, data: { logged_out_all: true } });
  } catch (error) {
    next(error);
  }
});

export default router;
