import {describe,it,expect} from 'vitest'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
const {validate}=require('../../../backend/services/productValidation.js')
describe('validación del backend sin MongoDB',()=>{
  it('rechaza precio vacío, booleano y negativo',()=>{for(const precio of ['',true,-1])expect(typeof validate({nombre:'A',descripcion:'B',precio})).toBe('string')})
  it('admite campos parciales y descarta campos ajenos',()=>{expect(validate({precio:0,stock:20},true)).toEqual({precio:0});expect(typeof validate({nombre:'A'})).toBe('string')})
})
