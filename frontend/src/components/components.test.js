import {it,expect,vi} from 'vitest'
import {mount} from '@vue/test-utils'
import ResourceState from './ResourceState.vue'
import ProductCard from './ProductCard.vue'
it('muestra estados vacío, carga y error con reintento',async()=>{const wrapper=mount(ResourceState,{props:{empty:true}});expect(wrapper.text()).toContain('Todavía no hay productos');await wrapper.setProps({loading:true});expect(wrapper.attributes('role')).toBe('status');await wrapper.setProps({loading:false,error:'Error de red'});expect(wrapper.text()).toContain('Error de red');await wrapper.find('button').trigger('click');expect(wrapper.emitted('retry')).toHaveLength(1)})
it('muestra datos de tarjeta y emite eliminación',async()=>{const wrapper=mount(ProductCard,{props:{product:{_id:'1',nombre:'Monitor',descripcion:'Pantalla',precio:12}},global:{stubs:{RouterLink:{template:'<a><slot /></a>'}}}});expect(wrapper.text()).toContain('Monitor');await wrapper.find('[aria-expanded]').trigger('click');await wrapper.find('.dropdown button').trigger('click');expect(wrapper.emitted('delete')[0][0]._id).toBe('1')})
