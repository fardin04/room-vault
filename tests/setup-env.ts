// Fixed, throwaway values so modules that read src/env.ts can load in tests. Not real secrets.
const k = (c: string) => Buffer.alloc(32, c).toString("base64");

Object.assign(process.env, {
  DATABASE_URL: "postgresql://test:test@localhost:5432/test",
  NEXT_PUBLIC_APP_URL: "http://localhost:3000",
  ENCRYPTION_KEYS: JSON.stringify({ v1: k("a"), v2: k("b") }),
  ENCRYPTION_ACTIVE_KEY: "v2",
  BLIND_INDEX_KEY: k("c"),
  AUDIT_HMAC_KEY: k("d"),
  IP_HMAC_KEY: k("e"),
  STAFF_GATE_KEY: "testGateKey1234567890",
  CRON_SECRET: "x".repeat(64),
  BETTER_AUTH_SECRET: "y".repeat(48),
});
