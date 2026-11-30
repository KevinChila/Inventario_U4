import { backendOrigin } from '../services/backendUrl'
export const money=value=>new Intl.NumberFormat('es-EC',{style:'currency',currency:'USD'}).format(Number(value)||0)
export const date=value=>new Intl.DateTimeFormat('es-EC',{dateStyle:'medium',timeStyle:'short'}).format(new Date(value))
export function imageUrl(value){
  const filename = value?.split(/[\\/]/).pop()
  return filename && filename !== '.' && filename !== '..'
    ? `${backendOrigin}/uploads/${encodeURIComponent(filename)}`
    : '/placeholder.svg'
}
export function validateProduct(product){
  const errors={}
  if(!product.nombre?.trim()||product.nombre.trim().length>120)errors.nombre='Introduce un nombre de 1 a 120 caracteres.'
  if(!product.descripcion?.trim()||product.descripcion.trim().length>1000)errors.descripcion='Introduce una descripción de 1 a 1000 caracteres.'
  if(String(product.precio).trim()===''||!Number.isFinite(Number(product.precio))||Number(product.precio)<0)errors.precio='Introduce un precio mayor o igual a cero.'
  return errors
}
export function validateImage(file){if(!file)return '';if(!['image/jpeg','image/png','image/webp'].includes(file.type))return 'Selecciona una imagen PNG, JPG o WebP.';if(file.size>2*1024*1024)return 'La imagen debe pesar como máximo 2 MB.';return ''}
