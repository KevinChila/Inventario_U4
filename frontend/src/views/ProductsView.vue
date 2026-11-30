<script setup>
import {ref,watch,onMounted,onBeforeUnmount,computed} from 'vue'
import Icon from '../components/AppIcon.vue'
import ProductCard from '../components/ProductCard.vue'
import ResourceState from '../components/ResourceState.vue'
import ConfirmDialog from '../components/ConfirmDialog.vue'
import {request} from '../services/http'
import {useResource} from '../composables/useResource'
import {revision} from '../services/realtime'
import {useUi} from '../stores/ui'
const ui=useUi(),search=ref(''),query=ref(''),sort=ref('recent'),limit=ref(6),page=ref(1),selected=ref(null),busy=ref(false),deleteError=ref('')
let debounce
const {data,loading,error,load}=useResource(signal=>request(`/products?${new URLSearchParams({search:query.value,sort:sort.value,limit:limit.value,page:page.value})}`,{signal}))
const meta=computed(()=>data.value?.meta||{total:0,pages:0})
const pages=computed(()=>{const n=meta.value.pages;const start=Math.max(1,Math.min(page.value-2,n-4));return Array.from({length:Math.min(5,n)},(_,i)=>start+i)})
watch(search,v=>{clearTimeout(debounce);debounce=setTimeout(()=>{query.value=v;page.value=1},300)})
watch([query,sort,limit],()=>{page.value=1})
watch([query,sort,limit,page,revision],load)
watch(()=>ui.online,v=>{if(v)load()})
watch(data,v=>{if(v&&page.value>Math.max(1,v.meta.pages))page.value=Math.max(1,v.meta.pages)})
onMounted(load);onBeforeUnmount(()=>clearTimeout(debounce))
async function remove(){busy.value=true;deleteError.value='';try{await request(`/products/${selected.value._id}`,{method:'DELETE'});selected.value=null;ui.notify('Producto eliminado.');await load()}catch(e){deleteError.value=e.message}finally{busy.value=false}}
</script>
<template><div class="page-heading"><div><div class="eyebrow">TU INVENTARIO</div><h1>Productos <span v-if="data" class="count-badge">{{meta.total}}</span></h1><p>Organiza, consulta y administra todos tus productos.</p></div><RouterLink to="/productos-spa/nuevo" class="btn" :aria-disabled="!ui.online" @click="e=>{if(!ui.online)e.preventDefault()}"><Icon name="plus" :size="19" />Nuevo producto</RouterLink></div><section class="filter-bar" aria-label="Filtros de productos"><div class="search-field"><Icon name="search" :size="19" /><label class="sr-only" for="search">Buscar por nombre o descripción</label><input id="search" v-model="search" type="search" placeholder="Buscar por nombre o descripción…" maxlength="200" /></div><div class="filter-select"><label for="sort">Ordenar por</label><select id="sort" v-model="sort"><option value="recent">Más recientes</option><option value="oldest">Más antiguos</option><option value="price_asc">Precio menor a mayor</option><option value="price_desc">Precio mayor a menor</option></select></div><div class="filter-select"><label for="limit">Mostrar</label><select id="limit" v-model.number="limit"><option :value="6">6 por página</option><option :value="12">12 por página</option><option :value="24">24 por página</option></select></div></section><ResourceState :loading="loading" :error="error" :empty="!!data&&!data.data.length" :message="query?'No hay resultados para esta búsqueda.':'Tu inventario comienza aquí.'" @retry="load"><RouterLink v-if="!query" class="btn" to="/productos-spa/nuevo"><Icon name="plus" :size="18" />Registrar primer producto</RouterLink></ResourceState><template v-if="data&&!loading&&!error&&data.data.length"><div class="product-grid"><ProductCard v-for="p in data.data" :key="p._id" :product="p" :disabled="!ui.online" @delete="p=>{selected=p;deleteError=''}" /></div><div class="pagination"><p>Mostrando <strong>{{(page-1)*limit+1}}–{{Math.min(page*limit,meta.total)}}</strong> de <strong>{{meta.total}}</strong> productos</p><nav aria-label="Paginación"><button class="page-btn" :disabled="page<=1" @click="page--"><Icon name="left" :size="17" /><span class="pagination-word">Anterior</span></button><button v-for="n in pages" :key="n" :class="['page-btn',{current:n===page}]" :aria-current="n===page?'page':undefined" :aria-label="`Página ${n}`" @click="page=n">{{n}}</button><button class="page-btn" :disabled="page>=meta.pages" @click="page++"><span class="pagination-word">Siguiente</span><Icon name="right" :size="17" /></button></nav></div></template><ConfirmDialog v-if="selected" :product="selected" :busy="busy" :error="deleteError" @cancel="selected=null" @confirm="remove" /></template>
