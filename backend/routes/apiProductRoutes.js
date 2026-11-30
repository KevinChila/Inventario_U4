const express = require('express');
const mongoose = require('mongoose');
const Product = require('../models/Product');
const requireJwt = require('../middleware/requireJwt');
const {validate}=require('../services/productValidation');
const {upload,saveImage,removeImage}=require('../middleware/upload');
const router=express.Router();
router.use(requireJwt);
const fail=(res,status,message)=>res.status(status).json({error:{code:status===404?'NOT_FOUND':'VALIDATION_ERROR',message}});
router.get('/stats',async(req,res,next)=>{
  try {
    const [summary,recent,activity]=await Promise.all([
      Product.aggregate([{$group:{_id:null,total:{$sum:1},average:{$avg:'$precio'},min:{$min:'$precio'},max:{$max:'$precio'}}}]),
      Product.find().sort({createdAt:-1,_id:-1}).limit(5).lean(),
      Product.find().sort({updatedAt:-1,_id:-1}).limit(8).lean()
    ]);
    res.json({data:{...(summary[0]||{total:0,average:0,min:0,max:0}),recent,activity}});
  }catch(e){next(e);}
});
router.get('/',async(req,res,next)=>{
  try {
    const page=Math.min(100000,Math.max(1,parseInt(req.query.page,10)||1));
    const limit=Math.min(100,Math.max(1,parseInt(req.query.limit,10)||12));
    const search=typeof req.query.search==='string'?req.query.search.trim().slice(0,200):'';
    const escaped=search.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    const query=search?{$or:[{nombre:{$regex:escaped,$options:'i'}},{descripcion:{$regex:escaped,$options:'i'}}]}:{};
    const sort={recent:{createdAt:-1,_id:-1},oldest:{createdAt:1,_id:1},price_asc:{precio:1,_id:1},price_desc:{precio:-1,_id:-1}}[req.query.sort]||{createdAt:-1,_id:-1};
    const [data,total]=await Promise.all([Product.find(query).sort(sort).skip((page-1)*limit).limit(limit).lean(),Product.countDocuments(query)]);
    res.json({data,meta:{page,limit,total,pages:Math.ceil(total/limit)}});
  }catch(e){next(e);}
});
router.param('id',(req,res,next,id)=>mongoose.isObjectIdOrHexString(id)?next():fail(res,400,'ID inválido.'));
router.get('/:id',async(req,res,next)=>{try{const item=await Product.findById(req.params.id).lean();return item?res.json({data:item}):fail(res,404,'Producto no encontrado.');}catch(e){next(e);}});
router.post('/',upload.single('imagen'),async(req,res,next)=>{
  let image;
  try{
    const data=validate(req.body||{});if(typeof data==='string')return fail(res,400,data);
    image=await saveImage(req.file);if(image)data.imagen=image;
    const item=await Product.create(data);
    image = undefined;
    req.app.get('io').emit('product:created',{id:item.id,nombre:item.nombre});
    res.status(201).location(`/api/products/${item.id}`).json({data:item});
  }catch(e){await removeImage(image);next(e);}
});
router.patch('/:id',upload.single('imagen'),async(req,res,next)=>{
  let image;
  try{
    const data=validate(req.body||{},true);if(typeof data==='string')return fail(res,400,data);
    if(!Object.keys(data).length&&!req.file)return fail(res,400,'Debe enviar al menos un campo modificable.');
    image = await saveImage(req.file);
    if (image) data.imagen = image;
    const previous = await Product.findByIdAndUpdate(req.params.id, data, { runValidators: true });
    if (!previous) {
      await removeImage(image);
      return fail(res,404,'Producto no encontrado.');
    }
    if (image) await removeImage(previous.imagen);
    image = undefined;
    const item = await Product.findById(previous.id);
    if (!item) return fail(res,404,'Producto no encontrado.');
    req.app.get('io').emit('product:updated',{id:item.id,nombre:item.nombre});res.json({data:item});
  }catch(e){await removeImage(image);next(e);}
});
router.delete('/:id',async(req,res,next)=>{try{const item=await Product.findByIdAndDelete(req.params.id);if(!item)return fail(res,404,'Producto no encontrado.');await removeImage(item.imagen);req.app.get('io').emit('product:deleted',{id:item.id});res.status(204).end();}catch(e){next(e);}});
module.exports=router;
