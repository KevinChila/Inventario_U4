<script setup>
import {ref,onMounted,onBeforeUnmount} from 'vue'
const props=defineProps({product:Object,busy:Boolean,error:String});const emit=defineEmits(['cancel','confirm']);const dialog=ref();let previous
onMounted(()=>{previous=document.activeElement;dialog.value.showModal()})
onBeforeUnmount(()=>previous?.focus())
</script>
<template><dialog ref="dialog" class="confirm-dialog" aria-labelledby="confirm-title" @cancel.prevent="!busy&&emit('cancel')"><div class="danger-symbol">!</div><h2 id="confirm-title">¿Eliminar producto?</h2><p>Se eliminará permanentemente <strong>{{product.nombre}}</strong>. Esta acción no se puede deshacer.</p><p v-if="error" role="alert" class="field-error">{{error}}</p><div class="dialog-actions"><button autofocus class="btn secondary" :disabled="busy" @click="emit('cancel')">Cancelar</button><button class="btn danger" :disabled="busy" @click="emit('confirm')">{{busy?'Eliminando…':'Sí, eliminar'}}</button></div></dialog></template>
