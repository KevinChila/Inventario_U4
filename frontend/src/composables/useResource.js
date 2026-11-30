import { ref, onBeforeUnmount } from 'vue'
export function useResource(fetcher){
  const data=ref(null),loading=ref(false),error=ref('')
  let controller,version=0
  async function load(){
    const current=++version
    controller?.abort();controller=new AbortController()
    loading.value=true;error.value=''
    try{const result=await fetcher(controller.signal);if(current===version)data.value=result}
    catch(e){if(current===version&&e.name!=='AbortError')error.value=e.message}
    finally{if(current===version)loading.value=false}
  }
  onBeforeUnmount(()=>{version++;controller?.abort()})
  return {data,loading,error,load}
}
