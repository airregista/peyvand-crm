// plan 024: tokens moved to HttpOnly cookies — no component reads/writes
// localStorage anymore, so the Node-26 jsdom localStorage bridge is dead. Kept
// as a setup file only to preserve the vitest config shape (jsdom env is what
// provides window/document for the fetch-mock tests).
export {};
