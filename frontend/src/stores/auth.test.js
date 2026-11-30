import {beforeEach,it,expect,vi} from 'vitest'
import {createPinia,setActivePinia} from 'pinia'
import {useAuth} from './auth'
vi.mock('../services/http',()=>({request:vi.fn()}))
import {request} from '../services/http'
beforeEach(()=>{sessionStorage.clear();setActivePinia(createPinia());vi.clearAllMocks()})
it('guarda token y usuario únicamente en sessionStorage',async()=>{request.mockResolvedValue({data:{token:'jwt',user:{email:'a@b.com'}}});const auth=useAuth();await auth.login('a@b.com','password');expect(auth.token).toBe('jwt');expect(sessionStorage.getItem('token')).toBe('jwt');auth.logout();expect(sessionStorage.getItem('token')).toBeNull();expect(auth.user).toBeNull()})
it('registra y luego inicia sesión',async()=>{request.mockResolvedValueOnce({data:{}}).mockResolvedValueOnce({data:{token:'jwt',user:{email:'a@b.com'}}});await useAuth().register('a@b.com','password');expect(request.mock.calls[0][0]).toBe('/auth/register');expect(request.mock.calls[1][0]).toBe('/auth/login')})
it('detecta tokens expirados o inválidos',()=>{const auth=useAuth();auth.token='invalido';expect(auth.expired()).toBe(true);auth.token='a.'+btoa(JSON.stringify({exp:1}))+'.x';expect(auth.expired()).toBe(true);auth.token='a.'+btoa(JSON.stringify({exp:Date.now()/1000+100}))+'.x';expect(auth.expired()).toBe(false)})
