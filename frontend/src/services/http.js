import { backendOrigin } from './backendUrl'
export class HttpError extends Error { constructor(message,status=0){super(message);this.status=status} }
let getToken=()=>null, unauthorized=()=>{}
export function configureHttp(options){getToken=options.getToken;unauthorized=options.onUnauthorized}
export async function request(path,{body,headers={},...options}={}){
  const token=getToken()
  const multipart=body instanceof FormData
  try {
    const response=await fetch(`${backendOrigin}/api${path}`,{...options,cache:'no-store',credentials:'same-origin',headers:{...(token?{Authorization:`Bearer ${token}`} : {}),...(!multipart&&body!==undefined?{'Content-Type':'application/json'}:{}),...headers},body:body===undefined?undefined:multipart?body:JSON.stringify(body)})
    if(response.status===401) unauthorized()
    if(response.status===204) return null
    let payload
    try {payload=await response.json()}catch{throw new HttpError('El servidor devolvió una respuesta no válida.',response.status)}
    if(!response.ok)throw new HttpError(payload.error?.message||'No se pudo completar la operación.',response.status)
    return payload
  }catch(error){
    if(error.name==='AbortError'||error instanceof HttpError)throw error
    throw new HttpError('No se pudo conectar con el servidor. Comprueba tu conexión e inténtalo de nuevo.')
  }
}
