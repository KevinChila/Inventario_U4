<script setup>
import {LayoutDashboard,Package,UserRound,Plus,Search,ChevronLeft,ChevronRight,MoreHorizontal,Sun,Moon,LogOut,Menu,X,ArrowLeft,ArrowRight,Check,ImagePlus,WifiOff,RefreshCw,Box,TrendingUp,DollarSign,ArrowDown,ArrowUp,Eye,Pencil,Trash2,Download} from 'lucide-vue-next'
defineProps({name:String,size:{type:Number,default:20}})
const icons={dashboard:LayoutDashboard,products:Package,account:UserRound,plus:Plus,search:Search,left:ChevronLeft,right:ChevronRight,more:MoreHorizontal,sun:Sun,moon:Moon,logout:LogOut,menu:Menu,close:X,back:ArrowLeft,forward:ArrowRight,check:Check,image:ImagePlus,offline:WifiOff,refresh:RefreshCw,box:Box,trend:TrendingUp,dollar:DollarSign,down:ArrowDown,up:ArrowUp,eye:Eye,edit:Pencil,delete:Trash2,download:Download}
</script>
<template><component :is="icons[name]||icons.box" :size="size" :stroke-width="1.8" aria-hidden="true" /></template>
