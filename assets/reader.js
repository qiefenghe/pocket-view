'use strict';
const $=id=>document.getElementById(id),all=q=>Array.from(document.querySelectorAll(q)),on=(el,s)=>el.classList.toggle('on',s);
const notes={
11:['11 · 右上中切牙','术前基线','原瘘管对应的牙','这一组纵切面里，根尖周围可见一片较暗的区域。结合你已确认的瘘管来源，值得用原始影像记录为治疗前的参照。','CT 拍摄后才完成根管。此处看不到后来放入的根充材料，也不能判断现在是否已愈合。','能否对照术前 CT 与根管完成片，确认瘘管有无闭合，安排下一次根尖片复查？',165,92,295],
12:['12 · 右上侧切牙','优先面诊','保留牙髓的机会','按你本人的右侧定位，这颗牙在 11 的外侧。纵切面能看到牙体内较暗的管状区域，不能据此判断牙神经是否健康。','你说旧补料有缝，医生看片提示继发龋。录屏看不清补料下的边界，也判断不了龋坏是否仍在进展。旧问诊里另写过 21，请医生当面指认牙位。','能否先做冷测、叩诊并看旧补料边缘？是否适合局部修补或保髓治疗？',136,77,199],
21:['21 · 左上中切牙','既往根管','核对根尖附近的亮点','根管内有一条较亮的影像，与既往根管治疗史相符。靠近根尖的地方还有小亮点，建议对照旧片和原始 CT。','屏幕压缩和高密度材料都可能影响边缘。无法据此判断材料是否超出根尖，也不能评价治疗成败。','这个亮点在原片上是什么？与之前相比，周围骨影有变化吗？',193,94,280],
22:['22 · 左上侧切牙','既往根管','对照术后牙片','沿牙根方向能看到较亮的管状影，与既往根管治疗史相符。','高亮区域有扩散和条纹。录屏不能判定根充严密性、细裂纹或补料有无微小渗漏。','根尖和修复体边缘复查是否稳定？剩余牙体与咬合是否需要额外保护？',213,84,267],
R:['本人右侧 · 后牙','后牙定位','最靠后的磨牙','重建中可见右上最后方的磨牙与前一颗方向有差别，位置也较高。下方也能看到后牙轮廓。','斜切角度影响外观。后牙是否露出牙龈、是否有清洁死角或损伤邻牙，须结合原片和口内检查。','右上最后一颗是否为智齿？它与邻牙的接触位置是否需要处理？',59,248,233],
L:['本人左侧 · 后牙','边缘受限','上方后牙位置偏高','左上后方能看到一颗位置较高、与前方牙齿相邻的磨牙样轮廓。左下最后方的结构靠近视野边缘。','本侧有标尺遮挡和边缘截断。无法可靠判断智齿能否萌出、全部牙根走向及其与神经管的关系。','请在原片上核对左侧智齿及相邻第二磨牙，有无需要处理的损害？',296,222,295],
arch:['上下牙弓 · 分开投影','仅看排列','先看全局，再回到切片','按上下牙弓分别取一条弧形的厚层投影。画面左边是你的右侧，门牙在中间。上下两幅有重叠。','局部有重影，影像亮度仅供辨认位置。这两幅图不能替代全景片，无法据此数清所有牙、排除龋坏或判断骨吸收。','能否按牙位核对既往补牙、根管记录，并检查牙龈和咬合？',163,66,194]
};
const files={},items=Object.fromEntries(refData.slices.map(s=>[s.id,s])),pad=n=>('00'+n).slice(-3);
const coords={...Object.fromEntries(Object.keys(notes).map(k=>[k,notes[k].slice(-3)])),lower:[174,88,125],canal:[181,108,295]};
let key='11',vv,vol,planeLoading=false,meshId='jaws',meshSeq=0,x=165,y=92,z=295,playing;
function script(src){if(files[src])return files[src];return files[src]=new Promise((res,rej)=>{let s=document.createElement('script');s.src='assets/'+src+'.js';s.onload=res;s.onerror=e=>{delete files[src];rej(e)};document.body.append(s)})}
function show(tab){
 stop();all('section').forEach(e=>e.hidden=e.id!==tab);all('[data-tab]').forEach(b=>on(b,b.dataset.tab===tab));
 if(tab==='viewer')loadPlanes();if(tab==='mesh')loadModel(meshId)
}
function card(k){
 key=k;const a=notes[k],f=k==='arch',back=k==='R'||k==='L';
 all('[data-id]').forEach(e=>on(e,e.dataset.id===k));$('keytitle').textContent=a[0];$('keytag').textContent=f?'弧形厚层重建':'相邻纵切面 · 从 A 到 C';
 $('keyheading').textContent=a[2];$('keyhint').textContent=a[1];$('keydesc').innerHTML='<p>'+a[3]+'</p><p>'+a[4]+'</p>';$('keyask').textContent=a[5];
 const imgs=f?['upper','lower']:['A','B','C'].map(s=>k+s);
 $('keyimgs').className=f?'arch':'';
 $('keyimgs').innerHTML=imgs.map((s,j)=>'<figure><figcaption>'+(f?['上牙弓','下牙弓'][j]:'切面 '+('ABC'[j]))+'<i>'+(f?'本人右 → 本人左':back?'前 → 后':'唇侧 → 腭侧')+'</i></figcaption><img src="assets/'+s+'.png" alt="'+a[0]+'区域重建 '+s+'"></figure>').join('');
 $('keyimgs').scrollLeft=0;
 $('keycap').textContent=f?'根据牙弓走向取样，分别显示上、下牙列。两幅图不代表实际咬合关系。':'同一次扫描的三个不同位置，并非治疗前后对比。手机上可左右滑动。';
}
function stop(){clearInterval(playing);playing=null;$('play').textContent='播放'}
function setXYZ(a,b,c){x=Math.max(0,Math.min(331,Math.round(a)));y=Math.max(0,Math.min(331,Math.round(b)));z=Math.max(0,Math.min(543,Math.round(c)));if(vol||!$('viewer').hidden)draw()}
function aim(k){stop();setXYZ(...coords[k]);show('viewer')}
function relMesh(k){return k in notes&&k.length===2?k:'jaws'}
all('[data-tab]').forEach(b=>b.onclick=()=>show(b.dataset.tab));
all('[data-id]').forEach(b=>b.onclick=()=>card(b.dataset.id));
$('focus').onclick=()=>aim(key);$('model').onclick=()=>{meshId=relMesh(key);show('mesh')};
$('back').onclick=()=>aim(meshId in notes?meshId:meshId==='incisors'?'11':'arch');
for(const [k,s] of [['12','12 牙冠'],['11','11 根尖区'],['canal','前牙后方中线'],['21','21 根尖区'],['22','22 根部'],['R','右后牙'],['L','左后牙'],['lower','下牙弓']]){
 const b=document.createElement('button');b.textContent=s;b.onclick=()=>aim(k);b.dataset.point=k;$('preset').append(b)
}
const N=332*332,rawBlocks=[],masked=new Uint8Array(N);
let workingSet;
for(const [left,top,right,bottom] of refData.boxes)for(let row=top;row<bottom;row++)masked.fill(1,row*332+left,row*332+right);
async function readBlock(index){
 const img=new Image();
 const loaded=new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject});
 img.src='stack/'+index+'.png';await loaded;
 if(img.naturalWidth!==1328||img.naturalHeight!==2656)throw Error('invalid block');
 const tile=document.createElement('canvas');tile.width=1328;tile.height=332;
 const tx=tile.getContext('2d',{willReadFrequently:true});
 const dst=workingSet.subarray(index*32*N,(index+1)*32*N);
 for(let row=0;row<8;row++){
   tx.drawImage(img,0,row*332,1328,332,0,0,1328,332);
   const rgb=tx.getImageData(0,0,1328,332).data;
   for(let col=0;col<4;col++){
     let pos=(row*4+col)*N;
     for(let y=0;y<332;y++){
       let start=(y*1328+col*332)*4;
       for(let x=0;x<332;x++,start+=4)dst[pos++]=rgb[start]
     }
   }
 }
 tile.width=tile.height=1;img.removeAttribute('src');rawBlocks[index]=dst;
}
async function loadPlanes(){
 if(vol)return draw();if(planeLoading)return;planeLoading=true;
 const status=$('loading');status.hidden=false;
 function note(){status.textContent='联动切片加载中　'+rawBlocks.filter(Boolean).length+' / 17 组　·　共约 24 MB'}
 try{
  note();draw();
  if(!workingSet)workingSet=new Uint8Array(544*N);
  const queue=Array.from({length:17},(_,i)=>i).filter(i=>!rawBlocks[i]).sort((a,b)=>Math.abs(a-Math.floor(z/32))-Math.abs(b-Math.floor(z/32)));
  const worker=async()=>{while(queue.length){
    const i=queue.shift();try{await readBlock(i);note();if(Math.floor(z/32)===i)draw()}catch(_){}
  }};
  await Promise.all([worker(),worker(),worker()]);
  if(rawBlocks.filter(Boolean).length!==17)throw Error('incomplete');
  for(let k of refData.missing){
   let a=k-1,b=k+1;while(!items[a])a--;while(!items[b])b++;
   for(let j=0;j<N;j++)workingSet[k*N+j]=(workingSet[a*N+j]*(b-k)+workingSet[b*N+j]*(k-a))/(b-a)
  }
  vol=workingSet;status.hidden=true;draw();
 }catch(_){status.textContent='部分切片未能加载，已载入的内容会保留。';const b=document.createElement('button');b.textContent='继续加载';b.onclick=loadPlanes;status.append(b)}
 finally{planeLoading=false}
}

const tmp=document.createElement('canvas');tmp.width=332;
let rawId=0;
function draw(){
 const L=+$('light').value,C=+$('contrast').value/100,working=items[z],lines=$('cross').checked;
 $('z').value=z;$('num').value=z;$('curs').textContent='第 '+pad(z)+' 层　X '+x+' / Y '+y;
 $('ts').textContent=working?'录屏 '+Math.floor(working.time/60)+'分 '+(working.time%60).toFixed(2)+'秒　·　帧 '+working.frame:'此层在录屏中缺失';
 $('save').hidden=!working;if(working)$('save').href='slices/'+pad(z)+'.png';
 $('message').textContent=!working?'未录到第 '+z+' 层。轴位留空，纵切面和模型仅在这里插值。':refData.boxes.some(b=>x>=b[0]&&x<b[2]&&y>=b[1]&&y<b[3])?'此处靠近界面标记，纵切面已遮去对应区域。':'';
 all('[data-point]').forEach(b=>on(b,coords[b.dataset.point].join()===[x,y,z].join()));
 function paint(id){
  const t=$(id),c=t.getContext('2d'),az=id==='ax',cor=id==='cor',W=t.width,H=t.height;
  c.fillStyle='#000';c.fillRect(0,0,W,H);
  function overlay(){
   if(!az){c.fillStyle='#ffb857';for(const n of refData.missing)c.fillRect(0,H*(543-n)/544,14,2)}
   if(!lines)return;
   const a=((id==='sag'?y:x)+.5)*2,b=az?(y+.5)*2:H*(543.5-z)/544;
   c.lineWidth=1.5;c.strokeStyle='#56ead6';c.beginPath();c.moveTo(a,0);c.lineTo(a,b-11);c.moveTo(a,b+11);c.lineTo(a,H);c.stroke();
   c.strokeStyle='#ffcb74';c.beginPath();c.moveTo(0,b);c.lineTo(a-11,b);c.moveTo(a+11,b);c.lineTo(W,b);c.stroke();
  }
  if(az){
   const n=++rawId;if(!working){c.fillStyle='#ecd2a2';c.font='25px Microsoft Yahei';c.textAlign='center';c.fillText('录屏缺层 '+z,332,330);return}
   if(rawBlocks[Math.floor(z/32)]){
    tmp.height=332;const ctx=tmp.getContext('2d'),d=ctx.createImageData(332,332),block=rawBlocks[Math.floor(z/32)];let k=0;
    for(let a=(z%32)*N;a<((z%32)+1)*N;a++){let b=(block[a]-128)*C+128+L;d.data[k++]=b;d.data[k++]=b;d.data[k++]=b;d.data[k++]=255}
    ctx.putImageData(d,0,0);c.drawImage(tmp,0,0,W,H);overlay();return
   }
   const q=new Image();q.onload=()=>{if(n!==rawId)return;c.save();c.filter='contrast('+C+') brightness('+Math.max(.1,1+L/128)+')';c.drawImage(q,0,0,W,H);c.restore();overlay()};q.src=$('save').href;return;
  }
  if(!vol){c.fillStyle='#c1d6dd';c.font='30px sans-serif';c.fillText('等待联动数据',224,335);return}
  tmp.height=544;const ctx=tmp.getContext('2d'),p=ctx.createImageData(332,544);
  let k=0;for(let j=543;j>=0;j--){let b=j*332*332+(cor?332*y:x);for(let i=0;i<332;i++){
   const off=b+i*(cor?1:332),v=((masked[off%N]?0:vol[off])-128)*C+128+L;p.data[k++]=v;p.data[k++]=v;p.data[k++]=v;p.data[k++]=255
  }}ctx.putImageData(p,0,0);c.imageSmoothingQuality='high';c.drawImage(tmp,0,0,W,H);overlay()
 }
 paint('ax');paint('cor');paint('sag');
}
for(const k of ['ax','cor','sag']){
 let c=$(k);
 function locate(e){const t=c.getBoundingClientRect(),a=332*(e.clientX-t.x)/t.width-.5,b=(e.clientY-t.y)/t.height;stop();
  if(k==='ax') setXYZ(a,b*332-.5,z);else setXYZ(k==='cor'?a:x,k==='cor'?y:a,543.5-544*b)}
 c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);locate(e)};c.onpointermove=e=>{if(e.buttons===1)locate(e)};
 c.onwheel=e=>{e.preventDefault();stop();let s=Math.sign(e.deltaY);setXYZ(x+(k==='sag'?s:0),y+(k==='cor'?s:0),z+(k==='ax'?s:0))}
}
function seek(t){stop();setXYZ(x,y,t)}
$('prev').onclick=()=>seek(z-1);$('next').onclick=()=>seek(z+1);
$('z').oninput=e=>seek(+e.target.value);$('num').onchange=e=>seek(+e.target.value||0);
document.onkeydown=e=>{if($('viewer').hidden||e.target.tagName==='INPUT')return;if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();seek(z+(e.key==='ArrowLeft'?-1:1))}};
$('play').onclick=()=>{if(playing)return stop();$('play').textContent='暂停';playing=setInterval(()=>{if(z===543)return stop();setXYZ(x,y,z+1)},135)};
['cross','light','contrast'].forEach(k=>$(k).oninput=()=>{if(vol||!$('viewer').hidden)draw()});
$('restore').onclick=()=>{$('cross').checked=true;$('light').value=0;$('contrast').value=100;aim('11')};
async function loadModel(k){
 meshId=k;const seq=++meshSeq;all('[data-mid]').forEach(b=>{on(b,b.dataset.mid===k);if(b.dataset.mid===k)$('meshname').textContent=b.textContent});
 $('meshdesc').textContent=({overlay:'象牙色显示较亮的部分，青色叠加更多周围结构。拖动上方滑块查看重叠关系。两个阈值都可能同时包括牙齿、骨组织和修复材料。',jaws:'同时呈现上下颌与牙列的大体空间关系。保留位于牙齿周围的骨性轮廓，最上方和最下方为截面。',dental:'只保留比较亮的组织，方便看牙冠与部分牙根。牙槽骨和补牙材料也可能显示，暗处并不代表缺牙。',incisors:'上门牙局部放大。画面内包括紧靠门牙的骨质及部分邻牙，根面轮廓不完整。'})[k]||notes[k][0]+'附近的狭小区域。模型只按空间位置和亮度截取，保留部分邻近组织。平整截面是裁切边界，不代表真实牙体外形。';
 $('glb').hidden=k==='overlay';$('degree').hidden=k!=='overlay';
 $('glb').href='models/'+(k==='overlay'?'jaws':k)+'.glb';
 try{
  if(!vv)$('surface').innerHTML='<div class="modelwait">正在加载三维模型…</div>';await script('three.min');await script('OrbitControls');await script('renderer');const base=k==='overlay'?'dental':k;await script(base);if(seq!==meshSeq)return;
  const q=await unpackMesh(base);if(seq!==meshSeq)return;
  if(k==='overlay'){
   await script('jaws');q.overlay=await unpackMesh('jaws');if(seq!==meshSeq)return;
   const p=q.overlay.positions;
   for(let i=0;i<p.length;i+=3){p[i]-=.0088235294;p[i+1]+=.038105056;p[i+2]+=.016200003}
  }
  if(!vv){$('surface').innerHTML='';vv=makeMeshViewer($('surface'))}vv.load(q)
 }catch(e){if(seq===meshSeq){$('surface').innerHTML='<img src="assets/m-jaws-oblique.jpg" alt="颌骨静态预览"><center>三维不可用，显示颌骨静态预览。请用新版 Chrome 或 Edge。</center>';vv=null}console.error(e)}
}
$('models').prepend($('layered'));$('models').after($('degree'));
$('degree').style.cssText='margin-bottom:10px';
$('opacity').oninput=()=>{$('percent').textContent=$('opacity').value+'%';if(vv)vv.setOpacity(+$('opacity').value/100)};
all('[data-mid]').forEach(b=>b.onclick=()=>loadModel(b.dataset.mid));all('[data-dir]').forEach(b=>b.onclick=()=>vv&&vv.view(b.dataset.dir));
for(let i=0;i<544;i++){const b=document.createElement('button');b.title=b.ariaLabel='第 '+i+' 层'+(items[i]?'':'（缺）');if(!items[i])b.className='skip';b.onclick=()=>{seek(i);show('viewer')};$('matrix').appendChild(b)}
card(key);
if(['key','mesh','viewer','quality'].includes(location.hash.slice(1)))show(location.hash.slice(1));
window.addEventListener('hashchange',()=>{const h=location.hash.slice(1);if(['key','mesh','viewer','quality'].includes(h))show(h)});
