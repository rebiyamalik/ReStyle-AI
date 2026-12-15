import React, { lazy, Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionConfig, motion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Check, Heart, ImageOff, Menu, Plus, Search, ShoppingBag, Sparkles, Trash2, X } from 'lucide-react';
import { products as showcase, categories, money, updateShowcaseProduct } from './catalog';
import { AuthPanel, CheckoutPanel, OrdersPanel, useCommerce } from './Commerce';
import RealTryOn from './RealTryOn';
import { canTryOn } from './tryOnService';
import './style.css';
import './presentation.css';

const AdminWorkspace = lazy(() => import('./AdminWorkspace'));
const BusinessDashboard = lazy(() => import('./commerce/BusinessDashboard'));
const CatalogLab = lazy(() => import('./CatalogLab'));
const guestCatalog = showcase;
const knownPages = ['shop', 'studio', 'real-tryon', 'campus', 'math-campus', 'lab', 'admin', 'account', 'orders', 'cart', 'checkout', 'wishlist'];
const pathname = window.location.pathname.replace(/^\/+|\/+$/g, '');
const page = knownPages.includes(pathname) ? pathname : 'home';
const adminPage = ['admin', 'campus', 'math-campus', 'lab'].includes(page);
const privateAdmin = page !== 'admin' || new URLSearchParams(window.location.search).get('mode') === 'live';
const retired = product => product?.id === 'p3' || /midnight\s+(slip\s+)?dress/i.test(product?.name || '');
const tryOnPath = item => '/studio?product=' + encodeURIComponent(item.id);

function stored(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}

function useStoredState(key, fallback) {
  const [value, setValue] = useState(() => {
    const saved = stored(key, fallback);
    return Array.isArray(saved) ? saved : fallback;
  });
  useEffect(() => { localStorage.setItem(key, JSON.stringify(value)); }, [key, value]);
  return [value, setValue];
}

function ProductImage({ item, priority = false }) {
  const src = item.displayImage || item.image;
  const [failed, setFailed] = useState(null);
  if (!src || failed === src) return <div className="product-image-missing" role="img" aria-label={item.name + ' photo unavailable'}><ImageOff size={26}/></div>;
  return <img src={src} alt={item.name} decoding="async" loading={priority ? 'eager' : 'lazy'}
    onError={() => setFailed(src)} />;
}

function ProductCard({ item, liked, onFavorite, onAdd }) {
  const compatible = canTryOn(item);
  const sold = item.stock === 0;
  return <motion.article className="shop-card" layout="position" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
    <div className="shop-card-photo">
      {compatible ? <a href={tryOnPath(item)} aria-label={'Try on ' + item.name}><ProductImage item={item}/></a> : <ProductImage item={item}/>}
      {sold && <span className="shop-sold">Sold out</span>}
      <button type="button" className="shop-heart" aria-label={liked ? 'Remove ' + item.name + ' from wishlist' : 'Save ' + item.name + ' to wishlist'} aria-pressed={liked} onClick={() => onFavorite(item)}>
        <Heart size={18} fill={liked ? 'currentColor' : 'none'}/>
      </button>
    </div>
    <div className="shop-card-title"><div><p>{item.category} · {item.color}</p><h3>{item.name}</h3></div><strong>{money(item.price)}</strong></div>
    <div className="shop-card-actions">
      <button type="button" disabled={sold || item.pricePending || !(Number(item.price) > 0)} onClick={() => onAdd(item)}>Add to bag <Plus size={15}/></button>
      {compatible && <a href={tryOnPath(item)}>ReStyle it <Sparkles size={15}/></a>}
    </div>
  </motion.article>;
}

function Header({ cart, liked, storefrontName }) {
  const [open, setOpen] = useState(false);
  const links = [['/', 'Home', page === 'home'], ['/shop', 'Shop', page === 'shop'], ['/studio', 'ReStyle it', ['studio', 'real-tryon'].includes(page)], ['/admin', 'Admin', adminPage]];
  return <header className="site-header">
    <a className="site-wordmark" href="/" aria-label={storefrontName + ' home'}>re<em>style</em><sup>AI</sup></a>
    <nav className={open ? 'site-nav open' : 'site-nav'} aria-label="Main">
      {links.map(([href, label, current]) => <a key={href} href={href} aria-current={current ? 'page' : undefined} onClick={() => setOpen(false)}>{label}</a>)}
    </nav>
    <div className="site-actions">
      <a href="/wishlist" aria-label={'Wishlist, ' + liked.length + ' items'}><Heart size={20}/></a>
      <a href="/cart" aria-label={'Shopping bag, ' + cart.length + ' items'}><ShoppingBag size={20}/>{cart.length > 0 && <span>{cart.length}</span>}</a>
      <button type="button" className="site-menu" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X size={23}/> : <Menu size={23}/>}</button>
    </div>
  </header>;
}

function Home({ items, card }) {
  const focus = items.find(item => item.id === 'p0') || items[0] || showcase[0];
  const side = items.find(item => item.id === 'p7' && item.id !== focus.id) || items.find(item => item.id !== focus.id);
  const featured = ['p0', 'p7', 'p9', 'p6'].map(id => items.find(item => item.id === id)).filter(Boolean);
  return <>
    <section className="showcase-hero">
      <motion.div className="showcase-intro" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .55 }}>
        <p className="eyebrow">The pre-loved collection</p>
        <h1>Good pieces.<br/><em>New stories.</em></h1>
        <p className="showcase-description">Shop curated secondhand fashion and see a piece on your own photo before you decide.</p>
        <div className="showcase-cta">
          <a className="pill" href="/shop">Shop the collection <ArrowUpRight size={18}/></a>
          <a className="plain" href="/studio">ReStyle it <Sparkles size={17}/></a>
        </div>
      </motion.div>
      <div className="showcase-scene">
        <span className="showcase-orbit one" aria-hidden="true"/><span className="showcase-orbit two" aria-hidden="true"/>
        <a className="showcase-photo main" href={canTryOn(focus) ? tryOnPath(focus) : '/shop'}><ProductImage item={focus} priority/><span>{focus.name} <ArrowUpRight size={16}/></span></a>
        {side && <a className="showcase-photo secondary" href={canTryOn(side) ? tryOnPath(side) : '/shop'}><ProductImage item={side} priority/><span>{side.name}</span></a>}
      </div>
    </section>
    <section className="section featured-collection">
      <div className="collection-heading"><h2>From the <em>collection.</em></h2><a className="plain" href="/shop">View all pieces <ArrowRight size={17}/></a></div>
      <div className="shop-grid">{(featured.length ? featured : items.slice(0, 4)).map(card)}</div>
    </section>
  </>;
}

function Footer() {
  return <footer className="site-footer">
    <div><a className="site-wordmark" href="/">re<em>style</em><sup>AI</sup></a><p>Pre-loved fashion and photo try-on.</p></div>
    <div className="site-footer-links"><a href="/shop">Shop</a><a href="/studio">ReStyle it</a><a href="/admin">Sales presentation</a><a href="/account">Account</a><a href="/orders">Orders</a></div>
  </footer>;
}

function App() {
  const commerce = useCommerce();
  const [cart, setCart] = useStoredState('rs-cart', []);
  const [liked, setLiked] = useStoredState('rs-liked', []);
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState('');
  const remote = commerce.remote?.filter(product => product.active !== false && !retired(product));
  const cached = stored('rs-products', []);
  const savedProducts = Array.isArray(cached) ? cached.filter(product => product && !retired(product)).map(updateShowcaseProduct).filter(Boolean) : [];
  const items = remote?.length ? remote : [...new Map([...guestCatalog, ...savedProducts.filter(item => !guestCatalog.some(product => product.id === item.id))].map(item => [item.id, item])).values()];
  const galleryItems = items.filter(item =>
    (page === 'wishlist' ? liked.includes(item.id) : category === 'All' || item.category === category) &&
    [item.name, item.category, item.color, item.style].join(' ').toLowerCase().includes(search.trim().toLowerCase())
  );
  const bag = cart.filter(Boolean).map(item => items.find(product => product.id === item.id) || item);
  const allBagItemsLive = Boolean(remote?.length && bag.every(item => remote.some(product => product.id === item.id)));
  const selectedTryOnItems = bag.filter(item => items.some(product => product.id === item.id));

  useEffect(() => {
    if (pathname === 'avatar') window.location.replace('/studio');
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  function add(item) {
    if (item.stock === 0 || item.pricePending || !(Number(item.price) > 0)) return;
    if (cart.some(product => product?.id === item.id)) return setToast('Already in your bag');
    setCart(old => [...old, item]);
    setToast(item.name + ' added to your bag');
  }

  function favorite(item) {
    setLiked(old => old.includes(item.id) ? old.filter(id => id !== item.id) : [...old, item.id]);
  }

  const card = item => <ProductCard key={item.id} item={item} liked={liked.includes(item.id)} onFavorite={favorite} onAdd={add}/>;
  return <MotionConfig reducedMotion="user">
    <Header cart={bag} liked={liked} storefrontName="ReStyle AI"/>
    <main className={'page-' + page}>
      {page === 'home' && <Home items={items} card={card}/>}
      {['shop', 'wishlist'].includes(page) && <section className="section shop-section">
        <p className="eyebrow">The pre-loved collection</p>
        <h2>{page === 'shop' ? <>Find your next <em>favorite.</em></> : <>Your <em>favourites.</em></>}</h2>
        {page === 'shop' && <div className="shop-tools">
          <div className="categories" aria-label="Product category">{categories.filter(value => value === 'All' || items.some(item => item.category === value)).map(value => <button key={value} type="button" aria-pressed={category === value} className={category === value ? 'active' : ''} onClick={() => setCategory(value)}>{value}</button>)}</div>
          <label className="search"><Search size={17}/><input type="search" aria-label="Search products" placeholder="Search the collection" value={search} onChange={event => setSearch(event.target.value)}/></label>
        </div>}
        {galleryItems.length ? <div className="shop-grid">{galleryItems.map(card)}</div> : <p className="sub">{page === 'wishlist' ? 'Your wishlist is empty.' : 'No products match your search.'}</p>}
      </section>}
      {['studio', 'real-tryon'].includes(page) && <RealTryOn items={items} cart={selectedTryOnItems}/>}
      {page === 'cart' && <section className="section"><h2>Your shopping <em>bag.</em></h2>
        {!bag.length ? <div className="empty"><ShoppingBag size={36}/><h3>Your bag is empty.</h3><a className="pill" href="/shop">Explore the collection</a></div> :
          <div className="cart-layout"><div>{bag.map(item => <div className="cart-row" key={item.id}><ProductImage item={item}/>
            <div><small>{item.category}</small><h3>{item.name}</h3><b>{money(item.price)}</b></div>
            <button type="button" aria-label={'Remove ' + item.name} onClick={() => setCart(old => old.filter(product => product?.id !== item.id))}><Trash2 size={19}/></button>
          </div>)}</div><div className="summary"><h3>Order summary</h3><p>{bag.length} items</p><h2>{money(bag.reduce((sum, item) => sum + Number(item.price), 0))}</h2>
            <a className="pill wide" href="/checkout">Proceed to checkout <ArrowRight size={17}/></a></div></div>}
      </section>}
      {page === 'checkout' && <section className="section"><h2>Secure <em>checkout.</em></h2>
        <CheckoutPanel cart={bag} user={commerce.user} inventoryReady={allBagItemsLive} onMessage={setToast}
          onDone={() => { localStorage.setItem('rs-cart', '[]'); window.location.assign('/orders'); }}/></section>}
      {page === 'account' && <section className="section"><h2>Your <em>account.</em></h2><AuthPanel user={commerce.user} onMessage={setToast}/>{commerce.user && <a className="plain" href="/orders">View orders <ArrowRight size={17}/></a>}</section>}
      {page === 'orders' && <section className="section"><h2>Your <em>orders.</em></h2><OrdersPanel user={commerce.user}/>{!commerce.user && <a className="plain" href="/account">Open account <ArrowRight size={17}/></a>}</section>}
      {adminPage && <Suspense fallback={<p className="section" role="status">Loading the dashboard…</p>}>{privateAdmin
        ? <AdminWorkspace user={commerce.user} items={items} initialTab={page === 'admin' ? 'business' : page} onMessage={setToast} renderLab={() => <CatalogLab items={items}/>}/>
        : <BusinessDashboard presentation/>}</Suspense>}
    </main>
    <Footer/>
    {toast && <div className="toast" role="status"><Check size={18}/>{toast}</div>}
  </MotionConfig>;
}

createRoot(document.getElementById('root')).render(<App/>);
