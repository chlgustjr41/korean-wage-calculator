import { beforeEach, describe, expect, it, vi } from "vitest";

// store.ts imports firebase.ts, which initializes Firebase from the git-ignored config.
// The localStore under test never touches it, so stub the module.
vi.mock("../firebase", () => ({ LOCAL_MODE: true, db: {} }));
vi.mock("firebase/database", () => ({ get: vi.fn(), set: vi.fn(), remove: vi.fn(), ref: vi.fn() }));

import { localStore } from "../store";

function installLocalStorageStub() {
  const data = new Map<string, string>();
  const stub = {
    getItem: (k: string) => (data.has(k) ? data.get(k)! : null),
    setItem: (k: string, v: string) => void data.set(k, String(v)),
    removeItem: (k: string) => void data.delete(k),
    clear: () => data.clear(),
  };
  (globalThis as unknown as { localStorage: unknown }).localStorage = stub;
}

describe("localStore", () => {
  beforeEach(() => installLocalStorageStub());

  it("sets a nested path and creates intermediate objects", async () => {
    await localStore.set("users/u1/v2/settings", { activeConfigId: "c1" });
    expect(await localStore.get("users/u1/v2/settings/activeConfigId")).toBe("c1");
    expect(await localStore.get("users/u1/v2/settings")).toEqual({ activeConfigId: "c1" });
  });

  it("gets a subtree", async () => {
    await localStore.set("users/u1/v2/workers/a", { id: "a" });
    await localStore.set("users/u1/v2/workers/b", { id: "b" });
    expect(await localStore.get("users/u1/v2/workers")).toEqual({ a: { id: "a" }, b: { id: "b" } });
  });

  it("returns null for a missing path", async () => {
    expect(await localStore.get("users/nobody/v2/workers")).toBeNull();
    await localStore.set("users/u1/v2/workers/a", { id: "a" });
    expect(await localStore.get("users/u1/v2/workers/a/id/deeper")).toBeNull();
  });

  it("removes a leaf and leaves siblings alone", async () => {
    await localStore.set("users/u1/v2/workers/a", { id: "a" });
    await localStore.set("users/u1/v2/workers/b", { id: "b" });
    await localStore.remove("users/u1/v2/workers/a");
    expect(await localStore.get("users/u1/v2/workers/a")).toBeNull();
    expect(await localStore.get("users/u1/v2/workers/b")).toEqual({ id: "b" });
  });

  it("treats set with null as a delete", async () => {
    await localStore.set("x/y", 1);
    await localStore.set("x/y", null);
    expect(await localStore.get("x/y")).toBeNull();
  });
});
