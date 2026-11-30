import { describe, expect, it } from "vitest";
import { blindIndex, decryptField, encryptField, needsRotation, piiAad } from "@/server/crypto/field-encryption";
import { safeEqual } from "@/server/crypto/tokens";

const aad = piiAad("uni_id_enc", "user-1");

describe("AES-256-GCM field encryption", () => {
  it("round-trips and uses a fresh IV every time", () => {
    const a = encryptField("2231-CSE-0042", aad);
    const b = encryptField("2231-CSE-0042", aad);
    expect(a).not.toBe(b);
    expect(a.split(":")).toHaveLength(4);
    expect(decryptField(a, aad)).toBe("2231-CSE-0042");
  });

  it("rejects a tampered auth tag", () => {
    const [v, iv, tag, ct] = encryptField("secret", aad).split(":");
    const badTag = Buffer.from(tag, "base64url");
    badTag[0] ^= 0xff;
    expect(() => decryptField([v, iv, badTag.toString("base64url"), ct].join(":"), aad)).toThrow();
  });

  it("rejects tampered ciphertext", () => {
    const [v, iv, tag, ct] = encryptField("secret", aad).split(":");
    const badCt = Buffer.from(ct, "base64url");
    badCt[0] ^= 0x01;
    expect(() => decryptField([v, iv, tag, badCt.toString("base64url")].join(":"), aad)).toThrow();
  });

  it("rejects a value copied to another row or column (wrong AAD)", () => {
    const enc = encryptField("secret", aad);
    expect(() => decryptField(enc, piiAad("uni_id_enc", "user-2"))).toThrow();
    expect(() => decryptField(enc, piiAad("phone_enc", "user-1"))).toThrow();
  });

  it("still decrypts values written with an older key after rotation", () => {
    const old = encryptField("legacy", aad, "v1");
    expect(old.startsWith("v1:")).toBe(true);
    expect(needsRotation(old)).toBe(true);
    expect(decryptField(old, aad)).toBe("legacy");
    expect(needsRotation(encryptField("new", aad))).toBe(false);
  });

  it("refuses unknown key versions", () => {
    const [, iv, tag, ct] = encryptField("x", aad).split(":");
    expect(() => decryptField(["v9", iv, tag, ct].join(":"), aad)).toThrow();
  });
});

describe("blind index", () => {
  it("is stable, normalised and not the plain value", () => {
    expect(blindIndex(" 2231-cse-0042 ")).toBe(blindIndex("2231-CSE-0042"));
    expect(blindIndex("2231-CSE-0042")).not.toContain("2231");
    expect(blindIndex("A")).not.toBe(blindIndex("B"));
  });
});

describe("safeEqual", () => {
  it("compares in constant time and handles different lengths", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
  });
});
