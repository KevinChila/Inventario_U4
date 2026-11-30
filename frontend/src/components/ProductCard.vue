<script setup>
import {ref} from 'vue'
import Icon from './AppIcon.vue'
import {money,imageUrl} from '../utils/product'
defineProps({product:{type:Object,required:true},disabled:Boolean});defineEmits(['delete'])
const opened=ref(false)
</script>
<template><article class="product-card">
  <RouterLink :to="`/productos-spa/${product._id}`" class="product-image" tabindex="-1" aria-hidden="true"><img :src="imageUrl(product.imagen)" alt="" loading="lazy" @error="e=>e.target.src='/placeholder.svg'" /></RouterLink>
  <div class="product-body"><div class="flex items-start justify-between gap-2"><h2><RouterLink :to="`/productos-spa/${product._id}`">{{product.nombre}}</RouterLink></h2>
  <div class="card-menu" @focusout="e=>{if(!e.currentTarget.contains(e.relatedTarget))opened=false}" @keydown.esc="opened=false"><button class="icon-btn" :aria-label="`Acciones de ${product.nombre}`" :aria-expanded="opened" @click="opened=!opened"><Icon name="more" /></button><div v-if="opened" class="dropdown"><RouterLink :to="`/productos-spa/${product._id}`"><Icon name="eye" />Ver detalles</RouterLink><RouterLink :to="`/productos-spa/${product._id}/editar`" :aria-disabled="disabled" @click="e=>{if(disabled)e.preventDefault()}"><Icon name="edit" />Editar</RouterLink><button :disabled="disabled" class="danger-text" @click="opened=false;$emit('delete',product)"><Icon name="delete" />Eliminar</button></div></div></div>
  <p class="product-description">{{product.descripcion}}</p><div class="product-footer"><strong>{{money(product.precio)}}</strong><span>USD</span></div></div>
</article></template>
