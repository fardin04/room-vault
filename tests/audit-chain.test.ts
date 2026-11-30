import { describe, expect, it } from "vitest";
import { canonicalJson, chainHash, GENESIS_HASH, verifyEntries, type StoredEntry } from "@/server/audit/chain";

const KEY = Buffer.alloc(32, "k");

function buildChain(n: number, key = KEY): StoredEntry[] {
  const out: StoredEntry[] = [];
  let prev = GENESIS_HASH;
  for (let i = 1; i <= n; i++) {
    const e = {
      createdAt: new Date(Date.UTC(2026, 11, 3, 8, i)).toISOString(),
      actorId: `user-${i % 3}`,
      action: i % 2 ? "booking.create" : "booking.approve",
      targetType: "booking",
      targetId: `b-${i}`,
      meta: { roomId: "r-1", n: i },
    };
    const hash = chainHash(key, prev, e);
    out.push({ ...e, seq: i, prevHash: prev, hash });
    prev = hash;
  }
  return out;
}

describe("canonicalJson", () => {
  it("sorts keys at every level", () => {
    expect(canonicalJson({ b: 1, a: { d: 2, c: [3, { f: 1, e: 0 }] } })).toBe('{"a":{"c":[3,{"e":0,"f":1}],"d":2},"b":1}');
  });
  it("drops undefined keys", () => {
    expect(canonicalJson({ a: undefined, b: null })).toBe('{"b":null}');
  });
});

describe("audit hash chain", () => {
  it("verifies an untouched chain", () => {
    expect(verifyEntries(KEY, buildChain(25), GENESIS_HASH).brokenAtSeq).toBeNull();
  });

  it("detects an edited entry at its own seq", () => {
    const chain = buildChain(10);
    chain[4] = { ...chain[4], meta: { roomId: "r-2", n: 5 } };
    expect(verifyEntries(KEY, chain, GENESIS_HASH).brokenAtSeq).toBe(5);
  });

  it("detects a deleted entry", () => {
    const chain = buildChain(10);
    chain.splice(3, 1);
    expect(verifyEntries(KEY, chain, GENESIS_HASH).brokenAtSeq).toBe(5);
  });

  it("detects reordering", () => {
    const chain = buildChain(6);
    [chain[2], chain[3]] = [chain[3], chain[2]];
    expect(verifyEntries(KEY, chain, GENESIS_HASH).brokenAtSeq).not.toBeNull();
  });

  it("cannot be re-forged without the HMAC key", () => {
    const forged = buildChain(5, Buffer.alloc(32, "attacker"));
    expect(verifyEntries(KEY, forged, GENESIS_HASH).brokenAtSeq).toBe(1);
  });

  it("verifies in batches by carrying the last hash forward", () => {
    const chain = buildChain(12);
    const first = verifyEntries(KEY, chain.slice(0, 5), GENESIS_HASH);
    expect(first.brokenAtSeq).toBeNull();
    expect(verifyEntries(KEY, chain.slice(5), first.lastHash).brokenAtSeq).toBeNull();
  });
});
