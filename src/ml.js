import{styles,categories}from './catalog';
export const colors=['Black','White','Cream','Beige','Brown','Blue','Pink','Gold','Green'];
const one=(v,a)=>a.map(x=>+(v===x));
export const vector=p=>[...one(p.color,colors),...one(p.style,styles),...one(p.category,categories.slice(1)),p.price/4000];
export const distance=(a,b)=>Math.sqrt(a.reduce((s,x,i)=>s+(x-b[i])**2,0));
export const cosine=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0)/(Math.hypot(...a)*Math.hypot(...b)||1);
export const knn=(ps,p,k=5)=>ps.filter(x=>x.id!==p.id).map(x=>({...x,d:distance(vector(x),vector(p))})).sort((a,b)=>a.d-b.d).slice(0,k);
export function kmeans(ps,k=4,onRound){if(!ps.length)return{labels:[],inertia:0};const X=ps.map(vector),cs=Array.from({length:Math.min(k,X.length)},(_,i)=>[...X[Math.floor(i*X.length/k)]]);let labels=[];
if(onRound) onRound({round:0,seeds:cs.map((_,i)=>ps[Math.floor(i*X.length/k)].id),labels:[]});
for(let t=0;t<25;t++){
const previous=labels;
labels=X.map(x=>cs.reduce((best,c,i)=>distance(x,c)<distance(x,cs[best])?i:best,0));cs.forEach((c,i)=>{const m=X.filter((_,j)=>labels[j]===i);if(m.length)c.forEach((_,j)=>c[j]=m.reduce((s,x)=>s+x[j],0)/m.length)})
if(onRound) onRound({
  round:t+1, labels,
  moved:labels.filter((label,i)=>label!==previous[i]).length,
  inertia:X.reduce((s,x,i)=>s+distance(x,cs[labels[i]])**2,0)
});
}return{labels,inertia:X.reduce((s,x,i)=>s+distance(x,cs[labels[i]])**2,0)}}
export function regression(ps){let xs=ps.map(p=>categories.indexOf(p.category)),ys=ps.map(p=>p.price),n=xs.length;if(!n)return{m:0,b:0,r2:0};let mx=xs.reduce((a,b)=>a+b,0)/n,my=ys.reduce((a,b)=>a+b,0)/n,m=xs.reduce((s,x,i)=>s+(x-mx)*(ys[i]-my),0)/(xs.reduce((s,x)=>s+(x-mx)**2,0)+.5),b=my-m*mx,sse=ys.reduce((s,y,i)=>s+(y-b-m*xs[i])**2,0),sst=ys.reduce((s,y)=>s+(y-my)**2,0);return{m,b,r2:sst?1-sse/sst:0}}
export function match(p,base,style,budget){let c=['Black','White','Cream','Beige','Brown'].includes(p.color)||p.color===base.color?1:.6,s=p.style===style?1:p.style===base.style?.85:.55,a=p.price<=budget?1:budget/p.price,v=cosine(vector(p),vector(base));return Math.round(100*(.3*c+.35*s+.2*a+.15*v))}
export const recommend=(ps,cart,style,budget,gender)=>ps.filter(p=>p.stock>0&&(p.gender===gender||p.gender==='Unisex')&&!cart.some(x=>x.id===p.id)).map(p=>({...p,match:match(p,cart[0]||ps[0],style,budget)})).sort((a,b)=>b.match-a.match);