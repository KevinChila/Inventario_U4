export function resolveBackendOrigin(value, production = import.meta.env?.PROD) {
  if (!value?.trim()) return ''
  let url
  try {
    url = new URL(value.trim())
  } catch {
    throw new Error('VITE_API_URL debe ser una URL válida.')
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
      url.search || url.hash || !/^\/(?:api)?\/*$/.test(url.pathname)) {
    throw new Error('VITE_API_URL debe indicar el origen del backend, con un sufijo /api opcional.')
  }
  if (production && (url.protocol !== 'https:' || /^(localhost\.?|127\..+|\[::1\]|0\.0\.0\.0)$/.test(url.hostname))) {
    throw new Error('VITE_API_URL requiere un origen HTTPS público en producción.')
  }
  return url.origin
}

export const backendOrigin = resolveBackendOrigin(import.meta.env?.VITE_API_URL)
