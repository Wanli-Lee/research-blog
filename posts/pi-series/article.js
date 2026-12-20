const $=s=>document.getElementById(s);
function tabs(id,fn){let bs=[...$(id).querySelectorAll('button')];function pick(i){bs.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));fn(i)}bs.forEach((b,i)=>b.onclick=()=>pick(i));pick(0)}
function flow(items){return '<div class="row">'+items.map((v,i)=>'<div class="node '+['','green','warm'][i]+'">'+v+'</div>').join('<span class="arrow">→</span>')+'</div>'}
tabs('goal-toggle',i=>{
  document.querySelectorAll('[data-goal]').forEach(el=>el.hidden=!!i);
  $('goal-desc').textContent=i?'不生成目标图。主干仍能读到真实画面、状态和子任务，低层照常输出连续动作。':'世界模型只提供目标图。动作专家同时参考实际观察和目标，生成机器人能执行的轨迹。';
});
tabs('models',i=>{
 $('route').innerHTML=[flow(['画面＋问题','VLM<small>Prefill → Decode</small>','文字回答']),
 flow(['画面＋指令','VLM<small>Prefill → KV</small>','动作专家<small>结合状态出轨迹</small>']),
 flow(['画面＋总任务','VLM<small>Prefill → Decode</small>','拿起杯子'])+'<div class="arrow">↓</div>'+flow(['观察＋子任务','同一 VLM<small>Prefill → KV</small>','动作专家<small>生成轨迹</small>'])][i];
 $('routeText').textContent=['问「桌面上有什么？」模型回答「一只橙色杯子」。文字就是最终交付。','给定「拿起杯子」，主干不用先输出文字；动作专家直接读取各层缓存。','给定「收拾桌面」，模型先选择子任务。文字成为动作的条件，可以跨多次动作预测复用。'][i]
});
(()=>{
const N=16,seq=Array.from({length:N},(_,i)=>i);
const basis=(i,k)=>Math.sqrt((k===0?1:2)/N)*Math.cos(Math.PI*(i+.5)*k/N);
let jitter=false;
function runFast(){
 const step=Number($('fa-step').value)/100;
 $('fa-stepnum').textContent=step.toFixed(2);
 const x=seq.map(i=>.16-.52*Math.cos((i+.5)*Math.PI/N)+.055*Math.sin(i*.74)+(jitter ? .215*Math.sin(2.41*i):0));
 const co=seq.map(k=>x.reduce((t,v,i)=>t+v*basis(i,k),0));
 const q=co.map(v=>Math.round(v/step));
 const y=seq.map(i=>q.reduce((t,v,k)=>t+v*step*basis(i,k),0));
 const px=i=>20+40*i,py=v=>79-61*v;
 const curve=(values,color,ref)=>'<polyline points="'+values.map((v,i)=>px(i)+','+py(v)).join(' ')+'" stroke="'+color+'" stroke-width="3.6" fill="none" '+(ref?'':'stroke-dasharray="8 6"')+'/>'+values.map((v,i)=>'<circle cx="'+px(i)+'" cy="'+py(v)+'" r="'+(ref?4.6:3)+'" fill="'+color+'"/>').join('');
 $('fa-plot').innerHTML=seq.map(i=>'<path d="M'+px(i)+' 8v123" stroke="#dbe4dd"/>').join('')+curve(x,'#007462',true)+curve(y,'#c9501e',false);
 $('fa-bars').innerHTML=seq.map(i=>{const h=Math.max(1,Math.abs(co[i])*43);return '<rect x="'+(px(i)-13)+'" y="'+(76-h)+'" width="26" height="'+h+'" rx="2" fill="'+(q[i]===0?'#a3b6af':'#007462')+'"><title>k='+i+' | '+co[i].toFixed(3)+'</title></rect>'}).join('');
 $('fa-ints').innerHTML=q.map(v=>'<span class="'+(v?'':'empty')+'">'+v+'</span>').join('');
 let pack=q.map(v=>({v,n:v===0?1:0}));
 for(const n of [1,2,4]){const next=[];for(let i=0;i<pack.length;i++){if(pack[i].n===n&&pack[i+1]?.n===n){next.push({v:0,n:n*2});i++}else next.push(pack[i])}pack=next}
 $('fa-z').innerHTML=pack.map(({v,n})=>'<span class="'+(n>1?'merged':'')+'">'+(n>1?'0 × '+n:v)+'</span>').join('');
 const mae=x.reduce((acc,v,i)=>acc+Math.abs(v-y[i]),0)/N;
 $('fa-info').textContent='16 个采样点 → '+q.filter(x=>x===0).length+' 个系数归零 → '+pack.length+' 个示意 token。还原后平均绝对误差：'+mae.toFixed(3)+'（归一化位置）。'
}
tabs('fast-tabs',i=>{jitter=!!i;runFast()});$('fa-step').oninput=runFast;
const memFilm=['靠近碗','夹爪偏左','空手抬起','抓稳并抬起','碗已入柜','转向筷子'];
function memFrame(i){
const tabletop='<path d="M0 88H192V128H0Z" fill="#cbded2"/><path d="M0 88H192" stroke="#74988c" stroke-width="2"/>';
const cupboard='<rect x="6" y="7" width="80" height="78" rx="4" fill="#c6b699"/><rect x="12" y="13" width="68" height="65" fill="#897e66"/><path d="M12 43H80" stroke="#e8d7ba" stroke-width="5"/><path d="M19 33h52l-7 7H26Z" fill="#fffcf2"/>';
const bowl=(x,y)=>'<g transform="translate('+x+' '+y+')"><path d="M-24 0Q-21 23 0 23T24 0Z" fill="#ca602d" stroke="#9d451e" stroke-width="1.5"/><ellipse rx="24" ry="5" fill="#ffad72" stroke="#9d451e" stroke-width="1.5"/></g>';
const arm=(x,y,w)=>'<g transform="translate('+x+' '+y+')" stroke="#1a4944" stroke-width="2"><rect x="-8" y="-90" width="16" height="90" fill="#9abdb3"/><rect x="-26" y="-5" width="52" height="11" rx="2" fill="#285753"/><path d="M-17 5L-'+w+' 14v19h6M17 5L'+w+' 14v19h-6" stroke="#26534f" stroke-width="5" fill="none"/></g>';
const content=i===5?'<path d="M38 96L153 106 M37 104L151 115" stroke="#be6029" stroke-width="6" stroke-linecap="round"/>'+arm(97,43,20):cupboard+(i<3?bowl(146,82):i===3?bowl(137,53):bowl(46,52))+[arm(125,24,29),arm(104,52,14),arm(104,21,11),arm(137,27,25),arm(137,23,31)][i];
return '<div><svg role="img" aria-label="'+memFilm[i]+'" viewBox="0 0 192 128"><rect width="192" height="128" fill="#e9eee7"/>'+tabletop+content+'</svg>F'+i+' · '+memFilm[i]+'</div>'
}
const summary=['盘子已入柜，碗还在台面。','盘子已入柜，碗还在台面。','盘子已入柜，碗已拿稳。','盘子和碗都已入柜。','盘子和碗都已入柜，筷子还在台面。'];
tabs('mem-tabs',i=>{
 $('mem-scenes').innerHTML=[i,i+1,i+2].map(memFrame).join('');
 $('mem-window').textContent=i?'移出 F'+(i-1)+'，加入 F'+(i+2)+'　→　frames = [F'+i+', F'+(i+1)+', F'+(i+2)+']':'frames = [F0, F1, F2]';
 $('mem-seen').textContent=['夹爪在碗左侧合拢，碗没动。下次向右修正。','调整位置后，碗跟着夹爪一起升起。','碗落在柜子隔板上，夹爪已松开。','相机转向桌面，筷子出现在夹爪下方。'][i];
 $('mem-before').textContent=summary[i];$('mem-after').textContent=summary[i+1];
 $('write-type').textContent=i?'写回新摘要':'保留原文';
 $('mem-do').textContent=['拿起碗。','把碗放进柜子。','转身找筷子。','夹起台面上的筷子。'][i]
});
})();
function draw(){let v=+$('lag').value,n=v/20;$('ms').textContent=v+' ms';for(let id of ['sync','async'])$(id).innerHTML='<i class="'+(id==='sync'?'pause':'old')+'" style="width:'+v/10+'%">'+(v>=140?v+' ms':'')+'</i><i style="flex:1">新动作</i>';
 $('explain').textContent=v?'等待 '+v+' ms，对应 '+n+' 个控制步。RTC 让新轨迹以这 '+n+' 步为条件，从第 '+(n+1)+' 步接管。':'没有推理延迟，两种方式都可以立即接管。'}
$('lag').oninput=draw;draw();
tabs('case',i=>{$('react').innerHTML='<p style="font-size:15px;margin:15px 0 0"><b>任务层</b>　把橙色杯子放进右侧托盘。<br><b>运动层</b>　'+(i?'夹爪中心偏左，先向右修正，再合拢。':'杯子已对齐，向下接近并合拢夹爪。')+'<br><b>动作层</b>　'+(i?'更新手腕的横向轨迹，推迟闭合。':'沿当前方向下移，缩小夹爪开度。')+'</p>';document.querySelector('.motion i:nth-child(2)').textContent=i?'右移':'对齐'});
tabs('mode',i=>{document.querySelectorAll('.video,#value').forEach(n=>n.hidden=!!i);$('gent').textContent=i?'连续动作':'连续动作＋视频 latent';$('maskText').textContent=i?'去掉未来视频后，动作行需要读取的内容一项也没少。':'观察「动作」这一行：未来视频被屏蔽。反过来，预测视频时可以参考动作。'});
document.querySelectorAll('.image button').forEach(b=>b.onclick=()=>{$('zoom').querySelector('img').src=b.querySelector('img').src;$('zoom').showModal()});
$('zoom').onclick=e=>{if(e.target===$('zoom'))$('zoom').close()};


const links = [...document.querySelectorAll('#q-nav a')];
const sections = links.map(link => $(link.hash.slice(1)));
const menu = $('menu');
for (const link of links) menu.add(new Option(link.dataset.label || link.textContent.trim(),link.hash.slice(1)));
menu.onchange = () => { location.hash = menu.value };
function track() {
  const max = document.documentElement.scrollHeight - innerHeight;
  $('progress').style.width = (max ? 100 * scrollY / max : 0) + '%';
  const id = sections.filter(s => s.getBoundingClientRect().top <= 147).pop()?.id || sections[0].id;
  links.forEach(link => {
    const active = link.hash === '#' + id;
    link.classList.toggle('active',active);
    if(active) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  });
  menu.value = id;
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.classList.contains('copy')){
   const txt=b.closest('.frame').querySelector('code').textContent;
   try{await navigator.clipboard.writeText(txt);b.textContent='已复制'}catch{const r=document.createRange();r.selectNodeContents(b.closest('.frame').querySelector('code'));getSelection().removeAllRanges();getSelection().addRange(r);b.textContent='已选中'}
   setTimeout(()=>b.textContent='复制',1500)
 }
});
addEventListener('scroll', track, {passive:true});
addEventListener('resize', track);
addEventListener('load', track);
track();
