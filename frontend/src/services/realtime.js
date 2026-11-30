import { io } from 'socket.io-client'
import { ref } from 'vue'
import { request } from './http'
import { backendOrigin } from './backendUrl'
export const revision=ref(0)
let socket
export function stopRealtime(){socket?.removeAllListeners();socket?.disconnect();socket=null}
export function startRealtime(token,ui,onExpired){
  stopRealtime()
  socket=io(backendOrigin || undefined,{auth:{token},autoConnect:true})
  socket.on('connect',()=>{ui.connected=true;revision.value++})
  socket.on('disconnect',()=>{ui.connected=false})
  socket.on('connect_error',()=>{ui.connected=false;request('/health').catch(()=>{});if(onExpired())stopRealtime()})
  for(const event of ['product:created','product:updated','product:deleted'])socket.on(event,()=>revision.value++)
}
