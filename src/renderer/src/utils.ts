export function errorText(error: unknown): string {
  const msg = error instanceof Error ? error.message : String(error)
  const marker = 'Error: '
  const idx = msg.lastIndexOf(marker)
  return idx >= 0 ? msg.slice(idx + marker.length) : msg
}