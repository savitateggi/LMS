import dotenv from "dotenv";

dotenv.config();

const required = (key: string, fallback?: string) => {
  const value = process.env[key] ?? fallback;
  if (!value) throw new Error(`Missing env var: ${key}`);
  return value;
};

export const env = {
  PORT: Number(process.env.PORT ?? 4000),
  DB_HOST: required("DB_HOST", "localhost"),
  DB_PORT: Number(process.env.DB_PORT ?? 3306),
  DB_NAME: required("DB_NAME", "lms"),
  DB_USER: required("DB_USER", "root"),
  DB_PASS: required("DB_PASS", ""),
  JWT_ACCESS_SECRET: required("JWT_ACCESS_SECRET", "dev-access-secret"),
  JWT_REFRESH_SECRET: required("JWT_REFRESH_SECRET", "dev-refresh-secret"),
  CORS_ORIGIN: required("CORS_ORIGIN", "http://localhost:3000"),
  COOKIE_DOMAIN: process.env.COOKIE_DOMAIN
};
