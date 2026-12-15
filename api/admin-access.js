import {verify,fail} from './_firebase.js';
export default async function handler(req,res){
 if(req.method!=='GET')return res.status(405).json({error:'Method not allowed'});
 try{const user=await verify(req,true);res.setHeader('Cache-Control','no-store');return res.status(200).json({authorized:true,uid:user.uid})}
 catch(error){return fail(res,error)}
}