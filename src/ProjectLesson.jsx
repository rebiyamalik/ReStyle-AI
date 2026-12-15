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

function FeatureStrip({item, step}) {
  const rows = groups(item);
  const peak = Math.max(1, ...vector(item));
  return <div className="rs-plot">
    <strong>Building the feature vector</strong>
    <div className="rs-strip" aria-hidden="true">
      {rows.map(({bits,label},i)=><div key={label} style={{flex:bits.length,opacity:i > step ? 0.25 : 1}}>
        {bits.map((v,j)=><i key={j} title={label+' · '+fmt(v)}
          style={{height:i<=step ? Math.max(5,100*v/peak)+'%' : '5%',transitionDelay:j*35+'ms'}}/>)}
      </div>)}
    </div>
    <div className="rs-key">{rows.map(({label,bits},i)=>
      <span key={label} className={i===step?'rs-current':''}>{label} · {bits.length}</span>)}</div>
    <small>{rows.slice(0,step+1).reduce((n,r)=>n+r.bits.length,0)} of {vector(item).length} coordinates encoded</small>
  </div>;
}

function DistancePlot({rows,step,total}) {
  const sum = rows.slice(0,step+1).reduce((n,r)=>n+r.square,0);
  const end = total ? 100*Math.sqrt(sum/total) : 0;
  return <div className="rs-plot">
    <strong>{step===4?'Full distance':'Distance so far'} · {fmt(Math.sqrt(sum))}</strong>
    <div className="rs-track" aria-hidden="true">
      <i style={{width:end+'%'}}/>
      <b style={{left:end+'%'}}/>
    </div>
    <div className="rs-key"><span>0</span><span>Full · {fmt(Math.sqrt(total))}</span></div>
    <small key={step} className="rs-result">{total===0?'Identical vectors. Both points overlap.':
      step===4?'All four contributions are included.':
      rows[step].label+' adds '+fmt(rows[step].square)+' to the squared distance.'}</small>
  </div>;
}

function PriceMap({frame,items,count}) {
  const max = items.reduce((m,p)=>Math.max(m,p.price),1);
  const left = price => 5+90*price/max+'%';
  const top = group => (group+0.5)*100/count+'%';
  const labels = frame.seeds ? items.map(p=>frame.seeds.indexOf(p.id)) : frame.labels;
  return <div className="rs-plot">
    <strong>Group membership by price</strong>
    <div className="rs-map" style={{height:count*30}}>
      {Array.from({length:count},(_,i)=>{
        const group = items.filter((_,j)=>labels[j]===i);
        const mean = group.length && group.reduce((s,p)=>s+Number(p.price),0)/group.length;
        return <div className="rs-lane" key={i} style={{top:top(i)}}>
          <span>G{i+1}</span>
          {!!group.length && <b style={{left:left(mean)}} title={'Group '+(i+1)+' · '+money(Math.round(mean))}/>}
        </div>;
      })}
      {items.map((p,j)=><i key={p.id} title={p.name+' · '+money(p.price)}
        style={{left:left(p.price),top:labels[j]<0?'50%':top(labels[j]),opacity:labels[j]<0?0:1,
          transitionDelay:(j%10)*24+'ms',marginTop:(j%3-1)*5+'px'}}/>)}
    </div>
    <div className="rs-key"><span>Rs. 0</span><span>{money(max)}</span></div>
    <small>● {frame.seeds?'Starting product':'Product'}　│ Group mean price<br/>Rows show assignments from the full vector. Dots at similar prices may overlap.</small>
  </div>;
}

function Encoding({item, step}) {
  const rows = groups(item);
  const row = rows[step];
  return <>
    {rows.map(({label,value,bits,options}, i) =>
      <div key={label} className={'rs-row '+(i === step ? 'rs-focus' : '')}>
        <span>{label}<b>{value}</b></span>
        <div className="rs-bits" key={i===step?"active":"idle"}>{bits.map((x,j) =>
          <span key={j} style={{animationDelay:j*40+"ms"}} title={options[j]} className={x ? 'rs-on' : ''}>{bits.length === 1 ? fmt(x) : x}</span>)}</div>
      </div>)}
    <p>{step === 3
      ? 'Price ÷ 4,000 = '+fmt(item.price/4000)+'. Dividing by a fixed amount keeps rupee values from overwhelming the binary features.'
      : (row.bits.includes(1) ? row.value+' activates position '+(row.bits.indexOf(1)+1)+' of '+row.bits.length+'. All other positions are zero.' : 'This value is outside the known list, so all positions in this group are zero.')}</p>
    <small>{step === 3 ? 'The full vector has '+vector(item).length+' coordinates. Stock and product names are excluded.' : row.options.join(' · ')}</small>
  </>;
}

function contributions(item, other) {
  const right = groups(other);
  return groups(item).map((r,i) => ({ ...r, second:right[i].value,
    square:r.bits.reduce((sum,x,j)=>sum+(x-right[i].bits[j])**2,0) }));
}
function Geometry({item, other, step, rows}) {
  const x = vector(item), y = vector(other);
  const total = rows.reduce((sum,r)=>sum+r.square,0);
  return <>
    <small>Contribution to squared distance</small>
    {rows.map(({label,value,second,square}, i) =>
      <div key={label} className={'rs-row '+(i === step ? 'rs-focus' : '')}>
        <span>{label}<b>{value} / {second}</b></span>
        <div className="rs-meter"><i style={{width:(i<=step && total ? 100*square/total : 0)+'%'}}/></div>
        <strong key={String(i<=step)} className="rs-result">{i<=step ? fmt(square) : '…'}</strong>
      </div>)}
    {step < 4 ? <p>{step === 3 ? 'Price contributes (('+item.price+' − '+other.price+') ÷ 4,000)².' :
      'Each matching binary coordinate contributes 0. Two different known labels flip two coordinates, adding 1² + 1² = 2.'}</p> :
      <p className="rs-result"><b>Distance = √{fmt(total)} ≈ {fmt(distance(x,y))}</b><br/>Cosine similarity = {fmt(cosine(x,y))}. Cosine compares direction. ReStyle ranks the five nearest neighbors by distance.</p>}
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
    <p key={frame.round} className="rs-result"><b>Inertia = {fmt(frame.inertia)}</b> · {step === 1 ? 'Initial assignment' : moved+' reassigned since the previous round'}<br/>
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
  const rows = compare ? contributions(item,other) : [];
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
      <div className="rs-progress" aria-hidden="true"><i style={{width:100*(index+1)/(last+1)+'%'}}/></div>
      {isLab ? <PriceMap frame={frames[index]} items={items} count={count}/> :
        compare ? <DistancePlot key={JSON.stringify([item.id,other.id])} rows={rows} step={index}
          total={rows.reduce((n,r)=>n+r.square,0)}/> :
        <FeatureStrip key={item.id} item={item} step={index}/>}
    </div>
    <div className="rs-board" key={JSON.stringify([item.id,other?.id,count])}>
      {isLab ? <Clusters frame={frames[index]} count={count} step={index} items={items} reduced={reduced}/> :
        compare ? <Geometry rows={rows} item={item} other={other} step={index}/> : <Encoding item={item} step={index}/>}
    </div>
  </section>;
}

