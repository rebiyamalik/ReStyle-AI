import React,{useMemo} from 'react';
const face={x:142,y:53,w:116,h:155};
export const iou=(a,b)=>{let w=Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)),h=Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)),z=w*h;return z/(a.w*a.h+b.w*b.h-z||1)};
const scan=(width)=>Array.from({length:80},(_,i)=>({id:i,x:18+i%10*34,y:15+Math.floor(i/10)*26,w:width,h:width*1.25}));
export default function FaceLab({step=0,threshold=.4,onThreshold,boxSize=105,onBoxSize,overlap=.4,onOverlap}){
 const windows=useMemo(()=>scan(boxSize),[boxSize]);
 const seen=windows.slice(0,Math.min(step+1,windows.length)).map(b=>({...b,score:iou(b,face)}));
 const selected=seen.filter(b=>b.score>=threshold).sort((a,b)=>b.score-a.score);
 const kept=selected.filter((b,i)=>selected.slice(0,i).every(x=>iou(x,b)<overlap));
 return <div className="face-lab">
 <div className="face-control-row">{[['Detection threshold',threshold,onThreshold,.1,.85,.05],['Window size',boxSize,onBoxSize,65,150,5],['NMS threshold',overlap,onOverlap,.2,.8,.05]].map(([name,value,set,min,max,step])=><label key={name}>{name} <strong>{value}</strong><input type="range" value={value} min={min} max={max} step={step} onChange={e=>set(+e.target.value)}/></label>)}</div>
 <svg viewBox="0 0 420 300" className="campus-graph" role="img" aria-label="Candidate face-window scanner and scores">
 <rect x="5" y="5" width="410" height="285" rx="8" fill="#eee1d7"/><path d="M140 101Q128 20 203 26Q273 27 262 101L285 256L244 272L157 272L119 258Z" fill="#49343a"/><ellipse cx="201" cy="135" rx="58" ry="86" fill="#bd876d"/><path d="M164 108Q176 98 187 107M212 107Q226 98 237 107" stroke="#52342c" strokeWidth="3" fill="none"/><path d="M200 114L196 155L204 158M179 180Q202 193 226 180" stroke="#845044" strokeWidth="3" fill="none"/><rect x={face.x} y={face.y} width={face.w} height={face.h} fill="none" stroke="#3e9176" strokeWidth="2" strokeDasharray="8 5"/>
 {seen.map((b,i)=><rect key={i} x={b.x} y={b.y} width={b.w} height={b.h} fill="none" stroke={i===seen.length-1?"#9c3454":"#cbaeba"} strokeWidth={i===seen.length-1?3:1} opacity={i===seen.length-1?1:.1}/>)}
 {kept.map(b=><rect key={'keep'+b.id} x={b.x} y={b.y} width={b.w} height={b.h} fill="none" stroke="#287e7c" strokeWidth="3"/>)}</svg>
 <div className="campus-metrics">{[['Scanned',seen.length],['Passed threshold',selected.length],['Retained by NMS',kept.length],['Latest IoU',(seen.at(-1)?.score||0).toFixed(3)]].map(([key,value])=><div key={key}><small>{key}</small><strong>{value}</strong></div>)}</div>
 <p className="sub">A computed candidate-window scanner using intersection-over-union against a known reference region. This is an educational demonstration, not a trained face detector or identity recognizer.</p>
 </div>
}