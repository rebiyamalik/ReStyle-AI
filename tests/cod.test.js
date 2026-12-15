import assert from 'node:assert/strict';
import test from 'node:test';
import { cashSummary, orderStatusPatch } from '../src/commerce/cod.js';
import { liveMonths, summarize } from '../src/commerce/analytics.js';
import { orderMailMessage } from '../api/_order-email.js';
import { orderFinancialData } from '../api/_order-financials.js';

test('checkout starts with an unquoted delivery fee and no cash due yet', () => {
  const placed = {status:'Placed', total:1500, deliveryFee:null};
  assert.deepEqual(cashSummary(placed), {
    subtotal:1500, deliveryFee:null, payable:null, received:0, refunded:0, outstanding:null, paymentStatus:'Awaiting delivery quote'
  });
  assert.throws(() => orderStatusPatch(placed, {status:'Confirmed'}), /delivery fee/);
  assert.deepEqual(orderStatusPatch(placed, {status:'Confirmed', deliveryFee:0}), {status:'Confirmed', deliveryFee:0});
  assert.throws(() => orderStatusPatch(placed, {status:'Delivered', cashReceived:1500}), /transition/);
});

test('the shop can only mark delivery when recorded cash matches the quoted total', () => {
  const dispatched = {status:'Dispatched', total:1500, deliveryFee:225};
  assert.throws(() => orderStatusPatch(dispatched, {status:'Delivered', cashReceived:1500}), /full cash/);
  assert.throws(() => orderStatusPatch(dispatched, {status:'Delivered', cashReceived:1726}), /full cash/);
  const delivered = {...dispatched,...orderStatusPatch(dispatched,{status:'Delivered',cashReceived:1725})};
  assert.equal(cashSummary(delivered).received,1725);
  assert.equal(cashSummary(delivered).outstanding,0);
  const returned = {...delivered,...orderStatusPatch(delivered,{status:'Returned'}),cashRefunded:1000};
  assert.equal(cashSummary(returned).paymentStatus,'Refund due');
  assert.equal(cashSummary({...returned,cashRefunded:1725}).paymentStatus,'Refunded');
});

test('live graph recognizes delivery fees only with a delivered order and includes this month', () => {
  const months = liveMonths(new Date('2026-02-19T00:00:00Z'));
  assert.equal(months.length,12);
  assert.equal(months.at(-1),'2026-02');
  const order = {total:1500, deliveryFee:225, createdAt:'2026-02-01', items:[{category:'Tops', cost:700, price:1500, quantity:1}], shippingCost:100};
  const pending = { ...order, status:'Confirmed' };
  const delivered = { ...order, status:'Delivered', deliveredAt:'2026-02-02' };
  const {kpi,categories,monthly} = summarize([pending, delivered], [], {months});
  assert.equal(kpi.revenue,1725);
  assert.equal(kpi.deliveryRevenue,225);
  assert.equal(kpi.profit,825);
  assert.equal(categories[0].revenue,1500);
  assert.equal(monthly.at(-1).revenue,1725);
});

test('financial records join privately and old orders still contribute their saved costs', () => {
  const legacy = { items:[{id:'a',cost:620}], shippingCost:170 };
  assert.equal(orderFinancialData(legacy).items[0].cost,620);
  const privateData = orderFinancialData({items:[{id:'a'}]}, { lineCosts:[590], shippingCost:150, orderExpense:20 });
  assert.deepEqual(privateData, { items:[{id:'a',cost:590}], shippingCost:150, orderExpense:20 });
});

test('notifications contain cash and item details, with delivery details kept in private admin', () => {
  const order = {total:1500, deliveryFee:null, items:[{name:'Coat',price:1500,quantity:1}], shipping:{phone:'12345678',address:'Private address'}};
  const received = orderMailMessage('sampleOrder123', order, 'placed');
  assert.equal(received.to,'rebiyaismail86@gmail.com');
  assert.match(received.text, /Coat/);
  assert.match(received.text, /Cash on delivery/);
  assert.match(received.text, /admin\?order=sampleOrder123/);
  assert.doesNotMatch(received.text, /12345678|Private address/);
  const paid = orderMailMessage('sampleOrder123',{...order,status:'Delivered',cashReceived:1700,deliveryFee:200},'collected');
  assert.match(paid.text,/Cash received:.*1,700/);
  assert.notEqual(received.messageId,paid.messageId);
});
