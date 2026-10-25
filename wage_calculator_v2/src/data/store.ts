import { get, ref, remove, set } from "firebase/database";
import { LOCAL_MODE, db } from "./firebase";

export interface Store {
  get(path: string): Promise<unknown | null>;
  set(path: string, value: unknown): Promise<void>;
  remove(path: string): Promise<void>;
}

export const firebaseStore: Store = {
  async get(path) {
    const snap = await get(ref(db, path));
    return snap.exists() ? snap.val() : null;
  },
  async set(path, value) {
    await set(ref(db, path), value);
  },
  async remove(path) {
    await remove(ref(db, path));
  },
};

const LOCAL_KEY = "wage-calculator-v2-local-db";

type Tree = Record<string, unknown>;

function isTree(v: unknown): v is Tree {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function loadTree(): Tree {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    return isTree(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function saveTree(tree: Tree): void {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(tree));
  } catch {
    throw new Error("이 브라우저에 데이터를 저장할 수 없습니다.");
  }
}

const segments = (path: string) => path.split("/").filter(Boolean);

function deleteAt(tree: Tree, keys: string[]): void {
  if (keys.length === 0) return;
  let node: unknown = tree;
  for (const key of keys.slice(0, -1)) {
    if (!isTree(node) || !isTree(node[key])) return;
    node = node[key];
  }
  if (isTree(node)) delete node[keys[keys.length - 1]];
}

export const localStore: Store = {
  async get(path) {
    let node: unknown = loadTree();
    for (const key of segments(path)) {
      if (!isTree(node) || !(key in node)) return null;
      node = node[key];
    }
    return node === undefined ? null : node;
  },
  async set(path, value) {
    const keys = segments(path);
    if (value === null || value === undefined) {
      const tree = loadTree();
      deleteAt(tree, keys);
      saveTree(tree);
      return;
    }
    const tree = loadTree();
    let node = tree;
    for (const key of keys.slice(0, -1)) {
      if (!isTree(node[key])) node[key] = {};
      node = node[key] as Tree;
    }
    node[keys[keys.length - 1]] = JSON.parse(JSON.stringify(value));
    saveTree(tree);
  },
  async remove(path) {
    const tree = loadTree();
    deleteAt(tree, segments(path));
    saveTree(tree);
  },
};

export const store: Store = LOCAL_MODE ? localStore : firebaseStore;
