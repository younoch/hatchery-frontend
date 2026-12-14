// Pinia stores hand out reactive proxies, and IndexedDB can only store structured clones — a
// proxy cannot be cloned (DataCloneError). A JSON round-trip returns plain data; every field we
// store is JSON-safe already.
export function toPlain<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}
