import {describe,it,expect} from 'vitest'
import {money,validateProduct,validateImage,imageUrl} from './product'
describe('validaciones de productos',()=>{
  it('acepta precio cero y datos válidos',()=>expect(validateProduct({nombre:' Teclado ',descripcion:'USB',precio:0})).toEqual({}))
  it.each(['',-1,'abc',Infinity])('rechaza precio inválido %s',precio=>expect(validateProduct({nombre:'A',descripcion:'B',precio}).precio).toBeTruthy())
  it('exige nombre y descripción y limita su longitud',()=>{expect(validateProduct({nombre:' ',descripcion:'',precio:1})).toHaveProperty('nombre');expect(validateProduct({nombre:'x'.repeat(121),descripcion:'x'.repeat(1001),precio:1})).toHaveProperty('descripcion')})
  it('valida el tipo y tamaño de imagen',()=>{expect(validateImage({type:'image/svg+xml',size:10})).toBeTruthy();expect(validateImage({type:'image/png',size:2097153})).toBeTruthy();expect(validateImage({type:'image/png',size:1024})).toBe('')})
  it('formatea precios y proporciona respaldo de imagen',()=>{expect(money(12.5)).toContain('12,50');expect(imageUrl('')).toBe('/placeholder.svg');expect(imageUrl('../foto.png')).toBe('/uploads/foto.png')})
})
