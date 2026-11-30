<script setup>
import {useRouter} from 'vue-router'
import {useAuth} from '../stores/auth'
import Icon from '../components/AppIcon.vue'
const auth=useAuth(),router=useRouter()
function logout(){auth.logout();router.push('/acceso')}
</script>
<template><div class="page-heading"><div><div class="eyebrow">TU PERFIL</div><h1>Mi cuenta</h1><p>Consulta los datos de tu sesión.</p></div></div><section class="panel account-panel"><div class="account-header"><span class="avatar large">{{auth.user?.email?.slice(0,1).toUpperCase()}}</span><div><h2>Información de la cuenta</h2><p class="muted">Acceso al sistema de inventario</p></div></div><dl><dt>Correo electrónico</dt><dd>{{auth.user?.email}}</dd><dt>Sesión</dt><dd>Activa durante una hora o hasta cerrar esta pestaña.</dd></dl><p class="notice">Por seguridad, cierra tu sesión si utilizas un equipo compartido.</p><button class="btn secondary danger-text" @click="logout"><Icon name="logout" :size="18" />Cerrar sesión</button></section></template>
