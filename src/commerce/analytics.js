// Pure financial analytics for ReStyle AI. No customer PII leaves the authenticated admin backend.
export const num=x=>Number.isFinite(Number(x))?Number(x):0;
export const round=x=>Math.round((x+Number.EPSILON)*100)/100;
export const dateOf=o=>{const t=o?.deliveredAt||o?.createdAt;return t?.toDate?t.toDate():t?new Date(t):new Date(0)};
export const isoDay=d=>new Date(d).toISOString().slice(0,10);
export const recognised=o=>o.status==='Delivered'; // Cash on delivery: only delivered orders enter earned revenue.
export const refundable=o=>o.status==='Cancelled'||o.status==='Returned';
export function generateDemoOrders(seed=47,n=185){
 let state=seed>>>0,random=()=>((state=(state*1664525+1013904223)>>>0)/4294967296);
 const categories=['Dresses','Jewellery','Blazers','Trousers','Tops','Pants','Accessories','Shirts'];
 const now=Date.UTC(2026,11,15),orders=[];
 for(let i=0;i<n;i++){const category=categories[Math.floor(random()*categories.length)],price=300+Math.round(random()*2300/50)*50,cost=Math.round(price*(.35+random()*.33)),fee=Math.round(65+random()*110),daysAgo=Math.floor(random()*175),createdAt=new Date(now-daysAgo*86400000),status=random()<.77?'Delivered':random()<.32?'Cancelled':'Placed';orders.push({id:'DEMO-'+String(i+1).padStart(4,'0'),uid:'demo-customer-'+Math.floor(random()*47),status,createdAt:createdAt.toISOString(),deliveredAt:status==='Delivered'?createdAt.toISOString():null,total:price,shippingCost:fee,orderExpense:Math.round(random()*48),items:[{id:'demo-product-'+category,name:category+' example',category,price,cost,quantity:1}],demo:true})}
 return orders;
}
export function summarize(orders=[],products=[]){
 const delivered=orders.filter(recognised),gross=round(delivered.reduce((s,o)=>s+num(o.total),0));
 const cogs=round(delivered.reduce((s,o)=>s+(o.items||[]).reduce((a,p)=>a+num(p.cost)*num(p.quantity||1),0),0));
 const shipping=round(delivered.reduce((s,o)=>s+num(o.shippingCost),0));
 const expenses=round(delivered.reduce((s,o)=>s+num(o.orderExpense),0));
 const profit=round(gross-cogs-shipping-expenses);
 const history=new Map(),byCategory=new Map(),customers=new Map(),monthly=new Map();
 for(const o of delivered){
  const day=isoDay(dateOf(o)),month=day.slice(0,7),key=o.uid||'unknown';
  if(!history.has(day))history.set(day,{day,revenue:0,cost:0,profit:0,orders:0});
  const row=history.get(day),cost=(o.items||[]).reduce((s,p)=>s+num(p.cost)*num(p.quantity||1),0);
  row.revenue+=num(o.total);row.cost+=cost+num(o.shippingCost)+num(o.orderExpense);row.profit+=num(o.total)-cost-num(o.shippingCost)-num(o.orderExpense);row.orders++;
  monthly.set(month,(monthly.get(month)||0)+num(o.total));
  const customer=customers.get(key)||{uid:key,orders:0,spend:0,lastDay:'0000-00-00'};customer.orders++;customer.spend+=num(o.total);customer.lastDay=day>customer.lastDay?day:customer.lastDay;customers.set(key,customer);
  for(const p of o.items||[]){const k=p.category||'Other',r=byCategory.get(k)||{category:k,revenue:0,units:0,cost:0};r.units+=num(p.quantity||1);r.revenue+=num(p.price)*num(p.quantity||1);r.cost+=num(p.cost)*num(p.quantity||1);byCategory.set(k,r)}
 }
 const days=[...history.values()].sort((a,b)=>a.day.localeCompare(b.day)).map(x=>({...x,revenue:round(x.revenue),cost:round(x.cost),profit:round(x.profit)}));
 const category=[...byCategory.values()].sort((a,b)=>b.revenue-a.revenue).map(x=>({...x,revenue:round(x.revenue),cost:round(x.cost)}));
 const inventory=products.map(p=>({id:p.id||'',name:p.name||'Item',category:p.category||'Other',stock:num(p.stock),price:num(p.price),cost:num(p.cost)}));
 return {kpi:{totalOrders:orders.length,deliveredOrders:delivered.length,pendingOrders:orders.filter(o=>o.status==='Placed'||o.status==='Confirmed'||o.status==='Dispatched').length,cancelledOrders:orders.filter(refundable).length,revenue:gross,cogs,shipping,expenses,profit,margin:gross?round(100*profit/gross):0,averageOrderValue:delivered.length?round(gross/delivered.length):0,uniqueCustomers:customers.size,inventoryCost:round(inventory.reduce((s,p)=>s+p.cost*p.stock,0)),lowStock:inventory.filter(p=>p.stock<=1).length},daily:days,categories:category,customers:[...customers.values()].map(c=>({...c,spend:round(c.spend)})),monthly:[...monthly].sort((a,b)=>a[0].localeCompare(b[0])).map(([month,revenue])=>({month,revenue:round(revenue)})),inventory};
}
export function kmeansCustomers(customers,k=3,steps=20){
 if(customers.length<k)return{clusters:[],centers:[],inertia:0};
 const maxSpend=Math.max(1,...customers.map(c=>c.spend)),maxOrders=Math.max(1,...customers.map(c=>c.orders));
 const X=customers.map(c=>[c.spend/maxSpend,c.orders/maxOrders]);
 let centers=Array.from({length:k},(_,i)=>[...X[Math.floor(i*(X.length-1)/Math.max(k-1,1))]]);
 let labels=[];
 for(let iter=0;iter<steps;iter++){labels=X.map(p=>centers.reduce((best,c,i)=>((p[0]-c[0])**2+(p[1]-c[1])**2)<((p[0]-centers[best][0])**2+(p[1]-centers[best][1])**2)?i:best,0));centers=centers.map((c,i)=>{const rows=X.filter((p,j)=>labels[j]===i);return rows.length?[rows.reduce((s,p)=>s+p[0],0)/rows.length,rows.reduce((s,p)=>s+p[1],0)/rows.length]:c})}
 return{clusters:customers.map((c,i)=>({...c,cluster:labels[i]})),centers,inertia:round(X.reduce((s,p,i)=>s+(p[0]-centers[labels[i]][0])**2+(p[1]-centers[labels[i]][1])**2,0))};
}
// Time-ordered holdout: fit trend on first 80%, evaluate against last 20%.
// This is an interpretable baseline, not an unconditional demand forecast.
export function forecast(monthly,horizon=3){
 const values=monthly.map(m=>num(m.revenue));if(values.length<4)return{ready:false,reason:'At least four completed months are required for a time-ordered forecast.',future:[],mae:null,rmse:null};
 const cut=Math.max(3,Math.floor(values.length*.8)),fit=a=>{const n=a.length,mx=(n-1)/2,my=a.reduce((s,v)=>s+v,0)/n,den=a.reduce((s,v,i)=>s+(i-mx)**2,0),slope=den?a.reduce((s,v,i)=>s+(i-mx)*(v-my),0)/den:0;return{slope,intercept:my-slope*mx,predict:i=>Math.max(0,my-slope*mx+slope*i)}};
 const base=fit(values.slice(0,cut)),held=values.slice(cut),errors=held.map((v,i)=>base.predict(cut+i)-v),mae=round(errors.reduce((s,v)=>s+Math.abs(v),0)/errors.length),rmse=round(Math.sqrt(errors.reduce((s,v)=>s+v*v,0)/errors.length));
 const full=fit(values);const last=monthly.at(-1).month;const future=Array.from({length:horizon},(_,i)=>{const d=new Date(last+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+i+1);return{month:d.toISOString().slice(0,7),forecast:round(full.predict(values.length+i))}});
 return{ready:true,future,mae,rmse,testMonths:held.length,method:'Time-series linear trend baseline',caution:'Limited history, seasonality and business changes can invalidate future forecasts.'};
}
export function whatIf({price=1800,cost=950,units=20,shipping=2500,fees=0}={}){
 const revenue=num(price)*num(units),expense=num(cost)*num(units)+num(shipping)+num(fees),profit=revenue-expense,contribution=num(price)-num(cost);
 return {revenue:round(revenue),expense:round(expense),profit:round(profit),margin:revenue?round(100*profit/revenue):0,breakEven:contribution>0?Math.ceil((num(shipping)+num(fees))/contribution):null};
}
