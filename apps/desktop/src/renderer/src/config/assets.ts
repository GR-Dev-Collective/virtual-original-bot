/** Resolve a file under the Electron renderer public directory (dev server or file://). */
export function publicAssetUrl(path: string): string {
  const base = import.meta.env.BASE_URL || './'
  return new URL(`${base}${path.replace(/^\/+/, '')}`, window.location.href).toString()
}
