import test from 'node:test';
import assert from 'node:assert/strict';
import {generateDemoOrders,summarize,kmeansCustomers,forecast,whatIf} from '../src/commerce/analytics.js';

test('demo dataset is reproducible, explicitly synthetic and has valid statuses',()=>{
 const a=generateDemoOrders(47,180),b=generateDemoOrders(47,180);
 assert.deepEqual(a,b);assert.equal(a.length,180);
 assert.ok(a.every(o=>o.demo===true&&o.items.length>0));
});
test('only delivered orders count as recognised sales and acquisition costs contribute to profit',()=>{
 const orders=[
 {id:'a',uid:'A',status:'Delivered',createdAt:'2026-01-02',deliveredAt:'2026-01-03',total:1000,shippingCost:100,orderExpense:40,items:[{category:'Dresses',price:1000,cost:450,quantity:1}]},
 {id:'b',uid:'A',status:'Placed',createdAt:'2026-01-04',total:2500,items:[{category:'Tops',price:2500,cost:900,quantity:1}]},
 {id:'c',uid:'B',status:'Cancelled',createdAt:'2026-01-05',total:5000,items:[{category:'Jewellery',price:5000,cost:1000,quantity:1}]}];
 const {kpi,categories,monthly}=summarize(orders);
 assert.equal(kpi.revenue,1000);assert.equal(kpi.cogs,450);
 assert.equal(kpi.profit,410);assert.equal(kpi.totalOrders,3);
 assert.equal(kpi.uniqueCustomers,1);assert.equal(categories.length,1);assert.equal(monthly[0].month,'2026-01');
});
test('what-if scenario calculates profit and break even correctly',()=>{
 const x=whatIf({price:1000,cost:600,units:10,shipping:1000,fees:500});
 assert.equal(x.revenue,10000);assert.equal(x.expense,7500);assert.equal(x.profit,2500);assert.equal(x.margin,25);assert.equal(x.breakEven,4);
 assert.equal(whatIf({price:500,cost:600,units:10}).breakEven,null);
});
test('customer segmentation uses numerical vectors and produces finite inertia',()=>{
 const customers=summarize(generateDemoOrders(12,120)).customers;
 const clusters=kmeansCustomers(customers,3);
 assert.equal(clusters.clusters.length,customers.length);
 assert.ok(clusters.inertia>=0);
 assert.ok(clusters.clusters.every(c=>c.cluster>=0&&c.cluster<=2));
});
test('forecast only runs with adequate monthly history and uses held out evaluation',()=>{
 assert.equal(forecast([{month:'2026-01',revenue:300}]).ready,false);
 const months=Array.from({length:9},(_,i)=>({month:'2026-'+String(i+1).padStart(2,'0'),revenue:500+i*90}));
 const x=forecast(months,3);
 assert.equal(x.ready,true);assert.equal(x.future.length,3);assert.ok(x.mae>=0&&x.rmse>=0);assert.ok(x.testMonths>=1);
});
test('the simulated report covers twelve months and uses the actual catalog only', async () => {
 const {demoMonths,demoOverhead,demoInventory,salesRecommendations} = await import('../src/commerce/analytics.js');
 const {products} = await import('../src/catalog.js');
 const orders = generateDemoOrders();
 const productIds = new Set(products.map(product => product.id));
 assert.ok(orders.every(order => order.items.every(item => productIds.has(item.id))));
 const annual = summarize(orders, demoInventory, {months:demoMonths,overhead:demoOverhead});
 assert.deepEqual(annual.monthly.map(row => row.month), demoMonths);
 assert.equal(annual.monthly.length,12);
 assert.ok(annual.monthly.some(row => row.profit < 0));
 assert.ok(annual.monthly.some(row => row.profit > 0));
 assert.equal(annual.kpi.profit, annual.kpi.grossProfit-annual.kpi.shipping-annual.kpi.expenses-annual.kpi.overhead);
 assert.equal(annual.kpi.revenue,annual.monthly.reduce((sum,row) => sum + row.revenue,0));
 assert.ok(salesRecommendations(annual).some(rec => rec.title.includes('weaker months')));
});

test('twelve completed months cross years and include empty months and return losses', async () => {
 const {completedMonths} = await import('../src/commerce/analytics.js');
 const months = completedMonths(new Date('2026-02-05T00:00:00Z'));
 assert.equal(months[0],'2025-02');
 assert.equal(months.at(-1),'2026-01');
 const orders = [
   {status:'Returned',createdAt:'2025-01-01',closedAt:'2025-02-02',total:900,shippingCost:100,orderExpense:25},
   {status:'Delivered',createdAt:'2025-01-01',deliveredAt:'2025-02-03',total:500},
   {status:'Placed',createdAt:'2026-02-01',total:200}
 ];
 const report = summarize(orders,[],{months});
 assert.equal(report.kpi.totalOrders,2);
 assert.equal(report.kpi.revenue,500);
 assert.equal(report.kpi.profit,375);
 assert.equal(report.kpi.returnRate,50);
 assert.equal(report.monthly[1].revenue,0);
});
