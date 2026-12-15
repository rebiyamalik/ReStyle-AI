import {app,verify,fail} from './_firebase.js';
import {categories as productCategories} from '../src/catalog.js';
const categories=productCategories.slice(1);
const styles=['Casual','Formal','Elegant','Vintage','Streetwear','Minimalist'];
const allowedStatus={Placed:['Confirmed','Cancelled'],Confirmed:['Dispatched','Cancelled'],Dispatched:['Delivered','Cancelled'],Delivered:['Returned'],Cancelled:[],Returned:[]};
const validMoney=n=>Number.isSafeInteger(n)&&n>=0&&n<=100000000;
export default async function handler(req,res){
try{
 await verify(req,true);
 res.setHeader('Cache-Control','private, no-store');
 const db=app().firestore();
 if(req.method==='GET'){
   const snap=await db.collection('orders').orderBy('createdAt','desc').limit(200).get();
   return res.status(200).json({orders:snap.docs.map(d=>({id:d.id,...d.data(),createdAt:undefined,deliveredAt:undefined})),notice:'Admin orders, newest 200 only'});
 }
 if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
 const {action,product,id,status}=req.body||{};
 if(action==='saveProduct'){
  if(!product||typeof product.name!=='string'||product.name.trim().length<3||product.name.length>140||
  !categories.includes(product.category)||!styles.includes(product.style)||
  !['Men','Women','Unisex'].includes(product.gender)||!Number.isSafeInteger(product.price)||
  product.price<1||!Number.isInteger(product.stock)||product.stock<0||product.stock>100000||
  !validMoney(product.cost))throw Error('Invalid product name, category, price, cost or stock');
  if(typeof product.image!=='string'||!/^https:\/\//.test(product.image)||product.image.length>1800)throw Error('Use a public HTTPS image URL');
  if(product.id&&!/^[a-zA-Z0-9_-]{1,100}$/.test(product.id))throw Error('Invalid product ID');
  const ref=product.id?db.collection('products').doc(product.id):db.collection('products').doc();
  const clean={name:product.name.trim(),category:product.category,style:product.style,gender:product.gender,
   price:product.price,cost:product.cost,stock:product.stock,image:product.image,color:String(product.color||'Beige').slice(0,40),
   condition:String(product.condition||'Pre-loved').slice(0,50),active:true,updatedAt:app().firestore.FieldValue.serverTimestamp()};
  await ref.set(clean,{merge:true});
  return res.json({success:true,id:ref.id});
 }
 if(action==='updateOrder'){
  if(!['Confirmed','Dispatched','Delivered','Cancelled','Returned'].includes(status)||typeof id!=='string'||id.length>100)throw Error('Invalid order status');
  const ref=db.collection('orders').doc(id);
  await db.runTransaction(async tx=>{
   const snap=await tx.get(ref);
   if(!snap.exists)throw Error('Order not found');
   const current=snap.data(),previous=current.status||'Placed';
   if(!allowedStatus[previous]?.includes(status))throw Error('Invalid status transition: '+previous+' to '+status);
   const restore=status==='Cancelled'||status==='Returned';
   const lineItems=current.items||[];
   if(restore){
     const refs=lineItems.map(item=>db.collection('products').doc(item.id));
     const docs=await Promise.all(refs.map(r=>tx.get(r)));
     docs.forEach((p,i)=>{if(p.exists)tx.update(refs[i],{stock:app().firestore.FieldValue.increment(Number(lineItems[i].quantity||1)),updatedAt:app().firestore.FieldValue.serverTimestamp()})});
   }
   const update={status,updatedAt:app().firestore.FieldValue.serverTimestamp()};
   if(status==='Delivered')update.deliveredAt=app().firestore.FieldValue.serverTimestamp();
   if(restore)update.closedAt=app().firestore.FieldValue.serverTimestamp();
   tx.update(ref,update);
  });
  return res.json({success:true});
 }
 if(action==='setOrderExpenses'){
  if(typeof id!=='string'||id.length>100||!validMoney(req.body.shippingCost)||!validMoney(req.body.orderExpense))throw Error('Invalid order expenses');
  await db.collection('orders').doc(id).update({shippingCost:req.body.shippingCost,orderExpense:req.body.orderExpense,updatedAt:app().firestore.FieldValue.serverTimestamp()});
  return res.json({success:true});
 }
 throw Error('Unknown operation');
}catch(e){return fail(res,e)}
}