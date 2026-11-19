import { beforeEach } from "vitest";
import { JSDOM } from "jsdom";

// Node ≥26 injects its own non-functional localStorage getter (internal/webstorage)
// onto jsdom's window, shadowing jsdom's real Storage implementation. Build a
// standalone jsdom window's Storage and bridge it onto globalThis so api.ts works.
const standaloneLocalStorage = new JSDOM("", { url: "http://localhost:3000/" }).window.localStorage;

Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  get: () => standaloneLocalStorage,
});

beforeEach(() => {
  standaloneLocalStorage.clear();
});
