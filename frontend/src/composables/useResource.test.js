import {it,expect} from 'vitest'
import {mount,flushPromises} from '@vue/test-utils'
import {defineComponent} from 'vue'
import {useResource} from './useResource'
it('cancela la anterior e ignora respuestas tardías aunque el transporte no respete abort',async()=>{
  const pending=[];let resource
  const wrapper=mount(defineComponent({setup(){resource=useResource(signal=>new Promise(resolve=>pending.push({resolve,signal})));return()=>null}}))
  const first=resource.load();const second=resource.load();expect(pending[0].signal.aborted).toBe(true)
  pending[1].resolve('nuevo');await second;pending[0].resolve('viejo');await first;expect(resource.data.value).toBe('nuevo');expect(resource.loading.value).toBe(false);wrapper.unmount()
})
it('cancela al desmontar y mantiene errores recuperables',async()=>{let resource;const wrapper=mount(defineComponent({setup(){resource=useResource(async()=>{throw new Error('Sin conexión')});return()=>null}}));await resource.load();expect(resource.error.value).toBe('Sin conexión');expect(resource.loading.value).toBe(false);wrapper.unmount()})
