// ===== Game shell: input, menus, HUD =====
const store={get(){try{return JSON.parse(localStorage.getItem('sideout')||'{}')}catch(e){return{}}},set(o){try{localStorage.setItem('sideout',JSON.stringify(o))}catch(e){}}};
const cfg=Object.assign({lvl:0,to:11,wind:1.2,sky:'noon',speed:.85,assist:true,cam:'behind',keys:true,tour:0,bind:{}},store.get());if(cfg.wind===1)cfg.wind=1.2;const save=()=>store.set(cfg);
cfg.bind=Object.assign({hit:'KeyF',set:'KeyG',jump:'Space',dive:'ShiftLeft'},cfg.bind);for(const[k,c]of[['soft','KeyQ'],['trick','KeyE']])if(!cfg.bind[k])cfg.bind[k]=[c,'KeyR','KeyT','KeyV'].find(x=>!Object.values(cfg.bind).includes(x));
const TOUR=[{n:'Cove Bay',o:['Remy','Tao'],l:0,w:.5,s:'morning',d:'Calm morning, easy start'},{n:'Palm Pier',o:['Inês','Bo'],l:1,w:1.2,s:'noon',d:'Steady locals, midday sun'},{n:'Windy Point',o:['Odd','Lene'],l:1,w:4.2,s:'noon',d:'Strong wind moves every ball'},{n:'Sunset Strip',o:['Duda','Zé'],l:2,w:1.6,s:'sunset',d:'Pros who find the open sand'},{n:'Night finals',o:['Vera','Kahu'],l:3,w:1,s:'night',d:'Legends under the lights'}];
const DR=[{k:'pass',h:'Pass',d:'Get under the ball. Hold Hit, then release as it drops to waist height.',g:'Land 5 passes in the yellow ring.'},{k:'set',h:'Set',d:'Hold Set under the ball and release as it reaches your forehead.',g:'Put 5 sets where your hitter wants them.'},{k:'spike',h:'Spike',d:'Jump when the ring turns green. Hold Hit in the air, then release at the top.',g:'Hit 5 balls into the far court.'},{k:'shots',h:'Shot lab',d:'Same jump, six different attacks. Hold Soft or Trick as you release.',g:'Land one of each.',n:6},{k:'serve',h:'Serve',d:'Chain three moves: hold Set to raise the toss, hold Jump to load your legs, hold Hit to draw your arm. Release each in turn.',g:'Land 5 serves.'},{k:'block',h:'Block',d:'Jump just after the hitter. Steer in the air to reach sideways, or hold Set for a soft block that pops up on your side.',g:'Block 3 balls back into their court.',n:3}];
const ui={menu:true,cam:cfg.cam,snap:true,cue:null};let G,mode=null,paused=false,run=false,acc=0,lastT=0,calls=[],got=new Set(),svT=0,lastName='',dGot=0,dTry=0,dHit=0,touch=matchMedia('(pointer:coarse)').matches,names=['You','Kai','',''],mouse=null,msgT=0,slow=0;
const esc=s=>String(s).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');

// ---------- input ----------
const K={},MB={hit:0,set:0},TS={x:0,y:0,hit:0,set:0,jump:0,dive:0,soft:0,trick:0};
const solo=()=>!mode||!mode.two;
const mine=()=>G.P[ui.me||0],myTeam=()=>V.f<0?1:0;
addEventListener('keydown',e=>{
  if(ui.menu){menuKey(e);return;}
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  if(/^(Space|Arrow|Quote|Slash|Tab|Backspace)/.test(e.code))e.preventDefault();
  if(e.repeat)return;K[e.code]=1;audio();
  if(e.code==='Escape'||e.code==='KeyP')pause();if(e.code==='KeyM')setSound(!A.on);if(e.code==='KeyC'){cfg.cam=ui.cam={behind:'high',high:'first',first:'behind'}[ui.cam]||'behind';ui.snap=true;save();}if(e.code==='KeyH'){cfg.keys=!cfg.keys;save();$('ks').hidden=!cfg.keys;}
});
addEventListener('keyup',e=>{K[e.code]=0;});
const clearIn=()=>{for(const k in K)K[k]=0;MB.hit=MB.set=0;TS.x=TS.y=TS.hit=TS.set=TS.jump=TS.dive=0;tgl();};
addEventListener('blur',()=>{clearIn();if(!ui.menu&&!touch&&!(mode&&mode.net))pause();});document.addEventListener('visibilitychange',()=>{if(document.hidden&&!ui.menu&&!(mode&&mode.net))pause();});
function tgl(k){for(const x of['soft','trick']){TS[x]=x===k&&!TS[x]?1:0;document.querySelector(`#tc [data-k=${x}]`).className=TS[x]?'on':'';}}
const cv=$('c');cv.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'){setTouch(true);return;}cv.focus();audio();if(e.button===0)MB.hit=1;if(e.button===2)MB.set=1;mouse=[e.clientX,e.clientY];});
addEventListener('pointerup',e=>{if(e.pointerType==='touch')return;if(e.button===0)MB.hit=0;if(e.button===2)MB.set=0;});
addEventListener('pointermove',e=>{if(e.pointerType!=='touch')mouse=[e.clientX,e.clientY];});
function setTouch(v){touch=v;document.body.classList.toggle('touch',v);$('tc').hidden=!v;}
{const st=$('stick'),nb=st.firstElementChild;let id=null;const mv=e=>{const r=st.getBoundingClientRect();let x=(e.clientX-r.left-r.width/2)/48,y=(e.clientY-r.top-r.height/2)/48;const m=Math.hypot(x,y);if(m>1){x/=m;y/=m;}TS.x=x;TS.y=y;nb.style.transform=`translate(${x*36}px,${y*36}px)`;};
 st.addEventListener('pointerdown',e=>{id=e.pointerId;st.setPointerCapture(id);audio();mv(e);});st.addEventListener('pointermove',e=>{if(e.pointerId===id)mv(e);});const up=()=>{id=null;TS.x=TS.y=0;nb.style.transform='';};st.addEventListener('pointerup',up);st.addEventListener('pointercancel',up);
 document.querySelectorAll('#tc button').forEach(b=>{const k=b.dataset.k;b.addEventListener('pointerdown',e=>{e.preventDefault();audio();if(k==='soft'||k==='trick'){tgl(k);return;}b.setPointerCapture(e.pointerId);TS[k]=1;});if(k!=='soft'&&k!=='trick')for(const v of['pointerup','pointercancel'])b.addEventListener(v,()=>TS[k]=0);});}
const ray=new THREE.Raycaster(),flat=new THREE.Plane(new THREE.Vector3(0,1,0),0),hitP=new THREE.Vector3();
function readInput(dt){
  const F=V.f;
  const ax=(a,b)=>(K[b]?1:0)-(K[a]?1:0),I=G.inp[0],two=!solo();
  I.mx=ax('KeyA','KeyD')+TS.x;I.mz=ax('KeyW','KeyS')+TS.y;if(!two){I.mx+=ax('ArrowLeft','ArrowRight');I.mz+=ax('ArrowUp','ArrowDown');}
  const bk=two?{hit:'KeyF',set:'KeyG',jump:'Space',dive:'ShiftLeft',soft:'KeyQ',trick:'KeyE'}:cfg.bind;
  I.mx*=F;I.mz*=F;I.hit=!!(K[bk.hit]||(!two&&(K.Semicolon||MB.hit))||TS.hit);I.set=!!(K[bk.set]||(!two&&(K.Quote||MB.set))||TS.set);I.jump=!!(K[bk.jump]||TS.jump);I.dive=!!(K[bk.dive]||TS.dive);I.soft=!!(K[bk.soft]||TS.soft);I.trick=!!(K[bk.trick]||TS.trick);
  if(two){const J=G.inp[1];J.mx=ax('ArrowLeft','ArrowRight');J.mz=ax('ArrowUp','ArrowDown');J.hit=!!K.Comma;J.set=!!K.Period;J.jump=!!K.Slash;J.dive=!!K.ShiftRight;J.soft=!!K.Semicolon;J.trick=!!K.Quote;}
  for(const p of G.P){if(p.human<0)continue;const J=G.inp[p.human],stick=two||touch,srv=p===G.server&&(G.state==='serve'||G.state==='toss');let ux=0,uz=0;
    if(p.human===0&&!two){ux=F*ax('KeyJ','KeyL');uz=F*ax('KeyI','KeyK');}
    if(stick&&(p.y>.05||srv)){ux+=J.mx;uz+=J.mz;}J.lockMove=stick&&srv;
    if(ux||uz){p.aim.x+=ux*7.5*dt;p.aim.z+=uz*7.5*dt;if(p.human===0)mouse=null;}
    else if(p.human===0&&mouse&&V.fp&&!touch){p.aim.x=F*(mouse[0]/innerWidth*2-1)*1.25*HW;p.aim.z=-F*HL*clamp(1.12-mouse[1]/innerHeight*1.1,0,1);}
    else if(p.human===0&&mouse&&!two&&!touch){ray.setFromCamera({x:mouse[0]/innerWidth*2-1,y:1-mouse[1]/innerHeight*2},V.cam);if(ray.ray.intersectPlane(flat,hitP)&&hitP.z<9){p.aim.x=hitP.x*F;p.aim.z=hitP.z*F;}else p.aim.z=(.6-HL)*p.s;}
    p.aim.x=clamp(p.aim.x,.15-HW,HW-.15);p.aim.z=-p.s*clamp(-p.s*p.aim.z,.9,HL-.2);}
}

// ---------- match control ----------
function begin(m){
  mode=m;ui.two=!!m.two;ui.me=m.me||0;V.f=ui.me>1?-1:1;V.fp=undefined;ui.menu=false;paused=false;ui.snap=true;dGot=0;dTry=dHit=0;got=new Set();svT=0;document.body.classList.toggle('drill',!!m.drill);clearIn();mouse=null;
  G=new Game({to:m.to||11,levels:m.levels||[2,m.lvl],wind:m.wind,humans:m.humans||[0],assist:cfg.assist,drill:m.drill||null,solo:m.solo,net:m.net||null,windv:m.windv,first:m.first});
  if(m.score){G.score=m.score;m.score=null;}
  names=m.names||(m.two?['P1','P2','Remy','Tao']:['You','Kai','Remy','Tao']);setSky(m.sky);
  $('menu').hidden=true;$('hud').hidden=false;$('sb').hidden=!!m.drill;$('dr').hidden=!m.drill;$('ks').hidden=!cfg.keys;setTouch(touch&&!m.two);$('msg').style.opacity=0;
  V.trP=[];$('gr').textContent='Contact';$('gr').style.color='';$('pin').style.left='50%';$('gd').textContent='Your touch is graded here';calls.forEach(c=>c.el.remove());calls=[];hudStatic();if(m.drill)drawDrill();cv.focus();
}
function hudStatic(){
  const t=mode.net&&!mode.solo?[names[0]+' & '+names[1],names[2]+' & '+names[3]]:mode.solo?[names[0],names[2]]:mode.vs?['P1 & '+names[1],'P2 & '+names[3]]:[names[0]+' & '+names[1],names[2]+' & '+names[3]];$('n0').innerHTML=esc(t[0])+'<i id="v0"></i>';$('n1').innerHTML='<i id="v1"></i>'+esc(t[1]);
  const w=G.wind,ws=hyp(w.x,w.z);$('wt').textContent=ws<.35?'Calm':(ws*3.6).toFixed(0)+' km/h wind';$('wa').style.transform=`rotate(${Math.atan2(w.x*V.f,-w.z*V.f)}rad)`;$('wa').style.display=ws<.35?'none':'';
  controls();breakdown(0,0,0);
  score();
}
function score(){$('s0').textContent=G.score[0];$('s1').textContent=G.score[1];$('v0').className=G.serving===0?'on':'';$('v1').className=G.serving===1?'on':'';}
// ---------- live controls panel ----------
const KNM={Space:'Space',ShiftLeft:'L-Shift',ShiftRight:'R-Shift',Semicolon:';',Quote:"'",Comma:',',Period:'.',Slash:'/',Enter:'Enter',Tab:'Tab',Backquote:'`',BracketLeft:'[',BracketRight:']'},kn=c=>KNM[c]||c.replace(/^(Key|Digit|Arrow)/,'');
const kc=(...c)=>c.map(x=>`<kbd data-c="${x}">${x==='mL'?'Click':x==='mR'?'Right-click':esc(kn(x))}</kbd>`).join(' ');
function controls(){
  const b=cfg.bind,arr=['ArrowUp','ArrowLeft','ArrowDown','ArrowRight'],A4={ArrowUp:'↑',ArrowLeft:'←',ArrowDown:'↓',ArrowRight:'→'},g=x=>`<div>${x.join('')}</div>`,s=(k,t,id)=>`<span>${k} <em${id?` id="${id}"`:''}>${t}</em></span>`,ws=kc('KeyW','KeyA','KeyS','KeyD');
  $('ks').innerHTML=mode.two?g(['<b>P1</b>',s(ws,'Move'),s(kc('KeyF'),'Hit','lh'),s(kc('KeyG'),'Set','ls'),s(kc('Space'),'Jump'),s(kc('ShiftLeft'),'Dive'),s(kc('KeyQ'),'Soft'),s(kc('KeyE'),'Trick')])+g(['<b>P2</b>',s(arr.map(x=>`<kbd data-c="${x}">${A4[x]}</kbd>`).join(' '),'Move'),s(kc('Comma'),'Hit'),s(kc('Period'),'Set'),s(kc('Slash'),'Jump'),s(kc('ShiftRight'),'Dive'),s(kc('Semicolon'),'Soft'),s(kc('Quote'),'Trick')])
   :g([s(ws,'Move'),s('<kbd>Mouse</kbd>','Aim')])+g([s(kc('mL',b.hit),'Pass','lh'),s(kc('mR',b.set),'Set','ls')])+g([s(kc(b.soft),'Soft','lq'),s(kc(b.trick),'Trick','le')])+g([s(kc(b.jump),'Jump','lj'),s(kc(b.dive),'Dive','ld')])+g([s(kc('KeyC'),'View'),s(kc('KeyH'),'Hide')]);
  lit=[...document.querySelectorAll('#ks kbd[data-c]')];
}
let lit=[];const put=(id,t)=>{const e=$(id);if(e&&e.textContent!==t)e.textContent=t;};
function liveControls(){
  for(const k of lit){const c=k.dataset.c,on=c==='mL'?MB.hit:c==='mR'?MB.set:K[c];if(k._on!==!!on){k._on=!!on;k.className=on?'on':'';}}
  const p=mine(),sv=p===G.server&&(G.state==='serve'||G.state==='toss'),air=p.y>.1,over=G.n>=2&&G.plan&&G.plan.p===p;
  const I=G.inp[0],mi=I.soft?1:I.trick?2:0,hk=air?'spike':'bump',sk=air?'tip':'set',blk=air&&Math.abs(p.z)<1.4&&G.lastTeam!==p.team&&G.state==='rally';
  put('lh',sv?(G.chain?'Arm':G.state==='toss'?'Strike':'Quick serve'):over&&!air&&mi!==2?'Send over':SHOTS[hk][mi]);put('ls',sv?'Toss':blk?'Soft block':SHOTS[sk][mi]);
  if(!mode.two){const f=I.set&&!I.hit||mode.drill==='set'?sk:hk;put('lq',sv?'Soft':SHOTS[f][1]);put('le',sv?'Trick':SHOTS[f][2]);put('ld',sv&&G.state==='serve'?'Change serve':'Dive');}
  serveHud(p,sv);put('lj',sv&&G.chain?'Legs':Math.abs(p.z)<1.6&&G.lastTeam!==p.team&&G.state==='rally'?'Block':'Jump');
  if(mode.drill)put('st',G.demo?'Demo: watch the timing':coach(p,sv));
}
// the serve chain: live bars while you serve, then the grade for each link
function bars(v,done){[...document.querySelectorAll('#sv .lk')].forEach((e,i)=>{const x=v[i];e.lastElementChild.lastElementChild.style.width=(x==null?0:clamp(x,0,1)*100)+'%';e.className='lk'+(done&&x!=null?(x>.6?' done':' bad'):'');});}
function showParts(q){svT=2.6;$('sh').textContent='Serve graded'+(q.legs==null?'. Load your legs for a jump serve':'');bars([q.toss,q.legs,q.arm,q.hit],true);}
function serveHud(p,sv){
  if(svT>0&&!sv){$('sv').hidden=false;return;}svT=0;$('sv').hidden=!sv;if(!sv)return;
  const b=cfg.bind,two=mode.two,k=(a,t)=>touch?t:kn(two?{set:'KeyG',jump:'Space',hit:'KeyF',dive:'ShiftLeft'}[a]:b[a]),C=G.chain,ty=SERVES[p.st0||0];let t;
  if(C){t=p.y===0&&!C.jumped?(C.legs>.1?`Release ${k('jump','Jump')} to jump`:C.arm>0?`Release ${k('hit','Hit')} at your hand`:`Hold ${k('jump','Jump')} for legs, then ${k('hit','Hit')} for arm`):C.arm>0?`Release ${k('hit','Hit')} at your hand`:`Hold ${k('hit','Hit')}, then release at your hand`;bars([C.toss,C.legs,C.arm,0]);}
  else if(G.state==='toss'){t=`Release ${k('hit','Hit')} at your hand`;bars([0,0,0,0]);}
  else{t=p.hold==='toss'?'Release in the green':`${ty} serve. Hold ${k('set','Set')} to toss, ${k('dive','Dive')} to change`;bars([p.hold==='toss'?p.holdT/.85:0,0,0,0]);}
  $('sh').textContent=t;
}
function coach(p,sv){const b=cfg.bind,h=touch?'Hit':kn(b.hit)+' or click',c=ui.cue;
  if(sv)return'Follow the serve panel';
  if(mode.drill==='block')return G.state==='rally'?`Match the hitter, then ${touch?'Jump':kn(b.jump)}`:'';
  if(mode.drill==='shots'){const nx=LAB.find(x=>!got.has(x[0]));if(nx){const key=touch?(nx[1]==='hit'?'Hit':'Set'):kn(b[nx[1]]),md=nx[2]?(touch?(nx[2]==='soft'?'Soft':'Trick'):kn(b[nx[2]])):'';return`Next: ${nx[0]}. Jump, ${md?`hold ${md} and ${key}`:`hold ${key}`}, release`;}return'All six done';}
  if(!c)return G.state==='dead'?'Next ball coming':'Watch the ball';
  const k=c.txt==='Set'?(touch?'Set':kn(b.set)+' or right-click'):h;
  if(c.txt==='Jump')return c.left<.14?'Jump now':`Wait, then ${touch?'Jump':kn(b.jump)}`;
  return p.hold?(c.left<.12?'Release now':'Keep holding'):`Hold ${k}`;}
$('dw').onclick=()=>{sfx.ui();const m=G.P[0];G.demo=true;m.human=-1;{const nx=LAB.find(x=>!got.has(x[0]))||LAB[0];G.demoShot=mode.drill==='shots'?[nx[1]==='hit'?'spike':'tip',nx[2]||null]:null;}m.lv=Object.assign({},LEVELS[3],{q:.97,sd:.02,smart:1,block:1});G.startDrill();cv.focus();};
function endDemo(){G.demo=false;G.demoShot=null;const m=G.P[0];m.human=0;m.lv=LEVELS[2];m.hold=null;clearIn();}
function breakdown(t,pos,pw){const v=[t,pos,pw];[...$('bd').querySelectorAll('i')].forEach((e,i)=>e.style.setProperty('--v',v[i]==null?'0%':Math.round(clamp(v[i],0,1)*100)+'%'));}
function drawDrill(){const d=DR.find(x=>x.k===mode.drill),n=d.n||5;$('dh').textContent=d.h;$('dp').textContent=d.d+' '+d.g;$('ds').textContent=dTry?`${dHit} of ${dTry} this session`:'';$('dots').innerHTML=Array.from({length:n},(_,i)=>`<i class="${i<dGot?'on':''}"></i>`).join('');const nx=DR[DR.indexOf(d)+1];$('dn').hidden=dGot<n;$('dn').textContent=nx?'Next: '+nx.h:'Play a match';}
$('dn').onclick=()=>{sfx.ui();const nx=DR[DR.findIndex(x=>x.k===mode.drill)+1];if(nx)begin(Object.assign({},mode,{drill:nx.k}));else{paused=false;mode=null;demo();show('play');}};
function say(t,s='',d=1.5){$('msg').innerHTML=esc(t)+(s?`<small>${esc(s)}</small>`:'');$('msg').style.opacity=1;msgT=d;}
function call(p,t,d=.9){const el=document.createElement('div');el.className='call';el.textContent=t;$('hud').append(el);calls.push({p,el,t:d});}
const GR=q=>q>.9?'Perfect':q>.72?'Great':q>.5?'Good':q>.3?'Okay':'Poor',LAB=[['Spike','hit',''],['Roll shot','hit','soft'],['Cut shot','hit','trick'],['Tip','set',''],['Drop shot','set','soft'],['Poke','set','trick']];
function grade(q,off,txt){$('gr').textContent=GR(q);$('gr').style.color=q>.72?'#5be3a1':q>.4?'#ffd23f':'#ff8a70';$('pin').style.left=clamp(50+off*48,2,98)+'%';$('gd').textContent=txt;}
function events(){
  for(const e of G.events){const p=e.p,me=p&&p.human===0;
    if(e.type==='touch'){if(!ui.menu){sfx.touch(e.kind,e.speed);if(e.kind==='spike'&&e.speed>17)V.shake=Math.min(1,(e.speed-12)/13);}
      if(me)lastName=e.name||lastName;if(me&&!ui.menu){const nm=(e.name||'').toLowerCase();if(e.parts)showParts(e.parts);const a=Math.abs(e.off)<.2?'On time':e.off>0?'A little early':'A little late';grade(e.q,e.off,e.kind==='block'?e.name:e.kind==='spike'||e.kind==='serve'?`${(e.speed*3.6).toFixed(0)} km/h ${nm}, ${a.toLowerCase()}`:`${e.name}, ${a.toLowerCase()}`);if(TS.soft||TS.trick)tgl();breakdown(1-Math.abs(e.off),e.pos==null?1:1-Math.max(0,e.pos-.15),e.kind==='serve'?(e.speed-12)/11:e.pw);}}
    else if(e.type==='whiff'&&me){grade(0,e.off,e.off>0?'Swung too early':'Swung too late');$('gr').textContent='Missed';}
    else if(e.type==='sand'){spray(e.x,e.z,26,clamp(e.v*.16,.8,3));mark(e.x,e.z,.17);if(!ui.menu)sfx.sand(e.v);}
    else if(e.type==='land'&&p)spray(p.x,p.z,9,1.3);else if(e.type==='dive')setTimeout(()=>spray(p.x,p.z,18,2),260);
    else if(e.type==='net'&&!ui.menu)sfx.net();
    if(ui.menu&&!(mode&&mode.net&&e.type==='over'))continue;
    if(e.type==='retoss'&&me&&p.human>=0)say('Catch it','Toss again when you’re ready',1.1);
    if(e.type==='call'&&!G.opt.drill&&!G.solo&&p.team===myTeam()&&e.n===0){const me1=mine(),pal=G.mate(me1);if(e.out){if(cfg.assist&&me1.human>=0)call(pal,'Out, leave it!');}else if(p===me1&&p.human>=0&&pal.human<0)call(pal,'Yours!');else if(p.human<0)call(p,'Mine!');}
    if(e.type==='serve'){score();if(p.human>=0)say(mode.two?`${names[p.id]} to serve`:'Your serve',mode.two?'Set: toss. Jump: legs. Hit: arm. Or just hold Hit':'Toss, legs, arm. Or hold Hit for a quick serve',1.9);}
    if(e.type==='drill'){if(G.demo){say(e.ok?'Like that':'Even pros miss','Your turn',1);continue;}dTry++;if(e.ok&&mode.drill==='shots'){const nw=!got.has(lastName);got.add(lastName);dGot=got.size-1;e.msg=nw?lastName+'!':lastName+' again';}if(e.ok){dGot=mode.drill==='shots'?got.size:dGot+1;dHit++;sfx.good();V.cheer=.6;}say(e.msg,'',.9);drawDrill();}
    if(e.type==='point'&&!G.opt.drill){score();const us=e.team===myTeam(),W={kill:'Point!',ace:'Ace!',block:'Stuffed!',out:'Out',error:'Dropped',antenna:'Fault','in':'Point'}[e.why]||'Point',tn=G.solo&&mode.vs?(us?'P1’s point':'P2’s point'):us?(mode.vs?'P1’s side':'Your point'):(mode.vs?'P2’s side':'Their point');
      say(W,`${tn}${e.by&&/kill|ace|block/.test(e.why)?`, ${names[e.by.id]}`:e.why==='antenna'?', crossed outside or under the net':''}${e.rally>9?`. ${e.rally}-touch rally`:''}`,1.8);sfx.whistle();sfx.cheer(us||mode.vs?1:.45);V.cheer=us||mode.vs?1:.5;}
    if(e.type==='over'){sfx.whistle(3);over(e.team);}
  }
  G.events.length=0;
}
function over(t){
  if(mode.net){netOver(t);return;}
  const win=t===0;V.cheer=1;let x='';if(mode.tour!=null&&win&&cfg.tour<=mode.tour){cfg.tour=mode.tour+1;save();x=cfg.tour>=TOUR.length?'You won the tour!':`${TOUR[cfg.tour].n} is unlocked.`;}
  ui.menu=true;$('hud').hidden=true;$('menu').hidden=false;const nx=mode.tour!=null&&win&&mode.tour+1<TOUR.length;
  $('box').innerHTML=`<div class="pan sheet"><h2>${mode.vs?(win?'P1 wins':'P2 wins'):win?'You win!':'They take it'}</h2><p>${G.score[0]} to ${G.score[1]}. ${x}</p><table class="stats"><tr><th>Player</th><th>Kills</th><th>Aces</th><th>Blocks</th><th>Digs</th><th>Errors</th></tr>${G.P.filter(p=>!p.gone).map(p=>`<tr><td>${esc(names[p.id])}</td>${['kill','ace','block','dig','err'].map(k=>`<td>${p.st[k]}</td>`).join('')}</tr>`).join('')}</table><div class="foot"><button data-a="home">Menu</button><button class="go" data-a="${nx?'next':'again'}">${nx?'Next stop':'Play again'}</button></div></div>`;hotkeys();
}
function pause(){if(ui.menu)return;if(mode&&mode.net){netPause();return;}paused=true;ui.menu=true;clearIn();$('menu').hidden=false;$('hud').hidden=true;$('box').innerHTML=`<div class="pan sheet"><h2>Paused</h2><p>${mode.drill?'Drill: '+DR.find(d=>d.k===mode.drill).h:`${G.score[0]} to ${G.score[1]}, first to ${G.opt.to}, win by 2`}</p><div class="big"><button class="go" data-a="resume"><b>Resume</b></button><button data-a="restart"><b>Restart</b></button><button data-a="settings"><b>Settings</b></button><button data-a="keys"><b>How to play</b></button><button data-a="home"><b>Quit to menu</b></button></div></div>`;hotkeys();}
function resume(){paused=false;ui.menu=false;G.opt.assist=cfg.assist;$('menu').hidden=true;$('hud').hidden=false;ui.snap=true;cv.focus();}
function demo(){V.f=1;ui.me=0;V.fp=undefined;G=new Game({to:21,levels:[2,2],wind:1});mode=null;paused=false;ui.menu=true;setSky(cfg.sky);}
const VIEWS=[['behind','Behind'],['high','High'],['first','First person']];
function seg(k,o){return`<div class="seg">${o.map(([v,t])=>`<button id="o-${k}-${v}" data-o="${k}" data-v="${v}" aria-pressed="${String(cfg[k])===String(v)}">${t}</button>`).join('')}</div>`;}
let page='home';
function show(p){page=p;ui.menu=true;$('menu').hidden=false;$('hud').hidden=true;const B=$('box');
  const back=`<button data-a="${paused?'paused':'home'}">Back</button>`;
  const cond=`<div class="row"><div>Wind</div>${seg('wind',[[0,'Calm'],[1.2,'Breeze'],[4,'Strong']])}</div><div class="row"><div>Time of day</div>${seg('sky',[['morning','Morning'],['noon','Noon'],['sunset','Sunset'],['night','Night']])}</div>`,
   lv=`<div class="row"><div>Opponents</div>${seg('lvl',LEVELS.map((l,i)=>[i,l.name]))}</div><div class="row"><div>Play to</div>${seg('to',[[7,'7'],[11,'11'],[15,'15'],[21,'21']])}</div>`;
  if(p==='home')B.innerHTML=`<h1>sideout</h1><p class="sub">Beach volleyball, 1v1 or 2v2</p><div class="big"><button class="go" data-a="play"><b>2v2 match</b><span>You and Kai against the beach</span></button><button data-a="solo"><b>1v1 match</b><span>No partner, smaller court, every ball is yours</span></button><button data-a="net"><b>Play online</b><span>1v1 or 2v2 with friends or anyone waiting</span></button><button data-a="tour"><b>Tour</b><span>${cfg.tour>=TOUR.length?'Champion. Replay any stop':`Five stops, next up ${TOUR[cfg.tour].n}`}</span></button><button data-a="learn"><b>Learn</b><span>Pass, set, spike, serve and block drills</span></button><button data-a="two"><b>Two players</b><span>1v1, 2v2 or co-op on one keyboard</span></button><div class="two"><button data-a="keys"><b>How to play</b></button><button data-a="settings"><b>Settings</b></button></div></div>`;
  if(p==='play'||p==='solo')B.innerHTML=`<div class="pan sheet"><h2>${p==='solo'?'1v1 match':'2v2 match'}</h2><p>${p==='solo'?'You can touch the ball up to three times in a row: pass it up to yourself, set yourself, then spike. Get back to the middle after every attack.':'New here? Do the Learn drills first, then start with Rookie.'}</p><div class="row"><div>View</div>${seg('cam',VIEWS)}</div>${lv}${cond}<div class="foot">${back}<button class="go" data-a="${p==='solo'?'start1':'start'}">Start match</button></div></div>`;
  if(p==='two')B.innerHTML=`<div class="pan sheet"><h2>Two players</h2><p>Your movement keys steer your aim while you’re in the air or serving.</p>${lv}${cond}<div class="foot"><button class="go" data-a="vs1">1v1 versus</button><button class="go" data-a="vs">2v2 versus</button><button class="go" data-a="coop">2v2 co-op</button></div><div class="foot">${back}</div></div>`;
  if(p==='tour')B.innerHTML=`<div class="pan sheet"><h2>Tour</h2><p>Beat each pair to 11 to unlock the next beach.</p><div class="big">${TOUR.map((t,i)=>`<button class="stop${i===cfg.tour?' go':''}" data-a="stop" data-i="${i}" ${i>cfg.tour?'disabled':''}><b>${t.n}</b><i>${i<cfg.tour?'Won':i>cfg.tour?'Locked':'Play'}</i><span>${t.o.join(' & ')}. ${t.d}</span></button>`).join('')}</div><div class="foot">${back}</div></div>`;
  if(p==='learn')B.innerHTML=`<div class="pan sheet"><h2>Learn</h2><p>Hold to load, release at contact. Every shot works that way.</p><div class="big">${DR.map(d=>`<button data-a="drill" data-i="${d.k}"><b>${d.h}</b><span>${d.g}</span></button>`).join('')}</div><div class="foot">${back}</div></div>`;
  if(p==='settings')B.innerHTML=`<div class="pan sheet"><h2>Settings</h2><div class="row"><div>Game speed</div>${seg('speed',[[.7,'Relaxed'],[.85,'Normal'],[1,'Real time']])}</div><div class="row"><div>Assist</div>${seg('assist',[['true','On'],['false','Off']])}</div><p>Assist runs you to the ball when you let go of the move keys, and shows landing spots and timing rings.</p><div class="row"><div>Your keys</div><div class="bind">${[['hit','Hit'],['set','Set'],['jump','Jump'],['dive','Dive'],['soft','Soft shot'],['trick','Trick shot']].map(([k,t])=>`<button id="b-${k}" data-b="${k}"><small>${t}</small>${esc(kn(cfg.bind[k]))}</button>`).join('')}</div></div><p id="bn">Pick one, then press the new key. The mouse buttons always work too.</p><div class="row"><div>Camera</div>${seg('cam',VIEWS)}</div><div class="foot">${back}</div></div>`;
  if(p==='keys')B.innerHTML=`<div class="pan sheet"><h2>How to play</h2><p>You get three touches: pass, set, spike. In 2v2 no player touches it twice in a row, except after a block. In 1v1 all three are yours. A block uses up one touch.</p><table class="shots"><tr><th></th><th>Normal</th><th>Hold <kbd>${esc(kn(cfg.bind.soft))}</kbd></th><th>Hold <kbd>${esc(kn(cfg.bind.trick))}</kbd></th></tr>${[['Hit, on the sand','bump'],['Set, on the sand','set'],['Hit, in the air','spike'],['Set, in the air','tip']].map(([t,k])=>`<tr><td>${t}</td>${SHOTS[k].map(x=>`<td><b>${x}</b></td>`).join('')}</tr>`).join('')}</table><p><b>Block:</b> jump at the net without hitting. Steer to reach sideways, or hold Set for a soft block. <b>Serve:</b> hold Set to raise the toss, hold Jump to load your legs, hold Hit to draw your arm, releasing each in turn. Press Dive first to switch between topspin, float and cut. Holding Hit alone is a quick serve.</p><div class="keys"><div><kbd>WASD</kbd></div><div>Move. Let go and Assist runs you to the ball</div><div><kbd>Mouse</kbd> or <kbd>IJKL</kbd></div><div>Aim your serve, spike or tip</div><div><kbd>Click</kbd> or <kbd>${esc(kn(cfg.bind.hit))}</kbd></div><div>Hold, then release: pass on the ground, spike in the air</div><div><kbd>Right-click</kbd> or <kbd>${esc(kn(cfg.bind.set))}</kbd></div><div>Hold, then release: set on the ground, soft tip in the air</div><div><kbd>${esc(kn(cfg.bind.jump))}</kbd></div><div>Jump. At the net without a swing, it’s a block</div><div><kbd>${esc(kn(cfg.bind.dive))}</kbd></div><div>Dive for a ball you can’t reach</div><div><kbd>1</kbd> to <kbd>9</kbd>, <kbd>Enter</kbd>, <kbd>Esc</kbd></div><div>Pick, confirm and go back in menus</div><div><kbd>C</kbd> <kbd>M</kbd> <kbd>Esc</kbd></div><div>Change view, sound, pause</div></div><p style="margin-top:14px">Follow the yellow ring on the sand: act when the white ring closes onto it and turns green. In first person you look straight ahead. The ring closes around the ball instead, and when the ball is out of view it sits at the screen edge with an arrow pointing to it. Aim on the small court map.</p><div class="foot">${back}</div></div>`;
  if(p==='net')netPage();
  $('menu').scrollTop=0;hotkeys();
}
// every menu works from the keyboard: numbers pick, Enter confirms, Esc goes back
function hotkeys(){[...document.querySelectorAll('#box .big button')].forEach((b,i)=>{const k=document.createElement('kbd');k.textContent=i+1;k.setAttribute('aria-hidden','true');b.querySelector('b').append(k);});}
let wait=null;const RES=/^(Key[WASDIJKLCMHP]|Escape|Arrow.*|Meta.*|Control.*|Alt.*|F\d+)$/;
function menuKey(e){
  if(e.target&&e.target.tagName==='INPUT'){if(e.code==='Enter'){const b=document.querySelector('#box [data-a=njoin]');if(b&&e.target.id==='nc')b.click();}else if(e.code==='Escape')e.target.blur();return;}
  if(wait){e.preventDefault();const k=wait,t=$('bn');wait=null;if(e.code!=='Escape'){if(RES.test(e.code)||Object.entries(cfg.bind).some(([a,c])=>a!==k&&c===e.code)){show('settings');$('bn').textContent=`${kn(e.code)} is already used. Pick another key.`;return;}cfg.bind={...cfg.bind,[k]:e.code};save();}show('settings');if(mode&&G)controls();return;}
  if(e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;
  if(e.code==='Escape'){const b=document.querySelector('#box [data-a=resume],#box [data-a=nresume],#box .foot [data-a=home],#box .foot [data-a=paused]');if(b)b.click();return;}
  const n=/^(?:Digit|Numpad)([1-9])$/.exec(e.code);if(n){const b=document.querySelectorAll('#box .big button')[n[1]-1];if(b&&!b.disabled)b.click();return;}
  if(e.code==='Enter'&&(!document.activeElement||document.activeElement.tagName!=='BUTTON'||document.activeElement.dataset.o&&document.activeElement.getAttribute('aria-pressed')==='true')){const b=document.querySelector('#box .go');if(b){e.preventDefault();b.click();}}
}
$('menu').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;audio();sfx.ui();const d=b.dataset;
  if(d.b){wait=d.b;$('bn').textContent='Press a key, or Esc to cancel';b.lastChild.textContent='…';b.blur();return;}wait=null;
  if(d.o){cfg[d.o]=d.v==='true'?true:d.v==='false'?false:isNaN(+d.v)?d.v:+d.v;save();ui.cam=cfg.cam;if(d.o==='sky'&&!paused)setSky(cfg.sky);b.parentNode.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));return;}
  const base={lvl:cfg.lvl,to:cfg.to,wind:cfg.wind,sky:cfg.sky},stop=i=>{const t=TOUR[i];begin({lvl:t.l,to:11,wind:t.w,sky:t.s,tour:i,names:['You','Kai',...t.o]});};
  if(netClick(d,b))return;
  switch(d.a){case'start':begin(base);break;case'start1':begin({...base,solo:1});break;case'vs1':begin({...base,two:1,vs:1,solo:1,humans:[0,2],names:['P1','','P2','']});break;case'coop':begin({...base,two:1,humans:[0,1]});break;case'vs':begin({...base,two:1,vs:1,humans:[0,2],names:['P1','Kai','P2','Tao']});break;
    case'stop':stop(+d.i);break;case'next':stop(mode.tour+1);break;case'again':case'restart':begin({...mode,score:null});break;case'drill':begin({lvl:0,wind:0,sky:cfg.sky,drill:d.i});break;
    case'resume':resume();break;case'paused':ui.menu=false;pause();break;case'home':if(mode&&mode.net||LINK.peer)netLeave();if(mode)demo();show('home');break;default:show(d.a);}
});
function setSound(v){A.on=v;$('bs').textContent=v?'Sound on':'Sound off';if(v)audio();if(A.m)A.m.gain.value=v?.5:0;}
$('bp').onclick=pause;$('bs').onclick=()=>setSound(!A.on);

// ---------- frame ----------
const pv=new THREE.Vector3();
function place(el,x,y,z,dy=0){pv.set(x*V.f,y,z*V.f).project(V.cam);el.style.visibility=pv.z>1?'hidden':'';const w=el.offsetWidth;el.style.transform=`translate(${clamp((pv.x+1)/2*innerWidth-w/2,6,innerWidth-w-6)}px,${(1-pv.y)/2*innerHeight+dy}px)`;}
// first person: a ring that closes on the ball, and a court map for aiming
const bl=new THREE.Vector3();
function ballRing(left,txt){ // left=null: no timing, just point at a ball that is out of view
  const b=G.ball,el=$('br'),c=$('cue');bl.set(b.x*V.f,b.y,b.z*V.f);const d=bl.distanceTo(V.cam.position);pv.copy(bl).applyMatrix4(V.cam.matrixWorldInverse);const cx=pv.x,cy=pv.y,front=pv.z<-.05;pv.copy(bl).project(V.cam);
  const top=104,m=46,W=innerWidth,H=innerHeight;let x=(pv.x+1)/2*W,y=(1-pv.y)/2*H,off=!front||x<m||x>W-m||y<top-30||y>H-m;
  if(off){const a=Math.atan2(cy,cx),ux=Math.cos(a),uy=-Math.sin(a),my=uy<0?H/2-top:H/2-m-60,k=Math.min(Math.abs((W/2-m)/(ux||1e-6)),Math.abs(my/(uy||1e-6)));x=W/2+ux*k;y=H/2+uy*k;$('ba').style.transform=`rotate(${Math.atan2(uy,ux)+Math.PI/2}rad)`;}
  if(left==null&&!off){el.hidden=true;return;}
  const r=off?19:Math.max(15,.125/d*H/2/Math.tan(V.cam.fov*Math.PI/360)*1.12),q=left==null?r:Math.min(r*(1+clamp(left,0,1.4)*(off?1.2:2.2))+clamp(left,0,1.4)*34,H*.42),hot=left!=null&&Math.abs(left)<.11;
  el.hidden=false;$('ba').style.display=off?'':'none';el.style.width=el.style.height=q*2+'px';el.style.transform=`translate(${x-q}px,${y-q}px)`;el.style.borderColor=hot?'#39d98a':'#fff';el.style.opacity=left==null?.8:clamp(1.3-left,.35,1);
  if(left!=null){c.style.visibility='';c.style.transform=`translate(${clamp(x-c.offsetWidth/2,6,W-c.offsetWidth-6)}px,${y+q+8}px)`;}
}
function drawMap(){
  const c=$('map'),x=c.getContext('2d'),W=c.width,H=c.height,k=(H-28)/(HL*2+2.4),X=a=>W/2+V.f*a*k,Y=z=>H/2+V.f*z*k,dot=(a,z,r,f,s)=>{x.beginPath();x.arc(X(a),Y(z),r,0,TAU);if(f){x.fillStyle=f;x.fill();}if(s){x.strokeStyle=s;x.lineWidth=4;x.stroke();}};
  x.clearRect(0,0,W,H);x.fillStyle='#e9cf97';x.fillRect(W/2-HW*k,H/2-HL*k,HW*2*k,HL*2*k);x.strokeStyle='#1557c0';x.lineWidth=4;x.strokeRect(W/2-HW*k,H/2-HL*k,HW*2*k,HL*2*k);x.strokeStyle='#072c3b';x.lineWidth=6;x.beginPath();x.moveTo(W/2-HW*k-8,H/2);x.lineTo(W/2+HW*k+8,H/2);x.stroke();
  if(cfg.assist&&G.state==='rally'&&G.land)dot(G.land.x,G.land.z,11,null,'#fff');if(ui.cue&&G.plan)dot(G.plan.sx,G.plan.sz,15,null,'#c98a00');
  for(const p of G.P)if(!p.gone)dot(p.x,p.z,10,p.human===0?'#1f63e0':p.team?'#e8482a':'#35a9e6',p.human===0?'#fff':null);
  const a=mine().aim;if(!['pass','set','block'].includes(G.opt.drill)){dot(a.x,a.z,13,null,'#d0200a');dot(a.x,a.z,4,'#d0200a');}
  const b=G.ball;dot(b.x,b.z,5+clamp(b.y,0,6)*1.3,'#ffd23f','#072c3b');
}
function tick(dt){
  if(!paused){const sp=mode&&mode.net?NSPD:cfg.speed;if(mode&&!ui.menu)readInput(dt*sp);if(mode&&mode.net)netTick();else{acc+=Math.min(dt,.05)*sp;let n=0;while(acc>=DT&&n++<12){G.step();acc-=DT;}if(n>=12)acc=0;}events();if(!mode&&G.state==='over')demo();}
  drawWorld(G,paused?0:dt*(mode&&mode.net?NSPD:cfg.speed),ui);
  if(svT>0)svT-=dt;
  if(msgT>0&&(msgT-=dt)<=0)$('msg').style.opacity=0;
  if(G.demo&&mode&&mode.drill){G.P[0].willBlock=true;if(G.judged)demoSeen=true;else if(demoSeen){demoSeen=false;endDemo();}}
  if(!ui.menu){liveControls();document.body.classList.toggle('fp',!!V.fp);
    const c=$('cue');if(ui.cue){const l=ui.cue.left;c.textContent=l<.11&&l>-.2?ui.cue.txt+' now!':ui.cue.txt;c.style.color=Math.abs(l)<.11?'#7dffbd':'#ffd23f';if(V.fp)ballRing(l);else{place(c,G.plan.sx,0,G.plan.sz,14);$('br').hidden=true;}c.hidden=false;}else{c.hidden=true;if(V.fp&&G.state==='rally')ballRing(null);else if(V.fp&&G.state==='toss'&&G.server===mine()){const b=G.ball;ballRing((b.vy+Math.sqrt(Math.max(0,b.vy*b.vy+2*GRAV*(b.y-G.server.y-REACH))))/GRAV);}else $('br').hidden=true;}
    $('map').hidden=!V.fp;if(V.fp)drawMap();
    const me=G.P.find(p=>p.human===0),pw=$('pw');if(me&&(me.hold==='hit'||me.hold==='set')){pw.hidden=false;pw.firstElementChild.style.width=clamp(me.holdT/.55,0,1)*100+'%';if(V.fp)pw.style.transform=`translate(${innerWidth/2-37}px,${innerHeight*.72}px)`,pw.style.visibility='';else place(pw,me.x,me.y+2.55,me.z,-10);}else pw.hidden=true;
    for(const k of calls){k.t-=dt;if(k.t<=0)k.el.remove();else place(k.el,k.p.x,k.p.y+2.15,k.p.z,-30);}calls=calls.filter(k=>k.t>0);
  }
}
let fr=0,ft=0,demoSeen=false;
function loop(t){requestAnimationFrame(loop);const dt=Math.min(.1,(t-lastT)/1000||.016);lastT=t;if(!run)return;tick(dt);
  if(!V.low){ft+=dt;if(++fr===90){if(ft/90>.03){V.low=true;V.sun.shadow.mapSize.set(1024,1024);if(V.sun.shadow.map){V.sun.shadow.map.dispose();V.sun.shadow.map=null;}resize();}fr=0;ft=0;}}}
addEventListener('resize',()=>resize());
function boot(d){
  try{buildWorld(cv);}catch(e){$('load').textContent='This game needs WebGL, which this browser has turned off.';return;}
  resize();demo();show('home');
  if(document.fonts&&document.fonts.ready)document.fonts.load('62px "Paytone One"').then(()=>{V.boards.forEach((m,i)=>{const b=[['sideout','#ff6b4a','#fff'],['beach club','#0c4a5e','#ffd23f'],['sideout','#ffd23f','#0c4a5e'],['beach club','#1a9db3','#fff']][i];const c=m.map.image.getContext('2d');c.fillStyle=b[1];c.fillRect(0,0,512,96);c.fillStyle=b[2];c.font='62px "Paytone One",sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(b[0],256,51);m.map.needsUpdate=true;});}).catch(()=>{});
  run=true;if(d&&d.mode&&!d.mode.net){begin(d.mode);pause();}requestAnimationFrame(loop);netBoot();
}
window.sideout={get LINK(){return LINK},get G(){return G},V,ui,cfg,begin,show,tick,stop(){run=false},K,readInput};
const hot=window.claude&&window.claude.hot;
if(hot&&hot.snapshot)hot.snapshot(()=>mode&&!mode.net&&G.state!=='over'?{mode:{...mode,score:G.score.slice()}}:{});
if(!window.THREE)$('load').textContent='The 3D library didn’t load. Check your connection and reload.';
else if(hot&&hot.ready)hot.ready(boot);else boot(hot&&hot.data||{});

