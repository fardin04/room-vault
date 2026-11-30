import "server-only";
import { hash, verify, type Options } from "@node-rs/argon2";

// Argon2id with OWASP minimum parameters (SECURITY.md S1). Salt is random per hash.
const opts: Options = { algorithm: 2, memoryCost: 19456, timeCost: 2, parallelism: 1, outputLen: 32 };

export const hashPassword = (password: string) => hash(password, opts);
export const verifyPassword = ({ hash: h, password }: { hash: string; password: string }) =>
  verify(h, password).catch(() => false);

// Used to keep timing equal when the account does not exist or may not sign in here.
let dummy: Promise<string> | undefined;
export async function burnPasswordCheck(password: string) {
  dummy ??= hash("roomvault-timing-equaliser", opts);
  await verify(await dummy, password).catch(() => false);
  return false;
}
