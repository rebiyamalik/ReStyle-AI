import React, { lazy, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { configured, auth, db, api } from './firebase';
import { categories } from './catalog';
import { cashSummary, orderTransitions } from './commerce/cod';

const BusinessDashboard = lazy(() => import('./commerce/BusinessDashboard'));
const pkr = new Intl.NumberFormat('en-PK', { style: 'currency', currency: 'PKR', maximumFractionDigits: 0 });
const formatMoney = amount => pkr.format(amount);
const checkoutKey = 'restyle-checkout-attempt';

export function useCommerce() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(configured);
  const [remote, setRemote] = useState(null);
  useEffect(() => {
    if (!configured) return;
    return onAuthStateChanged(auth, account => { setUser(account); setLoading(false); });
  }, []);
  useEffect(() => {
    if (!configured) return;
    let active = true;
    async function refresh() {
      try {
        const payload = await api('catalog');
        if (active) setRemote(payload.products);
      } catch (error) {
        if (active) console.warn('Catalog unavailable', error.message);
      }
    }
    refresh();
    window.addEventListener('focus', refresh);
    return () => { active = false; window.removeEventListener('focus', refresh); };
  }, []);
  return { user, loading, remote, configured };
}

export function AuthPanel({ user, onMessage }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState('signin');
  const [working, setWorking] = useState(false);
  const next = new URLSearchParams(window.location.search).get('next');
  const redirect = ['checkout', 'orders'].includes(next) ? '/' + next : null;

  async function submit(event) {
    event.preventDefault();
    setWorking(true);
    try {
      if (mode === 'signin') await signInWithEmailAndPassword(auth, email, password);
      else await createUserWithEmailAndPassword(auth, email, password);
      setPassword('');
      if (redirect) window.location.assign(redirect);
      else onMessage('Account ready');
    } catch (error) {
      onMessage(error.code?.replace('auth/', '').replaceAll('-', ' ') || error.message);
    } finally {
      setWorking(false);
    }
  }

  if (!configured) return <div className="integrity">Customer accounts are unavailable until Firebase configuration is added.</div>;
  return <section className="account-card">{user ? <>
    <h3>Welcome, {user.email}</h3>
    {redirect && <p><a className="pill" href={redirect}>Continue to {next}</a></p>}
    <button className="plain" type="button" onClick={() => signOut(auth)}>Sign out</button>
  </> : <form onSubmit={submit}>
    <h3>{mode === 'signin' ? 'Sign in to your account' : 'Create your account'}</h3>
    <label>Email<input required type="email" autoComplete="username" value={email} onChange={event => setEmail(event.target.value)}/></label>
    <label>Password<input required type="password" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} minLength={6} value={password} onChange={event => setPassword(event.target.value)}/></label>
    <button className="pill" disabled={working}>{working ? 'Connecting…' : mode === 'signin' ? 'Sign in' : 'Create account'}</button>
    <button className="plain" type="button" onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}>{mode === 'signin' ? 'Create an account' : 'Use an existing account'}</button>
  </form>}</section>;
}

const deliveryFields = [
  ['name','Full name','name'], ['phone','Phone number','tel'], ['city','City','address-level2'], ['address','Delivery address','street-address']
];

async function checkoutReference(userId, body) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([userId, body])));
  const signature = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
  try {
    const previous = JSON.parse(sessionStorage.getItem(checkoutKey) || 'null');
    if (previous?.signature === signature) return previous.requestId;
  } catch {}
  const requestId = crypto.randomUUID();
  sessionStorage.setItem(checkoutKey, JSON.stringify({ signature, requestId }));
  return requestId;
}

export function CheckoutPanel({ cart, user, onDone, onMessage, inventoryReady, loading }) {
  const [info, setInfo] = useState({ name:'', phone:'', address:'', city:'', payment:'COD' });
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const subtotal = cart.reduce((sum, item) => sum + Number(item.price), 0);

  async function submit(event) {
    event.preventDefault();
    if (!user || !inventoryReady || pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      const body = { items: cart.map(item => ({ id:item.id, quantity:1 })), shipping:info, expectedSubtotal:subtotal };
      const requestId = await checkoutReference(user.uid, body);
      const order = await api('order', { method:'POST', user, body:{ ...body, requestId } });
      sessionStorage.removeItem(checkoutKey);
      onDone(order);
    } catch (error) {
      onMessage(error.message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return <div className="checkout">
    {!configured ? <><h3>Checkout setup required</h3><p>Live purchases require a configured Firebase store.</p></>
      : loading ? <p role="status">Checking your account…</p>
      : !user ? <><h3>Sign in before checkout</h3><p>Sign in to place an order and track its delivery.</p><a className="pill" href="/account?next=checkout">Open account</a></>
      : !cart.length ? <p>Your bag is empty. <a href="/shop">Shop the collection</a></p>
      : !inventoryReady ? <p>Your bag contains showcase or unavailable items. <a href="/shop">Browse live stock</a> or update your bag.</p>
      : <form onSubmit={submit}>
        <h3>Delivery details</h3>
        <div className="form-grid">{deliveryFields.map(([key, label, autocomplete]) => <label key={key}>{label}
          <input required minLength={3} maxLength={key === 'address' ? 240 : 100} autoComplete={autocomplete}
            type={key === 'phone' ? 'tel' : 'text'} value={info[key]} onChange={event => setInfo({ ...info, [key]:event.target.value })}/>
        </label>)}</div>
        <aside className="cod-summary">
          <h3>Cash on delivery</h3>
          <dl><div><dt>Items subtotal</dt><dd>{formatMoney(subtotal)}</dd></div>
            <div><dt>Delivery fee</dt><dd>Confirmed before dispatch</dd></div>
            <div><dt>Pay now</dt><dd>{formatMoney(0)}</dd></div></dl>
          <p>ReStyle confirms the delivery fee with you before dispatch. Pay the confirmed total in cash when the parcel arrives.</p>
        </aside>
        <button className="pill" disabled={busy}>{busy ? 'Placing order…' : 'Place cash-on-delivery order'}</button>
      </form>}
  </div>;
}

function PaymentDetails({ order }) {
  const cash = cashSummary(order);
  return <dl className="cod-totals">
    <div><dt>Payment status</dt><dd>{cash.paymentStatus}</dd></div>
    <div><dt>Items subtotal</dt><dd>{formatMoney(cash.subtotal)}</dd></div>
    <div><dt>Delivery fee</dt><dd>{cash.deliveryFee === null ? 'To be confirmed' : formatMoney(cash.deliveryFee)}</dd></div>
    <div><dt>Cash due</dt><dd>{cash.outstanding === null ? 'To be confirmed' : formatMoney(cash.outstanding)}</dd></div>
    <div><dt>Cash received</dt><dd>{formatMoney(cash.received)}</dd></div>
    {!!cash.refunded && <div><dt>Cash refunded</dt><dd>{formatMoney(cash.refunded)}</dd></div>}
    {cash.paymentStatus === 'Refund due' && <div><dt>Refund outstanding</dt><dd>{formatMoney(cash.received - cash.refunded)}</dd></div>}
  </dl>;
}

function OrderItems({ items = [] }) {
  return <ul className="cod-items">{items.map((item, index) => <li key={item.id || index}>
    <span>{item.name} × {item.quantity}</span><span>{formatMoney(item.price * item.quantity)}</span>
  </li>)}</ul>;
}

export function OrdersPanel({ user, loading }) {
  const [snapshot, setSnapshot] = useState(null);
  const focus = new URLSearchParams(window.location.search).get('order');
  useEffect(() => {
    if (!configured || !user) return;
    return onSnapshot(query(collection(db, 'orders'), where('uid','==',user.uid)), result => {
      const orders = result.docs.map(doc => ({ ...doc.data(), id:doc.id })).sort((a, b) =>
        (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)
      );
      setSnapshot({ uid:user.uid, orders });
    }, error => setSnapshot({ uid:user.uid, error:error.message }));
  }, [user]);
  if (loading) return <p role="status">Checking your account…</p>;
  if (!user) return <a className="pill" href="/account?next=orders">Sign in to view orders</a>;
  if (snapshot?.uid !== user.uid) return <p role="status">Loading your orders…</p>;
  if (snapshot.error) return <p role="alert">{snapshot.error}</p>;
  if (!snapshot.orders.length) return <p>No orders yet.</p>;
  return <div className="cod-orders">{snapshot.orders.map(order => <details key={order.id} open={focus === order.id || undefined}>
    <summary>Order {order.id.slice(0, 8)} <span>{order.status || 'Placed'}</span></summary>
    {focus === order.id && order.status === 'Placed' && <p className="sub">Your order was placed. ReStyle will confirm the delivery fee before dispatch.</p>}
    <OrderItems items={order.items}/><PaymentDetails order={order}/>
  </details>)}</div>;
}

const initialProduct = { name:'', category:'Blazers', price:1000, cost:500, color:'Beige', gender:'Women', style:'Formal', image:'', stock:1, condition:'Excellent' };
const orderActionLabels = { Confirmed:'Confirm order', Dispatched:'Mark dispatched', Delivered:'Record cash and delivery', Cancelled:'Cancel order', Returned:'Mark returned' };

function AdminOrder({ order, update, focus }) {
  const statuses = orderTransitions[order.status] || [];
  const [status, setStatus] = useState('');
  const [fee, setFee] = useState('');
  const [payment, setPayment] = useState('');
  const [refund, setRefund] = useState('');
  const [shippingCost, setShippingCost] = useState(order.shippingCost ?? 0);
  const [orderExpense, setOrderExpense] = useState(order.orderExpense ?? 0);
  const [busy, setBusy] = useState(false);
  const cash = cashSummary(order);

  async function send(action, fields) {
    setBusy(true);
    try {
      const changed = await update({ action, id:order.id, ...fields });
      if (changed) { setStatus(''); setPayment(''); setRefund(''); }
    } finally {
      setBusy(false);
    }
  }

  return <details open={focus || undefined}>
    <summary>Order {order.id.slice(0, 8)} · {order.shipping?.name || 'Customer'} <span>{order.status}</span></summary>
    <p className="cod-address">{[order.shipping?.address, order.shipping?.city, order.shipping?.phone].filter(Boolean).join(' · ')}</p>
    <OrderItems items={order.items}/><PaymentDetails order={order}/>
    {statuses.length > 0 && <form className="cod-action" onSubmit={event => {
      event.preventDefault();
      send('updateOrder', { status, ...(status === 'Confirmed' ? { deliveryFee:Number(fee) } : {}),
        ...(status === 'Delivered' ? { cashReceived:Number(payment) } : {}) });
    }}>
      <label>Order action<select required value={status} onChange={event => setStatus(event.target.value)}>
        <option value="">Select an action</option>{statuses.map(value => <option key={value} value={value}>{orderActionLabels[value]}</option>)}
      </select></label>
      {status === 'Confirmed' && <label>Delivery fee agreed with customer (PKR)<input required type="number" min="0" step="1" value={fee} onChange={event => setFee(event.target.value)} placeholder="Enter 0 for free delivery"/></label>}
      {status === 'Delivered' && <label>Cash collected (PKR)<input required type="number" min="0" step="1" value={payment} onChange={event => setPayment(event.target.value)} placeholder={String(cash.payable ?? '')}/></label>}
      <button className="pill" disabled={busy}>Save order status</button>
    </form>}
    <form className="cod-action" onSubmit={event => { event.preventDefault(); send('setOrderExpenses', { shippingCost:Number(shippingCost), orderExpense:Number(orderExpense) }); }}>
      <label>Courier expense (PKR)<input required min="0" step="1" type="number" value={shippingCost} onChange={event => setShippingCost(event.target.value)}/></label>
      <label>Other expenses (PKR)<input required min="0" step="1" type="number" value={orderExpense} onChange={event => setOrderExpense(event.target.value)}/></label>
      <button className="plain" disabled={busy}>Save expenses</button>
    </form>
    {cash.paymentStatus === 'Refund due' && <form className="cod-action" onSubmit={event => {
      event.preventDefault(); send('recordRefund', { amount:Number(refund) });
    }}><label>Cash actually refunded (PKR)<input required min="1" max={cash.received-cash.refunded} type="number" step="1" value={refund} onChange={event => setRefund(event.target.value)}/></label>
      <button className="plain" disabled={busy}>Record refund</button></form>}
    <div className="cod-notice">{Object.entries(order.notifications || {}).map(([kind, notice]) => <div key={kind}>
      <span>{kind === 'placed' ? 'Order email' : 'Cash collection email'} · {notice.status}</span>
      {notice.status !== 'sent' && <button type="button" className="plain" disabled={busy} onClick={() => send('retryOrderEmail', { kind })}>Retry email</button>}
    </div>)}</div>
  </details>;
}

export function AdminPanel({ user, onMessage }) {
  const [orders, setOrders] = useState(null);
  const [form, setForm] = useState(initialProduct);
  const [saving, setSaving] = useState(false);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  const orderFocus = new URLSearchParams(window.location.search).get('order');
  const path = 'admin' + (orderFocus ? '?order=' + encodeURIComponent(orderFocus) : '');

  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        const data = await api(path, { user });
        if (active) { setOrders(data.orders); setError(''); }
      } catch (failure) {
        if (active) setError(failure.message);
      }
    }
    refresh();
    const timer = setInterval(() => { if (!document.hidden) refresh(); }, 45000);
    return () => { active = false; clearInterval(timer); };
  }, [path, user, revision]);

  async function update(body) {
    try {
      const result = await api('admin', { method:'POST', user, body });
      setRevision(value => value + 1);
      if (body.action === 'retryOrderEmail') onMessage(result.email === 'sent' ? 'Email sent' : result.email === 'pending' ? 'Set the Gmail app password in Vercel to enable email' : result.email === 'unchanged' ? 'Email already sent or processing' : 'Email could not be sent. The order is saved.');
      else onMessage(result.email === 'pending' || result.email === 'failed' ? 'Order updated. Email is pending.' : 'Order updated');
      return true;
    } catch (failure) {
      onMessage(failure.message);
      return false;
    }
  }

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await api('admin', { method:'POST', user, body:{ action:'saveProduct', product:{
        ...form, price:Number(form.price), cost:Number(form.cost), stock:Number(form.stock)
      }}});
      setForm(initialProduct);
      setRevision(value => value+1);
      onMessage('Product saved to live inventory');
    } catch (failure) {
      onMessage(failure.message);
    } finally {
      setSaving(false);
    }
  }

  const queue = <section id="recent-orders" className="section cod-admin">
    <div className="cod-heading"><h3>Live orders and payments</h3><button className="plain" type="button" onClick={() => setRevision(value => value+1)}>Refresh orders</button></div>
    {error && <p role="alert">{error}</p>}
    {orders === null && !error && <p role="status">Loading orders…</p>}
    {orders?.length === 0 && <p>No orders have been placed yet.</p>}
    <div className="cod-orders">{orders?.map(order => <AdminOrder key={order.id} order={order} update={update} focus={orderFocus === order.id}/>)}</div>
  </section>;

  return <>
    {orderFocus && queue}
    <BusinessDashboard user={user} revision={revision}/>
    {!orderFocus && queue}
    <section className="section cod-admin"><form className="admin-form" onSubmit={save}>
      <h3>Add a product to live inventory</h3>
      <div className="form-grid">
        {[
          ['name','Name','text'], ['price','Selling price (PKR)','number'], ['cost','Acquisition cost (PKR)','number'],
          ['stock','Quantity','number'], ['image','Public HTTPS image URL','url']
        ].map(([key, label, type]) => <label key={key}>{label}<input required value={form[key]} type={type}
          min={type === 'number' ? (key === 'price' ? 1 : 0) : undefined}
          onChange={event => setForm({ ...form, [key]:event.target.value })}/></label>)}
        {[
          ['category',categories.slice(1)], ['color',['Beige','Black','White','Gold','Blue','Brown','Cream','Pink']],
          ['style',['Casual','Formal','Elegant','Vintage','Streetwear','Minimalist']], ['gender',['Women','Men','Unisex']]
        ].map(([key, options]) => <label key={key}>{key}<select value={form[key]} onChange={event => setForm({ ...form, [key]:event.target.value })}>
          {options.map(option => <option key={option}>{option}</option>)}
        </select></label>)}
      </div>
      <button className="pill" disabled={saving}>Save to inventory</button>
    </form></section>
  </>;
}
