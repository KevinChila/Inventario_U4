<script setup>defineProps({loading:Boolean,error:String,empty:Boolean,message:{type:String,default:'Todavía no hay productos registrados.'}});defineEmits(['retry'])</script>
<template>
  <div v-if="loading" class="skeleton-grid" aria-label="Cargando datos" role="status"><div v-for="n in 3" :key="n" class="skeleton"></div><span class="sr-only">Cargando…</span></div>
  <div v-else-if="error" class="empty-state" role="alert"><h2>No pudimos cargar los datos</h2><p>{{error}}</p><button class="btn" @click="$emit('retry')">Volver a intentar</button></div>
  <div v-else-if="empty" class="empty-state"><div class="empty-symbol">◇</div><h2>{{message}}</h2><p>Los productos que registres aparecerán aquí.</p><slot /></div>
</template>
