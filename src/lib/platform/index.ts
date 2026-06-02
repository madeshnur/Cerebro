/**
 * Runtime platform detection.
 * Determines which adapter to load based on the executing environment.
 */

export type Platform = 'tauri' | 'capacitor' | 'web';

/**
 * Detect the current runtime platform.
 * - Tauri: `window.__TAURI_INTERNALS__` is injected by the Tauri runtime.
 * - Capacitor: `window.Capacitor` is injected by the Capacitor bridge.
 * - Web: fallback (used in browser dev / PWA).
 */
export function detectPlatform(): Platform {
  if (typeof window === 'undefined') return 'web';

  // Tauri injects this global before the webview loads
  if ('__TAURI_INTERNALS__' in window) return 'tauri';

  // Capacitor injects this global via the native bridge
  if ('Capacitor' in window && (window as unknown as { Capacitor: { isNative: boolean } }).Capacitor?.isNative) {
    return 'capacitor';
  }

  return 'web';
}

/** Cached platform value — computed once, never changes at runtime */
let _platform: Platform | null = null;

export function getPlatform(): Platform {
  if (!_platform) _platform = detectPlatform();
  return _platform;
}

export const isTauri = () => getPlatform() === 'tauri';
export const isCapacitor = () => getPlatform() === 'capacitor';
export const isWeb = () => getPlatform() === 'web';
export const isNative = () => getPlatform() !== 'web';
