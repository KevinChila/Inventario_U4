import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import {router} from './router'
import {useAuth} from './stores/auth'
import {useUi} from './stores/ui'
import {configureHttp} from './services/http'
import './assets/main.css'
const app=createApp(App).use(createPinia())
const auth=useAuth(),ui=useUi()
configureHttp({getToken:()=>auth.token,onUnauthorized:()=>{if(auth.token){auth.logout();ui.notify('Tu sesión ha vencido. Inicia sesión de nuevo.','error');router.replace('/acceso')}}})
app.use(router).mount('#app')
