import {
  assertEquals,
  assertGreater,
  assertLessOrEqual,
} from "../../deps/std/assert.ts";
import type { IsExact, IsNullable } from "../../deps/std/testing.ts";
import {
  afterAll,
  assertType,
  beforeAll,
  beforeEach,
  describe,
  it,
} from "../../deps/std/testing.ts";
import {
  type Connector,
  type TestServer,
  usesRedisVersion,
} from "../test_util.ts";
import type { Redis } from "../../mod.ts";

export function stringTests(
  connect: Connector,
  getServer: () => TestServer,
): void {
  let client!: Redis;
  beforeAll(async () => {
    const server = getServer();
    client = await connect({ hostname: "127.0.0.1", port: server.port });
  });

  afterAll(() => client.close());

  beforeEach(async () => {
    await client.flushdb();
  });

  it("append", async () => {
    await client.set("key", "foo");
    const rep = await client.append("key", "bar");
    assertEquals(rep, 6);
    const v = await client.get("key");
    assertEquals(v, "foobar");
  });

  it("bitcount", async () => {
    await client.set("key", "foo"); // 01100110 01101111 01101111
    const v = await client.bitcount("key");
    assertEquals(v, 16);
  });

  it("bitfieldWithoutOperations", async () => {
    await client.set("key", "test");
    const v = await client.bitfield("key");
    assertEquals(v, []);
  });

  it("bitfield with opts", async () => {
    await client.set("key", "4660");
    const v = await client.bitfield("key", {
      get: { type: "u8", offset: 0 },
      set: { type: "i5", offset: 1, value: 0 },
      incrby: { type: "u16", offset: 2, increment: 2 },
    });
    assertEquals(v, [52, 13, 218]);
  });

  it("bitfield with overflow", async () => {
    const v = await client.bitfield("key", {
      overflow: "FAIL",
    });
    assertEquals(v, []);
  });

  it("bitop", async () => {
    await client.set("key1", "foo"); // 01100110 01101111 01101111
    await client.set("key2", "bar"); // 01100010 01100001 01110010
    await client.bitop("AND", "dest", "key1", "key2");
    const v = await client.get("dest");
    assertEquals(v, "bab"); // 01100010 01100001 01100000
  });

  it("bitpos", async () => {
    await client.set("key", "2"); // 00110010
    assertEquals(await client.bitpos("key", 0), 0);
    assertEquals(await client.bitpos("key", 1), 2);
  });

  it("decr", async () => {
    const rep = await client.decr("key");
    assertEquals(rep, -1);
    assertEquals(await client.get("key"), "-1");
  });

  it("decby", async () => {
    const rep = await client.decrby("key", 101);
    assertEquals(rep, -101);
    assertEquals(await client.get("key"), "-101");
  });

  it("getWhenNil", async () => {
    const hoge = await client.get("none");
    assertEquals(hoge, null);
  });

  it("getbit", async () => {
    await client.set("key", "3"); // 00110011
    assertEquals(await client.getbit("key", 0), 0);
    assertEquals(await client.getbit("key", 2), 1);
  });

  describe("getdel", () => {
    it("returns the value of the key and deletes it", async () => {
      const key = "some-key";
      const value = "foobar";
      await client.set(key, value);

      const reply = await client.getdel(key);
      assertEquals(reply, value);
      assertEquals(await client.exists(key), 0);
    });
  });

  describe("getex", () => {
    it("returns the value of the key", async () => {
      const key = "id";
      const value = "12345";
      await client.set(key, value);

      const reply = await client.getex(key);
      assertEquals(reply, value);
    });

    it("supports `EX` argument", async () => {
      const key = "some-key";
      const value = "foo";
      await client.set(key, value);

      const ex = 10;
      const reply = await client.getex(key, { ex });
      assertEquals(reply, value);

      const ttl = await client.ttl(key);
      assertLessOrEqual(ttl, ex);
      assertGreater(ttl, 0);
    });

    it("supports `PX` argument", async () => {
      const key = "name";
      const value = "bar";
      await client.set(key, value);

      const px = 1000;
      const reply = await client.getex(key, { px });
      assertEquals(reply, value);

      const ttl = await client.pttl(key);
      assertLessOrEqual(ttl, px);
      assertGreater(ttl, 0);
    });

    it("supports `EXAT` argument", async () => {
      const key = "name";
      const value = "baz";
      await client.set(key, value);

      const now = new Date();
      const ex = new Date();
      ex.setDate(now.getDate() + 1);
      const reply = await client.getex(key, {
        exat: Math.floor(ex.valueOf() / 1000),
      });
      assertEquals(reply, value);

      const ttl = await client.ttl(key);
      const oneDay = 86400;
      assertLessOrEqual(ttl, oneDay);
      assertGreater(ttl, oneDay - 5);
    });

    it("supports `PXAT` argument", async () => {
      const key = "name";
      const value = "baz";
      await client.set(key, value);

      const now = new Date();
      const ex = new Date();
      ex.setDate(now.getDate() + 1);
      const reply = await client.getex(key, {
        pxat: ex.valueOf(),
      });
      assertEquals(reply, value);

      const ttl = await client.ttl(key);
      const oneDay = 86400;
      assertLessOrEqual(ttl, oneDay);
      assertGreater(ttl, oneDay - 5);
    });

    it("supports `PERSIST` argument", async () => {
      const key = "id";
      const value = "345";
      await client.set(key, value, { ex: 5 });

      const reply = await client.getex(key, {
        persist: true,
      });
      assertEquals(reply, value);

      const ttl = await client.ttl(key);
      assertLessOrEqual(ttl, -1);
    });
  });

  it("getrange", async () => {
    await client.set("key", "Hello world!");
    const v = await client.getrange("key", 6, 10);
    assertEquals(v, "world");
  });

  it("getset", async function testGetSet() {
    await client.set("key", "val");
    const v = await client.getset("key", "lav");
    assertEquals(v, "val");
    assertEquals(await client.get("key"), "lav");
  });

  it("incr", async () => {
    const rep = await client.incr("key");
    assertEquals(rep, 1);
    assertEquals(await client.get("key"), "1");
  });

  it("incrby", async () => {
    const rep = await client.incrby("key", 101);
    assertEquals(rep, 101);
    assertEquals(await client.get("key"), "101");
  });

  it("incrbyfloat", async () => {
    await client.set("key", "2.1");
    const v = await client.incrbyfloat("key", 0.5);
    assertEquals(v, "2.6");
    assertEquals(await client.get("key"), "2.6");
  });

  it("mget", async () => {
    await client.set("key1", "val1");
    await client.set("key2", "val2");
    await client.set("key3", "val3");
    const v = await client.mget("key1", "key2", "key3");
    assertEquals(v, ["val1", "val2", "val3"]);
  });

  it("mset", async () => {
    let rep = await client.mset("key1", "foo");
    assertEquals(rep, "OK");
    rep = await client.mset({ key2: "bar", key3: "baz" });
    assertEquals(rep, "OK");
    rep = await client.mset(["key4", "bar"], ["key5", "baz"]);
    assertEquals(rep, "OK");
    assertEquals(await client.get("key1"), "foo");
    assertEquals(await client.get("key2"), "bar");
    assertEquals(await client.get("key3"), "baz");
  });

  it("msetnx", async () => {
    let rep1 = await client.msetnx("key1", "foo");
    assertEquals(rep1, 1); // All the keys were set.
    rep1 = await client.msetnx({ key2: "bar" });
    assertEquals(rep1, 1); // All the keys were set.
    rep1 = await client.msetnx(["key4", "bar"], ["key5", "baz"]);
    assertEquals(rep1, 1);
    const rep2 = await client.msetnx({ key2: "baz", key3: "qux" });
    assertEquals(rep2, 0); // No key was set.
    assertEquals(await client.get("key1"), "foo");
    assertEquals(await client.get("key2"), "bar");
    assertEquals(await client.get("key3"), null);
  });

  it("psetex", async () => {
    const rep = await client.psetex("key1", 1000, "test");
    assertEquals(rep, "OK");
    assertEquals(await client.get("key1"), "test");
  });

  describe("set", () => {
    it("can set a key", async () => {
      const s = await client.set("key", "fuga你好こんにちは");
      assertEquals(s, "OK");
      assertType<IsExact<typeof s, string>>(true);
      const fuga = await client.get("key");
      assertEquals(fuga, "fuga你好こんにちは");
    });

    it("supports `Number`", async () => {
      const s = await client.set("key", 123);
      assertEquals(s, "OK");
      const v = await client.get("key");
      assertEquals(v, "123");
    });

    it("supports `GET` option", async () => {
      const prev = "foobar";
      await client.set("setWithGetOpt", prev);
      const result = await client.set("setWithGetOpt", "baz", { get: true });
      assertEquals(result, prev);
      assertType<IsNullable<typeof result>>(true);
    });

    it("supports `NX` option", async () => {
      const prev = "foo";
      const v1 = await client.set("setWithNX", prev, { mode: "NX" });
      assertEquals(v1, "OK");
      assertType<IsNullable<typeof v1>>(true);

      const v2 = await client.set("setWithNX", "bar", { nx: true });
      assertEquals(v2, null);
      assertType<IsNullable<typeof v2>>(true);
    });

    it("supports `XX` option", async () => {
      const v1 = await client.set("setWithXX", "foo", { mode: "XX" });
      assertEquals(v1, null);
      assertType<IsNullable<typeof v1>>(true);

      const v2 = await client.set("setWithXX", "foo", { xx: true });
      assertEquals(v2, null);
      assertType<IsNullable<typeof v2>>(true);
    });

    it("supports `EXAT` option", async () => {
      const date = new Date();
      date.setDate(date.getDate() + 1);
      await client.set("setWithEXAT", "foo", {
        exat: Math.floor(date.valueOf() / 1000),
      });
      const ttl = await client.ttl("setWithEXAT");
      const oneDay = 86400;
      assertLessOrEqual(ttl, oneDay);
      assertGreater(ttl, oneDay - 3);
    });

    it("supports `PXAT` option", async () => {
      const date = new Date();
      date.setDate(date.getDate() + 1);
      await client.set("setWithPXAT", "bar", { pxat: date.valueOf() });
      const ttl = await client.ttl("setWithPXAT");
      const oneDay = 86400;
      assertLessOrEqual(ttl, oneDay);
      assertGreater(ttl, oneDay - 3);
    });
  });

  it("setbit", async () => {
    await client.set("key", "2"); // 00110010
    assertEquals(
      0,
      await client.setbit("key", 1, "1"), // 01110010
    );
    assertEquals(
      1,
      await client.setbit("key", 3, "0"), // 01100010 => b
    );
    const v = await client.get("key");
    assertEquals(v, "b");
  });

  it("setex", async () => {
    const rep = await client.setex("key", 1, "test");
    assertEquals(rep, "OK");
    assertEquals(await client.get("key"), "test");
  });

  it("setnx", async () => {
    assertEquals(await client.setnx("key", "foo"), 1);
    assertEquals(await client.setnx("key", "bar"), 0);
    const v = await client.get("key");
    assertEquals(v, "foo");
  });

  it("setrange", async () => {
    await client.set("key", "Hello, Deno!");
    const rep = await client.setrange("key", 7, "Redis!");
    assertEquals(rep, 13);
    const v = await client.get("key");
    assertEquals(v, "Hello, Redis!");
  });

  it("lcs", {
    // NOTE: LCS was added in Redis 7.0
    ignore: usesRedisVersion("6"),
  }, async () => {
    await client.set("lcs-a", "ohmytext");
    await client.set("lcs-b", "mynewtext");

    const lcs = await client.lcs("lcs-a", "lcs-b");
    assertEquals(lcs, "mytext");
    assertType<IsExact<typeof lcs, string>>(true);

    const len = await client.lcs("lcs-a", "lcs-b", { len: true });
    assertEquals(len, 6);
    assertType<IsExact<typeof len, number>>(true);

    const idx = await client.lcs("lcs-a", "lcs-b", { idx: true });
    assertEquals(idx, [
      "matches",
      [
        [[4, 7], [5, 8]],
        [[2, 3], [0, 1]],
      ],
      "len",
      6,
    ]);
    assertType<
      IsExact<
        typeof idx[1],
        Array<[[number, number], [number, number]]>
      >
    >(true);

    const withMatchLen = await client.lcs("lcs-a", "lcs-b", {
      idx: true,
      minmatchlen: 4,
      withmatchlen: true,
    });
    assertEquals(withMatchLen, [
      "matches",
      [
        [[4, 7], [5, 8], 4],
      ],
      "len",
      6,
    ]);
    assertType<
      IsExact<
        typeof withMatchLen[1],
        Array<[[number, number], [number, number], number]>
      >
    >(true);

    // Missing keys are treated as empty strings.
    assertEquals(await client.lcs("lcs-a", "lcs-missing"), "");
  });

  it("stralgo", {
    // NOTE(#454): STRALGO has been dropped
    ignore: !usesRedisVersion("6"),
  }, async () => {
    await client.set("a", "Hello");
    await client.set("b", "Deno!");
    const matches = [
      [
        [4, 4],
        [3, 3],
      ],
      [
        [1, 1],
        [1, 1],
      ],
    ];
    const matchesWithLen = [
      [
        [4, 4],
        [3, 3],
        1,
      ],
      [
        [1, 1],
        [1, 1],
        1,
      ],
    ];
    assertEquals(await client.stralgo("LCS", "KEYS", "a", "b"), "eo");
    assertEquals(
      await client.stralgo("LCS", "KEYS", "a", "b", { len: true }),
      2,
    );
    assertEquals(
      await client.stralgo("LCS", "KEYS", "a", "b", { idx: true }),
      ["matches", matches, "len", 2],
    );
    assertEquals(
      await client.stralgo(
        "LCS",
        "KEYS",
        "a",
        "b",
        { idx: true, withmatchlen: true },
      ),
      ["matches", matchesWithLen, "len", 2],
    );
    assertEquals(
      await client.stralgo(
        "LCS",
        "KEYS",
        "a",
        "b",
        { idx: true, minmatchlen: 2 },
      ),
      ["matches", [], "len", 2],
    );
    assertEquals(
      await client.stralgo("LCS", "STRINGS", "Hello", "Deno!"),
      "eo",
    );
    assertEquals(
      await client.stralgo("LCS", "STRINGS", "Hello", "Deno!", { len: true }),
      2,
    );
  });

  it("strlen", async () => {
    await client.set("key", "foobar");
    const v = await client.strlen("key");
    assertEquals(v, 6);
  });
}
