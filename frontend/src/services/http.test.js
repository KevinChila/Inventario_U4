import {beforeEach,afterEach,describe,it,expect,vi} from 'vitest'
import {request,configureHttp} from './http'
let unauthorized
beforeEach(()=>{unauthorized=vi.fn();configureHttp({getToken:()=> 'token-prueba',onUnauthorized:unauthorized});vi.stubGlobal('fetch',vi.fn())})
afterEach(()=>vi.unstubAllGlobals())
describe('servicio HTTP',()=>{
  it('adjunta JWT y JSON sin cachear',async()=>{fetch.mockResolvedValue(new Response(JSON.stringify({data:1})));expect(await request('/products',{method:'POST',body:{nombre:'A'}})).toEqual({data:1});expect(fetch).toHaveBeenCalledWith('/api/products',expect.objectContaining({cache:'no-store',headers:expect.objectContaining({Authorization:'Bearer token-prueba','Content-Type':'application/json'}),body:'{"nombre":"A"}'}))})
  it('acepta 204 sin leer JSON',async()=>{fetch.mockResolvedValue(new Response(null,{status:204}));expect(await request('/products/1',{method:'DELETE'})).toBeNull()})
  it('maneja error HTTP y mensaje de API',async()=>{fetch.mockResolvedValue(new Response(JSON.stringify({error:{message:'No existe'}}),{status:404}));await expect(request('/products/1')).rejects.toMatchObject({status:404,message:'No existe'})})
  it('cierra sesión ante 401',async()=>{fetch.mockResolvedValue(new Response('{"error":{"message":"Token vencido"}}',{status:401}));await expect(request('/products')).rejects.toMatchObject({status:401});expect(unauthorized).toHaveBeenCalledOnce()})
  it('informa errores de conexión',async()=>{fetch.mockRejectedValue(new TypeError('Failed to fetch'));await expect(request('/products')).rejects.toThrow('No se pudo conectar')})
  it('propaga cancelación y señal',async()=>{const controller=new AbortController();const error=new DOMException('Cancelada','AbortError');fetch.mockRejectedValue(error);await expect(request('/products',{signal:controller.signal})).rejects.toBe(error);expect(fetch.mock.calls[0][1].signal).toBe(controller.signal)})
  it('no fuerza Content-Type en multipart',async()=>{fetch.mockResolvedValue(new Response('{}'));const body=new FormData();await request('/products',{method:'POST',body});expect(fetch.mock.calls[0][1].headers['Content-Type']).toBeUndefined()})
  it('maneja respuestas sin JSON',async()=>{fetch.mockResolvedValue(new Response('<html>Error</html>',{status:502}));await expect(request('/products')).rejects.toThrow('respuesta no válida')})
})
