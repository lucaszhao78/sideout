// ===== Simulation: ball physics, players, rules, AI. No rendering in here. =====
// Units: metres, seconds. x = across the court, z = along it (net at z=0), y = up.
const GRAV=9.81, R=0.105, NET=2.43, NETB=1.45, KD=0.019, KM=0.0045, DT=1/120;
let HW=4, HL=8; // half width and half length of the court; 1v1 uses a smaller one
const JUMPV=3.5, RUN=5.4, REACH=2.45;
const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t, hyp=Math.hypot;
const rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a);
const gauss=()=>Math.sqrt(-2*Math.log(1-Math.random()))*Math.cos(6.2832*Math.random());
// [normal, with Soft held, with Trick held]
const SHOTS={bump:['Pass','Pass','Over'],set:['Pass','Pass','Over'],spike:['Spike','Spike','Spike'],tip:['Over','Over','Over']},SERVES=['Topspin','Float','Cut'];
const shotName=(k,m)=>SHOTS[k][m==='soft'?1:m==='trick'?2:0];
const LEVELS=[
  {name:'Rookie', q:.60,sd:.16,speed:.80,react:.34,block:.30,smart:.25,pow:.45},
  {name:'Local',  q:.72,sd:.14,speed:.89,react:.26,block:.50,smart:.5, pow:.62},
  {name:'Pro',    q:.82,sd:.11,speed:.96,react:.20,block:.70,smart:.75,pow:.80},
  {name:'Legend', q:.88,sd:.09,speed:1.0,react:.17,block:.85,smart:.95,pow:.95}];

// One physics step. b:{x,y,z,vx,vy,vz,sx,sy,sz,kn,kp,t}. Returns what it touched.
function stepBall(b,w,dt=DT){
  const rx=b.vx-w.x, ry=b.vy, rz=b.vz-w.z, sp=hyp(rx,ry,rz);
  let ax=-KD*sp*rx+KM*(b.sy*rz-b.sz*ry), ay=-GRAV-KD*sp*ry+KM*(b.sz*rx-b.sx*rz), az=-KD*sp*rz+KM*(b.sx*ry-b.sy*rx);
  if(b.kn){b.t+=dt;ax+=b.kn*Math.sin(b.kp+b.t*5.2);ay+=b.kn*.5*Math.sin(b.kp*2+b.t*4.1);}
  b.vx+=ax*dt;b.vy+=ay*dt;b.vz+=az*dt;
  const pz=b.z;b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;
  let hit=null;
  if(pz*b.z<=0&&pz!==0||Math.abs(b.z)<R&&Math.abs(b.z)<Math.abs(pz)){
    if(Math.abs(b.x)<4.25&&b.y>NETB-R&&b.y<NET+R*.8){
      const s=Math.sign(pz)||1;
      if(b.y>NET-.03){ if(pz*b.z<=0&&!b.tape){b.tape=1;b.vz*=.6;b.vy=Math.abs(b.vy)*.3+1.1;hit='tape';} }
      else{ b.z=s*(R+.005);b.vz=s*Math.abs(b.vz)*.14;b.vx*=.45;b.vy*=.55;b.sx=b.sy=b.sz=0;hit='net'; }
    }
  }
  if(b.y<R){b.y=R;hit='ground';}
  return hit;
}
const copyBall=b=>({x:b.x,y:b.y,z:b.z,vx:b.vx,vy:b.vy,vz:b.vz,sx:b.sx,sy:b.sy,sz:b.sz,kn:0,kp:0,t:0,tape:b.tape});
function spinFor(v,top){const h=hyp(v.x,v.z)||1;return{x:top*v.z/h,y:0,z:-top*v.x/h};}
// Shooting solver: launch velocity that really arrives at tgt after T seconds, with drag, spin and wind.
function solve(p,tgt,T,top,w,side=0){
  let v={x:(tgt.x-p.x)/T,y:(tgt.y-p.y)/T+.5*GRAV*T,z:(tgt.z-p.z)/T},s;
  const n=Math.max(4,Math.round(T/DT));
  for(let k=0;k<6;k++){
    s=spinFor(v,top);s.y=side;const b={x:p.x,y:p.y+50,z:p.z,vx:v.x,vy:v.y,vz:v.z,sx:s.x,sy:s.y,sz:s.z};
    for(let i=0;i<n;i++)stepBall(b,w);
    v.x+=(tgt.x-b.x)/T;v.y+=(tgt.y+50-b.y)/T;v.z+=(tgt.z-b.z)/T;
  }
  v.s=spinFor(v,top);v.s.y=side;return v;
}
function netHeight(p,v,w){
  const b={x:p.x,y:p.y+50,z:p.z,vx:v.x,vy:v.y,vz:v.z,sx:v.s.x,sy:v.s.y,sz:v.s.z},s=Math.sign(p.z);
  for(let i=0;i<480;i++){stepBall(b,w);if(b.z*s<=0)return b.y-50;}
  return -9;
}
const lobTime=(y0,y1,apex)=>Math.sqrt(2*Math.max(.05,apex-y0)/GRAV)+Math.sqrt(2*Math.max(.05,apex-y1)/GRAV);
// Drive the ball at tgt as fast as asked, slowing down only as much as the net demands.
function drive(p,tgt,speed,top,w,clear=true,side=0){
  let T=Math.max(.16,hyp(tgt.x-p.x,tgt.z-p.z)/speed),v;
  for(let i=0;i<26;i++){v=solve(p,tgt,T,top,w,side);if(!clear||netHeight(p,v,w)>NET+R+.1)break;T*=1.07;}
  return v;
}

class Game{
  constructor(o={}){
    this.opt=Object.assign({to:11,levels:[2,1],wind:1,humans:[],assist:true,drill:null,solo:false},o);
    const solo=this.solo=!!this.opt.solo;HW=solo?3:4;HL=solo?6:8;this.hitT=0;
    this.t=0;this.score=[0,0];this.state='idle';this.stateT=0;this.events=[];this.serveIdx=[0,0];this.serving=Math.random()<.5?0:1;
    const a=rnd(6.28),ws=this.opt.wind*rnd(.5,1);this.wind={x:Math.cos(a)*ws,z:Math.sin(a)*ws};
    this.ball={x:0,y:1,z:0,vx:0,vy:0,vz:0,sx:0,sy:0,sz:0,kn:0,kp:0,t:0};
    this.P=[];
    for(let team=0;team<2;team++)for(let i=0;i<2;i++)this.P.push({id:team*2+i,team,s:team?-1:1,i,x:i?2:-2,y:0,z:(team?-1:1)*5,vx:0,vy:0,vz:0,
      yaw:team?0:Math.PI,human:-1,lv:LEVELS[this.opt.levels[team]],hold:null,holdT:0,swing:null,anim:'ready',animT:9,dive:0,rec:0,react:0,noSpike:false,
      st:{kill:0,ace:0,block:0,dig:0,err:0},aim:{x:0,z:(team?1:-1)*5}});
    if(solo)for(const p of this.P){p.gone=p.off=p.i===1;p.x=p.gone?60:0;}
    this.opt.humans.forEach((pid,k)=>{this.P[pid].human=k;this.P[pid].lv=LEVELS[2];});
    this.inp=[0,1].map(()=>({mx:0,mz:0,hit:0,set:0,jump:0,dive:0,soft:0,trick:0,_h:0,_s:0,_j:0,_d:0}));
    for(const p of this.P)p.hum=p.human>=0;
    this.net=this.opt.net||null;this.seq=0;if(this.net){for(const q of this.net.slots){const p=this.P[q.id];p.remote=!q.local;p.hum=q.hum;if(q.hum)p.lv=LEVELS[2];}if(this.opt.windv)this.wind=this.opt.windv;this.serving=this.opt.first;}
    this.touches=0;this.last=null;this.lastBlock=false;this.lastTeam=0;this.who=null;this.plan=null;this.pred=[];this.predT=0;this.atk=null;this.rally=0;this.wobble=0;
    if(this.opt.drill)this.startDrill();else if(!this.net||this.net.host)this.startServe();
  }
  ev(type,d={}){this.events.push(Object.assign({type},d));}
  mate(p){return this.P[p.id^1];}
  team(t){return this.solo?[this.P[t*2]]:[this.P[t*2],this.P[t*2+1]];}
  anim(p,a){p.anim=a;p.animT=0;}

  // ---------- serve ----------
  startServe(){
    this.state='serve';this.stateT=0;this.touches=0;this.last=null;this.lastBlock=false;this.who=null;this.plan=null;this.atk=null;this.rally=0;this.pred=[];
    const b=this.ball;b.vx=b.vy=b.vz=b.sx=b.sy=b.sz=b.kn=0;b.tape=0;
    const sv=this.server=this.team(this.serving)[this.solo?0:this.serveIdx[this.serving]];
    for(const p of this.P){if(p.gone)continue;p.y=p.vy=p.vx=p.vz=0;p.dive=p.rec=0;p.hold=null;p.swing=p.rel=p.ctc=p.want=null;p.noSpike=false;p.anim='ready';p.reach=0;p.yaw=p.team?0:Math.PI;
      if(p===sv){p.x=clamp(p.x,1-HW,HW-1);p.z=p.s*(HL+.7);p.aimS={x:rnd(.8-HW,HW-.8),z:-p.s*rnd(HL*.62,HL*.9)};}
      else if(p.team===this.serving){p.home={x:0,z:p.s*1.6};}
      else p.home=this.solo?{x:0,z:p.s*HL*.68}:{x:p.i?2:-2,z:p.s*5.3};}
    this.serveWait=rnd(1.1,1.8);this.ev('serve',{p:sv});if(this.net&&this.net.host)this.net.serve(this);
  }
  // Full serve: hold Set to charge the toss, hold Jump to load the legs, hold Hit to draw the arm. Each link is graded.
  toss(p,kind,c=null){
    this.chain=c===null?null:{toss:c,legs:0,arm:0,jumped:false,lift:0};
    const b=this.ball;this.state='toss';this.stateT=0;this.tossKind=kind;
    b.x=p.x;b.y=1.35;b.z=p.z-p.s*.3;b.vx=c>.93?rnd(-.5,.5):0;b.vy=c===null?7.5:5.8+3.1*c;b.vz=-p.s*.35;b.sx=b.sy=b.sz=0;b.kn=0;this.anim(p,'toss');this.ev('toss',{p});this.share(p,{kind:'toss'});
  }
  serveHit(p,off,aim){
    const b=this.ball,C=this.chain,hitQ=clamp(1-Math.max(0,Math.abs(off)-.12)*1.5,0,1),air=p.y>.15,fl=this.tossKind==='float',cut=this.tossKind==='cut';let q=hitQ,parts=null;
    if(C){ // grade the chain: toss in its window, legs loaded and struck near the top of the jump, arm fully drawn
      const t=clamp(1-Math.max(0,.4-C.toss,C.toss-.88)*3,0,1),a=clamp(C.arm,0,1),l=C.jumped?clamp(C.legs*.5+.5*(1-Math.max(0,Math.abs(p.vy)-.7)/2.6),0,1):null;
      parts={toss:t,legs:l,arm:a,hit:hitQ};q=clamp(hitQ*(.55+.2*a+.12*t+.13*(l===null?.8:l)),0,1);}
    const sp=C?(fl?14:cut?14.5:16)+3.5*parts.arm+(air?2.5+3.5*parts.legs:0):(fl?13:cut?13:p.human>=0?13.5:15.5)+(air?4.5:0)*(.5+.5*q)+q*(p.human>=0?1:2), n=(1-q)*2.2+.22;
    const tgt={x:aim.x+gauss()*n*.6,y:R,z:aim.z+gauss()*n-Math.sign(p.s)*(off>.3?(off-.3)*4:0)};
    const v=drive(b,tgt,sp,fl?0:cut?(C?24:14):C?(air?66:40):(air?48:26),this.wind,q>.3,cut?(aim.x>b.x?1:-1)*p.s*62:0);
    Object.assign(b,{vx:v.x,vy:v.y,vz:v.z,sx:v.s.x,sy:v.s.y,sz:v.s.z,kn:fl?1.6+q*1.6:0,kp:rnd(6.28),t:0,tape:0});
    this.srvQ=q*(air?1.3:1);this.state='rally';this.stateT=0;this.touches=1;this.last=p;this.lastTeam=p.team;this.rally=1;this.atk={p,kind:'serve'};this.anim(p,'spikeHit');
    this.chain=null;this.ev('touch',{p,kind:'serve',q,off,speed:hyp(v.x,v.y,v.z),parts,name:fl?'safe serve':'power serve'});this.afterTouch();this.share(p,this.events.findLast(e=>e.type==='touch'));
  }

  // ---------- contact ----------
  sweet(p,kind){
    const f=-p.s, air=kind==='spike'||kind==='tip';
    return kind==='bump'?{x:p.x,y:.85,z:p.z+f*.35}:kind==='set'?{x:p.x,y:2.15,z:p.z+f*.12}:{x:p.x,y:p.y+REACH,z:p.z+f*.3};
  }
  canTouch(p){return this.state==='rally'&&(this.last!==p||this.lastBlock||this.solo&&this.t-this.hitT>.3)&&(this.touches<3||Math.sign(this.ball.z)!==(this.lastTeam?-1:1)&&this.lastTeam!==p.team)&&this.ball.z*p.s>-.15;}
  // Where is the ball relative to the ideal contact? off>0: too early (ball still high), off<0: late.
  probe(p,kind){
    const b=this.ball,s=this.sweet(p,kind),rh=kind==='bump'?1.1:kind==='set'?.9:.95,rv=kind==='bump'?.75:kind==='set'?.55:.62;
    const h=hyp(b.x-s.x,b.z-s.z)/rh,off=(b.y-s.y)/rv;
    return{ok:h<1&&Math.abs(off)<1,h,off,q:clamp(1-Math.max(0,Math.abs(off)-.18)*.85-Math.max(0,h-.45)*.6,.05,1)};
  }
  // kind: bump | set | spike | tip
  doHit(p,kind,q,off=0,charge=.7,aim=p.aim,mod=null){
    const b=this.ball,s=p.s,m=this.mate(p),inc=hyp(b.vx,b.vy,b.vz),over=this.touches>=2&&this.lastTeam===p.team||kind==='spike'||kind==='tip'||mod==='trick';
    const first=!(this.lastTeam===p.team&&this.touches>0);
    if(kind==='bump')q=clamp(q-Math.max(0,inc-9.5)*.052,.05,1);
    if(first&&this.atk&&this.atk.kind==='serve')q=clamp(q-.25*(this.srvQ||0),.05,1);
    this.touches=first?1:this.touches+1;
    let v,top=0;const n=(1-q)*(p.human>=0&&this.opt.assist?.62:1);
    const N=(t,a,c)=>({x:t.x+gauss()*a,y:t.y,z:t.z+gauss()*(c??a)});
    if(kind==='spike'&&mod==='soft'){ // roll shot: heavy topspin arc over the block
      const t=N({x:aim.x,y:R,z:aim.z},.25+n*1.1);let ap=b.y+.75;for(let i=0;i<6;i++){v=solve(b,t,lobTime(b.y,R,ap),34,this.wind);if(netHeight(b,v,this.wind)>NET+.75)break;ap+=.3;}
    }else if(kind==='spike'&&mod==='trick'){ // cut shot: sharp angle with sidespin
      const d=Math.abs(aim.x)>.7?Math.sign(aim.x):(b.x>0?-1:1),t=N({x:d*(HW-.55),y:R,z:-s*2.3},.2+n*.9);v=drive(b,t,11.5,16,this.wind,true,d*s*38);
    }else if(kind==='tip'&&mod==='soft'){ // drop shot: dies just over the tape
      v=drive(b,N({x:clamp(aim.x,b.x-1.8,b.x+1.8),y:R,z:-s*1.15},.16+n*.6),4.6,0,this.wind);
    }else if(kind==='tip'&&mod==='trick'){ // poke: stiff knuckles, flat and deep
      v=drive(b,N({x:aim.x,y:R,z:-s*Math.max(HL*.72,Math.abs(aim.z))},.25+n*1.2),12.5,0,this.wind);
    }else if(kind==='spike'){
      const H=p.human>=0;top=H?45+35*charge:20+30*charge;const sp=(H?18:12.5)+(H?14:11)*charge*(.55+.45*q);
      const t=N({x:aim.x,y:R,z:aim.z-s*(off>.35?(off-.35)*3:0)},.22+n*1.5,.25+n*1.6);
      v=drive(b,t,sp,top,this.wind,!(q<.4&&off<-.3));
    }else if(kind==='tip'){
      const t=N({x:aim.x,y:R,z:clamp(Math.abs(aim.z),1.6,HL-1.5)*-s},.25+n*.9);
      v=drive(b,t,7.2,0,this.wind);
    }else if(over){
      const t=N({x:aim.x,y:R,z:aim.z},.3+n*1.6);let ap=(kind==='set'?3.2:mod==='soft'?5.6:3.7)+n;
      for(let i=0;i<8;i++){v=solve(b,t,lobTime(b.y,R,Math.max(ap,b.y+.3)),0,this.wind);if(netHeight(b,v,this.wind)>NET+.3)break;ap+=.5;}
    }else if(this.touches===1){ // pass to the setting spot
      const t=N({x:this.solo?clamp(p.x*.6,-1.6,1.6):clamp(p.x*.35+m.x*.3,-2.4,2.4),y:2.2,z:s*1.8},.18+n*2.5);t.z=s*Math.max(t.z*s,q<.3?-1.5:.5);
      v=solve(b,t,lobTime(b.y,2.2,Math.max(b.y+1,(mod==='soft'?6.6:4.7)+gauss()*.3-n*.8)),0,this.wind);
    }else{ // set for the hitter
      let hx=this.solo?clamp(p.x*.9,-2,2):clamp(m.x,-3,3);if(!this.solo&&Math.abs(hx-p.x)<.9)hx=clamp(p.x+(p.x>0?-1.3:1.3),-3,3);
      const t=N({x:hx,y:2.95,z:s*1.05},(kind==='set'?.1:.25)+n*1.3,(kind==='set'?.08:.2)+n*.7);t.z=s*clamp(t.z*s,.55,4);
      v=solve(b,t,lobTime(b.y,2.95,(mod==='soft'?(kind==='set'?4.05:6.8):5.3)+gauss()*.15),kind==='set'?-4:0,this.wind);
    }
    v.s=v.s||{x:0,y:0,z:0};
    Object.assign(b,{vx:v.x,vy:v.y,vz:v.z,sx:v.s.x,sy:v.s.y,sz:v.s.z,kn:0,tape:0});
    if(first&&inc>12&&kind==='bump'&&this.atk&&this.atk.p.team!==p.team){p.st.dig++;p._dig=true;}
    this.last=p;this.hitT=this.t;this.lastBlock=false;this.lastTeam=p.team;this.rally++;
    if(over)this.atk={p,kind};
    this.anim(p,kind==='bump'?(p.dive>0?'dive':'bumpHit'):kind==='set'?'setHit':'spikeHit');
    this.ev('touch',{p,kind,q,off,speed:hyp(v.x,v.y,v.z),n:this.touches,pos:p._h,pw:charge,name:shotName(kind,mod)});p._h=null;const te=this.events[this.events.length-1];
    p.swing=null;this.afterTouch();this.share(p,te);
  }
  afterTouch(){
    this.predict();
    // decide who plays it next
    const L=this.land,side=L.z>0?0:1,cur=this.ball.z>0?0:1;
    let n=(side===this.lastTeam&&cur===side&&this.rally>1||side===this.lastTeam&&this.lastBlock)?this.touches:0;
    if(this.rally===1&&side===this.lastTeam)n=3;
    this.n=n;this.who=null;this.out=Math.abs(L.x)>HW+R||Math.abs(L.z)>HL+R;
    const T=this.team(side);
    if(n<3){
      if(n>0&&this.last.team===side&&!this.lastBlock)this.who=this.solo?this.last:this.mate(this.last);
      else{
        const c=T.map(p=>{p.noSpike=false;const pl=this.makePlan(p,n);return hyp(pl.sx-p.x,pl.sz-p.z)+(p===this.server&&this.rally===1?9:0)+(p.y>.1?1:0)+(p.hum?.25:0);});
        this.who=T.length<2||c[0]<=c[1]?T[0]:T[1];
      }
      if(this.who){this.who.noSpike=false;}
    }
    const fast=this.atk&&(this.atk.kind==='spike'||this.atk.kind==='tip');
    for(const p of this.P){if(p.gone)continue;p.react=this.t+(p.team!==this.lastTeam?p.lv.react*(fast?1.25:.8):this.atk&&this.atk.kind==='block'?.3:.12)+rnd(.05);p.judge=Math.random()<.35+p.lv.smart*.6;p.willBlock=Math.random()<p.lv.block*(this.solo?.25:1);p.bx=gauss()*.35*(1.2-p.lv.smart);p.bt=gauss()*.07;p.choice=null;}
    this.replan();
    if(this.who)this.ev('call',{p:this.who,n,out:this.out});
  }
  predict(){
    const b=copyBall(this.ball);this.pred=[];this.predT=this.t;
    for(let i=1;i<620;i++){const h=stepBall(b,this.wind);this.pred.push(b.x,b.y,b.z,b.vy);if(h==='ground')break;}
    this.land={x:b.x,z:b.z,t:this.predT+this.pred.length/4*DT};
    // dropping under the net still belongs to the side it came from
    const a=this.pred;for(let i=4;i<a.length;i+=4)if(a[i+2]*a[i-2]<0&&a[i+1]<NETB+.1){this.land.z=Math.sign(a[i-2])*.1;break;}
  }
  replan(){this.plan=this.who?this.makePlan(this.who,this.n):null;}
  find(s,y,minz=.15){const a=this.pred;for(let i=0;i<a.length;i+=4)if(a[i+2]*s>minz&&a[i+1]<=y&&a[i+3]<0)return i;return -1;}
  makePlan(p,n){
    const s=p.s,at=(i,kind)=>{const a=this.pred,t=this.predT+(i/4+1)*DT,f=kind==='bump'?.35:kind==='set'?.12:.3;
      return{kind,t,x:a[i],y:a[i+1],z:a[i+2],sx:a[i],sz:a[i+2]+s*f,p};};
    const free=p.y>0?Math.max(0,.4):0,ok=pl=>hyp(pl.sx-p.x,pl.sz-p.z)/(RUN*p.lv.speed)<pl.t-this.t-free+.12;
    const hw=p.human>=0?p.want||(n===2?'spike':'pass'):null;
    if((hw?hw==='spike':n===2)&&!p.noSpike){const i=this.find(s,REACH+.58,.25);if(i>=0){const pl=at(i,'spike');pl.jt=pl.t-.34;if(Math.abs(pl.z)<(hw?5.5:4.2)&&hyp(pl.sx-p.x,pl.sz-p.z)/(RUN*p.lv.speed)<pl.jt-this.t+(hw?.35:.25)&&(!hw||p.y>0||pl.t-this.t>.14))return pl;if(p.y>.05&&p.planK==='spike')return pl;}}
    if(n>=1||hw&&hw!=='pass'){const i=this.find(s,2.17);if(i>=0){const pl=at(i,'set');if(ok(pl))return pl;}}
    let i=this.find(s,.9,.05);if(i<0)i=Math.max(0,this.pred.length-4);
    return at(i,'bump');
  }

  // ---------- movement ----------
  go(p,tx,tz,max,dt){const dx=tx-p.x,dz=tz-p.z,d=hyp(dx,dz),v=Math.min(max,d*9);this.push(p,d>.02?dx/d*v:0,d>.02?dz/d*v:0,dt);return d;}
  push(p,vx,vz,dt){const a=34*dt,dx=vx-p.vx,dz=vz-p.vz,d=hyp(dx,dz);if(d<=a){p.vx=vx;p.vz=vz;}else{p.vx+=dx/d*a;p.vz+=dz/d*a;}}
  jump(p,hx=p.vx*.35,hz=p.vz*.35,vy=JUMPV){if(p.y>0||p.rec>0||p.dive>0)return;p.vy=vy;p.y=.001;p.vx=hx;p.vz=hz;this.anim(p,'jump');this.ev('jump',{p});}
  startDive(p,dx,dz){if(p.y>0||p.dive>0||p.rec>0)return;const d=hyp(dx,dz)||1;p.dive=.42;p.vx=dx/d*6.6;p.vz=dz/d*6.6;p.yaw=Math.atan2(dx,dz);p.hold=null;this.anim(p,'dive');this.ev('dive',{p});}
  integrate(p,dt){
    if(p.y>0){p.vy-=GRAV*dt;p.y+=p.vy*dt;if(p.y<=0){p.y=0;p.vy=0;this.ev('land',{p});if(p.anim==='jump'||p.anim==='block')this.anim(p,'ready');p.rec=Math.max(p.rec,.08);}}
    if(p.dive>0){p.dive-=dt;p.vx*=1-1.6*dt;p.vz*=1-1.6*dt;if(p.dive<=0){p.rec=.55;this.anim(p,'getup');}}
    else if(p.rec>0){p.rec-=dt;this.push(p,0,0,dt);}
    p.x=clamp(p.x+p.vx*dt,-8,8);p.z+=p.vz*dt;
    const zs=p.z*p.s;if(zs<.42){p.z=p.s*.42;if(p.vz*p.s<0)p.vz=0;}if(zs>11.5)p.z=p.s*11.5;
    const m=this.mate(p),dx=p.x-m.x,dz=p.z-m.z,d=hyp(dx,dz);if(d<.55&&d>.001&&p.y===0){p.x+=dx/d*(.55-d)*.5;p.z+=dz/d*(.55-d)*.5;}
    p.animT+=dt;
    const want=p.dive>0||p.rec>.3&&p.anim==='getup'?p.yaw:(()=>{const b=this.ball,live=this.state==='rally'||this.state==='toss';let a=live?Math.atan2(b.x-p.x,b.z-p.z+(-p.s)*2.2):p.team?0:Math.PI;if(p.y>0)a=p.team?0:Math.PI;return a;})();
    let dy=want-p.yaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));p.yaw+=dy*Math.min(1,dt*11);
  }

  // Three shots, one button each: spike (I.hit), over the net (I.set), pass to your teammate (I.jump).
  // Hold, then release as the ball reaches you. Jumping, diving and blocking happen on their own.
  stepHuman(p,I,dt){
    const e={spike:[I.hit,I._h],over:[I.set,I._s],pass:[I.jump,I._j]};I._h=I.hit;I._s=I.set;I._j=I.jump;
    let down=null,up=null;for(const k in e){if(e[k][0]&&!e[k][1])down=k;if(!e[k][0]&&e[k][1])up=k;}
    const b=this.ball,t=this.t,s=p.s,isSrv=p===this.server;
    if(this.state==='serve'){
      if(isSrv){this.push(p,I.lockMove?0:I.mx*3,0,dt);p.x=clamp(p.x,.2-HW,HW-.2);if(down==='spike'||down==='over')p.sb=down;if(p.sb&&!e[p.sb][0])p.sb=null;
        if(p.sb&&this.stateT>.25){const k=p.sb;p.sb=null;p.js=k==='spike';this.toss(p,p.js?'top':'float');p.hold='serve';p.sk=k;}}
      else this.freeMove(p,I,dt);
      return;
    }
    if(this.state==='toss'&&isSrv){
      this.push(p,0,0,dt);if(p.js&&p.y===0&&b.vy<0&&b.y<4.0)this.jump(p,0,-s*1.5);
      const off=(b.y-p.y-REACH)/.75,hit=o=>{p.hold=null;this.anim(p,'spikeHit');this.serveHit(p,o*.95,p.aim);};
      if(p.hold==='serve'){if(up===p.sk){if(this.stateT>.35&&Math.abs(off)<1)hit(off);else{p.hold=null;this.ev('whiff',{p,off:off>0?1:-1});}}
        else if(b.vy<0&&off<-.62)hit(-.62);} // held too long: a weak serve, not a miss
      return;
    }
    if(this.state!=='rally')p.hold=p.rel=p.ctc=p.want=null;
    if(p.dive>0){this.diveReach(p);return;}
    p.reach=p.y>0&&p.anim==='block'?I.mx:0;if(p.rec>0&&p.y===0&&p.rec>.1){p.hold=null;return;}
    if(down&&this.state==='rally'){p.hold=down;p.holdT=0;p.rel=null;}
    if(p.hold)p.holdT+=dt;
    if(up&&up===p.hold){p.rel={k:up,t,c:clamp(p.holdT/.55,.15,1)};p.hold=null;}
    if(p.rel&&t-p.rel.t>.5&&!p.ctc){if(this.who===p)this.ev('whiff',{p,off:1});p.rel=null;}
    const want=p.hold||(p.rel&&p.rel.k)||null,can=this.canTouch(p)&&this.state==='rally';
    if(want!==p.want){p.want=want;if(can&&want&&this.who!==p&&this.who&&this.who.team===p.team)this.who=p;if(this.who===p)this.replan();}
    const pl=this.plan&&this.plan.p===p?this.plan:null;
    // block on your own: stand at the net in front of the hitter
    const op=this.plan;if(p.y===0&&this.n===2&&op&&op.p.team!==p.team&&op.kind==='spike'&&Math.abs(p.z)<1.5&&Math.abs(p.x-op.x)<1.4&&t>=op.t-.27&&t<op.t+.1){this.jump(p,clamp((op.x-p.x)/.3,-2.4,2.4),0);this.anim(p,'block');return;}
    if(p.y===0){
      if(pl&&want&&can){
        if(pl.kind==='spike'&&t>=pl.jt){if(hyp(pl.sx-p.x,pl.sz-p.z)<1.2&&pl.t-t>.12){const h=pl.t-t;this.jump(p,clamp((pl.sx-p.x)/h,-2.8,2.8),clamp((pl.sz-p.z)/h,-2.8,2.8));return;}p.noSpike=true;this.replan();}
        else if(pl.kind==='bump'){const left=pl.t-t,d=hyp(pl.sx-p.x,pl.sz-p.z);if(left<.4&&left>0&&d>left*RUN+.8&&d<3.4){this.startDive(p,pl.x-p.x,pl.z-p.z);return;}}
      }
      this.freeMove(p,I,dt);
    }else if(can&&p.team===this.lastTeam&&p.anim!=='block'){p.vx+=clamp(b.x-p.x,-1,1)*6*dt;p.vz+=clamp(b.z+s*.3-p.z,-1,1)*6*dt;}
    if(!can||!want){p.ctc=null;return;}
    if(!p.ctc&&pl&&b.vy<0){const pr=this.probe(p,pl.kind);if(b.y<=this.sweet(p,pl.kind).y+.03&&pr.h<1&&pr.off>-1)p.ctc={k:pl.kind,t};}
    if(p.ctc){
      const pr=this.probe(p,p.ctc.k),go=(err,c)=>{const q=clamp(1-Math.max(0,Math.abs(err)-.035)*(err<0?7:2.6)-Math.max(0,pr.h-.5)*.5,.12,1);p._h=pr.h;const k=p.ctc.k;p.ctc=p.rel=p.hold=p.want=null;this.shot(p,want,k,q,clamp(err<0?err/.1:err/.4,-1,1),c);};
      if(p.rel)go(p.ctc.t-p.rel.t,p.rel.c);
      else if(pr.off<-.55||pr.h>=1)go(-.11,.4); // held too long: still a touch, just a weak one
    }
  }
  shot(p,want,k,q,off,c){
    if(want==='spike')this.doHit(p,'spike',q,off,c,p.aim);
    else this.doHit(p,k==='bump'?'bump':'set',q,off,c,p.aim,want==='over'?'trick':null);
  }
  freeMove(p,I,dt){
    const m=hyp(I.mx,I.mz),slow=p.hold?.92:1;
    if(m>.1)this.push(p,I.mx/Math.max(1,m)*RUN*slow,I.mz/Math.max(1,m)*RUN*slow,dt);
    else if(this.opt.assist&&this.state==='rally'&&this.plan&&this.plan.p===p&&this.t>p.react&&!(this.out&&this.n===0)){
      const pl=this.plan;let tx=pl.sx,tz=pl.sz;
      if(pl.kind==='spike'&&pl.jt-this.t>.55){tz+=p.s*1.1;}
      this.go(p,tx,tz,RUN,dt);
    }else if(this.opt.assist&&this.state==='rally'&&!this.opt.drill&&!(this.plan&&this.plan.p===p))this.offBall(p,RUN*.85,dt,false);
    else if(this.opt.assist&&this.state!=='rally'&&p.home&&p!==this.server)this.go(p,p.home.x,p.home.z,3.2,dt);
    else this.push(p,0,0,dt);
  }
  diveReach(p){const b=this.ball;if(this.canTouch(p)&&b.y<1.05&&hyp(b.x-p.x-Math.sin(p.yaw)*.45,b.z-p.z-Math.cos(p.yaw)*.45)<.95)this.doHit(p,'bump',.62+rnd(-.12,.12),0,.5,p.human>=0?p.aim:this.openSpot(p,.4),p.human>=0&&p.want&&p.want!=='pass'?'trick':null);}

  openSpot(p,smart){
    const opp=this.team(1-p.team),s=-p.s;let best=null,bs=-1;
    for(let i=0;i<10;i++){const c={x:rnd(.6-HW,HW-.6),z:s*rnd(2.6,HL-.7)};const d=Math.min(...opp.map(o=>hyp(c.x-o.x,c.z-o.z)))*smart+rnd(2.6);if(d>bs){bs=d;best=c;}}
    return best;
  }
  stepAI(p,dt){
    const lv=p.lv,sp=RUN*lv.speed,s=p.s,t=this.t;
    if(this.state==='serve'){
      if(p===this.server){this.push(p,0,0,dt);if(this.stateT>this.serveWait){p.js=Math.random()<lv.smart*.75;this.toss(p,!p.js&&Math.random()<.55?'float':'top');p.sErr=gauss()*lv.sd*1.5;}}
      else if(p.home)this.go(p,p.home.x,p.home.z,3.4,dt);
      return;
    }
    if(this.state==='toss'){
      if(p===this.server){this.push(p,0,0,dt);const b=this.ball;
        if(p.js&&p.y===0&&b.vy<0&&b.y<4.0)this.jump(p,0,-s*1.5);
        if(b.vy<0&&b.y<=p.y+REACH+p.sErr*.5+.05){const off=(b.y-p.y-REACH)/.75+gauss()*lv.sd*1.3;this.serveHit(p,clamp(off,-1,1),p.aimS);}}
      else if(p.home)this.go(p,p.home.x,p.home.z,3.4,dt);
      return;
    }
    if(p.dive>0){this.diveReach(p);return;}
    if(p.rec>0)return;
    if(this.state!=='rally'){this.push(p,0,0,dt);return;}
    const pl=this.plan&&this.plan.p===p?this.plan:null;
    if(pl){
      if(t<p.react){if(p.y===0)this.push(p,0,0,dt);return;}
      if(this.out&&this.n===0&&p.judge&&this.lastTeam!==p.team){this.push(p,0,0,dt);return;}
      p.planK=pl.kind;
      if(pl.kind==='spike'&&!p.noSpike){
        if(p.y===0){
          const wx=pl.sx+Math.sign(pl.sx||1)*.4,wz=pl.sz+s*1.9,dd=hyp(pl.sx-p.x,pl.sz-p.z);
          if(t>=pl.jt){if(dd<1.15){const h=.34;this.jump(p,clamp((pl.sx-p.x)/h,-2.6,2.6),clamp((pl.sz-p.z)/h,-2.6,2.6));p.hold='hit';}else{p.noSpike=true;this.replan();}}
          else if(pl.jt-t>dd/sp+.1)this.go(p,wx,wz,sp*.85,dt);else this.go(p,pl.sx,pl.sz,sp,dt);
        }else if(this.ball.y<=p.y+REACH+.03&&this.ball.vy<0){
          const pr=this.probe(p,'spike');p.hold=null;
          if(pr.h<1&&this.canTouch(p)){
            const blk=this.team(1-p.team).find(o=>Math.abs(o.z)<1.3&&Math.abs(o.x-this.ball.x)<1);
            let aim=this.openSpot(p,lv.smart),kind='spike',mod=null;
            if(Math.random()<(blk?.16+.14*lv.smart:.1))kind='tip';
            else if(blk&&Math.random()<lv.smart)aim={x:(this.ball.x>0?-1:1)*rnd(HW*.3,HW*.85),z:-s*rnd(HL*.5,HL*.85)};
            if(this.demoShot){[kind,mod]=this.demoShot;aim={x:1.8,z:-s*4.5};}
            this.doHit(p,kind,clamp(lv.q+gauss()*lv.sd-Math.max(0,pr.h-.5)*.4,.1,1),gauss()*.3,clamp(lv.pow+rnd(-.15,.15),.1,1),aim,mod);
          }else p.noSpike=true;
        }
        return;
      }
      if(p.y>0)return;
      const d=this.go(p,pl.sx,pl.sz,sp,dt),left=pl.t-t;
      if(pl.kind==='bump'&&left<.4&&d>left*sp+.85&&d<3.4){this.startDive(p,pl.x-p.x,pl.z-p.z);return;}
      if(left<=DT*1.5&&this.canTouch(p)){
        const pr=this.probe(p,pl.kind);
        if(pr.h<1&&Math.abs(pr.off)<1.2)this.doHit(p,pl.kind,clamp(lv.q+.08+gauss()*lv.sd-Math.max(0,pr.h-.4)*.5,.08,1),gauss()*.2,.6,this.openSpot(p,lv.smart),this.demo&&this.opt.drill==='over'?'trick':null);
      }
      return;
    }
    if(p.y>0)return;
    this.offBall(p,sp,dt);
  }
  // --- no ball to play: take up a useful position ---
  offBall(p,sp,dt,ai=true){
    const s=p.s,t=this.t;
    const w=this.who,m=this.mate(p);
    if(w&&w.team===p.team&&w!==p){
      if(this.n===0)this.go(p,clamp(w.x*.35+p.x*.3,-2,2),s*2.2,sp*.8,dt);
      else if(this.n===1)this.go(p,clamp(p.x+Math.sign(p.x-w.x||1)*.5,-2.8,2.8),s*3.5,sp*.75,dt);
      else this.go(p,w.x*.5,s*4,sp*.7,dt);
      return;
    }
    const opl=this.plan,atk=w&&w.team!==p.team&&this.n>=1;
    const front=!ai?false:this.solo?p.willBlock&&this.n===2:m.hum?Math.abs(m.z)>3.1:Math.abs(p.z)<Math.abs(m.z)||(Math.abs(p.z)===Math.abs(m.z)&&p.i===1);
    if(front&&atk&&p.lv.block>0){
      const hx=this.n===2&&opl?opl.x:0;
      if(this.n===2&&opl&&opl.kind==='spike'&&p.willBlock){
        this.go(p,clamp(hx+p.bx,-3.6,3.6),s*.62,sp,dt);
        if(t>=opl.t-.27+p.bt&&t<opl.t+.1&&Math.abs(p.x-hx)<1.3){this.jump(p,0,0);this.anim(p,'block');}
      }else if(this.n===2)this.go(p,hx*.3+(p.i?1.6:-1.6),s*4.6,sp,dt);
      else this.go(p,hx*.6,s*1,sp*.8,dt);
    }else{
      if(this.solo){this.go(p,atk&&this.n===2&&opl?-opl.x*.2:0,s*HL*.6,sp*.95,dt);return;}
      const cov=atk&&Math.abs(m.z)<2,x=cov?-(opl&&this.n===2?opl.x:0)*.35:(p.x>=m.x?1.8:-1.8);
      this.go(p,x,s*(cov?5.4:5),sp*.8,dt);
    }
  }
  blocks(pz){
    const b=this.ball;
    for(const p of this.P){
      if(p.remote||p.y<.1||Math.abs(p.z)>1.35||p.hold&&p.human<0||p.swing||p.anim==='spikeHit'||p.team===this.lastTeam||p===this.last)continue;
      const pl=-p.s*.1;if(!((pz-pl)*p.s<=0&&(b.z-pl)*p.s>0))continue;
      const rc=(p.reach||0)*.32,give=false,dx=b.x-p.x-rc,dy=b.y-(p.y+2.2-Math.abs(rc)*.3);if(Math.abs(dx)>.56||dy>.45||dy<-.6)continue;
      if(p.anim!=='block')this.anim(p,'block');
      const sp=hyp(b.vx,b.vz),soft=give||Math.abs(dx)>.4||dy>.3;b.sx=b.sy=b.sz=0;b.kn=0;
      if(soft){b.vz*=give?.16:.32;b.vx=b.vx*(give?.15:.4)+dx*(give?1:3);b.vy=(give?4.6:3.2)+rnd(give?.6:1.5);this.touches=1;}
      else{b.z=pl;b.vz=-p.s*sp*rnd(.3,.5);b.vx=b.vx*.4+dx*5-Math.sign(rc)*(rc?1.6:0);b.vy=-rnd(2.5,6);this.touches=0;this.atk={p,kind:'block'};}
      this.last=p;this.lastBlock=true;this.lastTeam=p.team;this.rally++;b.tape=0;
      this.ev('touch',{p,kind:'block',q:give?.85:soft?.5:1,off:0,speed:hyp(b.vx,b.vy,b.vz),soft,name:give?'Soft block':soft?'Block touch':rc?'Reach block':'Block'});const te=this.events[this.events.length-1];this.afterTouch();this.share(p,te);return;
    }
  }

  // ---------- scoring ----------
  // ---------- online ----------
  // Whoever hits the ball owns that contact. They send the ball's new state; everyone else replays it from the same instant.
  share(p,e){if(!this.net)return;this.seq++;this.net.ball(this.pack(p,e));p._dig=false;}
  pack(p,e){const b=this.ball,r=v=>Math.round(v*1e4)/1e4;return{k:'b',t:this.t,q:this.seq,s:this.state,by:p.id,b:['x','y','z','vx','vy','vz','sx','sy','sz','kn','kp','t','tape'].map(k=>r(b[k]||0)),to:this.touches,l:this.last?this.last.id:-1,lb:this.lastBlock?1:0,lt:this.lastTeam,r:this.rally,a:this.atk?[this.atk.p.id,this.atk.kind]:null,w:this.who?this.who.id:-1,sq:this.srvQ||0,tk:this.tossKind,dg:p._dig?1:0,e:{kind:e.kind,q:e.q||0,off:e.off||0,speed:e.speed||0,name:e.name||''}};}
  applyBall(m){
    const b=this.ball,now=this.t,p=this.P[m.by];['x','y','z','vx','vy','vz','sx','sy','sz','kn','kp','t','tape'].forEach((k,i)=>b[k]=m.b[i]);
    this.seq=m.q;this.pend=null;this.t=Math.min(now,Math.max(m.t,now-.6));this.state=m.s;this.stateT=m.s==='toss'?0:this.stateT;
    this.touches=m.to;this.last=m.l<0?null:this.P[m.l];this.lastBlock=!!m.lb;this.lastTeam=m.lt;this.rally=m.r;this.atk=m.a?{p:this.P[m.a[0]],kind:m.a[1]}:null;this.srvQ=m.sq;this.tossKind=m.tk;this.hitT=this.t;this.chain=null;
    if(m.dg)p.st.dig++;
    const me=this.P.find(x=>x.human===0);if(me){if(me.swing)me.swing=null;}
    if(m.s==='toss'){this.anim(p,'toss');this.ev('toss',{p});}
    else{const k=m.e.kind;this.anim(p,k==='bump'?(p.dive>0?'dive':'bumpHit'):k==='set'?'setHit':k==='block'?'block':'spikeHit');this.ev('touch',Object.assign({p,far:true},m.e));this.afterTouch();if(m.w>=0){this.who=this.P[m.w];this.replan();}else if(this.who)this.who=null,this.plan=null;}
    let n=Math.round((now-this.t)/DT);while(n-->0){this.t+=DT;this.stateT+=DT;this.ballStep(DT);}this.t=now;
  }
  remoteStep(p,dt){const f=Math.min(1,dt*13);p.x+=(p.ex||0)*f;p.z+=(p.ez||0)*f;p.ex=(p.ex||0)*(1-f);p.ez=(p.ez||0)*(1-f);this.integrate(p,dt);}
  applyPlayer(p,a,lag){ // [x,y,z,vx,vy,vz,anim,animT,hold,dive,rec,reach]
    lag=clamp(lag,0,.3);let x=a[0]+a[3]*lag,z=a[2]+a[5]*lag,y=a[1],vy=a[4];if(y>0){y+=vy*lag-.5*GRAV*lag*lag;vy-=GRAV*lag;if(y<=0){y=0;vy=0;}}
    p.vx=a[3];p.vz=a[5];p.y=y;p.vy=vy;const dx=x-p.x,dz=z-p.z;if(hyp(dx,dz)>1.6){p.x=x;p.z=z;p.ex=p.ez=0;}else{p.ex=dx;p.ez=dz;}
    if(p.anim!==a[6]){p.anim=a[6];p.animT=a[7]+lag;}p.hold=a[8];if(a[9]>0&&p.dive<=0)p.yaw=Math.atan2(a[3],a[5]);p.dive=a[9];p.rec=a[10];p.reach=a[11];
  }
  packPlayer(p){const r=v=>Math.round(v*1e3)/1e3;return[r(p.x),r(p.y),r(p.z),r(p.vx),r(p.vy),r(p.vz),p.anim,r(p.animT),p.hold,r(Math.max(0,p.dive)),r(Math.max(0,p.rec)),r(p.reach||0)];}
  applyPoint(m){this.seq=m.q;this.score=m.score;this.serving=m.sv;this.serveIdx=m.si;this.won=m.won;this.P.forEach((p,i)=>Object.assign(p.st,m.st[i]));this.state='dead';this.stateT=Math.max(0,this.t-m.t);this.who=null;this.plan=null;for(const p of this.P)if(p.dive<=0)this.anim(p,p.team===m.team?'cheer':'sad');this.ev('point',{team:m.team,why:m.why,by:m.by<0?null:this.P[m.by],rally:m.r});}

  dead(team,why){
    if(this.state!=='rally')return;
    if(this.net&&!this.final){this.state='wait';this.pend=this.net.host?{team,why,t:this.t}:null;this.who=null;this.plan=null;return;} /* a dig may still be on its way */ this.state='dead';this.stateT=0;this.who=null;this.plan=null;
    const A=this.atk;let by=null;
    if(why==='in'&&A&&A.p.team===team){by=A.p;
      if(A.kind==='serve')why='ace',by.st.ace++;else if(A.kind==='block')why='block',by.st.block++;else why='kill',by.st.kill++;}
    else if(this.last&&this.last.team!==team){by=this.last;by.st.err++;if(why==='in')why='error';}
    if(this.opt.drill){this.ev('point',{team,why,by});return;}
    this.score[team]++;if(team!==this.serving){this.serving=team;this.serveIdx[team]^=1;}
    for(const p of this.P)if(p.dive<=0)this.anim(p,p.team===team?'cheer':'sad');
    const[a,b]=this.score,to=this.opt.to;this.won=Math.max(a,b)>=to&&Math.abs(a-b)>=2?(a>b?0:1):-1;
    this.ev('point',{team,why,by,rally:this.rally});if(this.net){this.seq++;this.net.point(this,{team,why,by:by?by.id:-1,r:this.rally});}
  }
  step(dt=DT){
    this.t+=dt;this.stateT+=dt;
    if(this.wobble>0)this.wobble-=dt;
    for(const p of this.P){if(p.off)continue;if(p.remote){this.remoteStep(p,dt);continue;}if(p.human>=0)this.stepHuman(p,this.inp[p.human],dt);else this.stepAI(p,dt);this.integrate(p,dt);}
    if(this.state==='wait'&&this.pend&&this.t-this.pend.t>this.net.grace()){const q=this.pend;this.pend=null;this.state='rally';this.final=true;this.dead(q.team,q.why);this.final=false;}
    this.ballStep(dt);
    if(this.drillCheck)this.drillCheck();
  }
  ballStep(dt){
    const b=this.ball;
    if(this.state==='serve'){const p=this.server;if(!p)return;b.x=p.x-.22*p.s;b.y=1.2;b.z=p.z-p.s*.32;}
    else if(this.state==='toss'){stepBall(b,{x:0,z:0},dt);if(b.y<1.1&&b.vy<0){this.state='serve';this.stateT=0;this.server.hold=null;this.server.z=this.server.s*(HL+.7);this.ev('retoss',{p:this.server});}}
    else if(this.state==='rally'){
      const pz=b.z,h=stepBall(b,this.wind,dt);
      if(h==='net'||h==='tape'){this.wobble=1;this.wobX=b.x;this.ev('net',{tape:h==='tape'});this.predict();this.afterNet();}
      if(pz*b.z<0){
        if(Math.abs(b.x)>HW+.1||b.y<NETB){this.ev('land',{});this.dead(1-this.lastTeam,'antenna');}
        else{this.touches=this.lastBlock&&this.lastTeam===(b.z>0?0:1)?this.touches:0;if(this.lastTeam!==(b.z>0?0:1))this.last=this.lastBlock?null:this.last;}
      }
      if(this.state==='rally')this.blocks(pz);
      if(this.state==='rally'&&h==='ground'){
        const inn=Math.abs(b.x)<=HW+R&&Math.abs(b.z)<=HL+R,side=b.z>0?0:1;this.ev('sand',{x:b.x,z:b.z,v:hyp(b.vx,b.vy,b.vz),inn});
        b.vy=Math.abs(b.vy)*.28;b.vx*=.45;b.vz*=.45;
        this.dead(inn?1-side:1-this.lastTeam,inn?'in':'out');
      }else if(this.state==='rally'&&this.t-this.predT>.1){this.predict();this.replan();}
    }else if(this.state==='dead'||this.state==='over'||this.state==='wait'){
      const h=stepBall(b,this.wind,dt);if(h==='ground'){b.vy=Math.abs(b.vy)>.6?Math.abs(b.vy)*.25:0;b.vx*=b.vy?.6:.96;b.vz*=b.vy?.6:.96;b.sx=b.sy=b.sz=0;}
      if(this.state==='dead'&&this.stateT>(this.opt.drill?1.1:2.3)&&(!this.net||this.net.host)){
        if(this.opt.drill)this.startDrill();else if(this.won>=0){this.state='over';this.stateT=0;this.ev('over',{team:this.won});if(this.net)this.net.over(this);}else this.startServe();}
    }
  }
  afterNet(){ // the ball fell back off the net or clipped it: the same side may still save it
    const L=this.land,side=L.z>0?0:1;this.out=Math.abs(L.x)>HW+R||Math.abs(L.z)>HL+R;
    if(this.who&&this.who.team===side){this.replan();return;}
    if(side===this.lastTeam&&this.rally>1&&this.touches<3&&this.last){this.who=this.solo?this.last:this.mate(this.last);this.n=this.touches;this.who.react=this.t+.15;}
    else if(side!==this.lastTeam){const T=this.team(side);this.n=0;this.who=T.length<2||hyp(T[0].x-L.x,T[0].z-L.z)<hyp(T[1].x-L.x,T[1].z-L.z)?T[0]:T[1];this.who.react=this.t+.15;}
    else this.who=null;
    this.replan();
  }

  // ---------- drills ----------
  startDrill(){
    const d=(this.opt.drill==='over'?'pass':this.opt.drill),me=this.P[0],pal=this.P[1],o=this.P[2],o2=this.P[3],b=this.ball;
    Object.assign(b,{vx:0,vy:0,vz:0,sx:0,sy:0,sz:0,kn:0,tape:0});
    for(const p of this.P){p.dive=p.rec=p.y=p.vx=p.vz=p.vy=0;p.hold=null;p.swing=p.rel=p.ctc=p.want=null;p.noSpike=false;p.home=null;p.anim='ready';p.off=p!==me;}
    this.touches=0;this.last=null;this.lastBlock=false;this.who=null;this.plan=null;this.atk=null;this.rally=2;this.judged=false;this.state='rally';this.stateT=0;this.server=null;
    const feed=(from,to,T,last,n)=>{Object.assign(b,from);const v=solve(b,to,T,0,this.wind);b.vx=v.x;b.vy=v.y;b.vz=v.z;this.last=last;this.lastTeam=last.team;this.touches=n;this.afterTouch();this.who=me;this.n=n;me.react=this.t+.1;this.replan();this.ev('feed',{});};
    const put=(p,x,z)=>{p.x=x;p.z=z;p.yaw=p.team?0:Math.PI;};
    if(d==='serve'){this.serving=0;this.serveIdx[0]=0;put(me,me.x,8.7);put(pal,0,1.8);put(o,-2,-5.3);put(o2,2,-5.3);this.state='serve';this.server=me;this.serveWait=1;me.aimS={x:rnd(-2.5,2.5),z:-6};this.rally=0;return;}
    if(d==='pass'){put(me,clamp(me.x,-2,2),5.5);put(pal,.4,1.7);put(o,0,-7.5);put(o2,3,-3);this.server=null;feed({x:0,y:2.6,z:-7.2},{x:rnd(-2.8,2.8),y:.9,z:rnd(4.2,6.6)},1.75,o,0);}
    if(d==='set'){put(me,0,2.6);put(pal,-2.4,4);put(o,-2,-5);put(o2,2,-5);feed({x:-2.2,y:1,z:5.5},{x:rnd(-.8,1.4),y:2.2,z:1.8},1.75,pal,1);}
    if(d==='spike'){put(me,-2,4);put(pal,1,1.6);put(o,-2,-5.2);put(o2,2,-5.2);feed({x:1,y:2.2,z:1.5},{x:rnd(-2.2,-1.4),y:2.95,z:1.05},1.65,pal,2);}
    if(d==='block'){put(me,rnd(-1,1),1.2);put(pal,0,5.5);o.off=false;put(o2,-1,-1.6);const x=rnd(-2,2);put(o,x+.5,-3.6);feed({x:-1,y:2.2,z:-1.5},{x,y:2.95,z:-1.05},1.75,o2,2);this.who=o;this.replan();}
  }
  drillCheck(){
    const d=(this.opt.drill==='over'?'pass':this.opt.drill);if(!d||this.judged)return;const b=this.ball,me=this.P[0];
    if(this.opt.drill==='over'){if(this.state==='dead'){const inn=this.atk&&this.atk.p===me&&Math.abs(b.x)<=HW+R&&Math.abs(b.z)<=HL+R&&b.z<0;this.judged=true;this.ev('drill',{ok:inn,msg:inn?'Over and in!':'Missed'});}return;}
    const done=(ok,msg)=>{this.judged=true;this.ev('drill',{ok,msg});};
    if(this.state==='dead'){ if(this.atk&&this.atk.p===me&&(d==='spike'||d==='serve'||d==='block')){const inn=Math.abs(b.x)<=HW+R&&Math.abs(b.z)<=HL+R&&b.z<0;done(inn,inn?'In!':'Out');}else done(false,d==='block'?'Past the block':'Missed');return;}
    if((d==='pass'||d==='set')&&this.last===me&&b.vy<0){const y=d==='pass'?2.2:2.9;if(b.y<=y){const tx=d==='pass'?clamp(me.x*.35+this.P[1].x*.3,-2.4,2.4):this.P[1].x,tz=d==='pass'?1.8:1.05,e=hyp(b.x-tx,b.z-tz);done(e<1.15,e<.5?'Perfect ball':e<1.15?'Good ball':'Off target');}}
  }
}
