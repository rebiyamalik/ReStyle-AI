import React, { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { vector, knn, distance, cosine, kmeans, colors } from './ml';
import { categories, styles, money } from './catalog';
import './projectLesson.css';

const lessons = {
  campus: ['01   /   Feature engineering', 'From garment to vector', 'Choose a piece to see the numbers ReStyle uses for similarity search and clustering.'],
  'math-campus': ['02   /   Distance geometry', 'What makes two pieces similar?', 'Compare two items. The second selection starts with the nearest neighbor. A smaller Euclidean distance means a closer match.'],
  lab: ['03   /   K-means', 'How the collection groups itself', 'Follow the same 25 rounds used in the ML Lab. Each piece joins its nearest center, then each center moves to the average of its group.']
};
const parts = [
  ['Color', 'color', colors], ['Style', 'style', styles],
  ['Category', 'category', categories.slice(1)], ['Price', 'price', ['Price']]
];
function groups(item) {
  const values = vector(item);
  return parts.map(([label, key, options]) => ({
    label, options, value: key === 'price' ? money(item.price) : item[key] || 'Unknown',
    bits: values.splice(0, options.length)
  }));
}
const fmt = n => n.toFixed(4);
function ProductSelect({label, items, item, choose}) {
  return <label>{label}<select value={item.id} onChange={e => choose(e.target.value)}>
    {items.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
  </select></label>;
}

function Encoding({item, step}) {
  const rows = groups(item);
  const row = rows[step];
  return <>
    {rows.map(({label,value,bits,options}, i) =>
      <div key={label} className={'rs-row '+(i === step ? 'rs-focus' : '')}>
        <span>{label}<b>{value}</b></span>
        <div className="rs-bits">{bits.map((x,j) =>
          <span key={j} title={options[j]} className={x ? 'rs-on' : ''}>{bits.length === 1 ? fmt(x) : x}</span>)}</div>
      </div>)}
    <p>{step === 3
      ? 'Price ÷ 4,000 = '+fmt(item.price/4000)+'. Dividing by a fixed amount keeps rupee values from overwhelming the binary features.'
      : (row.bits.includes(1) ? row.value+' activates position '+(row.bits.indexOf(1)+1)+' of '+row.bits.length+'. All other positions are zero.' : 'This value is outside the known list, so all positions in this group are zero.')}</p>
    <small>{step === 3 ? 'The full vector has '+vector(item).length+' coordinates. Stock and product names are excluded.' : row.options.join(' · ')}</small>
  </>;
}

function Geometry({item, other, step}) {
  const right = groups(other);
  const rows = groups(item).map((r,i) => ({ ...r, second:right[i].value,
    square:r.bits.reduce((sum,x,j)=>sum+(x-right[i].bits[j])**2,0) }));
  const x = vector(item), y = vector(other);
  const total = rows.reduce((sum,r)=>sum+r.square,0);
  return <>
    <small>Contribution to squared distance</small>
    {rows.map(({label,value,second,square}, i) =>
      <div key={label} className={'rs-row '+(i === step ? 'rs-focus' : '')}>
        <span>{label}<b>{value} / {second}</b></span>
        <div className="rs-meter"><i style={{width:(i<=step && total ? 100*square/total : 0)+'%'}}/></div>
        <strong>{i<=step ? fmt(square) : '…'}</strong>
      </div>)}
    {step < 4 ? <p>{step === 3 ? 'Price contributes (('+item.price+' − '+other.price+') ÷ 4,000)².' :
      'Each matching binary coordinate contributes 0. Two different known labels flip two coordinates, adding 1² + 1² = 2.'}</p> :
      <p><b>Distance = √{fmt(total)} ≈ {fmt(distance(x,y))}</b><br/>Cosine similarity = {fmt(cosine(x,y))}. Cosine compares direction. ReStyle ranks the five nearest neighbors by distance.</p>}
  </>;
}

function Clusters({frame, count, step, items, reduced}) {
  const moved = frame.moved;
  const scale = items.reduce((max,p)=>Math.max(max,p.price),1);
  function priceBar(mean) {
    return <div className="rs-price">
      <div className="rs-meter"><motion.i initial={reduced ? false : {width:0}}
        animate={{width:100*mean/scale+'%'}} transition={{duration:reduced ? 0 : 0.8}}/></div>
      <small>Center price · {money(Math.round(mean))}</small>
    </div>;
  }
  if (frame.seeds) return <>
    <small>Starting centers · {items.length} products</small>
    <p>ReStyle starts with evenly spaced entries in catalog order. These pieces supply the first center vectors.</p>
    {frame.seeds.map((id,i)=><div key={id} className="rs-cluster"><b>Group {i+1}</b><div>
      <motion.span layoutId={reduced ? undefined : 'rs-piece-'+id}>{items.find(p=>p.id===id)?.name}</motion.span>
    </div>{priceBar(items.find(p=>p.id===id).price)}</div>)}
    <p>Next, each product joins the closest center by Euclidean distance.</p>
  </>;
  return <>
    <small>Round {frame.round} of 25 · {items.length} products</small>
    {Array.from({length:count},(_,i) => {
      const members = items.filter((_,j)=>frame.labels[j]===i);
      return <div className="rs-cluster" key={i}>
        <b>Group {i+1} · {members.length}</b>
        <div>{members.map(p=><motion.span initial={reduced ? false : {opacity:0,y:6}} animate={{opacity:1,y:0}} key={p.id} layoutId={reduced ? undefined : 'rs-piece-'+p.id}
          transition={{duration:0.45}}>{p.name}</motion.span>)}
        {!members.length && <small>Empty group</small>}</div>
        {members.length>0 && priceBar(members.reduce((sum,p)=>sum+p.price,0)/members.length)}
      </div>;
    })}
    <p><b>Inertia = {fmt(frame.inertia)}</b> · {step === 1 ? 'Initial assignment' : moved+' reassigned since the previous round'}<br/>
      Inertia sums squared distances to the updated centers. Try another group count and watch how the spread changes. Bars show each group’s mean price relative to the most expensive item. Clustering uses the full feature vector.</p>
  </>;
}

export default function ProjectLesson({tab, items}) {
  const reduced = useReducedMotion();
  const [id, setId] = useState('');
  const [pair, setPair] = useState('');
  const [k, setK] = useState(3);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const isLab = tab === 'lab', compare = tab === 'math-campus';
  const item = items.find(p=>p.id===id) || items[0];
  const others = items.filter(p=>p.id!==item?.id);
  const other = others.find(p=>p.id===pair) || (compare && item && knn(items,item,1)[0]);
  const count = Math.min(k,items.length);
  const frames = useMemo(()=>{
    const trace = [];
    if(isLab && count) kmeans(items,count,frame=>trace.push(frame));
    return trace.filter((f,i)=>i===0 || f.moved || i===trace.length-1);
  },[isLab,items,count]);
  const last = isLab ? frames.length-1 : compare ? 4 : 3;
  const index = Math.max(0,Math.min(step,last));
  function seek(n) { setPlaying(false); setStep(n); }
  useEffect(()=>{
    if(!playing) return;
    if(step>=last) {setPlaying(false);return;}
    const timer = setTimeout(()=>setStep(s=>s+1),3200);
    return ()=>clearTimeout(timer);
  },[playing,step,last]);
  if (!item || (compare && !other)) return <p className="rs-empty">This walkthrough needs {compare ? 'two products' : 'one product'} in the catalog.</p>;
  const [tag,title,intro] = lessons[tab];
  return <section className="rs-lesson" aria-label={title}>
    <div className="rs-guide">
      <small>ReStyle AI · {tag}</small><h3>{title}</h3><p>{intro}</p>
      {isLab ? <label>Number of groups · {count}<input type="range" min={Math.min(2,items.length)} max={Math.min(items.length,7)} value={count}
        onChange={e=>{setK(+e.target.value);seek(0);}}/></label> :
        <ProductSelect label="Catalog product" items={items} item={item} choose={v=>{setId(v);setPair('');seek(0);}}/>}
      {compare && <ProductSelect label="Compare with" items={others} item={other} choose={v=>{setPair(v);seek(0);}}/>}
      <div className="rs-tools">
        <button type="button" onClick={()=>{if(index===last)setStep(0);setPlaying(!playing);}}>{playing?'Pause':index===last?'Replay':'Play'}</button>
        <button type="button" disabled={!index} onClick={()=>seek(index-1)}>Back</button>
        <button type="button" disabled={index===last} onClick={()=>seek(index+1)}>Next</button>
        <button type="button" onClick={()=>seek(0)}>Reset</button>
      </div>
      <small aria-live="polite">Step {index+1} of {last+1} · {isLab ? 'Unchanged rounds are skipped' : compare ? (parts[index]?.[0] || 'Final distance') : parts[index][0]}</small>
    </div>
    <div className="rs-board">
      {isLab ? <Clusters frame={frames[index]} count={count} step={index} items={items} reduced={reduced}/> :
        compare ? <Geometry item={item} other={other} step={index}/> : <Encoding item={item} step={index}/>}
    </div>
  </section>;
}
