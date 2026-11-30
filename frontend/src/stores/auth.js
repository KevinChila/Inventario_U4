import { defineStore } from 'pinia'
import { ref } from 'vue'
import { request } from '../services/http'
export const useAuth=defineStore('auth',()=>{
  const token=ref(sessionStorage.getItem('token')||'')
  let initial=null
  try{initial=JSON.parse(sessionStorage.getItem('user')||'null')}catch{}
  const user=ref(initial)
  function logout(){token.value='';user.value=null;sessionStorage.removeItem('token');sessionStorage.removeItem('user')}
  async function login(email,password){const {data}=await request('/auth/login',{method:'POST',body:{email,password}});token.value=data.token;user.value=data.user;sessionStorage.setItem('token',data.token);sessionStorage.setItem('user',JSON.stringify(data.user))}
  async function register(email,password){await request('/auth/register',{method:'POST',body:{email,password}});await login(email,password)}
  function expired(){try{return !token.value||JSON.parse(atob(token.value.split('.')[1])).exp*1000<=Date.now()}catch{return true}}
  return {token,user,login,register,logout,expired}
})
