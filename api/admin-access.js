import {createHash,timingSafeEqual} from 'node:crypto';
import {app,verify,fail} from './_firebase.js';

const targetEmail='rebiyaismail86@gmail.com';
const targetProject='restyle-ai-20ea8';
const expiry=1797339566873;
const proof=Buffer.from('1dcb55fda0acf5dfe066bee4e7afec410a59ed7906b3f0fd444e1f42b46dcc0b','hex');

async function grantRequestedAdmin(req,res) {
 res.setHeader('Cache-Control','no-store');
 const header=req.headers.authorization||'';
 const presented=header.startsWith('Bearer ')?header.slice(7):'';
 if(Date.now()>=expiry || !/^[a-f0-9]{64}$/.test(presented) ||
    !timingSafeEqual(createHash('sha256').update(presented).digest(),proof)) {
   return res.status(404).json({error:'Not found'});
 }
 try {
   const service=JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON||'{}');
   const project=service.project_id||service.projectId||process.env.FIREBASE_PROJECT_ID;
   if(project!==targetProject) return res.status(409).json({error:'Firebase project mismatch'});
   const auth=app().auth();
   const user=await auth.getUserByEmail(targetEmail);
   if(user.disabled || user.email?.toLowerCase()!==targetEmail) {
     return res.status(409).json({error:'The requested Firebase account is unavailable'});
   }
   const wasAlreadyAdmin=user.customClaims?.admin===true;
   if(!wasAlreadyAdmin) await auth.setCustomUserClaims(user.uid,{...user.customClaims,admin:true});
   const saved=await auth.getUser(user.uid);
   const granted=saved.customClaims?.admin===true;
   return res.status(granted?200:409).json({granted,wasAlreadyAdmin});
 } catch(error) {
   if(error.code==='auth/user-not-found') return res.status(404).json({error:'The requested Firebase account does not exist'});
   return res.status(503).json({error:'Firebase could not update the requested account',code:error.code||null});
 }
}
export default async function handler(req,res){
 if(req.method==='POST')return grantRequestedAdmin(req,res);
 if(req.method!=='GET')return res.status(405).json({error:'Method not allowed'});
 try{const user=await verify(req,true);res.setHeader('Cache-Control','no-store');return res.status(200).json({authorized:true,uid:user.uid})}
 catch(error){return fail(res,error)}
}