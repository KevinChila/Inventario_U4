<script setup>
import {ref,watch,onMounted,onBeforeUnmount,nextTick} from 'vue'
import {useRoute,useRouter} from 'vue-router'
import {useAuth} from './stores/auth'
import {useUi} from './stores/ui'
import {startRealtime,stopRealtime} from './services/realtime'
import Icon from './components/AppIcon.vue'
import { useRegisterSW } from 'virtual:pwa-register/vue'
const route=useRoute(),router=useRouter(),auth=useAuth(),ui=useUi(),mobile=ref(false),dark=ref(localStorage.getItem('theme')==='dark'),install=ref(null),narrow=ref(window.innerWidth<=720)
const {needRefresh,offlineReady,updateServiceWorker}=useRegisterSW()
watch(dark,v=>{document.documentElement.classList.toggle('dark',v);localStorage.setItem('theme',v?'dark':'light')},{immediate:true})
watch(()=>auth.token,token=>{if(token)startRealtime(token,ui,()=>{if(auth.expired()){auth.logout();router.replace('/acceso');return true}return false});else{stopRealtime();ui.connected=false}},{immediate:true})
watch(()=>route.fullPath,async()=>{mobile.value=false;await nextTick();document.querySelector('main')?.focus()})
function connectivity(){ui.online=navigator.onLine}
function resize(){narrow.value=window.innerWidth<=720}
function installPrompt(e){e.preventDefault();install.value=e}
async function installApp(){await install.value.prompt();install.value=null}
function logout(){auth.logout();router.push('/acceso')}
let timer
onMounted(()=>{window.addEventListener('resize',resize);window.addEventListener('online',connectivity);window.addEventListener('offline',connectivity);window.addEventListener('beforeinstallprompt',installPrompt);timer=setInterval(()=>{if(auth.token&&auth.expired()){logout();ui.notify('Tu sesión ha vencido.','error')}},15000)})
onBeforeUnmount(()=>{stopRealtime();clearInterval(timer);window.removeEventListener('resize',resize);window.removeEventListener('online',connectivity);window.removeEventListener('offline',connectivity);window.removeEventListener('beforeinstallprompt',installPrompt)})
const links=[{to:'/dashboard',icon:'dashboard',label:'Dashboard'},{to:'/productos-spa',icon:'products',label:'Productos'},{to:'/cuenta',icon:'account',label:'Mi cuenta'}]
</script>
<template>
  <a href="#contenido" class="skip-link">Saltar al contenido</a>
  <div v-if="!ui.online" class="offline-banner" role="status"><Icon name="offline" :size="17" />Sin conexión. La interfaz está disponible; las operaciones requieren conexión.</div>
  <div v-if="needRefresh" class="update-banner" role="status">Hay una nueva versión disponible. <button @click="updateServiceWorker(true)">Actualizar aplicación</button><button aria-label="Cerrar aviso de actualización" @click="needRefresh=false">×</button></div>
  <div v-else-if="offlineReady" class="update-banner" role="status">La interfaz ya está disponible sin conexión.<button aria-label="Cerrar aviso" @click="offlineReady=false">×</button></div>
  <template v-if="!route.meta.public">
  <div v-if="mobile" class="mobile-backdrop" @click="mobile=false"></div>
  <aside :class="['sidebar',{open:mobile}]" :inert="narrow&&!mobile" @keydown.esc="mobile=false">
    <RouterLink class="brand" to="/dashboard"><span class="brand-icon"><Icon name="box" :size="27" /></span><span>inventario<span class="brand-sub">PANEL DE GESTIÓN</span></span></RouterLink>
    <button class="icon-btn close-nav" aria-label="Cerrar navegación" @click="mobile=false"><Icon name="close" /></button>
    <div class="nav-caption">ESPACIO DE TRABAJO</div>
    <nav aria-label="Navegación principal"><RouterLink v-for="link in links" :key="link.to" :to="link.to" class="nav-link" @click="mobile=false"><Icon :name="link.icon" />{{link.label}}</RouterLink></nav>
    <div class="sidebar-bottom"><div class="connection"><span :class="['status-dot',{active:ui.connected}]"></span>{{ui.connected?'Actualización en tiempo real':'Conectando con el servidor'}}</div><button class="theme-btn" @click="dark=!dark"><Icon :name="dark?'sun':'moon'" />{{dark?'Tema claro':'Tema oscuro'}}</button><button v-if="install" class="theme-btn" @click="installApp"><Icon name="download" />Instalar aplicación</button><div class="sidebar-user"><span class="avatar">{{auth.user?.email?.slice(0,1).toUpperCase()||'U'}}</span><div><strong>Mi cuenta</strong><small>{{auth.user?.email}}</small></div><button class="icon-btn" aria-label="Cerrar sesión" @click="logout"><Icon name="logout" :size="18" /></button></div></div>
  </aside>
  <div class="app-content"><header class="topbar"><div class="flex items-center gap-3"><button class="icon-btn mobile-toggle" aria-label="Abrir navegación" :aria-expanded="mobile" @click="mobile=!mobile"><Icon name="menu" /></button><span class="breadcrumb">Espacio de trabajo <span>/</span> <strong>{{route.path.startsWith('/productos-spa')?'Productos':route.path==='/cuenta'?'Mi cuenta':'Dashboard'}}</strong></span></div><span class="top-badge"><span class="status-dot active"></span>Inventario general</span></header><main id="contenido" tabindex="-1"><RouterView :key="route.path" /></main><footer class="app-footer">Inventario · Gestión de productos<span>Organizado. Conectado. A tu alcance.</span></footer></div>
  </template>
  <main v-else id="contenido" tabindex="-1" class="auth-main"><RouterView :key="route.path" /><button class="auth-theme icon-btn" :aria-label="dark?'Activar tema claro':'Activar tema oscuro'" @click="dark=!dark"><Icon :name="dark?'sun':'moon'" /></button></main>
  <div class="toast-stack" aria-live="polite" aria-atomic="false"><div v-for="toast in ui.toasts" :key="toast.id" :class="['toast',toast.type]"><Icon :name="toast.type==='error'?'close':'check'" />{{toast.message}}<button class="icon-btn" aria-label="Cerrar notificación" @click="ui.toasts=ui.toasts.filter(x=>x.id!==toast.id)">×</button></div></div>
</template>
