import '@testing-library/jest-dom'

// Vitest 5 + jsdom expose `window`, `document` and `localStorage` through
// getter-only (read-only) descriptors. Many suites replace them with mocks via
// `vi.stubGlobal(...)`, which then throws
// "Cannot set property X of [object Window] which has only a getter".
// Re-define them as writable/configurable so stubbing keeps working.
for (const key of ['window', 'document', 'localStorage']) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, key)
  if (descriptor && !descriptor.writable && !descriptor.set) {
    const value = globalThis[key]
    Object.defineProperty(globalThis, key, {
      value,
      writable: true,
      configurable: true,
    })
  }
}
// Also relax the same properties on the jsdom Window prototype.
try {
  for (const key of ['document', 'localStorage']) {
    const proto = Object.getPrototypeOf(globalThis)
    const descriptor = Object.getOwnPropertyDescriptor(proto, key)
    if (descriptor && !descriptor.writable && !descriptor.set) {
      Object.defineProperty(proto, key, {
        value: proto[key],
        writable: true,
        configurable: true,
      })
    }
  }
} catch {
  // ignore
}
