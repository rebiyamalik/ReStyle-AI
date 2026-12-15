// Only delivered cash-on-delivery orders earn revenue. Orders and costs can have independent events.
import { products as catalog } from '../catalog.js';

export const num = value => Number.isFinite(Number(value)) ? Number(value) : 0;
export const round = value => Math.round((value + Number.EPSILON) * 100) / 100;
export const recognised = order => order.status === 'Delivered';
export const refundable = order => ['Cancelled', 'Returned'].includes(order.status);
export function dateOf(order) {
  const value = (refundable(order) && order.closedAt) || order.deliveredAt || order.createdAt;
  return value?.toDate ? value.toDate() : new Date(value || 0);
}
export const isoDay = date => new Date(date).toISOString().slice(0, 10);

export function completedMonths(asOf = new Date()) {
  return Array.from({ length: 12 }, (_, index) => {
    const date = new Date(Date.UTC(asOf.getUTCFullYear(), asOf.getUTCMonth() - 12 + index, 1));
    return isoDay(date).slice(0, 7);
  });
}

export const liveMonths = asOf => [...completedMonths(asOf).slice(1), isoDay(asOf).slice(0, 7)];

export const demoMonths = completedMonths(new Date('2026-01-01T00:00:00Z'));
export const demoOverhead = Object.fromEntries(demoMonths.map(month => [month, 6500]));
export const demoInventory = catalog.map((product, index) => ({
  ...product, cost: Math.round(product.price * .5), stock: index % 4
}));

export function generateDemoOrders(seed = 47, count = 264) {
  let state = seed >>> 0;
  const random = () => ((state = (state * 1664525 + 1013904223) >>> 0) / 4294967296);
  const demand = [13, 12, 15, 17, 16, 19, 18, 21, 22, 25, 33, 37];
  const totalDemand = demand.reduce((sum, value) => sum + value, 0);
  const orders = [];
  for (let i = 0; i < count; i += 1) {
    const demandPosition = (i + .5) * totalDemand / count;
    let monthIndex = 0, cumulativeDemand = demand[0];
    while (cumulativeDemand <= demandPosition) cumulativeDemand += demand[++monthIndex];
    const createdAt = demoMonths[monthIndex] + '-' + String(1 + Math.floor(random() * 25)).padStart(2, '0');
    const statusRoll = random();
    const status = statusRoll < .81 ? 'Delivered' : statusRoll < .89 ? 'Cancelled' : statusRoll < .94 ? 'Returned' : 'Placed';
    const product = catalog[Math.floor(random() * catalog.length)];
    const discount = random() < .25 ? Math.round(product.price * .10) : 0;
    const price = product.price - discount;
    const cost = Math.round(product.price * (.44 + random() * .23));
    orders.push({
      id: 'DEMO-' + String(i + 1).padStart(4, '0'),
      uid: 'demo-customer-' + Math.floor(random() * 106),
      status, createdAt, deliveredAt: status === 'Delivered' ? createdAt : null,
      closedAt: ['Cancelled', 'Returned'].includes(status) ? createdAt : null,
      total: price, discount, shippingCost: status === 'Cancelled' || status === 'Placed' ? 0 : 80 + Math.round(random() * 110),
      orderExpense: status === 'Placed' ? 0 : 20 + Math.round(random() * 45),
      items: [{ id: product.id, name: product.name, category: product.category, price, cost, quantity: 1 }],
      demo: true
    });
  }
  return orders;
}

function newPeriod(month = '') {
  return { month, revenue: 0, deliveryRevenue: 0, cogs: 0, shipping: 0, expenses: 0, overhead: 0, discounts: 0, units: 0, orders: 0 };
}

function addLine(map, key, label, item, quantity) {
  const row = map.get(key) || { ...label, units: 0, revenue: 0, cost: 0 };
  row.units += quantity;
  row.revenue += num(item.price) * quantity;
  row.cost += num(item.cost) * quantity;
  map.set(key, row);
}

export function summarize(orders = [], products = [], { months, overhead = {} } = {}) {
  const monthly = new Map((months ?? []).map(month => [month, newPeriod(month)]));
  const days = new Map(), category = new Map(), sold = new Map(), customers = new Map();
  const counts = { totalOrders: 0, deliveredOrders: 0, pendingOrders: 0, cancelledOrders: 0, returnedOrders: 0 };
  for (const order of orders) {
    const date = dateOf(order);
    if (!Number.isFinite(date.getTime())) continue;
    const day = isoDay(date), month = day.slice(0, 7);
    if (months && !monthly.has(month)) continue;
    if (!monthly.has(month)) monthly.set(month, newPeriod(month));
    if (!days.has(day)) days.set(day, newPeriod());
    const delivered = recognised(order);
    const returned = order.status === 'Returned';
    const cancelled = order.status === 'Cancelled';
    counts.totalOrders += 1;
    if (delivered) counts.deliveredOrders += 1;
    else if (returned) counts.returnedOrders += 1;
    else if (cancelled) counts.cancelledOrders += 1;
    else counts.pendingOrders += 1;

    const deliveryRevenue = delivered ? num(order.deliveryFee) : 0;
    const total = delivered ? num(order.total) + deliveryRevenue : 0;
    let cogs = 0, units = 0;
    if (delivered) {
      for (const item of order.items || []) {
        const quantity = num(item.quantity ?? 1), group = item.category || 'Other';
        cogs += num(item.cost) * quantity;
        units += quantity;
        addLine(category, group, { category: group }, item, quantity);
        const id = item.id || item.name || group;
        addLine(sold, id, { id, name: item.name || group, category: group }, item, quantity);
      }
      if (order.uid && order.uid !== 'unknown') {
        const customer = customers.get(order.uid) || { uid: order.uid, orders: 0, spend: 0, lastDay: '' };
        customer.orders += 1;
        customer.spend += total;
        customer.lastDay = day > customer.lastDay ? day : customer.lastDay;
        customers.set(order.uid, customer);
      }
    }
    for (const period of [monthly.get(month), days.get(day)]) {
      period.revenue += total;
      period.deliveryRevenue += deliveryRevenue;
      period.cogs += cogs;
      period.shipping += num(order.shippingCost);
      period.expenses += num(order.orderExpense);
      period.discounts += delivered ? num(order.discount) : 0;
      period.units += units;
      period.orders += Number(delivered);
    }
  }

  for (const [month, period] of monthly) period.overhead = num(overhead[month]);
  const sum = newPeriod();
  const periodTotals = period => ({
    ...period,
    revenue: round(period.revenue),
    grossProfit: round(period.revenue - period.cogs),
    cost: round(period.cogs + period.shipping + period.expenses + period.overhead),
    profit: round(period.revenue - period.cogs - period.shipping - period.expenses - period.overhead)
  });
  const monthRows = [...monthly.values()].sort((a, b) => a.month.localeCompare(b.month));
  for (const period of monthRows) {
    for (const key of ['revenue', 'deliveryRevenue', 'cogs', 'shipping', 'expenses', 'overhead', 'discounts', 'units', 'orders']) sum[key] += period[key];
  }
  const totals = periodTotals(sum);
  const inventory = products.map(product => ({
    id: product.id, name: product.name, category: product.category, stock: num(product.stock), price: num(product.price), cost: num(product.cost)
  }));
  const percent = (value, denominator) => denominator ? round(100 * value / denominator) : null;
  const productRows = map => [...map.values()].map(item => ({
    ...item, revenue: round(item.revenue), cost: round(item.cost), grossProfit: round(item.revenue - item.cost),
    grossMargin: percent(item.revenue - item.cost, item.revenue)
  })).sort((a, b) => b.grossProfit - a.grossProfit);
  const buyerRows = [...customers.values()].map(customer => ({ ...customer, spend: round(customer.spend) }));
  const { month, orders: deliveredCount, ...financials } = totals;
  return {
    kpi: {
      ...financials, ...counts,
      grossMargin: percent(totals.grossProfit, totals.revenue), margin: percent(totals.profit, totals.revenue),
      averageOrderValue: deliveredCount ? round(totals.revenue / deliveredCount) : 0,
      repeatRate: percent(buyerRows.filter(buyer => buyer.orders > 1).length, buyerRows.length),
      returnRate: percent(counts.returnedOrders, deliveredCount + counts.returnedOrders),
      cancellationRate: percent(counts.cancelledOrders, counts.totalOrders),
      uniqueCustomers: buyerRows.length,
      inventoryCost: round(inventory.reduce((sum, item) => sum + item.cost * item.stock, 0)),
      lowStock: inventory.filter(item => item.stock <= 1).length
    },
    monthly: monthRows.map(periodTotals),
    daily: [...days].sort(([a], [b]) => a.localeCompare(b)).map(([day, period]) => ({ day, ...periodTotals(period) })),
    categories: productRows(category), products: productRows(sold), customers: buyerRows, inventory
  };
}

export function salesRecommendations({ kpi, monthly, products, inventory }) {
  if (!kpi.totalOrders) return [];
  const recommendations = [];
  const best = products.find(product => product.grossProfit > 0);
  if (best) {
    const stock = inventory.find(product => product.id === best.id)?.stock;
    recommendations.push({
      title: stock === 0 ? 'Source more of the strongest product type' : 'Feature the most profitable product',
      finding: best.name + ' leads product gross profit at PKR ' + best.grossProfit.toLocaleString('en-PK') + ' across ' + best.units + ' units.',
      action: 'Test one featured placement or a small sourcing batch. Track gross profit per unit and sell-through before scaling.'
    });
  }
  const losing = monthly.filter(month => month.profit < 0);
  if (losing.length) {
    const worst = losing.reduce((a, b) => a.profit < b.profit ? a : b);
    recommendations.push({
      title: 'Protect margin in weaker months',
      finding: losing.length + ' months show a loss after recorded costs. The largest was PKR ' + Math.abs(worst.profit).toLocaleString('en-PK') + ' in ' + worst.month + '.',
      action: 'Trial smaller inventory buys and consolidate shipments in low-demand periods. Compare recorded profit month over month.'
    });
  }
  if (kpi.cancelledOrders || kpi.returnedOrders) recommendations.push({
    title: 'Reduce failed orders',
    finding: kpi.cancelledOrders + ' orders were cancelled and ' + kpi.returnedOrders + ' were returned.',
    action: 'Confirm cash-on-delivery orders before dispatch and add measurements and condition photos. Track cancellation and return rates after the change.'
  });
  if (kpi.uniqueCustomers) recommendations.push({
    title: 'Test a repeat-purchase offer',
    finding: kpi.repeatRate + '% of identifiable buyers placed multiple delivered orders.',
    action: 'Compare an opt-in restock message with a holdout group. Judge it by incremental gross profit and repeat purchase rate.'
  });
  return recommendations;
}
export function kmeansCustomers(customers,k=3,steps=20){
 if(k<1||customers.length<k)return{clusters:[],centers:[],inertia:0};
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
