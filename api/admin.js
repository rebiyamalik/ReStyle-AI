import {app,verify,fail} from './_firebase.js';
import {categories as productCategories} from '../src/catalog.js';
import {cashSummary,orderStatusPatch,validAmount} from '../src/commerce/cod.js';
import {orderEmailKinds,sendOrderEmail} from './_order-email.js';
import {orderFinancialData,readOrderFinancials} from './_order-financials.js';
const categories=productCategories.slice(1);
const styles=['Casual','Formal','Elegant','Vintage','Streetwear','Minimalist'];
const orderIdPattern = /^[a-zA-Z0-9_-]{1,100}$/;
const timestamp = value => value?.toDate?.().toISOString() || null;
function serializeOrder(doc, financials) {
  const { checkoutHash, ...data } = doc.data();
  return { ...data, ...orderFinancialData(data, financials), id: doc.id, createdAt: timestamp(data.createdAt), deliveredAt: timestamp(data.deliveredAt) };
}
export default async function handler(req,res){
try{
 await verify(req,true);
 res.setHeader('Cache-Control','private, no-store');
 const db=app().firestore();
 if(req.method==='GET'){
   const focused = req.query?.order;
   const orderList = db.collection('orders');
   const snap = await orderList.orderBy('createdAt','desc').limit(200).get();
   const documents = [...snap.docs];
   if (typeof focused === 'string' && orderIdPattern.test(focused) && !documents.some(order => order.id === focused)) {
     const requested = await orderList.doc(focused).get();
     if (requested.exists) documents.unshift(requested);
   }
   const financials = await readOrderFinancials(db, documents);
   return res.status(200).json({ orders:documents.map(doc => serializeOrder(doc, financials.get(doc.id))) });

 }
 if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
 const {action,product,id,status}=req.body||{};
 if(action==='saveProduct'){
  if(!product||typeof product.name!=='string'||product.name.trim().length<3||product.name.length>140||
  !categories.includes(product.category)||!styles.includes(product.style)||
  !['Men','Women','Unisex'].includes(product.gender)||!Number.isSafeInteger(product.price)||
  product.price<1||!Number.isInteger(product.stock)||product.stock<0||product.stock>100000||
  !validAmount(product.cost))throw Error('Invalid product name, category, price, cost or stock');
  if(typeof product.image!=='string'||!/^https:\/\//.test(product.image)||product.image.length>1800)throw Error('Use a public HTTPS image URL');
  if(product.id&&!/^[a-zA-Z0-9_-]{1,100}$/.test(product.id))throw Error('Invalid product ID');
  const ref=product.id?db.collection('products').doc(product.id):db.collection('products').doc();
  const clean={name:product.name.trim(),category:product.category,style:product.style,gender:product.gender,
   price:product.price,cost:product.cost,stock:product.stock,image:product.image,color:String(product.color||'Beige').slice(0,40),
   condition:String(product.condition||'Pre-loved').slice(0,50),active:true,updatedAt:app().firestore.FieldValue.serverTimestamp()};
  await ref.set(clean,{merge:true});
  return res.json({success:true,id:ref.id});
 }
 if(['updateOrder','setOrderExpenses','recordRefund','retryOrderEmail'].includes(action)){
  if(typeof id!=='string'||!orderIdPattern.test(id))throw Error('Invalid order ID');
  const ref=db.collection('orders').doc(id);
  if(action==='updateOrder'){
   const stamp=app().firestore.FieldValue.serverTimestamp;
   await db.runTransaction(async tx=>{
    const snap=await tx.get(ref);
    if(!snap.exists)throw Error('Order not found');
    const order=snap.data();
    const patch=orderStatusPatch(order,req.body);
    if(status==='Cancelled'||status==='Returned'){
      const lines=order.items||[];
      const refs=lines.map(item=>db.collection('products').doc(item.id));
      const docs=await Promise.all(refs.map(product=>tx.get(product)));
      docs.forEach((product,i)=>{if(product.exists)tx.update(refs[i],{
        stock:app().firestore.FieldValue.increment(Number(lines[i].quantity||1)),updatedAt:stamp()
      })});
      patch.closedAt=stamp();
    }
    if(status==='Delivered'){
      patch.deliveredAt=stamp();
      patch['notifications.collected']={status:'pending',attempts:0};
    }
    tx.update(ref,{...patch,updatedAt:stamp()});
   });
   const email=status==='Delivered'?await sendOrderEmail(db,id,'collected'):undefined;
   return res.json({success:true,email});
  }
  if(action==='setOrderExpenses'){
   if(!validAmount(req.body.shippingCost)||!validAmount(req.body.orderExpense))throw Error('Invalid order expenses');
   await db.runTransaction(async tx=>{
    if (!(await tx.get(ref)).exists) throw Error('Order not found');
    tx.set(db.collection('orderFinancials').doc(id), {
      shippingCost:req.body.shippingCost,orderExpense:req.body.orderExpense
    }, {merge:true});
    tx.update(ref, {hasPrivateFinancials:true,updatedAt:app().firestore.FieldValue.serverTimestamp()});
   });
   return res.json({success:true});
  }
  if(action==='recordRefund'){
   const { amount }=req.body;
   await db.runTransaction(async tx=>{
    const order=(await tx.get(ref)).data();
    if(order?.status!=='Returned')throw Error('A refund can be recorded after the order is returned.');
    const {received,refunded}=cashSummary(order);
    if(!validAmount(amount)||amount<1||amount>received-refunded)throw Error('Enter the cash refunded, up to the outstanding refund amount.');
    tx.update(ref,{cashRefunded:refunded+amount,refundedAt:app().firestore.FieldValue.serverTimestamp()});
   });
   return res.json({success:true});
  }
  const { kind }=req.body;
  if(!orderEmailKinds.includes(kind))throw Error('Invalid notification type');
  const email=await sendOrderEmail(db,id,kind);
  return res.json({success:email==='sent'||email==='unchanged',email});
 }
 throw Error('Unknown operation');
}catch(e){return fail(res,e)}
}