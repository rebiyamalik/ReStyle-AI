import React,{useMemo,useState} from 'react';
import {motion,AnimatePresence} from 'framer-motion';
import {Plus,ShoppingBag,RotateCcw,Sparkles,CheckCircle2,ChevronLeft,ChevronRight} from 'lucide-react';
import{recommend,match}from'./ml';
import{money,styles}from'./catalog';

const WOMEN=[
  'https://images.unsplash.com/photo-1539109136881-3be0616acf4b?w=1100&q=85',
  'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=1100&q=85',
  'https://images.unsplash.com/photo-1483985988355-763728e1935b?w=1100&q=85',
  'https://images.unsplash.com/photo-1529139574466-a303027c1d8b?w=1100&q=85'
];
const MEN=[
  'https://images.unsplash.com/photo-1617127365659-c47fa864d8bc?w=1100&q=85',
  'https://images.unsplash.com/photo-1487222477894-8943e31ef7b2?w=1100&q=85',
  'https://images.unsplash.com/photo-1598032895397-b9472444bf93?w=1100&q=85',
  'https://images.unsplash.com/photo-1614495039151-7cb1eb3c1f50?w=1100&q=85'
];
const categories={
 outer:['Blazers'],upper:['Tops','Shirts'],lower:['Trousers','Pants'],one:['Dresses'],accessory:['Accessories'],jewellery:['Jewellery']
};
const typeOf=p=>Object.keys(categories).find(k=>categories[k].includes(p.category))||'accessory';
const names=['YOUR EDIT','THE EDITORIAL','THE WEEKEND','THE AFTER HOURS'];
const descriptions=[
 'Pieces from your actual shopping bag, with complementary additions when needed.',
 'A thoughtfully layered look, inspired by your preferred aesthetic.',
 'Relaxed combinations with modern versatility and repeat-wear appeal.',
 'Statement pieces, elevated details and a different silhouette.'
];
function assemble(cart,suggestions,look){
  const pinned=cart.filter(p=>p.stock!==0);
  let result=[...pinned],taken=new Set(result.map(p=>typeOf(p)));
  const start=look===0?0:(look-1)*2;
  const options=[...suggestions.slice(start),...suggestions.slice(0,start)];
  for(const p of options){
    if(result.length>=5)break;
    const type=typeOf(p);
    if(taken.has(type))continue;
    if(type==='one'&&(taken.has('upper')||taken.has('lower')))continue;
    if((type==='upper'||type==='lower')&&taken.has('one'))continue;
    result.push(p);taken.add(type);
  }
  return result;
}
export default function Studio({items,cart,add,go}){
  const[gender,G]=useState('Women'),[style,S]=useState('Minimalist'),[budget,B]=useState(5000),[look,L]=useState(0),[picked,P]=useState(null),[modelError,E]=useState(false);
  const choices=useMemo(()=>recommend(items,cart,style,budget,gender),[items,cart,style,budget,gender]);
  const outfits=useMemo(()=>Array.from({length:4},(_,i)=>assemble(cart,choices,i)),[cart,choices]);
  const selected=outfits[look]||[],base=cart[0]||selected[0];
  const matchScore=selected.length&&base?Math.round(selected.reduce((s,p)=>s+match(p,base,style,budget),0)/selected.length):0;
  const total=selected.reduce((s,p)=>s+Number(p.price||0),0);
  const photo=(gender==='Women'?WOMEN:MEN)[look];
  const active=picked?selected.find(p=>p.id===picked):null;
  const genderFiltered=items.filter(p=>p.stock!==0&&(p.gender===gender||p.gender==='Unisex'));
  return <section className="section newstudio">
    <p className="eyebrow">PERSONAL FASHION INTELLIGENCE / INTERACTIVE STUDIO</p>
    <h2>Style your <em>second story.</em></h2>
    <p className="sub">Curate outfits from your actual cart, compare editorial style inspirations, and discover mathematically ranked combinations.</p>
    <div className="styler-layout">
      <aside className="styler-settings">
        <p className="eyebrow">01 / TELL US YOUR MOOD</p>
        <h3>Beautifully <em>you.</em></h3>
        <label>Styling inspiration</label>
        <div className="toggle">{['Women','Men'].map(g=><button key={g} className={gender===g?'active':''} onClick={()=>{G(g);L(0);E(false)}}>{g}</button>)}</div>
        <label>What's the occasion?</label>
        <div className="choices">{styles.map(s=><button key={s} className={style===s?'active':''} onClick={()=>{S(s);L(0)}}>{s}</button>)}</div>
        <label>Budget · {money(budget)}</label>
        <input type="range" min="500" max="10000" step="250" value={budget} onChange={e=>B(Number(e.target.value))}/>
        <div className="styler-note"><Sparkles size={18}/><p>Outfits are ranked by product attributes, colour harmony, occasion and budget. You can save any suggested pieces to your cart.</p></div>
        <div className="styler-wardrobe"><strong>Your bag · {cart.length} items</strong>{cart.length?<div className="mini-pieces">{cart.map(p=><img key={p.id} src={p.image} alt={p.name} title={p.name}/>)}</div>:<p>No pieces yet. Start with one item from the shop, or explore suggestions below.</p>}<button className="plain" onClick={()=>go('shop')}>Explore clothes →</button></div>
      </aside>
      <div className="styler-stage">
        <div className="stage-header"><span>THE RESTYLE EDITORIAL FITTING STUDIO</span><span>LOOK 0{look+1} / 04</span></div>
        <div className="model-stage">
          <div className="model-backdrop"/>
          <AnimatePresence mode="wait">
            <motion.div key={gender+'-'+look} initial={{opacity:0,y:20,rotateY:-8,scale:.98}} animate={{opacity:1,y:0,rotateY:0,scale:1}} exit={{opacity:0,y:-15,rotateY:8,scale:.98}} transition={{duration:.55,ease:'easeOut'}} className="model-image-wrap">
              {!modelError?<img src={photo} alt={gender+' realistic fashion-model inspiration for '+names[look]} className="model-image" onError={()=>E(true)}/>:<div className="model-fallback"><p>Fashion inspiration photo unavailable.</p><p>See the selected real product photographs alongside.</p></div>}
            </motion.div>
          </AnimatePresence>
          <div className="editorial-index">RE:STYLE / 2026</div>
          <div className="look-caption"><span>STYLE INSPIRATION</span><strong>{names[look]}</strong></div>
          <div className="side-label">REAL MODELS · EDITORIAL REFERENCES</div>
          <div className="stage-controls"><button onClick={()=>{L(v=>(v+3)%4);E(false);P(null)}} aria-label="Previous outfit"><ChevronLeft size={20}/></button><button onClick={()=>{L(v=>(v+1)%4);E(false);P(null)}} aria-label="Next outfit"><ChevronRight size={20}/></button></div>
        </div>
        <div className="stage-tabs">{names.map((n,i)=><button key={n} className={look===i?'active':''} onClick={()=>{L(i);E(false);P(null)}}>{i===0?'Your cart':'Look '+String(i).padStart(2,'0')}</button>)}</div>
        <div className="match-overview"><div><span>STYLE COMPATIBILITY</span><strong>{matchScore}%</strong></div><div className="meter"><i style={{width:matchScore+'%'}}/></div><p>{descriptions[look]}</p></div>
        <div className="editorial-disclaimer"><CheckCircle2 size={14}/><span>This is a genuine human-model style reference, not a generated image of that person wearing your specific cart items. Actual selected garments are shown in the outfit board.</span></div>
      </div>
      <aside className="styler-outfit">
        <p className="eyebrow">02 / YOUR REAL PRODUCT BOARD</p><h3>The <em>outfit edit.</em></h3>
        <p className="sub">These are the exact product photographs used for the recommendation.</p>
        <div className="outfit-scroll">
          {selected.map((p,i)=>{const inCart=cart.some(x=>x.id===p.id);return <motion.div key={p.id} layout className={'outfit-piece '+(active?.id===p.id?'selected':'')} onClick={()=>P(p.id===picked?null:p.id)}><div className="outfit-photo"><img src={p.image} alt={p.name}/></div><div className="outfit-info"><span>{typeOf(p).toUpperCase()} · {p.color}</span><b>{p.name}</b><small>{money(p.price)}{inCart?' · IN YOUR BAG':' · SUGGESTED'}</small>{!inCart&&<button onClick={e=>{e.stopPropagation();add(p)}}>+ Add piece</button>}{inCart&&<em>✓ In bag</em>}</div><span className="outfit-n">0{i+1}</span></motion.div>})}
          {!selected.length&&<div className="styler-note">No available pieces for this selection.</div>}
        </div>
        <div className="outfit-total"><span>ALL PIECES</span><strong>{money(total)}</strong></div>
        <button className="pill wide" onClick={()=>{selected.filter(p=>!cart.some(c=>c.id===p.id)).forEach(add);go('cart')}}>Add this look to bag <ShoppingBag size={17}/></button>
        <button className="plain" onClick={()=>go('shop')}>Shop the collection →</button>
      </aside>
    </div>
  </section>
}
