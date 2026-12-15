import React from 'react';
import {motion,AnimatePresence} from 'framer-motion';
export const skinOptions=[{name:'Porcelain',hex:'#f3d5c5'},{name:'Fair',hex:'#e5b79d'},{name:'Warm',hex:'#cc9274'},{name:'Olive',hex:'#b47b5c'},{name:'Brown',hex:'#916047'},{name:'Deep',hex:'#603b2c'}];
export const bodyOptions={
Women:[{name:'Petite',s:.88,w:.86,h:.87,t:.94},{name:'Slim',s:.93,w:.82,h:.91,t:1},{name:'Regular',s:1,w:1,h:1,t:1},{name:'Curvy',s:1.04,w:.91,h:1.23,t:1},{name:'Plus',s:1.19,w:1.31,h:1.33,t:1},{name:'Tall',s:1,w:.94,h:1,t:1.07}],
Men:[{name:'Slim',s:.88,w:.86,h:.89,t:1},{name:'Regular',s:1,w:1,h:1,t:1},{name:'Athletic',s:1.24,w:.84,h:1,t:1},{name:'Broad',s:1.3,w:1.15,h:1.13,t:1},{name:'Plus',s:1.24,w:1.36,h:1.28,t:1},{name:'Tall',s:1.06,w:1,h:1,t:1.08}]};
export const garmentType=p=>!p?null:['Blazers','Jackets'].includes(p.category)?'outer':(['Shirts','Tops'].includes(p.category)?'top':(['Trousers','Pants'].includes(p.category)?'bottom':p.category==='Dresses'?'dress':p.category==='Jewellery'?'jewellery':'bag'));
const palette={Beige:'#b9a08b',Black:'#2e2d36',Blue:'#577c9d',Gold:'#d8b467',Brown:'#7f5843',White:'#ebe9e3',Cream:'#ddd0b6',Pink:'#cb91a5',Green:'#67806e'};
const colour=p=>palette[p?.color]||'#a47d83';
function AnimatedLayer({item,children,delay=0}){return item?<motion.g key={item.id} initial={{opacity:0,y:-95,rotate:-7,scale:.9}} animate={{opacity:1,y:0,rotate:0,scale:1}} exit={{opacity:0,y:90,scale:.85}} transition={{type:'spring',stiffness:175,damping:23,delay}} style={{transformOrigin:'180px 280px'}}>{children}</motion.g>:null}
export default function AvatarBase({gender='Women',bodyShape='Regular',skinTone='#cc9274',outfit=[],pose=0,turn=0,hairStyle='Long',hairColor='#332524',age=25}){
const woman=gender==='Women';const cfg=bodyOptions[gender].find(c=>c.name===bodyShape)||bodyOptions[gender][0];const shoulder=56*cfg.s,waist=34*cfg.w,hip=52*cfg.h;
const sl=180-shoulder,sr=180+shoulder,wl=180-waist,wr=180+waist,hl=180-hip,hr=180+hip;
const d=(...v)=>v.join(' ');
const leftArm=d('M',sl+5,172,'Q',sl-17,180,sl-20,208,'L',sl-27,301,sl-21,440,'Q',sl-15,454,sl-5,447,'L',sl+7,301,sl+21,207,'Z');
const rightArm=d('M',sr-5,172,'Q',sr+17,180,sr+20,208,'L',sr+27,301,sr+21,440,'Q',sr+15,454,sr+5,447,'L',sr-7,301,sr-21,207,'Z');
const torso=d('M',sl,172,'Q',180,158,sr,172,'L',wr,285,'Q',wr-2,318,hr,344,'L',hl,344,'Q',wl+2,318,wl,285,'Z');
const leftLeg=d('M',hl+5,342,'L',177,342,176,511,166,614,141,614,hl+10,527,'Z');
const rightLeg=d('M',183,342,'L',hr-5,342,hr-10,527,220,614,195,614,184,511,'Z');
const shirt=d('M',sl+2,171,'L',sl-16,212,sl+7,246,wl-3,308,wr+3,308,sr-7,246,sr+16,212,sr-2,171,192,191,180,201,168,191,'Z');
const pants=d('M',hl,335,'Q',180,327,hr,335,'L',hr-8,397,196,572,177,572,171,405,169,389,163,572,143,572,hl+8,397,'Z');
const dressPath=d('M',sl+5,171,'L',sl-12,220,wl-9,320,'Q',wl-7,351,hl-32,471,'Q',180,494,hr+32,471,'Q',wr+7,351,wr+9,320,'L',sr+12,220,sr-5,171,193,190,180,204,167,190,'Z');
const jacketL=d('M',sl+4,169,'Q',sl-14,169,sl-20,193,'L',sl-24,345,sl+3,349,sl+10,225,158,193,172,207,171,371,139,371,wl-8,317,'Z');
const jacketR=d('M',sr-4,169,'Q',sr+14,169,sr+20,193,'L',sr+24,345,sr-3,349,sr-10,225,202,193,188,207,189,371,221,371,wr+8,317,'Z');
const find=t=>outfit.find(p=>garmentType(p)===t);
const dress=find('dress'),top=find('top'),bottom=find('bottom'),outer=find('outer'),jewellery=find('jewellery'),bag=find('bag');
return <svg viewBox="0 0 360 680" className="wear-avatar" role="img" aria-label={gender+' '+bodyShape+' avatar wearing '+outfit.map(p=>p.name).join(', ')}>
<defs><linearGradient id="skinGradient" x1="0" x2="1" y1="0" y2=".14"><stop stopColor={skinTone}/><stop offset=".58" stopColor={skinTone}/><stop offset="1" stopColor="#684435" stopOpacity=".8"/></linearGradient>
<linearGradient id="clothShading" x1="0" x2="1" y1="0" y2=".25"><stop stopColor="white" stopOpacity=".28"/><stop offset=".55" stopColor="white" stopOpacity="0"/><stop offset="1" stopColor="black" stopOpacity=".25"/></linearGradient>
<radialGradient id="floorShade"><stop stopColor="#6f4545" stopOpacity=".28"/><stop offset="1" stopColor="#6f4545" stopOpacity="0"/></radialGradient>
<filter id="avatarDrop"><feDropShadow dx="1" dy="5" stdDeviation="5" floodOpacity=".18"/></filter></defs>
<ellipse cx="180" cy="652" rx="110" ry="17" fill="url(#floorShade)"/>
<motion.g animate={{rotateY:turn,rotate:pose===1?-2:pose===2?2:0,scaleY:cfg.t}} transition={{duration:.65}} style={{transformOrigin:'180px 340px'}} filter="url(#avatarDrop)">
{hairStyle!=="Bald"&&woman&&["Long","Wavy","Braids","Ponytail"].includes(hairStyle)&&<path d="M143 110Q130 73 143 52Q157 27 181 28Q223 28 219 86L231 218Q216 242 199 224L152 229Q130 241 132 207Z" fill={hairColor}/>}
<path d={leftLeg} fill="url(#skinGradient)"/><path d={rightLeg} fill="url(#skinGradient)"/>
<path d={leftArm} fill="url(#skinGradient)"/><path d={rightArm} fill="url(#skinGradient)"/>
<path d={torso} fill="url(#skinGradient)"/><path d="M165 127L164 160Q180 179 196 160L195 127Z" fill="url(#skinGradient)"/>
<path d="M141 608L166 608L169 640Q157 647 117 641Q109 632 128 623Z" fill="#3c3435"/>
<path d="M193 608L219 608L232 623Q250 640 238 643L193 642Z" fill="#3c3435"/>
<AnimatePresence>
<AnimatedLayer item={bottom}><path d={pants} fill={colour(bottom)} stroke="#332a30" strokeOpacity=".35"/><path d={pants} fill="url(#clothShading)"/><path d={d('M',hl+5,348,'Q',180,357,hr-5,348)} stroke="white" strokeOpacity=".35" strokeWidth="2" fill="none"/></AnimatedLayer>
<AnimatedLayer item={dress} delay={.02}><path d={dressPath} fill={colour(dress)} stroke="#382b32" strokeOpacity=".3"/><path d={dressPath} fill="url(#clothShading)"/><path d={d('M',wl,311,'Q',180,330,wr,311)} fill="none" stroke="white" strokeOpacity=".35" strokeWidth="2"/><path d="M180 327Q153 414 139 468M180 327Q201 401 226 469" fill="none" stroke="#222" strokeOpacity=".12" strokeWidth="4"/></AnimatedLayer>
<AnimatedLayer item={top&&!dress?top:null} delay={.04}><path d={shirt} fill={colour(top)} stroke="#352c35" strokeOpacity=".4"/><path d={shirt} fill="url(#clothShading)"/><path d="M166 177L180 212L194 177M181 215L181 297" fill="none" stroke="white" strokeOpacity=".34" strokeWidth="2"/></AnimatedLayer>
</AnimatePresence>
{!top&&!dress&&!outer&&<><path d={shirt} fill="#e8ddd0" stroke="#ab998b"/><path d={shirt} fill="url(#clothShading)"/></>}
{!bottom&&!dress&&<path d={pants} fill="#b6aa9d" stroke="#908279" strokeOpacity=".6"/>}
<AnimatedLayer item={outer} delay={.05}><path d={jacketL} fill={colour(outer)} stroke="#29232b" strokeOpacity=".3"/><path d={jacketR} fill={colour(outer)} stroke="#29232b" strokeOpacity=".3"/><path d={jacketL} fill="url(#clothShading)"/><path d={jacketR} fill="url(#clothShading)"/><path d={d('M',sl+6,171,'L',178,226,157,260,wl,319,'M',sr-6,171,'L',182,226,203,260,wr,319)} fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="3"/><circle cx="184" cy="288" r="3" fill="#d7b681"/><circle cx="184" cy="318" r="3" fill="#d7b681"/></AnimatedLayer>
<AnimatedLayer item={bag} delay={.12}><path d={d('M',sr-8,174,'Q',sr+43,214,sr+35,356)} stroke="#d1b385" fill="none" strokeWidth="6"/><rect x={sr+2} y="322" width="64" height="84" rx="9" fill={colour(bag)} stroke="#574239" strokeWidth="2"/><path d={d('M',sr+12,342,'L',sr+58,342)} stroke="#fff" strokeOpacity=".5"/><circle cx={sr+33} cy="355" r="5" fill="#d8bb80"/></AnimatedLayer>
<ellipse cx="180" cy="94" rx="39" ry="52" fill="url(#skinGradient)"/>
<path d={woman?'M143 86Q140 53 153 48Q174 17 206 44Q219 60 216 90L204 67Q183 70 171 55Q161 80 143 86Z':'M140 77Q137 39 171 35Q208 30 220 65L217 80Q204 58 192 52Q162 65 140 77Z'} fill={hairColor}/>
<path d="M159 99Q166 94 174 99M187 99Q194 94 202 99" stroke="#4e322b" strokeWidth="2" strokeLinecap="round" fill="none"/>
<path d="M180 105L177 118L184 119" fill="none" stroke="#8a604d" strokeWidth="1.5"/>
<path d="M167 131Q181 138 194 131" fill="none" stroke={woman?'#9e5959':'#754c3b'} strokeWidth="2.5" strokeLinecap="round"/>
{hairStyle!=="Bald"&&woman&&["Long","Wavy","Braids"].includes(hairStyle)&&<><path d="M141 84L135 225Q147 234 152 215L151 95Z" fill={hairColor}/><path d="M218 84L222 225Q209 233 203 213L209 96Z" fill={hairColor}/></>}
{hairStyle==='Bald'&&<ellipse cx="180" cy="57" rx="28" ry="15" fill="url(#skinGradient)"/>}
{hairStyle==='Bob'&&<path d="M142 67Q147 28 181 28Q217 30 219 72L226 151Q208 166 203 144L200 76Q181 56 162 75L158 142Q146 158 136 145Z" fill={hairColor}/>}
{hairStyle==='Wavy'&&woman&&<path d="M140 155Q126 171 145 183Q125 196 139 216M220 154Q238 169 218 184Q239 196 223 218" fill="none" stroke={hairColor} strokeWidth="10" strokeLinecap="round"/>}
{hairStyle==='Braids'&&<><path d="M144 119Q132 165 144 210L134 251M216 119Q229 163 217 211L225 251" stroke={hairColor} strokeWidth="12" strokeDasharray="13 4" fill="none"/></>}
{hairStyle==='Ponytail'&&<path d="M205 62Q246 59 242 111Q251 164 238 221" stroke={hairColor} strokeWidth="19" fill="none" strokeLinecap="round"/>}
{hairStyle==='Curly'&&<>{Array.from({length:11},(_,i)=><circle key={i} cx={137+i*8} cy={49+Math.sin(i*1.8)*12} r="14" fill={hairColor}/>)}</>}
{age>=44&&<path d="M147 116L159 117M202 117L213 115M168 142Q181 146 194 142" stroke="#825d52" strokeOpacity={Math.min(.56,(age-39)/70)} strokeWidth="1.5" fill="none"/>}
<AnimatedLayer item={jewellery} delay={.1}><path d="M164 163Q180 199 196 163" stroke="#e2bd75" strokeWidth="4" fill="none"/><circle cx="180" cy="190" r="6" fill="#f3d38b"/><ellipse cx="142" cy="115" rx="4" ry="10" fill="#e2bd75"/><ellipse cx="219" cy="115" rx="4" ry="10" fill="#e2bd75"/></AnimatedLayer>
</motion.g></svg>
}
