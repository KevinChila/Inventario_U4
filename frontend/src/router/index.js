import { createRouter,createWebHistory } from 'vue-router'
import { useAuth } from '../stores/auth'
export const router=createRouter({history:createWebHistory(),routes:[
  {path:'/',redirect:'/dashboard'},
  {path:'/acceso',component:()=>import('../views/AuthView.vue'),meta:{public:true}},
  {path:'/registro',component:()=>import('../views/AuthView.vue'),meta:{public:true}},
  {path:'/dashboard',component:()=>import('../views/DashboardView.vue')},
  {path:'/productos-spa',component:()=>import('../views/ProductsView.vue')},
  {path:'/productos-spa/nuevo',component:()=>import('../views/ProductFormView.vue')},
  {path:'/productos-spa/:id/editar',component:()=>import('../views/ProductFormView.vue')},
  {path:'/productos-spa/:id',component:()=>import('../views/ProductDetailView.vue')},
  {path:'/cuenta',component:()=>import('../views/AccountView.vue')},
  {path:'/:pathMatch(.*)*',redirect:'/dashboard'}
]})
router.beforeEach(to=>{const auth=useAuth();if(!to.meta.public&&auth.expired()){auth.logout();return {path:'/acceso',query:{redirect:to.fullPath}}}if(to.meta.public&&auth.token&&!auth.expired())return '/dashboard'})
