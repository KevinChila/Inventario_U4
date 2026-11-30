import { describe, expect, it } from 'vitest'
import { resolveBackendOrigin } from './backendUrl'

describe('origen del backend', () => {
  it('conserva el proxy local si la variable está vacía', () => {
    expect(resolveBackendOrigin('', true)).toBe('')
  })
  it('normaliza el origen con o sin el prefijo de API', () => {
    for (const suffix of ['', '/', '/api', '/api//']) {
      expect(resolveBackendOrigin('https://backend.example.test' + suffix, true)).toBe('https://backend.example.test')
    }
  })
  it('rechaza URLs locales, credenciales y rutas arbitrarias en producción', () => {
    for (const url of ['http://backend.example.test', 'https://127.0.0.1', 'https://usuario@backend.example.test', 'https://backend.example.test/ruta']) {
      expect(() => resolveBackendOrigin(url, true)).toThrow()
    }
  })
})
