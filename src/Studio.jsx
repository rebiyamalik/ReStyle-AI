import React,{useMemo,useState} from 'react';
import {motion,AnimatePresence} from 'framer-motion';
import {ShoppingBag,ChevronLeft,ChevronRight,RotateCcw,Shirt,Sparkles} from 'lucide-react';
import AvatarBase,{bodyOptions,skinOptions,garmentType} from './AvatarBase';
import{recommend,match}from'./ml';
import{money,styles}from'./catalog';

const slots=['dress','top','bottom','outer','jewellery','bag'];
const descriptions=['Style from your own cart','A refreshed outfit using intelligent product matches','A versatile second way to wear your pieces','A statement look with elevated accessories'];
const uniqueSlot=items=>{const used=new Set();return items.filter(p=>{const t=garmentType(p);if(used.has(t)||((t==='top'||t==='bottom')&&used.has('dress'))||(t==='dress'&&(used.has('top')||used.has('bottom'))))return false;used.add(t);return true})};
export default function Studio({items=[],cart=[],add,go,onAddLook}){
 const[gender,G]=useState('Women'),[shape,SH]=useState('Regular'),[skin,SK]=useState('#cc9274'),[style,S]=useState('Minimalist'),[budget,B]=useState(5000),[look,L]=useState(0),[turn,R]=useState(0),[pose,PO]=useState(0),[worn,W]=useState(null);
 const filtered=useMemo(()=>items.filter(p=>p.stock!==0&&(p.gender===gender||p.gender==='Unisex')),[items,gender]);
 const suggested=useMemo(()=>recommend(items,cart.filter(p=>p.gender===gender||p.gender==='Unisex'),style,budget,gender),[items,cart,gender,style,budget]);
 const base=useMemo(()=>uniqueSlot(cart.filter(p=>p.gender===gender||p.gender==='Unisex')),[cart,gender]);
 const outfits=useMemo(()=>Array.from({length:4},(_,i)=>{
  let selected=i===0?[...base]:[...base.filter((p,j)=>i!==3||j===0)];
  const suggestions=[...suggested.slice(i*2),...suggested.slice(0,i*2)];
  for(const product of suggestions){if(selected.length>=5)break;const next=uniqueSlot([...selected,product]);if(next.length>selected.length)selected=next}
  return uniqueSlot(selected);
 }),[base,suggested]);
 const defaultOutfit=outfits[look]||[];
 const outfit=useMemo(()=>worn&&worn.look===look&&worn.gender===gender?uniqueSlot(worn.items):defaultOutfit,[worn,look,gender,defaultOutfit]);
 const selectedIds=new Set(outfit.map(x=>x.id));
 const available=filtered.filter(p=>!selectedIds.has(p.id));
 const toggle=p=>{const slot=garmentType(p);let previous=outfit.filter(item=>garmentType(item)!==slot);
 if(slot==='dress')previous=previous.filter(item=>!['top','bottom'].includes(garmentType(item)));
 if(slot==='top'||slot==='bottom')previous=previous.filter(item=>garmentType(item)!=='dress');
 W({look,gender,items:uniqueSlot([...previous,p])})};
 const remove=slot=>W({look,gender,items:outfit.filter(p=>garmentType(p)!==slot)});
 const score=outfit.length?Math.round(outfit.reduce((sum,p)=>sum+match(p,outfit[0],style,budget),0)/outfit.length):0;
 const total=outfit.reduce((sum,p)=>sum+Number(p.price||0),0);
 const nextLook=delta=>{L(v=>(v+delta+4)%4);W(null)};
 return <section className="section avatar-studio"><p className="eyebrow">LIVE INTERACTIVE DRESSING EXPERIENCE</p><h2>Your body. <em>Your style.</em></h2>
 <p className="sub">Choose an avatar and dress it live with items from the thrift shop. Colour-coded garment layers are derived from product metadata, not fabricated photorealistic fitting results.</p>
 <div className="avatar-layout">
 <aside className="avatar-controls">
 <p className="eyebrow">01 / MAKE IT YOURS</p><h3>The <em>avatar atelier.</em></h3>
 <label>Model</label><div className="toggle">{['Women','Men'].map(g=><button key={g} className={gender===g?'active':''} onClick={()=>{G(g);SH(g==='Women'?'Regular':'Regular');W(null);L(0)}}>{g}</button>)}</div>
 <label>Body silhouette</label><div className="shape-options">{bodyOptions[gender].map(o=><button key={o.name} className={shape===o.name?'active':''} onClick={()=>SH(o.name)}>{o.name}</button>)}</div>
 <label>Skin tone</label><div className="skin-options">{skinOptions.map(s=><button key={s.name} className={skin===s.hex?'active':''} title={s.name} aria-label={'Skin tone '+s.name} style={{background:s.hex}} onClick={()=>SK(s.hex)} />)}</div><p className="skin-label">{skinOptions.find(s=>s.hex===skin)?.name}</p>
 <label>Your aesthetic</label><div className="shape-options">{styles.map(o=><button key={o} className={style===o?'active':''} onClick={()=>{S(o);W(null)}}>{o}</button>)}</div>
 <label>Budget · {money(budget)}</label><input type="range" min="500" max="10000" step="250" value={budget} onChange={e=>{B(+e.target.value);W(null)}}/>
 <div className="avatar-note">Adjustable silhouettes represent styling proportions, not medical or precise body measurements. For accurate sizing, consult product measurements.</div>
 </aside>
 <div className="avatar-center">
 <div className="avatar-stage-top"><span>RE:STYLE / DIGITAL FITTING ROOM</span><span>OUTFIT 0{look+1} / 04</span></div>
 <div className="avatar-stage"><div className="avatar-backglow"/><motion.div className="avatar-render" key={gender} initial={{opacity:0,scale:.93}} animate={{opacity:1,scale:1}} transition={{duration:.6}}><AvatarBase gender={gender} bodyShape={shape} skinTone={skin} outfit={outfit} pose={pose} turn={turn}/></motion.div><div className="avatar-caption"><span>LIVE GARMENT LAYERING</span><strong>{gender==='Women'?'The Modern Muse':'The Modern Icon'}</strong></div><div className="avatar-bubble">Try your pieces on the avatar</div></div>
 <div className="avatar-rotation"><button onClick={()=>R(t=>Math.max(-45,t-15))}><ChevronLeft size={16}/> Rotate</button><button onClick={()=>{R(0);PO(0)}}><RotateCcw size={16}/> Front</button><button onClick={()=>R(t=>Math.min(45,t+15))}>Rotate <ChevronRight size={16}/></button><button onClick={()=>PO(p=>(p+1)%3)}>Change pose <Sparkles size={15}/></button></div>
 <div className="avatar-look-tabs">{['My cart','Look 01','Look 02','Look 03'].map((name,i)=><button key={name} className={look===i?'active':''} onClick={()=>{L(i);W(null)}}>{name}</button>)}</div>
 <div className="compat"><span>STYLE RECOMMENDATION SCORE</span><strong>{score}%</strong></div><div className="meter"><i style={{width:score+'%'}}/></div><p className="avatar-desc">{descriptions[look]}</p>
 </div>
 <aside className="avatar-wardrobe"><p className="eyebrow">02 / ACTUALLY DRESS YOUR AVATAR</p><h3>Wearing <em>now.</em></h3>
 <div className="wearing-list">{slots.map(slot=>{const p=outfit.find(x=>garmentType(x)===slot);return <div className="wearing-row" key={slot}><span>{slot==='outer'?'Blazer':slot.charAt(0).toUpperCase()+slot.slice(1)}</span>{p?<><img src={p.image} alt={p.name}/><div><b>{p.name}</b><small>{money(p.price)} · {p.color}</small></div><button title={'Remove '+p.name} onClick={()=>remove(slot)}>×</button></>:<em>Not selected</em>}</div>})}</div>
 <div className="outfit-total"><span>OUTFIT VALUE</span><strong>{money(total)}</strong></div><button className="pill wide" onClick={()=>onAddLook(outfit)}>Add look to bag <ShoppingBag size={17}/></button>
 <p className="eyebrow wardrobe-title">03 / TAP TO WEAR A PRODUCT</p><div className="wear-collection">{available.map(p=><motion.button initial={{opacity:0,y:18}} whileInView={{opacity:1,y:0}} whileHover={{y:-5,rotate:-1,scale:1.03}} viewport={{once:true}} key={p.id} onClick={()=>toggle(p)}><img src={p.image} alt={p.name}/><span>{p.name}</span><small>{money(p.price)}</small><b>WEAR +</b></motion.button>)}</div>
 <button className="plain" onClick={()=>go('shop')}>Browse all products →</button>
 </aside>
 </div>
 </section>
}