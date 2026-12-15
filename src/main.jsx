import React, { lazy, Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionConfig, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Check, Heart, ImageOff, Menu, Plus, Search, ShoppingBag, Sparkles, Trash2, X } from 'lucide-react';
import { products as showcase, categories, money, updateShowcaseProduct } from './catalog';
import { AuthPanel, CheckoutPanel, OrdersPanel, useCommerce } from './Commerce';
import RealTryOn from './RealTryOn';
import { canTryOn } from './tryOnService';
import './style.css';
import './presentation.css';

const AdminWorkspace = lazy(() => import('./AdminWorkspace'));
const CatalogLab = lazy(() => import('./CatalogLab'));
const guestCatalog = showcase;
const knownPages = ['shop', 'studio', 'real-tryon', 'campus', 'math-campus', 'lab', 'admin', 'account', 'orders', 'cart', 'checkout', 'wishlist'];
const pathname = window.location.pathname.replace(/^\/+|\/+$/g, '');
const page = knownPages.includes(pathname) ? pathname : 'home';
const adminPage = ['admin', 'campus', 'math-campus', 'lab'].includes(page);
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

function ProductCard({ item, liked, onFavorite, onAdd, orderable }) {
  const compatible = canTryOn(item);
  const sold = item.stock === 0;
  return <article className="product">
    <div className="product-img">
      {compatible
        ? <a className="product-wear-trigger" href={tryOnPath(item)} aria-label={'Try on ' + item.name}><ProductImage item={item}/></a>
        : <ProductImage item={item}/>}
      <small>{sold ? 'Sold out' : orderable ? item.condition || 'Pre-loved' : 'Showcase piece'}</small>
      <button type="button" className="heart" aria-label={liked ? 'Remove ' + item.name + ' from wishlist' : 'Save ' + item.name + ' to wishlist'} aria-pressed={liked} onClick={() => onFavorite(item)}>
        <Heart size={18} fill={liked ? 'currentColor' : 'none'}/>
      </button>
      <div className="product-overlay">
        <button type="button" disabled={!orderable || sold} onClick={() => onAdd(item)}>{sold ? 'Sold out' : orderable ? 'Add to bag' : 'Showcase only'}{orderable && !sold && <Plus size={15}/>}</button>
        {compatible && <a href={tryOnPath(item)}>ReStyle it <Sparkles size={15}/></a>}
      </div>
    </div>
    <p className="category">{item.category} / {item.color}</p>
    <div className="prod-info"><h3>{item.name}</h3><b>{money(item.price)}</b></div>
  </article>;
}

function Header({ cart, liked }) {
  const [open, setOpen] = useState(false);
  const links = [
    ['/', 'Home', page === 'home'], ['/shop', 'The shop', page === 'shop'],
    ['/studio', 'ReStyle it', ['studio','real-tryon'].includes(page)],
    ['/orders', 'Orders', page === 'orders'], ['/admin', 'Admin', adminPage]
  ];
  return <header className="site-header">
    <a className="logo" href="/" aria-label="ReStyle AI home">re<em>style</em><i>.</i><sup>AI</sup></a>
    <nav className={open ? 'site-nav open' : 'site-nav'} aria-label="Main">
      {links.map(([href, label, current]) => <a key={href} href={href} aria-current={current ? 'page' : undefined}>{label}</a>)}
    </nav>
    <div className="header-actions">
      <a href="/wishlist" aria-label={'Wishlist, ' + liked.length + ' items'}><Heart size={19}/>{liked.length > 0 && <sup>{liked.length}</sup>}</a>
      <a href="/cart" aria-label={'Shopping bag, ' + cart.length + ' items'}><ShoppingBag size={19}/>{cart.length > 0 && <sup>{cart.length}</sup>}</a>
      <button type="button" className="mobile" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X/> : <Menu/>}</button>
    </div>
  </header>;
}

function Home({ items, card }) {
  const reduce = useReducedMotion();
  const floaters = ['p0','p1','p9','p4','p7'].map(id => showcase.find(item => item.id === id)).filter(Boolean);
  return <>
    <section className="hero">
      <div className="hero-text">
        <p className="eyebrow">A second life, a first impression</p>
        <motion.h1 initial={reduce ? false : { opacity:0, y:38 }} animate={{ opacity:1, y:0 }} transition={{ duration:.8 }}>
          Not new.<br/><em>Newly</em> yours<span>.</span>
        </motion.h1>
        <p>Pre-loved pieces. Extraordinary possibilities. Discover curated fashion, and see a piece on your own photo before you decide.</p>
        <div className="buttons">
          <a className="pill" href="/shop">Explore the collection <ArrowUpRight size={18}/></a>
          <a className="plain" href="/studio">ReStyle it <Sparkles size={17}/></a>
        </div>
      </div>
      <div className="hero-art">
        <div className="ring" aria-hidden="true"/><div className="ring two" aria-hidden="true"/>
        {floaters.map((item, index) => <motion.div className={'floating f' + index} key={item.id}
          initial={reduce ? false : { y:35, opacity:0, rotate:index % 2 ? 10 : -10 }}
          animate={reduce ? { rotate:index % 2 ? 7 : -7 } : { y:[0,-13,0], opacity:1, rotate:[index % 2 ? 9 : -9,0,index % 2 ? 9 : -9] }}
          transition={reduce ? { duration:0 } : { y:{ duration:5+index, repeat:Infinity, ease:'easeInOut' }, rotate:{ duration:7+index, repeat:Infinity, ease:'easeInOut' }, opacity:{ duration:.5, delay:.08*index } }}>
          <ProductImage item={item} priority/>
        </motion.div>)}
      </div>
    </section>
    <div className="ribbon">✦ &nbsp; REWEAR MORE &nbsp; ✦ &nbsp; WASTE LESS &nbsp; ✦ &nbsp; FIND YOUR STYLE &nbsp; ✦</div>
    <section className="editorial">
      <div className="editorial-img"><img src="/catalog/editorial.webp" loading="lazy" alt="Shoppers browsing a clothing rack"/></div>
      <div className="editorial-copy"><p className="eyebrow">The photo fitting room</p><h2>Good style<br/>never goes <em>out of style.</em></h2>
        <p>Choose a pre-loved piece and see how it could look on you with photo try-on.</p>
        <a className="pill" href="/studio">Discover the studio <ArrowUpRight size={17}/></a>
      </div>
    </section>
    <section className="section">
      <div className="section-title"><h2>The current <em>obsession.</em></h2><a className="plain" href="/shop">Shop all pieces <ArrowRight size={17}/></a></div>
      <div className="products">{items.slice(0,4).map(card)}</div>
    </section>
    <section className="cta">
      <h2>One wardrobe.<br/><em>Endless ways to wear it.</em></h2>
      <a className="pill light" href="/studio">Start styling <Sparkles size={18}/></a>
    </section>
  </>;
}

function Footer() {
  return <footer className="site-footer">
    <div><h2>Wear the story.<br/><em>Write your own.</em></h2><a className="pill light" href="/shop">Explore the collection <ArrowUpRight size={17}/></a></div>
    <aside><a href="/shop">Shop the collection</a><a href="/studio">ReStyle it</a><a href="/account">Account</a><a href="/orders">Orders</a><a href="/admin">Admin sign-in</a></aside>
    <div className="foot-bottom"><b>re<em>style.</em> AI</b><small>ReStyle AI</small></div>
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
  const orderable = item => Boolean(remote?.some(product => product.id === item.id && product.stock > 0 && product.price > 0));
  const allBagItemsLive = bag.length > 0 && bag.every(orderable);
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
    if (!orderable(item)) return;
    if (cart.some(product => product?.id === item.id)) return setToast('Already in your bag');
    setCart(old => [...old, item]);
    setToast(item.name + ' added to your bag');
  }

  function favorite(item) {
    setLiked(old => old.includes(item.id) ? old.filter(id => id !== item.id) : [...old, item.id]);
  }

  const card = item => <ProductCard key={item.id} item={item} liked={liked.includes(item.id)} onFavorite={favorite} onAdd={add} orderable={orderable(item)}/>;
  return <MotionConfig reducedMotion="user">
    <Header cart={bag} liked={liked}/>
    <main className={'page-' + page}>
      {page === 'home' && <Home items={items} card={card}/>}
      {['shop', 'wishlist'].includes(page) && <section className="section shop-section">
        <p className="eyebrow">The pre-loved collection</p>
        <h2>{page === 'shop' ? <>Find your next <em>favorite.</em></> : <>Your <em>favourites.</em></>}</h2>
        {page === 'shop' && <div className="shop-tools">
          <div className="categories" aria-label="Product category">{categories.filter(value => value === 'All' || items.some(item => item.category === value)).map(value => <button key={value} type="button" aria-pressed={category === value} className={category === value ? 'active' : ''} onClick={() => setCategory(value)}>{value}</button>)}</div>
          <label className="search"><Search size={17}/><input type="search" aria-label="Search products" placeholder="Search the collection" value={search} onChange={event => setSearch(event.target.value)}/></label>
        </div>}
        {page === 'shop' && remote?.length === 0 && <p className="sub">Live stock is empty. Showcase pieces are available to browse and try on.</p>}
        {galleryItems.length ? <div className="products">{galleryItems.map(card)}</div> : <p className="sub">{page === 'wishlist' ? 'Your wishlist is empty.' : 'No products match your search.'}</p>}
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
        <CheckoutPanel cart={bag} user={commerce.user} loading={commerce.loading} inventoryReady={allBagItemsLive} onMessage={setToast}
          onDone={order => { localStorage.setItem('rs-cart', '[]'); window.location.assign('/orders?order=' + encodeURIComponent(order.orderId)); }}/></section>}
      {page === 'account' && <section className="section"><h2>Your <em>account.</em></h2><AuthPanel user={commerce.user} onMessage={setToast}/>{commerce.user && <a className="plain" href="/orders">View orders <ArrowRight size={17}/></a>}</section>}
      {page === 'orders' && <section className="section"><h2>Your <em>orders.</em></h2><OrdersPanel user={commerce.user} loading={commerce.loading}/></section>}
      {adminPage && <Suspense fallback={<p className="section" role="status">Loading admin…</p>}>
        <AdminWorkspace user={commerce.user} authLoading={commerce.loading} items={items} initialTab={page === 'admin' ? 'business' : page} onMessage={setToast} renderLab={() => <CatalogLab items={items}/>}/>
      </Suspense>}
    </main>
    <Footer/>
    {toast && <div className="toast" role="status"><Check size={18}/>{toast}</div>}
  </MotionConfig>;
}

createRoot(document.getElementById('root')).render(<App/>);
