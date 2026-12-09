import '@testing-library/jest-dom/vitest'

// jsdom lacks these browser APIs that MUI (useMediaQuery) and recharts rely on.
window.matchMedia ??= ((query: string) => ({
  matches: false, media: query, onchange: null,
  addListener: () => {}, removeListener: () => {},
  addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false,
})) as unknown as typeof window.matchMedia

globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} }
