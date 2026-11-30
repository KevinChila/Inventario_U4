import { defineStore } from 'pinia'
import { ref } from 'vue'
export const useUi=defineStore('ui',()=>{
  const toasts=ref([]),online=ref(navigator.onLine),connected=ref(false)
  function notify(message,type='success'){const id=Date.now()+Math.random();toasts.value.push({id,message,type});setTimeout(()=>{toasts.value=toasts.value.filter(x=>x.id!==id)},5000)}
  return {toasts,online,connected,notify}
})
