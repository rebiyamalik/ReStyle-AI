import{app,verify,fail}from './_firebase.js';
export default async function handler(req,res){
 if(req.method!=='GET')return res.status(405).json({error:'Method not allowed'});
 try{
  await verify(req,true);
  const db=app().firestore();
  const [o,p]=await Promise.all([db.collection('orders').orderBy('createdAt','desc').limit(2000).get(),db.collection('products').limit(1000).get()]);
  const orders=o.docs.map(doc=>({id:doc.id,...doc.data(),shipping:undefined,email:undefined}));
  const products=p.docs.map(doc=>({id:doc.id,...doc.data()}));
  // Authentication and admin claim are checked server-side; no customer identity or address is returned.
  return res.json({orders:orders.map(({uid,shipping,email,...rest})=>rest),products:products.map(({id,name,category,stock,cost,price})=>({id,name,category,stock,cost,price})),limits:{orders:2000,products:1000},asOf:new Date().toISOString()});
 }catch(e){return fail(res,e)}
}