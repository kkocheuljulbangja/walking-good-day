const DEVICE_ID_KEY = 'walking_device_id'

export function getDeviceId(): string {
  try {
    const existing = window.localStorage.getItem(DEVICE_ID_KEY)
    if (existing) return existing
    const created = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `dev-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
    window.localStorage.setItem(DEVICE_ID_KEY, created)
    return created
  } catch {
    return 'default-device'
  }
}

export const api = (path: string, init?: RequestInit) => {
  const headers = new Headers(init?.headers)
  if (!headers.has('X-Device-Id')) headers.set('X-Device-Id', getDeviceId())
  return fetch(import.meta.env.BASE_URL + 'api/' + path.replace(/^\/+/, ''), { ...init, headers })
}
