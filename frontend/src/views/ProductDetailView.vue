<script setup>
import {onMounted,watch,ref} from 'vue'
import {useRoute,useRouter} from 'vue-router'
import {useResource} from '../composables/useResource'
import {request} from '../services/http'
import {revision} from '../services/realtime'
import {useUi} from '../stores/ui'
import {money,date,imageUrl} from '../utils/product'
import Icon from '../components/AppIcon.vue'
import ResourceState from '../components/ResourceState.vue'
import ConfirmDialog from '../components/ConfirmDialog.vue'
const route=useRoute(),router=useRouter(),ui=useUi(),confirm=ref(false),busy=ref(false),deleteError=ref('')
const {data,loading,error,load}=useResource(signal=>request(`/products/${route.params.id}`,{signal}))
onMounted(load);watch(revision,load);watch(()=>ui.online,v=>{if(v)load()})
async function remove(){busy.value=true;try{await request(`/products/${route.params.id}`,{method:'DELETE'});confirm.value=false;ui.notify('Producto eliminado.');router.push('/productos-spa')}catch(e){deleteError.value=e.message}finally{busy.value=false}}
</script>
<template><RouterLink to="/productos-spa" class="back-link"><Icon name="back" :size="17" />Volver a productos</RouterLink><div class="page-heading"><div><div class="eyebrow">TU INVENTARIO</div><h1>Detalle del producto</h1><p>Consulta la información completa del producto.</p></div></div><ResourceState :loading="loading" :error="error" @retry="load" /><article v-if="data&&!loading&&!error" class="detail-panel panel"><img class="detail-image" :src="imageUrl(data.data.imagen)" :alt="data.data.nombre" @error="e=>e.target.src='/placeholder.svg'" /><div class="detail-body"><span class="eyebrow">PRODUCTO</span><h2>{{data.data.nombre}}</h2><strong class="detail-price">{{money(data.data.precio)}} <small>USD</small></strong><h3>Descripción</h3><p class="detail-description">{{data.data.descripcion}}</p><dl><div><dt>Fecha de registro</dt><dd>{{date(data.data.createdAt)}}</dd></div><div><dt>Última actualización</dt><dd>{{date(data.data.updatedAt)}}</dd></div></dl><div class="flex flex-wrap gap-3 mt-6"><RouterLink :to="`/productos-spa/${data.data._id}/editar`" class="btn" :aria-disabled="!ui.online" @click="e=>{if(!ui.online)e.preventDefault()}"><Icon name="edit" :size="17" />Editar producto</RouterLink><button class="btn secondary danger-text" :disabled="!ui.online" @click="confirm=true;deleteError=''"><Icon name="delete" :size="17" />Eliminar</button></div></div></article><ConfirmDialog v-if="confirm&&data" :product="data.data" :busy="busy" :error="deleteError" @cancel="confirm=false" @confirm="remove" /></template>
