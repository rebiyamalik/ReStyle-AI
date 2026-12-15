import{app,verify,fail}from './_firebase.js';
import{createHash}from 'node:crypto';
export default async function handler(req,res){
 if(req.method!=='GET')return res.status(405).json({error:'Method not allowed'});
 try{
  await verify(req,true);
  const db=app().firestore();
  const [o,p]=await Promise.all([db.collection('orders').orderBy('createdAt','desc').limit(2000).get(),db.collection('products').limit(1000).get()]);
  const asDate=x=>x?.toDate?x.toDate().toISOString():null;
  const orders=o.docs.map(doc=>{
   const d=doc.data();
   // Only pseudonymous repeat-customer keys are returned; no personal contact or address details.
   const uid=d.uid?createHash('sha256').update(String(d.uid)).digest('hex').slice(0,16):'unknown';
   return{id:doc.id,uid,status:d.status||'Placed',items:(d.items||[]).map(({id,name,category,quantity,price,cost})=>({id,name,category,quantity,price,cost})),total:d.total||0,shippingCost:d.shippingCost||0,orderExpense:d.orderExpense||0,createdAt:asDate(d.createdAt),deliveredAt:asDate(d.deliveredAt)};
  });
  const products=p.docs.map(doc=>{const d=doc.data();return{id:doc.id,name:d.name,category:d.category,stock:d.stock,cost:d.cost,price:d.price}});
  return res.json({orders,products,limits:{orders:2000,products:1000},asOf:new Date().toISOString()});
 }catch(e){return fail(res,e)}
}