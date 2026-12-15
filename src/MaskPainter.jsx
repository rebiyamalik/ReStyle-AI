import React,{forwardRef,useCallback,useEffect,useImperativeHandle,useRef,useState} from 'react';
import {Brush,RotateCcw} from 'lucide-react';
// The hosted IDM-VTON manual-mask API consumes the first ImageEditor layer.
// White-painted pixels are the garment replacement region; black pixels are retained.
const MaskPainter=forwardRef(function MaskPainter({photo,category,onMaskChange},ref){
 const canvas=useRef(null),drawing=useRef(false),[brush,SB]=useState(46),[painted,SP]=useState(false);
 useImperativeHandle(ref,()=>({getMask:()=>maskBlob(canvas.current)}),[]);
 const reset=useCallback(()=>{const ctx=canvas.current?.getContext('2d');if(ctx){ctx.clearRect(0,0,768,1024)}SP(false);onMaskChange(false)},[onMaskChange]);
 useEffect(()=>{reset()},[photo,category,reset]);
 function point(e){const rect=canvas.current.getBoundingClientRect();return{x:(e.clientX-rect.left)*768/rect.width,y:(e.clientY-rect.top)*1024/rect.height}}
 function begin(e){e.preventDefault();canvas.current.setPointerCapture(e.pointerId);drawing.current=true;const p=point(e),ctx=canvas.current.getContext('2d');ctx.lineWidth=brush;ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='#ffffff';ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x+.01,p.y+.01);ctx.stroke();SP(true);onMaskChange(true)}
 function move(e){if(!drawing.current)return;e.preventDefault();const p=point(e),ctx=canvas.current.getContext('2d');ctx.lineTo(p.x,p.y);ctx.stroke()}
 function end(e){drawing.current=false;if(canvas.current?.hasPointerCapture(e.pointerId))canvas.current.releasePointerCapture(e.pointerId)}
 // Public method is read from the canvas by its parent via the 'mask-ready' ref.
 return <div className="tryon-painter">
  <div className="tryon-paint-head"><span><Brush size={16}/> Paint the garment area</span><button onClick={reset}><RotateCcw size={14}/> Clear mask</button></div>
  <div className="tryon-paint-stage"><img src={photo} alt="Human image to paint replacement garment mask"/><canvas ref={canvas} width="768" height="1024" onPointerDown={begin} onPointerMove={move} onPointerUp={end} onPointerCancel={end} data-testid="mask-canvas"/></div>
  <label className="tryon-brush">Brush size <b>{brush}px</b><input type="range" min="15" max="120" step="5" value={brush} onChange={e=>SB(+e.target.value)}/></label>
  <p className="sub">Paint over the <strong>existing garment</strong> you want to replace, including its sleeves or trouser legs. White paint marks the replacement area; unpainted regions are preserved. Use a clear, straight-on person photograph.</p>
  <span role="status" className={painted?'mask-ready':'mask-unready'}>{painted?'Mask added — ready to try on':'Mask required — paint the existing clothing first'}</span>
 </div>
});
export default MaskPainter;
export async function maskBlob(canvas){
 if(!canvas)throw new Error('Mask canvas is missing');
 const out=document.createElement('canvas');out.width=768;out.height=1024;const ctx=out.getContext('2d');
 ctx.fillStyle='black';ctx.fillRect(0,0,768,1024);ctx.drawImage(canvas,0,0);
 return await new Promise((resolve,reject)=>out.toBlob(blob=>blob?resolve(blob):reject(Error('Could not prepare painted mask')),'image/png'));
}
