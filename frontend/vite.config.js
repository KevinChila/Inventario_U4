import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { resolveBackendOrigin } from './src/services/backendUrl.js'
export default defineConfig(({ command, mode }) => {
  if (command === 'build') resolveBackendOrigin(loadEnv(mode, process.cwd()).VITE_API_URL, true)
  return {
  plugins: [vue(), tailwindcss(), VitePWA({
    registerType: 'prompt', includeAssets: ['favicon.svg', 'placeholder.svg'],
    manifest: {name:'Inventario · Gestión de productos', short_name:'Inventario', lang:'es', description:'Panel de gestión de productos', theme_color:'#0f766e', background_color:'#f5f7fa', display:'standalone', start_url:'/', scope:'/', icons:[{src:'/icon-192.png',sizes:'192x192',type:'image/png',purpose:'any'},{src:'/icon-512.png',sizes:'512x512',type:'image/png',purpose:'any maskable'}]},
    workbox: {globPatterns:['**/*.{js,css,html,svg,png,woff2}'], navigateFallback:'/index.html', navigateFallbackDenylist:[/^\/api\//,/^\/uploads\//,/^\/socket.io\//], runtimeCaching:[], cleanupOutdatedCaches:true}
  })],
  server:{port:5173, strictPort:true, proxy:{'/api':'http://127.0.0.1:3000','/uploads':'http://127.0.0.1:3000','/socket.io':{target:'http://127.0.0.1:3000',ws:true}}},
  preview:{port:4173, strictPort:true, proxy:{'/api':'http://127.0.0.1:3000','/uploads':'http://127.0.0.1:3000','/socket.io':{target:'http://127.0.0.1:3000',ws:true}}},
  test:{environment:'jsdom',include:['src/**/*.test.js'],restoreMocks:true}
  }
})
