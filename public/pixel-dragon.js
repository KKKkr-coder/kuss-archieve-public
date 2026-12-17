/* Kuss's Archive | little frost dragon • 72 × 64, hand-plotted sprite */
(()=>{
'use strict';
const palette=['000000','302c4c','585177','888cbd','bac8ee','dfeaff','fffdf9','fff0df','ffccbc','f6869e','5d68d6','79baff','a9f2ff','202239','474967','ffdd84','fff7bc','806382','be90b3','eabfce','8281eb','ef547e','533d66','f7a795']
.map(c=>parseInt(c,16));
function frame(t=0,state='awake',age=0){
 const sleep=state==='sleep',pat=state==='pat';
 const a=new Uint8Array(72*64);
 let X=0,Y=0,m=1;
 const wave=(cycle,phase=0)=>Math.cos(6.283185*(t/cycle+phase))
 const dot=(c,x,y)=>{x=X+m*x;y+=Y;if(x>=0&&x<72&&y>=0&&y<64)a[y*72+x]=c}
 function box(c,x,y,w=1,h=1){for(let i=0;i<w;i++)for(let j=0;j<h;j++)dot(c,x+i,y+j)}
 function line(c,...q){for(let i=2;i<q.length;i+=2){
  const x=q[i-2],y=q[i-1],dx=q[i]-x,dy=q[i+1]-y,l=Math.max(1,Math.abs(dx),Math.abs(dy));
  for(let j=0;j<=l;j++)dot(c,x+Math.round(dx*j/l),y+Math.round(dy*j/l))
 }}
 function poly(c,...q){
  const ys=q.filter((_,i)=>i%2);
  for(let y=Math.min(...ys);y<=Math.max(...ys);y++){
   const cut=[];
   for(let i=0,j=q.length-2;i<q.length;j=i,i+=2){
    const x1=q[j],y1=q[j+1],x2=q[i],y2=q[i+1];
    if((y1>y)!=(y2>y))cut.push(Math.round(x1+(x2-x1)*(y-y1)/(y2-y1)))
   }
   cut.sort((a,b)=>a-b);
   for(let k=0;k<cut.length;k+=2)box(c,cut[k],y,cut[k+1]-cut[k]+1)
  }
  line(c,...q,q[0],q[1])
 }
 function both(f){const old=X;f();m=-1;X=old+66;f();m=1;X=old}
 function icon(x,y,rows){rows.forEach((r,j)=>[...r].forEach((ch,i)=>{if(ch!=='.')dot(parseInt(ch,24),x+i,y+j)}))}
 const rise=Math.round((1-wave(sleep?4:3))*.6);
 const wag=Math.round(wave(sleep?5:pat ? .48 : 1.8)*(sleep?1:3));
 const flap=Math.round(wave(pat ? .45 : 3,.1)*(sleep?0:2));
 // Tail curls behind the wing, the tip follows the bend by one beat.
 const u=63+wag,v=43+Math.round(wave(sleep?5:pat ? .48 : 1.8,.2)*2)+(sleep?4:0);
 poly(2,39,53,54,55,u-3,51,u,v,u+2,v+1,u+1,53,58,58,48,60,40,59)
 poly(4,40,54,54,56,u-2,52,u+1,v+2,u,53,57,57,48,59,40,58)
 line(6,50,56,55,56,u-2,52,u,v+3)
 line(3,57,55,59,57);line(3,u-3,52,u,53)
 icon(u-3,v-6,['....1..','...161.','..1651.','.165541','164ba31','.13431.','..131..'])
 both(()=>{
  poly(2,24,43,13,41,7,43+flap,2,51+flap,8,50+flap,11,55,15,53,22,56)
  poly(3,22,44,13,42,8,44+flap,4,49+flap,9,49+flap,11,53,15,52,21,54)
  poly(4,17,44,10,45+flap,6,48+flap,10,48+flap,12,51)
  line(5,5,47+flap,9,44+flap,14,43,20,44);line(2,11,53,13,48,18,44)
  line(2,18,53,18,48,21,45)
 })
 // Hair ends, sweater and folded paws
 both(()=>{
  poly(2,12,33,12,43,9,46,14,46,17,44,15,50,20,49,26,39)
  poly(4,13,34,13,43,11,45,15,44,18,42,17,48,22,44,23,39)
  line(5,15,37,15,42,14,43)
 })
 poly(1,23,40,43,40,49,55,42,59,24,59,17,55)
 poly(4,24,41,42,41,47,54,41,58,25,58,19,54)
 box(5,26,46,15,12);box(6,29,51,9,6)
 both(()=>{
  poly(2,23,43,31,47,29,52,23,49)
  poly(10,24,44,30,47,28,50,24,48)
  box(11,25,47,3,1)
 })
 icon(31,46,['.111.','16c41','1cb41','.1a1.','..1..'])
 const hop=pat?Math.max(0,Math.round(3*Math.sin(age*8)*(1-age/1.6))):0
 Y=sleep?5+rise:rise-hop;X=sleep?-1:0
 // Headband and ridged horns
 both(()=>{
  poly(2,11,21,9,16,10,11,13,8,13,3,16,5,18,9,19,16)
  poly(18,12,19,10,15,11,11,14,8,14,5,16,7,17,10,18,16)
  line(7,14,6,15,8,12,12,11,15)
  line(17,13,9,17,10);line(17,11,12,15,13)
 })
 poly(13,10,28,11,20,15,14,21,9,27,7,39,7,45,9,51,14,55,20,56,28)
 line(14,14,17,17,13,22,10,28,8,38,8,44,10,49,13,52,17)
 poly(2,12,31,14,21,18,16,25,12,30,11,39,11,46,14,52,21,54,30,50,39,42,44,24,44,16,40)
 poly(5,13,31,15,21,19,16,26,13,31,12,39,12,46,15,51,21,53,30,49,39,42,43,24,43,17,40)
 // Face
 poly(17,16,26,50,26,50,36,46,41,40,44,26,44,20,41,16,36)
 poly(8,17,26,49,26,49,36,45,41,40,43,26,43,21,41,17,36)
 poly(7,18,27,48,27,48,36,44,40,39,42,27,42,22,40,18,36)
 const blink=t%6.75,close=sleep||blink>2.5&&blink<2.7||blink>5.45&&blink<5.62;
 both(()=>{
  box(8,19,36,7,3);box(9,20,37,5,1);dot(6,21,37)
  if(pat){
   line(1,21,34,24,31,26,31,29,34);line(1,22,34,24,32,26,32,28,34)
  }else if(close){
   line(1,21,33,23,35,27,35,29,34);box(1,23,34,5);dot(1,21,34)
  }else{
   box(6,21,30,9,6);box(6,23,36,5)
   box(1,22,30,7,6);box(2,23,35,5,2)
   box(10,23,32,5,4);box(1,25,31,2,3)
   box(11,23,34,5,2);box(12,24,35,3)
   box(6,23,31,2,2);dot(6,27,34)
   box(1,20,29,9,2);box(1,22,28,5);dot(1,19,28);dot(1,29,30);dot(1,20,31)
  }
 })
 if(pat){box(22,31,37,5,2);box(21,32,39,3);box(9,32,38,3)}
 else if(sleep)box(17,32,39,2,2)
 else line(17,31,38,32,39,33,38,34,39,35,38)

 // Frosted fringe
 poly(3,14,30,16,21,22,17,43,15,51,21,52,32,49,37,47,30,45,26,42,29,39,24,37,29,38,31,34,32,30,29,27,25,27,28,24,26,23,23,20,29,18,36,14,34)
 poly(4,14,29,16,21,22,16,43,15,50,21,52,31,49,35,48,27,45,24,42,28,39,22,36,29,37,30,34,31,29,27,26,22,26,27,23,21,19,29,18,34,15,33)
 poly(5,15,28,16,21,20,17,26,14,30,13,39,13,46,16,50,21,51,30,49,32,48,25,44,23,42,26,39,20,35,28,36,30,31,27,26,20,25,24,23,20,19,26,18,32,16,31)
 poly(6,17,24,20,18,26,14,31,13,37,13,42,15,47,19,48,22,44,20,43,23,39,18,36,24,33,25,30,23,28,18,26,20,25,18,22,20)
 line(4,27,16,29,19,31,21,33,22);line(4,38,17,39,21);line(4,21,22,19,25)
 line(4,29,14,32,13,34,14,37,13)
 box(6,19,21,3,2);dot(6,23,21);box(6,43,21,3);box(6,32,24,2)
 both(()=>{
  icon(8,22,['...11111..','..1eeeee1.','.1e33eee1.','1eeeddddd1','1eddd111d1','1dd11eee11','1d1ee222e1','1d1e2222e1','1d1e2b22e1','1d1e2c22e1','1d1e2c22e1','1d1e2b22e1','1d1e2222e1','1d1ee22ee1','.1d11eee11','..1dd1111.','...11111..'])
 })
 icon(44,18,['..111..','.16651.','1611151','1516151','1611151','.15551.','..111..'])
 line(13,54,36,53,39,49,41,43,41);line(13,53,36,52,39,49,40,43,40)
 icon(38,39,['.1111.','1eeeed','1ddddd','.1111.'])
 X=0;Y=0
 both(()=>{
  icon(16,52,['...111111...','..15566651..','.1566666651.','156666666651','156666666651','145536636651','.1443443441.','..11111111..'])
 })
 if(sleep){
  const s=Math.floor(t*3)%4
  icon(58+s,23-s*2,['66666','...6.','..6..','.6...','66666'])
  if(s>0)icon(60+s,16-s*2,['666666','....66','...66.','..66..','.66...','666666'])
 }
 if(pat)icon(56+Math.floor(age*3),Math.max(1,10-Math.floor(age*7)),['.ll...ll.','l66llll9l','l6999999l','l9999999l','.l99999l.','..l999l..','...l9l...','....l....'])
 const out=a.slice()
 for(let i=72;i<a.length-72;i++)if(!a[i]&&(a[i-1]||a[i+1]||a[i-72]||a[i+72]))out[i]=1
 return out
}
if(typeof document==='undefined'){module.exports={frame,palette};return}
const script=document.currentScript,tag='kuss-dragon'
if(!customElements.get(tag))customElements.define(tag,class extends HTMLElement{
 constructor(){
  super()
  this.attachShadow({mode:'open'}).innerHTML=`<style>
  :host{position:fixed;display:block;right:var(--dragon-right, max(12px,env(safe-area-inset-right)));bottom:var(--dragon-bottom, max(0px,env(safe-area-inset-bottom)));width:var(--dragon-size,144px);z-index:var(--dragon-layer,20);line-height:0;pointer-events:none}
  :host([hidden]){display:none}
  button{background:none;border:none;padding:0;display:block;width:100%;cursor:pointer;touch-action:manipulation;pointer-events:auto;border-radius:35%;-webkit-tap-highlight-color:transparent}
  button:focus-visible{outline:2px solid #485cbc;outline-offset:2px}
  canvas{width:100%;height:auto;image-rendering:pixelated;display:block;filter:drop-shadow(0 3px 0 #302c4c20)}
  @media(max-width:700px),(max-height:520px){:host{width:var(--dragon-small,72px)}}
  </style><button type="button"><canvas width="72" height="64" aria-hidden="true"></canvas></button>`
  const b=this.b=this.shadowRoot.querySelector('button')
  this.ctx=b.firstChild.getContext('2d')
  this.img=this.ctx.createImageData(72,64)
  this.reduce=matchMedia('(prefers-reduced-motion: reduce)')
  b.onclick=()=>this.setState(this.state==='sleep'?'pat':'sleep')
  b.onpointerenter=e=>{if(e.pointerType==='mouse'&&this.state==='awake')this.setState('pat')}
  this.visibility=()=>{clearInterval(this.loop);this.draw();if(!document.hidden&&!this.reduce.matches)this.loop=setInterval(()=>this.draw(),100)}
 }
 connectedCallback(){
  this.reduce.addEventListener('change',this.visibility)
  document.addEventListener('visibilitychange',this.visibility)
  this.setState(this.hasAttribute('asleep')?'sleep':'awake');this.visibility()
 }
 disconnectedCallback(){
  this.reduce.removeEventListener('change',this.visibility)
  document.removeEventListener('visibilitychange',this.visibility)
  clearInterval(this.loop);clearTimeout(this.timer)
 }
 setState(s){
  clearTimeout(this.timer)
  this.state=s;this.start=performance.now()
  this.b.setAttribute('aria-label',s==='sleep'?'叫醒小龙':'让小龙睡觉')
  this.draw()
  const idle=Number(this.getAttribute('idle')??30)
  if(s==='pat')this.timer=setTimeout(()=>this.setState('awake'),1500)
  else if(s==='awake'&&idle>0)this.timer=setTimeout(()=>this.setState('sleep'),idle*1000)
  this.dispatchEvent(new CustomEvent('dragonchange',{detail:s}))
 }
 draw(){
  const age=this.reduce.matches?0:(performance.now()-this.start)/1000
  const pixels=frame(age,this.state,age),d=this.img.data
  for(let i=0;i<pixels.length;i++){
   const c=palette[pixels[i]],j=i*4
   d[j]=c>>>16;d[j+1]=(c>>>8)&255;d[j+2]=c&255;d[j+3]=pixels[i]?255:0
  }
  this.ctx.putImageData(this.img,0,0)
 }
})
function mount(){if(!document.querySelector(tag))document.body.append(document.createElement(tag))}
if(!script?.hasAttribute('manual')){
 if(document.body)mount();else document.addEventListener('DOMContentLoaded',mount,{once:true})
}
})()


