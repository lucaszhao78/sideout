// ===== Online play =====
// Browsers connect straight to each other (WebRTC, through PeerJS's free matchmaking service). The person who opens
// the room keeps score and runs any AI players. Every player decides their own contacts, so timing feels local.
const NSPD=.85,WEB_URL='https://lucaszhao78.github.io/sideout/',PFX='sideout-v1-';
const LINK={peer:null,host:false,conns:[],slots:[],size:1,state:'off',off:0,c0:0,rtt:0,msg:'',code:'',quick:false,up:null,best:[],sent:0,pinged:0,tok:0};
const nclock=()=>performance.now()/1000*NSPD+LINK.off;
const clean=n=>String(n||'').replace(/[^\p{L}\p{N} _.-]/gu,'').trim().slice(0,12)||'Player';
const CODE='ABCDEFGHJKMNPQRSTUVWXYZ',newCode=()=>Array.from({length:5},()=>CODE[Math.random()*CODE.length|0]).join('');
const order=()=>LINK.size===1?[0,2]:[0,2,1,3],AIN=['Kai','Kai','Remy','Tao'];
const peerOpt=()=>Object.assign({debug:0},window.sideoutPeer||{});
const send=(c,m)=>{try{if(c&&c.open)c.send(m);}catch(e){}};
const cast=(m,not)=>{for(const c of LINK.conns)if(c!==not&&c.ok)send(c,m);};
const fin=(a,n,lim=80)=>Array.isArray(a)&&a.length===n&&a.every(v=>typeof v==='number'&&isFinite(v)&&Math.abs(v)<lim);

function netLeave(){LINK.tok++;const p=LINK.peer;LINK.peer=null;LINK.state='off';LINK.host=false;LINK.conns=[];LINK.slots=[];LINK.up=null;LINK.msg='';LINK.quick=false;LINK.best=[];LINK.rtt=0;LINK.off=0;$('pg').textContent='';if(p)try{p.destroy();}catch(e){}if(/^#[A-Z]{5}$/.test(location.hash))try{history.replaceState(null,'',location.pathname+location.search);}catch(e){}}
function fail(t){const was=mode&&mode.net;netLeave();LINK.msg=t;if(was)demo();show('net');}
const lobbyView=()=>{if(ui.menu&&page==='net')show('net');};

// ---------- opening and joining rooms ----------
function netHost(size,id,onTaken){
  LINK.size=size;LINK.host=true;LINK.state='opening';LINK.msg='Opening a room…';const tok=++LINK.tok;
  const code=id?'':newCode(),P=LINK.peer=new Peer(PFX+(id||code),peerOpt());show('net');
  P.on('open',()=>{if(tok!==LINK.tok)return;LINK.code=code;LINK.state='lobby';LINK.msg='';LINK.slots=[{id:0,name:clean(cfg.nm),me:true}];lobbyView();});
  P.on('error',e=>{if(tok!==LINK.tok)return;if(e.type==='unavailable-id'){P.destroy();if(onTaken)onTaken();else netHost(size);}else if(LINK.state==='opening')fail('Couldn’t reach the matchmaking service. Check your connection and try again.');});
  P.on('connection',c=>{if(tok!==LINK.tok)return c.close();hostConn(c);});
}
function hostConn(c){
  c.seen=performance.now();LINK.conns.push(c);
  c.on('data',m=>{try{c.seen=performance.now();hostMsg(c,m);}catch(e){}});
  c.on('close',()=>dropped(c));c.on('error',()=>dropped(c));
}
function dropped(c){
  if(!LINK.conns.includes(c))return;LINK.conns=LINK.conns.filter(x=>x!==c);try{c.close();}catch(e){}const s=c.slot;if(!s)return;
  LINK.slots=LINK.slots.filter(x=>x!==s);
  if(LINK.state==='play'&&mode&&mode.net){cast({k:'lv',id:s.id});playerLeft(s.id,true);}else{sendLobby();lobbyView();}
}
function playerLeft(id,host){
  const p=G.P[id];names[id]=names[id]+' (AI)';hudStatic();say(names[id].replace(' (AI)',' left'),'AI takes over',2);
  if(host){p.remote=false;p.hum=false;p.human=-1;p.lv=LEVELS[1];p.hold=null;p.swing=null;p.react=G.t+.2;if(p===G.server&&G.state==='toss'){G.state='serve';G.stateT=0;}G.serveWait=1.2;}
}
function sendLobby(){for(const c of LINK.conns)if(c.ok)send(c,{k:'lob',s:LINK.slots.map(x=>[x.id,x.name]),you:c.slot.id,size:LINK.size,code:LINK.code,q:LINK.quick,to:cfg.to});}
function freeSlot(team){return order().find(i=>!LINK.slots.some(s=>s.id===i)&&(team==null||(i>1?1:0)===team));}
function switchTeam(s){const f=freeSlot(s.id>1?0:1);if(f!=null){s.id=f;sendLobby();lobbyView();}}
function hostMsg(c,m){
  if(!m||typeof m!=='object')return;
  if(m.k==='hi'){const f=freeSlot();if(c.ok)return;if(LINK.state!=='lobby'||f==null){send(c,{k:'full'});setTimeout(()=>dropped(c),800);return;}
    c.ok=true;c.rtt=0;c.slot={id:f,name:clean(m.n),conn:c};LINK.slots.push(c.slot);sfx.good();sendLobby();lobbyView();if(LINK.quick&&LINK.slots.length===LINK.size*2)setTimeout(()=>{if(LINK.state==='lobby'&&LINK.slots.length===LINK.size*2)netStart();},1200);return;}
  if(!c.ok)return;
  if(m.k==='pi'){c.rtt=clamp(+m.r||0,0,2000);send(c,{k:'po',c:m.c,h:nclock()});return;}
  if(m.k==='sw'&&LINK.state==='lobby'){switchTeam(c.slot);return;}
  if(LINK.state!=='play'||!mode||!mode.net)return;const id=c.slot.id,p=G.P[id];
  if(m.k==='p'&&gotPlayer(id,m.t,m.a))cast({k:'p',t:m.t,l:[[id,m.a]]},c);
  if(m.k==='b'&&goodBall(m)&&m.by===id&&m.q===G.seq+1){
    const tossing=m.s==='toss'&&p===G.server&&G.state==='serve',serve=m.s==='rally'&&m.e.kind==='serve'&&p===G.server&&(G.state==='toss'||G.state==='serve'),
      hit=m.s==='rally'&&m.e.kind!=='serve'&&(G.state==='rally'||G.state==='wait'&&G.pend&&m.t<=G.pend.t+.05);
    if(tossing||serve||hit){G.applyBall(m);cast(m,c);}
  }
}
const KINDS=['toss','serve','bump','set','spike','tip','block'];
function goodBall(m){return fin(m.b,13)&&typeof m.t==='number'&&isFinite(m.t)&&Number.isInteger(m.q)&&Number.isInteger(m.by)&&m.by>=0&&m.by<4&&(m.s==='toss'||m.s==='rally')&&m.e&&KINDS.includes(m.e.kind)&&Number.isInteger(m.l)&&m.l>=-1&&m.l<4&&Number.isInteger(m.w)&&m.w>=-1&&m.w<4&&(!m.a||Number.isInteger(m.a[0])&&m.a[0]>=0&&m.a[0]<4);}
const ANIMS=['ready','toss','spikeHit','bumpHit','setHit','dive','getup','jump','block','cheer','sad'];
function gotPlayer(id,t,a){const p=G.P[id];if(!p||!p.remote||typeof t!=='number'||!Array.isArray(a)||a.length!==12||!fin([a[0],a[1],a[2],a[3],a[4],a[5],a[9],a[10],a[11]],9)||!ANIMS.includes(a[6]))return false;if(t<=(p.lt||-9))return false;p.lt=t;G.applyPlayer(p,a,G.t-t);return true;}

function netJoin(code,quickId,next){
  LINK.host=false;LINK.state='joining';LINK.msg=quickId?'Looking for players…':'Joining '+code+'…';const tok=++LINK.tok;let done=false;
  const P=LINK.peer=new Peer(peerOpt()),bad=t=>{if(tok!==LINK.tok||done)return;done=true;if(next){try{P.destroy();}catch(e){}next();}else fail(t);};show('net');
  const tm=setTimeout(()=>bad('That room didn’t answer. Ask your friend for a fresh code, or try another network.'),next?7000:14000);
  P.on('error',e=>bad(e.type==='peer-unavailable'?'No room with that code. Check the letters and try again.':'Couldn’t connect. Check your connection and try again.'));
  P.on('open',()=>{if(tok!==LINK.tok)return;const c=LINK.up=P.connect(PFX+(quickId||code),{reliable:true,serialization:'json'});c.seen=performance.now();
    c.on('open',()=>send(c,{k:'hi',n:clean(cfg.nm)}));
    c.on('data',m=>{if(tok!==LINK.tok)return;c.seen=performance.now();if(m&&m.k==='full'){clearTimeout(tm);bad('That room is full or already playing.');return;}if(m&&m.k==='lob'){done=true;clearTimeout(tm);}try{clientMsg(m);}catch(e){}});
    c.on('close',()=>{if(tok===LINK.tok&&done)fail('The host left, so the room closed.');});});
}
// Quick match: a few well-known room names. Claim the first free one, or join whoever already holds it.
function netQuick(size,i=0){
  if(i>7){fail('Every quick match room is busy. Open a room and share the code instead.');return;}
  const id=`quick${size}-${i}`;LINK.size=size;
  netHost(size,id,()=>netJoin('',id,()=>netQuick(size,i+1)));LINK.quick=true;LINK.msg='Looking for players…';lobbyView();
}
function clientMsg(m){
  if(!m||typeof m!=='object')return;
  if(m.k==='lob'){LINK.state='lobby';LINK.size=m.size===2?2:1;LINK.code=String(m.code||'').replace(/[^A-Z]/g,'').slice(0,5);LINK.quick=!!m.q;LINK.to=+m.to||11;LINK.you=m.you;LINK.slots=(Array.isArray(m.s)?m.s:[]).slice(0,4).map(([id,n])=>({id,name:clean(n),me:id===m.you}));LINK.msg='';if(mode&&mode.net)demo();show('net');return;}
  if(m.k==='po'){const now=performance.now(),r=now-m.c;if(r>=0&&r<5000){LINK.best.push([r,m.h+r/2000*NSPD-now/1000*NSPD]);if(LINK.best.length>8)LINK.best.shift();const b=LINK.best.reduce((a,x)=>x[0]<a[0]?x:a);LINK.off=b[1];LINK.rtt=r;}return;}
  if(m.k==='st'){if(Number.isInteger(m.me)&&m.me>=0&&m.me<4)netBegin(m);return;}
  if(LINK.state!=='play'||!mode||!mode.net)return;
  if(m.k==='p'){for(const[id,a]of m.l)gotPlayer(id,m.t,a);}
  else if(m.k==='b'&&goodBall(m)&&G.P[m.by].remote)G.applyBall(m);
  else if(m.k==='sv'){G.seq=m.q;G.score=m.score;G.serving=m.sv;G.serveIdx=m.si;G.pend=null;for(const p of G.P)p.ex=p.ez=0;G.startServe();G.stateT=Math.max(0,G.t-m.t);}
  else if(m.k==='pt')G.applyPoint(m);
  else if(m.k==='ov'){G.state='over';G.ev('over',{team:m.team});}
  else if(m.k==='lv')playerLeft(m.id,false);
}

// ---------- the match ----------
function netStart(){
  if(!LINK.host||LINK.state!=='lobby')return;const solo=LINK.size===1,nm=[0,1,2,3].map(i=>{const s=LINK.slots.find(x=>x.id===i);return s?s.name:solo?'':AIN[i]+' (AI)';});
  const a=rnd(6.28),w=cfg.wind*rnd(.5,1),m={k:'st',solo,to:cfg.to,sky:cfg.sky,windv:{x:Math.cos(a)*w,z:Math.sin(a)*w},names:nm,hum:LINK.slots.map(s=>s.id),first:Math.random()<.5?0:1,c0:nclock()};
  if(solo&&!LINK.slots.some(s=>s.id===2))return;
  for(const c of LINK.conns)if(c.ok)send(c,Object.assign({me:c.slot.id},m));
  netBegin(Object.assign({me:LINK.slots.find(s=>s.me).id},m));if(LINK.quick)try{LINK.peer.disconnect();}catch(e){}
}
function netBegin(m){
  LINK.c0=m.c0;LINK.state='play';LINK.sent=0;const ids=m.solo?[0,2]:[0,1,2,3],hum=m.hum;
  const net={host:LINK.host,slots:ids.map(id=>({id,hum:hum.includes(id),local:id===m.me||LINK.host&&!hum.includes(id)})),
    ball(x){LINK.host?cast(x):send(LINK.up,x);},
    serve(g){g.seq++;cast({k:'sv',q:g.seq,t:g.t,score:g.score,sv:g.serving,si:g.serveIdx});},
    point(g,d){cast({k:'pt',q:g.seq,t:g.t,team:d.team,why:d.why,by:d.by,r:d.r,score:g.score,sv:g.serving,si:g.serveIdx,won:g.won,st:g.P.map(p=>p.st)});},
    over(g){cast({k:'ov',team:g.won});},
    grace(){return clamp(Math.max(0,...LINK.conns.map(c=>c.rtt||0))/1000*NSPD+.12,.2,.6);}};
  begin({net,solo:!!m.solo,to:clamp(m.to|0,1,50),lvl:1,levels:[1,1],wind:0,windv:{x:clamp(+m.windv.x||0,-6,6),z:clamp(+m.windv.z||0,-6,6)},sky:SKY[m.sky]?m.sky:'noon',me:m.me,humans:[m.me],first:m.first?1:0,names:m.names.map(n=>n?String(n).replace(/[^\p{L}\p{N} _.()-]/gu,'').slice(0,18):'')});
  G.t=Math.max(0,nclock()-LINK.c0);
}
function netTick(){
  const now=performance.now(),want=nclock()-LINK.c0;let n=Math.round((want-G.t)/DT);if(n>1200){G.t=want;n=0;}while(n-->0)G.step();
  if(now-LINK.sent>32){LINK.sent=now;const l=G.P.filter(p=>!p.remote&&!p.gone).map(p=>[p.id,G.packPlayer(p)]);if(LINK.host)cast({k:'p',t:G.t,l});else if(l[0])send(LINK.up,{k:'p',t:G.t,a:l[0][1]});}
}
setInterval(()=>{ // clock sync and lost players
  if(LINK.state==='off')return;const now=performance.now();
  if(LINK.up&&LINK.up.open){send(LINK.up,{k:'pi',c:now,r:LINK.rtt});if(LINK.state==='play'&&now-LINK.up.seen>9000)fail('Lost the connection to the host.');}
  if(LINK.host)for(const c of[...LINK.conns])if(now-c.seen>9000)dropped(c);
  if(LINK.state==='play'){const r=LINK.host?Math.max(0,...LINK.conns.map(c=>c.rtt||0)):LINK.rtt;$('pg').textContent=r?Math.round(r)+' ms':'';}
},500);
try{const w=new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),30)'],{type:'text/javascript'})));w.onmessage=()=>{if((document.hidden||performance.now()-lastT>150)&&LINK.state==='play'&&mode&&mode.net&&G){netTick();events();}};}catch(e){} // keeps the match alive if the host switches tabs

// ---------- screens ----------
function netPage(){
  const B=$('box'),msg=LINK.msg?`<p role="status">${esc(LINK.msg)}</p>`:'';
  if(!window.Peer){B.innerHTML=`<div class="pan sheet"><h2>Play online</h2><p>Online matches run on the web version, because this page isn’t allowed to connect players to each other.</p><p><a href="${WEB_URL}" style="color:var(--sun);font-weight:700">Open Sideout on the web</a></p><div class="foot"><button data-a="home">Back</button></div></div>`;return;}
  if(LINK.state==='lobby'){
    const s=id=>{const x=LINK.slots.find(v=>v.id===id);return`<div class="${id>1?'b':''}">${x?esc(x.name)+(x.me?' (you)':''):LINK.size===1||LINK.quick?'Waiting…':'AI player'}<small>${id>1?'Coral':'Blue'} team</small></div>`;},enough=LINK.size===2||LINK.slots.length>1;
    const link=location.origin+location.pathname+'#'+LINK.code;
    B.innerHTML=`<div class="pan sheet"><h2>${LINK.size===1?'1v1':'2v2'} ${LINK.quick?'quick match':'room'}</h2>${LINK.quick?'<p>Waiting for players. The match starts when the room is full.</p>':`<p>Share this code or link with ${LINK.size===1?'a friend':'up to three friends. Empty spots are played by AI'}.</p><div class="code">${esc(LINK.code)}</div>${LINK.host?`<p><button id="ncopy" data-a="ncopy" data-l="${esc(link)}" style="border-radius:10px;background:rgba(255,255,255,.16);padding:0 18px">Copy invite link</button></p>`:''}`}
      <div class="slots">${(LINK.size===1?[0,2]:[0,2,1,3]).map(s).join('')}</div>${LINK.size===2?'<div class="foot" style="margin:0 0 16px"><button data-a="nswitch">Switch team</button></div>':''}
      ${LINK.host&&!LINK.quick?`<div class="row"><div>Play to</div>${seg('to',[[7,'7'],[11,'11'],[15,'15'],[21,'21']])}</div><div class="row"><div>Wind</div>${seg('wind',[[0,'Calm'],[1.2,'Breeze'],[4,'Strong']])}</div><div class="row"><div>Time of day</div>${seg('sky',[['morning','Morning'],['noon','Noon'],['sunset','Sunset'],['night','Night']])}</div>`:''}
      <div class="foot"><button data-a="home">Leave</button>${LINK.host?`<button class="go" data-a="nstart" ${enough?'':'disabled style="opacity:.5"'}>${enough?(LINK.quick&&LINK.slots.length<4?'Start with AI':'Start match'):'Waiting for a player'}</button>`:'<button disabled style="opacity:.6;flex:2">Waiting for the host to start</button>'}</div></div>`;return;}
  if(LINK.state==='opening'||LINK.state==='joining'){B.innerHTML=`<div class="pan sheet"><h2>Play online</h2>${msg}<div class="foot"><button data-a="home">Cancel</button></div></div>`;return;}
  B.innerHTML=`<div class="pan sheet"><h2>Play online</h2>${msg}<div class="row"><div><label for="nn">Your name</label></div><input id="nn" maxlength="12" autocomplete="off" placeholder="Player" value="${esc(cfg.nm||'')}"></div>
    <div class="row"><div><label for="nc">Join a friend</label></div><div class="join"><input id="nc" maxlength="5" autocomplete="off" spellcheck="false" placeholder="Room code" value="${esc(LINK.pre||'')}"><button data-a="njoin">Join</button></div></div>
    <div class="row"><div>Open a room for friends</div><div class="two big"><button data-a="nroom" data-i="1"><b>1v1</b></button><button data-a="nroom" data-i="2"><b>2v2</b></button></div></div>
    <div class="row"><div>Quick match with anyone waiting</div><div class="two big"><button data-a="nquick" data-i="1"><b>1v1</b></button><button data-a="nquick" data-i="2"><b>2v2</b></button></div></div>
    <p style="font-size:14px">Players connect directly, so people in your match could see your IP address.</p><div class="foot"><button data-a="home">Back</button></div></div>`;
}
function netClick(d,b){
  const nm=()=>{const e=$('nn');if(e){cfg.nm=clean(e.value);save();}};
  switch(d.a){
    case'nroom':nm();netHost(+d.i);return true;case'nquick':nm();netQuick(+d.i);return true;
    case'njoin':{nm();const c=$('nc').value.toUpperCase().replace(/[^A-Z]/g,'');if(c.length!==5){LINK.msg='Room codes are five letters.';show('net');return true;}LINK.pre='';netJoin(c);return true;}
    case'nstart':netStart();return true;case'nswitch':if(LINK.host)switchTeam(LINK.slots.find(s=>s.me));else send(LINK.up,{k:'sw'});return true;
    case'ncopy':navigator.clipboard.writeText(d.l).then(()=>b.textContent='Link copied',()=>b.textContent=d.l);return true;
    case'nresume':ui.menu=false;$('menu').hidden=true;$('hud').hidden=false;ui.snap=true;G.opt.assist=cfg.assist;score();cv.focus();return true;
    case'nlobby':LINK.state='lobby';demo();sendLobby();show('net');return true;}
  return false;
}
function netPause(){ui.menu=true;clearIn();$('menu').hidden=false;$('hud').hidden=true;$('box').innerHTML=`<div class="pan sheet"><h2>Match menu</h2><p>The match keeps going while this is open.</p><div class="big"><button class="go" data-a="nresume"><b>Back to the match</b></button><button data-a="home"><b>Leave match</b></button></div></div>`;hotkeys();}
function netOver(t){
  const win=t===myTeam();V.cheer=1;clearIn();ui.menu=true;page='over';$('hud').hidden=true;$('menu').hidden=false;
  $('box').innerHTML=`<div class="pan sheet"><h2>${win?'You win!':'They take it'}</h2><p>${G.score[myTeam()]} to ${G.score[1-myTeam()]}.</p><table class="stats"><tr><th>Player</th><th>Kills</th><th>Aces</th><th>Blocks</th><th>Digs</th><th>Errors</th></tr>${G.P.filter(p=>!p.gone).map(p=>`<tr><td>${esc(names[p.id])}</td>${['kill','ace','block','dig','err'].map(k=>`<td>${+p.st[k]||0}</td>`).join('')}</tr>`).join('')}</table><div class="foot"><button data-a="home">Leave</button>${LINK.host?'<button class="go" data-a="nlobby">Play again</button>':'<button disabled style="opacity:.6;flex:2">Waiting for the host</button>'}</div></div>`;
}
function netBoot(){const m=/^#([A-Z]{5})$/.exec(location.hash);if(m&&window.Peer){LINK.pre=m[1];LINK.msg='You’re invited to a match. Add your name and join.';show('net');}}
