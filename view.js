// ===== Rendering =====
const TAU=Math.PI*2,$=id=>document.getElementById(id);
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const V={};
const SKY={
  morning:{top:0x3f9fe0,bot:0xd5f1fb,sun:0xfff3d6,si:2.5,amb:1.35,gnd:0xe8cf9a,sea:0x18a5b8,sea2:0x0d7fa6,pos:[-9,15,7],sand:0xf0d9a6},
  noon:{top:0x1f86dc,bot:0xbfe9fb,sun:0xffffff,si:2.8,amb:1.4,gnd:0xf0dcae,sea:0x12a9c4,sea2:0x0a78ad,pos:[7,18,5],sand:0xf4dfae},
  sunset:{top:0x4a64b4,bot:0xffc08e,sun:0xffcf9e,si:2.5,amb:1.35,gnd:0xe0b08c,sea:0xb98d98,sea2:0x4f6fa8,pos:[-13,9,-7],sand:0xf0d0a4},
  night:{top:0x081634,bot:0x2c4a7c,sun:0xeaf2ff,si:2.5,amb:.75,gnd:0x4a5f86,sea:0x1d4a78,sea2:0x0c2850,pos:[8,15,8],sand:0xdcc79c}};
function mat(c,o={}){return new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.55,metalness:0},o));}
function mesh(g,m,x=0,y=0,z=0,par=V.scene,sh=true){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=sh;o.receiveShadow=true;par.add(o);return o;}
function canvasTex(w,h,f){const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;}

// ---------- mannequin ----------
function makeGuy(col,dark,visor){
  const g=new THREE.Group(),m=mat(col,{roughness:.42}),d=mat(dark,{roughness:.5}),cap=(r,l)=>new THREE.CapsuleGeometry(r,l,6,14),S=(r)=>new THREE.SphereGeometry(r,20,16);
  const body=new THREE.Group();g.add(body);const hips=new THREE.Group();body.add(hips);
  const pel=mesh(S(.165),d,0,0,0,hips);pel.scale.set(1.12,.85,.9);
  const tor=new THREE.Group();hips.add(tor);
  const ab=mesh(S(.15),m,0,.17,0,tor);ab.scale.set(1.05,1.1,.82);
  const ch=mesh(new THREE.CylinderGeometry(.205,.15,.34,20),m,0,.38,0,tor);ch.scale.z=.68;
  const sh=mesh(S(.205),m,0,.54,0,tor);sh.scale.set(1.02,.42,.68);
  mesh(new THREE.CylinderGeometry(.055,.065,.1,12),m,0,.64,0,tor);
  const head=new THREE.Group();head.position.y=.8;tor.add(head);const hd=mesh(S(.138),m,0,0,0,head);hd.scale.set(.95,1.08,1);
  if(visor){const w=mat(visor);const band=mesh(new THREE.CylinderGeometry(.142,.142,.05,24,1,true),w,0,.045,0,head);band.material.side=2;const br=mesh(new THREE.CylinderGeometry(.12,.12,.014,20,1,false,-Math.PI/2,Math.PI),w,0,.03,.1,head);br.scale.z=1.25;}
  const limb=(par,x,y,r1,l1,r2,l2,foot,mm)=>{const a=new THREE.Group();a.position.set(x,y,0);par.add(a);mesh(cap(r1,l1-.04),mm,0,-l1/2,0,a);const b=new THREE.Group();b.position.y=-l1;a.add(b);mesh(S(r1*.92),m,0,0,0,b);mesh(cap(r2,l2-.04),m,0,-l2/2,0,b);
    const e=new THREE.Group();e.position.y=-l2;b.add(e);const f=mesh(S(foot?.075:.062),m,0,foot?-.02:-.05,foot?.06:0,e);f.scale.set(foot?.8:.8,foot?.6:1.35,foot?1.75:.55);return[a,b,e];};
  const aL=limb(tor,.25,.55,.058,.3,.048,.29,0,m),aR=limb(tor,-.25,.55,.058,.3,.048,.29,0,m);
  const lL=limb(hips,.1,-.04,.085,.44,.062,.44,1,m),lR=limb(hips,-.1,-.04,.085,.44,.062,.44,1,m);
  for(const l of[lL,lR]){const s=mesh(new THREE.CylinderGeometry(.1,.108,.2,16),d,0,-.1,0,l[0]);s.scale.z=.95;}
  g.scale.setScalar(1.06);V.play.add(g);
  return{g,body,hips,tor,head,aL,aR,lL,lR,cur:null,ph:0};
}
// pose = [crouch, lean, twist, pitch, L lift,in,elbow, R lift,in,elbow, air]
const POSE={ready:[.42,.28,0,0,.75,.05,.8,.75,.05,.8,0],bump:[.62,.42,0,0,1.0,.36,0,1.0,.36,0,0],bumpHit:[.22,.2,0,0,1.5,.36,0,1.5,.36,0,0],set:[.42,.02,0,0,2.2,-.25,.75,2.2,-.25,.75,0],setHit:[.1,0,0,0,2.85,0,.1,2.85,0,.1,0],
  load:[.3,-.12,-.55,0,2.65,0,.1,2.5,-.45,1.5,1],spikeA:[.2,0,.1,0,1.7,0,.4,3.0,0,.1,1],spikeB:[.2,.42,.55,0,.5,0,.6,1.15,.3,.1,1],blockS:[.12,-.05,0,0,2.6,-.06,.5,2.6,-.06,.5,1],arm:[.3,-.1,-.5,0,2.7,0,.05,2.45,-.45,1.5,0],coil:[.75,.1,-.45,0,2.75,0,0,2.2,-.5,1.6,0],block:[.12,.05,0,0,2.95,-.06,.08,2.95,-.06,.08,1],toss:[.2,-.08,-.4,0,2.75,0,0,2.2,-.5,1.6,0],serve:[.15,.05,-.25,0,.95,.1,.5,.7,-.2,1.3,0],
  dive:[.08,0,0,1.38,2.7,.16,0,2.7,.16,0,2],getup:[.95,.7,0,.15,.9,0,.4,.9,0,.4,0],sad:[.12,.4,0,0,.05,0,.15,.05,0,.15,0],cheer:[.12,-.08,0,0,2.8,-.35,.2,2.8,-.35,.2,0],idle:[.06,.02,0,0,.1,-.12,.2,.1,-.12,.2,0]};
function poseGuy(r,p,G,dt){
  const sp=hyp(p.vx,p.vz),b=G.ball;let k='ready';const A=p.anim,T=p.animT;
  const near=G.state==='rally'&&G.plan&&G.plan.p===p&&G.plan.t-G.t<.55;
  if(p.dive>0)k='dive';else if(A==='getup'&&p.rec>0)k='getup';
  else if(A==='spikeHit'&&T<.42)k=T<.07?'spikeA':'spikeB';
  else if(A==='bumpHit'&&T<.28)k='bumpHit';else if(A==='setHit'&&T<.3)k='setHit';
  else if(p===G.server&&G.state==='serve')k='serve';else if(p===G.server&&G.state==='toss')k=G.chain&&G.chain.legs>0&&!G.chain.jumped?'coil':G.chain&&G.chain.arm>0?'arm':'toss';
  else if(p.y>0)k=A==='block'||((!p.hold||p.hold==='set')&&Math.abs(p.z)<1.4&&G.lastTeam!==p.team)?(p.hold==='set'?'blockS':'block'):'load';
  else if(G.state==='dead'||G.state==='over')k=A==='cheer'?'cheer':A==='sad'?'sad':'idle';
  else if(p.hold==='hit')k='bump';else if(p.hold==='set')k='set';
  else if(near&&p.human<0&&!p.remote)k=G.plan.kind==='set'?'set':G.plan.kind==='bump'?'bump':'ready';
  const tg=POSE[k];if(!r.cur)r.cur=tg.slice();
  const sn=k==='spikeA'||k==='spikeB'||k==='setHit'||k==='bumpHit'?34:15,f=1-Math.exp(-dt*sn);for(let i=0;i<11;i++)r.cur[i]+=(tg[i]-r.cur[i])*f;
  const c=r.cur,air=p.y>0&&k!=='dive';r.ph+=dt*(4+sp*2.1);
  const run=clamp(sp/3.2,0,1)*(air||p.dive>0?0:1),s=Math.sin(r.ph),co=Math.cos(r.ph),dirF=(p.vx*Math.sin(p.yaw)+p.vz*Math.cos(p.yaw))/(sp||1);
  const cr=c[0]*(1-run*.45);let l1=cr,k1=2*cr,l2=cr,k2=2*cr;
  l1=lerp(l1,(.35+.75*s)*(dirF<-.3?.7:1),run);k1=lerp(k1,.55+.75*Math.max(0,co),run);l2=lerp(l2,(.35-.75*s)*(dirF<-.3?.7:1),run);k2=lerp(k2,.55+.75*Math.max(0,-co),run);
  if(air){l1=.1;k1=.7+c[10]*.4;l2=-.15;k2=.9+c[10]*.3;}
  let drop=.88*(1-Math.cos(cr))+run*(.05+.05*Math.abs(co)*-1);let hop=0;
  if(k==='cheer'){hop=Math.abs(Math.sin(G.t*7+p.id))*.22;}
  const pit=c[3];r.g.position.set(p.x,p.y+hop,p.z);r.g.rotation.y=p.yaw;
  r.body.position.y=(.95-drop)*(1-pit*.58);r.body.rotation.x=pit;r.roll=(r.roll||0)+(((k==='block'||k==='blockS')?(p.reach||0)*p.s*.3:0)-(r.roll||0))*Math.min(1,dt*14);r.body.rotation.z=r.roll;
  r.tor.rotation.set(c[1]+run*.16*dirF,c[2],0,'YXZ');
  const wave=k==='cheer'?Math.sin(G.t*11+p.id)*.25:0,ra=run*(k==='ready'?1:0);
  const arm=(a,lift,inn,el,sg,sw)=>{a[0].rotation.set(-(lift*(1-ra*.5)+sw*ra*.8),0,sg*inn+wave*sg,'XYZ');a[1].rotation.x=-(el+ra*.5);};
  arm(r.aL,c[4],c[5],c[6],-1,-s);arm(r.aR,c[7],c[8],c[9],1,s);
  const leg=(l,a,kn)=>{l[0].rotation.x=-a+(pit>.6?.25:0);l[1].rotation.x=kn;l[2].rotation.x=clamp(a-kn,-.9,.5);};leg(r.lL,l1,k1);leg(r.lR,l2,k2);
  const hy=Math.atan2(b.x-p.x,b.z-p.z)-p.yaw,ya=clamp(Math.atan2(Math.sin(hy),Math.cos(hy))-c[2],-1.1,1.1),hp=clamp(-Math.atan2(b.y-p.y-1.7,hyp(b.x-p.x,b.z-p.z)+.2),-1,.5);
  const ls=k==='sad'?0:1;r.head.rotation.y+=(ya*ls-r.head.rotation.y)*Math.min(1,dt*9);r.head.rotation.x+=((ls?hp*.75-c[1]*.7-pit*.6:.5)-r.head.rotation.x)*Math.min(1,dt*9);
}

// ---------- world ----------
function buildWorld(canvas){
  const R3=V.r=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  R3.shadowMap.enabled=true;R3.shadowMap.type=THREE.PCFSoftShadowMap;R3.toneMapping=THREE.ACESFilmicToneMapping;R3.toneMappingExposure=.92;
  const sc=V.scene=new THREE.Scene();V.play=new THREE.Group();sc.add(V.play);V.f=1;V.cam=new THREE.PerspectiveCamera(46,1,.1,400);sc.fog=new THREE.Fog(0xbfe9fb,60,230);
  V.hemi=new THREE.HemisphereLight(0xcfeeff,0xf0dcae,1.3);sc.add(V.hemi);
  const L=V.sun=new THREE.DirectionalLight(0xffffff,2.6);L.castShadow=true;L.shadow.mapSize.set(2048,2048);Object.assign(L.shadow.camera,{left:-15,right:15,top:15,bottom:-15,near:1,far:60});L.shadow.bias=-.0004;L.shadow.normalBias=.03;sc.add(L,L.target);
  // sky
  V.skyM=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{a:{value:new THREE.Color()},b:{value:new THREE.Color()},s:{value:new THREE.Color()},d:{value:new THREE.Vector3()}},
    vertexShader:'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec3 p;uniform vec3 a,b,s,d;void main(){vec3 n=normalize(p);float h=pow(clamp(n.y*1.9,0.,1.),.62);vec3 c=mix(b,a,h);float k=max(dot(n,normalize(d)),0.);c+=s*(pow(k,700.)*1.6+pow(k,26.)*.28);gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}'});
  const sky=new THREE.Mesh(new THREE.SphereGeometry(300,32,20),V.skyM);sc.add(sky);
  // sand
  const st=canvasTex(512,512,(c,w,h)=>{c.fillStyle='#fff';c.fillRect(0,0,w,h);for(let i=0;i<2600;i++){const v=Math.random()<.55,x=rnd(w),y=rnd(h),r=rnd(2,9);c.fillStyle=v?'rgba(150,110,60,.055)':'rgba(255,255,255,.35)';c.beginPath();c.ellipse(x,y,r*1.5,r,rnd(3),0,TAU);c.fill();}for(let i=0;i<9000;i++){c.fillStyle='rgba(120,85,45,.16)';c.fillRect(rnd(w),rnd(h),1,1);}});
  st.wrapS=st.wrapT=THREE.RepeatWrapping;st.repeat.set(26,26);st.anisotropy=8;
  V.sand=mat(0xf4dfae,{map:st,roughness:1});const gp=new THREE.PlaneGeometry(220,120,110,60),q=gp.attributes.position;
  for(let i=0;i<q.count;i++){const x=q.getX(i),y=q.getY(i),z=-(y)+30,far=Math.max(0,Math.max(Math.abs(x)-8,Math.abs(z)-12.5));let h=Math.min(1,far/8)*(Math.sin(x*.31+z*.17)*.16+Math.sin(x*.13-z*.29)*.2)-(z<-20?(-20-z)*.09:0);if(z>18)h+=Math.min(3,(z-18)*.18);q.setZ(i,h);}gp.computeVertexNormals();
  const ground=mesh(gp,V.sand,0,0,30,sc,false);ground.rotation.x=-Math.PI/2;
  // sea
  V.seaG=new THREE.PlaneGeometry(420,200,70,40);V.seaM=new THREE.MeshStandardMaterial({color:0x12a9c4,roughness:.28,metalness:.05,flatShading:true,vertexColors:true});
  V.seaG.setAttribute('color',new THREE.BufferAttribute(new Float32Array(V.seaG.attributes.position.count*3),3));V.sea=new THREE.Mesh(V.seaG,V.seaM);V.sea.rotation.x=-Math.PI/2;V.sea.position.set(0,-.55,-126);sc.add(V.sea);
  V.foam=[0,1,2].map(i=>{const n=70,g=new THREE.PlaneGeometry(220,.7-i*.12,n,1),p=g.attributes.position;for(let j=0;j<p.count;j++)p.setY(j,p.getY(j)+Math.sin(p.getX(j)*.22+i*2)*.5+Math.sin(p.getX(j)*.61+i)*.22);const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.8,depthWrite:false}));m.rotation.x=-Math.PI/2;sc.add(m);return m;});
  // islands
  const isl=(x,z,r,h,c)=>{const g=new THREE.ConeGeometry(r,h,9,3),p=g.attributes.position;for(let i=0;i<p.count;i++)if(p.getY(i)<h/2-.1){p.setX(i,p.getX(i)*(1+.22*Math.sin(p.getZ(i)*3)));}g.computeVertexNormals();const m=mesh(g,mat(c,{flatShading:true,roughness:1}),x,h/2-2,z,sc,false);m.scale.z=.6;};
  isl(-78,-165,30,20,0x4f9c78);isl(-48,-172,20,11,0x5fae86);isl(88,-180,34,15,0x4a8f86);
  // clouds
  V.clouds=[];const cm=V.cloudM=new THREE.MeshStandardMaterial({color:0xffffff,roughness:1,emissive:0xffffff,emissiveIntensity:.25,fog:false});
  for(let i=0;i<8;i++){const g=new THREE.Group();for(let j=0;j<5;j++){const r=rnd(4,8),s=new THREE.Mesh(new THREE.IcosahedronGeometry(r,2),cm);s.position.set((j-2)*6.5+rnd(-1,1),r*.25,rnd(-3,3));s.scale.y=.55;g.add(s);}g.position.set(-190+i*54,rnd(38,78),-rnd(170,215));g.scale.setScalar(rnd(.55,1.1));sc.add(g);V.clouds.push(g);}
  // court tape
  const tm=V.tape=mat(0x1557c0,{roughness:.8}),line=()=>mesh(new THREE.BoxGeometry(1,.022,1),tm,0,.012,0,sc,false);V.lines=[line(),line(),line(),line()];V.ant=[new THREE.Group(),new THREE.Group()];sc.add(...V.ant);
  // net
  const wood=mat(0xffffff,{roughness:.5}),pad=mat(0xff6b4a);
  for(const s of[-1,1]){mesh(new THREE.CylinderGeometry(.055,.055,2.62,16),wood,s*4.75,1.31,0);mesh(new THREE.CylinderGeometry(.15,.15,1.7,20),pad,s*4.75,.86,0);
    for(let i=0;i<9;i++)mesh(new THREE.CylinderGeometry(.014,.014,.2,8),mat(i%2?0xffffff:0xe23b2e),0,1.53+i*.2,.02,V.ant[s>0?1:0],false);
    for(const y of[NETB,NET])mesh(new THREE.CylinderGeometry(.008,.008,.55,6),wood,s*4.5,y,0,sc,false).rotation.z=Math.PI/2;}
  const nt=canvasTex(1024,128,(c,w,h)=>{c.clearRect(0,0,w,h);c.strokeStyle='rgba(30,40,60,.85)';c.lineWidth=1.6;for(let i=0;i<=w;i+=12.5){c.beginPath();c.moveTo(i,0);c.lineTo(i,h);c.stroke();}for(let i=0;i<=h;i+=12.6){c.beginPath();c.moveTo(0,i);c.lineTo(w,i);c.stroke();}c.fillStyle='#ffd23f';c.fillRect(0,0,w,10);c.fillRect(0,h-8,w,8);c.fillRect(0,0,8,h);c.fillRect(w-8,0,8,h);});nt.anisotropy=8;
  V.netG=new THREE.PlaneGeometry(8.5,.98,50,6);V.net=new THREE.Mesh(V.netG,new THREE.MeshStandardMaterial({map:nt,transparent:true,side:2,alphaTest:.2,roughness:.8}));V.net.position.set(0,(NET+NETB)/2,0);V.net.castShadow=true;V.play.add(V.net);
  // boards round the court
  const bd=(t,bg,fg)=>mat(0xffffff,{map:canvasTex(512,96,(c,w,h)=>{c.fillStyle=bg;c.fillRect(0,0,w,h);c.fillStyle=fg;c.font='62px "Paytone One",sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(t,w/2,h/2+3);})});
  const B=[bd('sideout','#ff6b4a','#fff'),bd('beach club','#0c4a5e','#ffd23f'),bd('sideout','#ffd23f','#0c4a5e'),bd('beach club','#1a9db3','#fff')];V.boards=B;
  for(let i=0;i<5;i++)mesh(new THREE.BoxGeometry(3.6,.68,.09),B[i%4],-7.4+i*3.7,.34,-13.2);
  for(const s of[-1,1])for(let i=0;i<5;i++){const m=mesh(new THREE.BoxGeometry(3.6,.68,.09),B[(i+(s>0?2:1))%4],s*8.9,.34,-11+i*3.7);m.rotation.y=-s*Math.PI/2;}
  // stands and crowd
  const plank=mat(0xc98f56,{roughness:.9}),frame=mat(0x8a5a33,{roughness:.9}),spots=[];
  for(const s of[-1,1])for(let r=0;r<4;r++){const x=s*(10.6+r*.95);mesh(new THREE.BoxGeometry(.8,.1,15),plank,x,.5+r*.5,-3.6);for(let k=0;k<5;k++)mesh(new THREE.BoxGeometry(.1,.5+r*.5,.1),frame,x+s*.3,(.5+r*.5)/2,-10.6+k*3.5,sc,false);
    for(let z=-10.6;z<3.6;z+=.78)if(Math.random()<.72)spots.push([x,.55+r*.5,z+rnd(-.12,.12),s]);}
  const cb=V.cb=new THREE.InstancedMesh(new THREE.CapsuleGeometry(.17,.36,4,10),mat(0xffffff),spots.length),ch=V.ch=new THREE.InstancedMesh(new THREE.SphereGeometry(.135,12,10),mat(0xffffff),spots.length);cb.castShadow=false;V.spots=spots.map(s=>({p:s,ph:rnd(6.28),j:rnd(.5,1)}));
  const pal=[0xff6b4a,0xffd23f,0x1a9db3,0xf7f3e8,0x2f6fe0,0xf29ac0,0x6cc7a1];spots.forEach((s,i)=>{const c=new THREE.Color(pal[Math.random()*pal.length|0]);c.offsetHSL(0,0,rnd(-.05,.05));cb.setColorAt(i,c);ch.setColorAt(i,c.clone().lerp(new THREE.Color(0xffffff),.25));});cb.frustumCulled=ch.frustumCulled=false;sc.add(cb,ch);
  // palms
  const trunk=mat(0x9a6b3f,{roughness:1}),leaf=mat(0x3fa45b,{side:2,roughness:.8,flatShading:true}),leaf2=mat(0x2f8a50,{side:2,roughness:.8,flatShading:true});V.palms=[];
  const palm=(x,z,h,ln)=>{const g=new THREE.Group();g.position.set(x,-.1,z);let px=0,py=0;for(let i=0;i<8;i++){const t=i/8,nx=ln*Math.pow((i+1)/8,2),ny=h*(i+1)/8;const m=mesh(new THREE.CylinderGeometry(.15-.06*t,.2-.06*t,hyp(nx-px,ny-py)*1.04,9),trunk,(px+nx)/2,(py+ny)/2,0,g);m.rotation.z=-Math.atan2(nx-px,ny-py);px=nx;py=ny;}
    const top=new THREE.Group();top.position.set(px,py,0);g.add(top);for(let i=0;i<11;i++){const lg=new THREE.PlaneGeometry(.72,3.1,2,8),p=lg.attributes.position;for(let j=0;j<p.count;j++){const v=(p.getY(j)+1.55)/3.1,u=p.getX(j);p.setXYZ(j,u*Math.sin(Math.min(1,v*1.15+.12)*Math.PI)*1.15,.55*Math.sin(v*2.1)-1.75*v*v*(.7+.3*(i%3)/2)-Math.abs(u)*.5,v*2.9);}lg.computeVertexNormals();const m=mesh(lg,i%2?leaf:leaf2,0,0,0,top);m.rotation.y=i/11*TAU+(i%2)*.15;m.receiveShadow=false;}
    for(let i=0;i<3;i++)mesh(new THREE.SphereGeometry(.15,10,8),frame,Math.cos(i*2.1)*.2,-.15,Math.sin(i*2.1)*.2,top);sc.add(g);V.palms.push(top);};
  palm(-11.5,-15.5,6.6,1.4);palm(-14.2,-17,7.8,-1);palm(12.5,-16,7.2,-1.6);palm(16.5,-13,6.2,1);palm(-18,-9,6.8,1.2);palm(19,-5,7.4,-1.2);palm(-13,11,6.5,-1);palm(13.5,12,7,1.1);
  // umbrellas, towels
  const umb=(x,z,a,b,t)=>{const g=new THREE.Group();g.position.set(x,0,z);g.rotation.z=t;mesh(new THREE.CylinderGeometry(.03,.03,2.2,8),wood,0,1.1,0,g);for(let i=0;i<10;i++){const c=mesh(new THREE.ConeGeometry(1.35,.55,3,1,true,i/10*TAU,TAU/10),mat(i%2?a:b,{side:2,flatShading:true}),0,2.2,0,g);}sc.add(g);const tw=mesh(new THREE.BoxGeometry(.8,.03,1.7),mat(a),x+1.2,.03,z+.2,sc,false);tw.rotation.y=t*2;};
  umb(-4.5,-17.5,0xff6b4a,0xffffff,.1);umb(1.2,-18.6,0xffd23f,0x1a9db3,-.08);umb(6.5,-17.2,0x2f6fe0,0xffffff,.12);umb(-8.6,-19,0xffd23f,0xffffff,-.1);umb(10,-19.3,0xff6b4a,0xffd23f,.06);umb(17,-18,0xffffff,0x1a9db3,.1);umb(-21,-17,0xf29ac0,0xffffff,0);
  // lifeguard tower
  {const g=new THREE.Group();g.position.set(-17.5,-.3,-20);g.rotation.y=.45;const w=mat(0xf7f3e8,{roughness:.8}),r=mat(0xe8503a),t=mat(0x1a9db3);for(const x of[-1,1])for(const z of[-1,1])mesh(new THREE.CylinderGeometry(.09,.09,2.6,8),w,x,1.2,z,g);mesh(new THREE.BoxGeometry(3.2,.14,3),w,0,2.5,0,g);mesh(new THREE.BoxGeometry(2.1,1.7,1.9),t,0,3.4,-.2,g);mesh(new THREE.BoxGeometry(1.2,.8,.06),mat(0x0c4a5e),0,3.6,.77,g);const rf=mesh(new THREE.ConeGeometry(2.1,.9,4),r,0,4.7,-.2,g);rf.rotation.y=Math.PI/4;const rp=mesh(new THREE.BoxGeometry(.9,.1,3.2),w,0,1.2,2.7,g);rp.rotation.x=.75;sc.add(g);}
  // sailboats
  V.boats=[[-25,-95,0xff6b4a],[34,-110,0xffffff],[6,-140,0xffd23f]].map(([x,z,c])=>{const g=new THREE.Group();const h=mesh(new THREE.CylinderGeometry(1.1,.6,1,8,1),mat(0xf7f3e8),0,.3,0,g,false);h.scale.set(2.6,1,1);const s=new THREE.Shape();s.moveTo(0,0);s.lineTo(0,7);s.quadraticCurveTo(3,3,3.2,0);const m=mesh(new THREE.ShapeGeometry(s),mat(c,{side:2}),.2,1.2,0,g,false);const s2=mesh(new THREE.ShapeGeometry(s),mat(0xffffff,{side:2}),-.1,1.2,0,g,false);s2.scale.set(-.6,.75,1);g.position.set(x,-.4,z);sc.add(g);return g;});
  // bunting + wind flag
  const bun=(x0,z0,x1,z1,y)=>{const n=26,cs=[0xff6b4a,0xffd23f,0xffffff,0x1a9db3];for(let i=0;i<n;i++){const t=(i+.5)/n,s=new THREE.Shape();s.moveTo(-.16,0);s.lineTo(.16,0);s.lineTo(0,-.36);const m=mesh(new THREE.ShapeGeometry(s),mat(cs[i%4],{side:2}),lerp(x0,x1,t),y-Math.sin(t*Math.PI)*.9,lerp(z0,z1,t),sc,false);m.rotation.y=-Math.atan2(z1-z0,x1-x0);}for(const[x,z]of[[x0,z0],[x1,z1]])mesh(new THREE.CylinderGeometry(.06,.08,y+.1,10),wood,x,y/2,z);};
  bun(-9.4,-13.4,9.4,-13.4,4.4);
  V.flagG=new THREE.PlaneGeometry(.95,.5,10,1);V.flagG.translate(.475,0,0);V.flag=mesh(V.flagG,mat(0xff6b4a,{side:2}),4.75,3.15,0);mesh(new THREE.CylinderGeometry(.02,.02,.9,8),wood,4.75,3,0);
  // night floodlights
  V.flood=new THREE.Group();V.lampM=new THREE.MeshBasicMaterial({color:0xfff6d8});for(const[x,z]of[[-9.6,-12.6],[9.6,-12.6],[-9.6,9],[9.6,9]]){mesh(new THREE.CylinderGeometry(.08,.12,8,10),mat(0xcfd8e2),x,4,z,V.flood);const h=mesh(new THREE.BoxGeometry(1.6,.6,.2),V.lampM,x,8.1,z,V.flood,false);h.lookAt(0,0,0);}sc.add(V.flood);
  // ball
  const bt=canvasTex(1024,512,(c,w,h)=>{const C=['#ffd23f','#fffaf0','#1f66d6'];for(let i=0;i<6;i++)for(let j=0;j<3;j++){c.fillStyle=C[(i+j)%3];c.beginPath();const x=i*w/6+j*w/18;c.moveTo(x,0);c.bezierCurveTo(x+70,h*.3,x-70,h*.7,x,h);c.lineTo(x+w/18+1,h);c.bezierCurveTo(x+w/18-70,h*.7,x+w/18+70,h*.3,x+w/18,0);c.fill();c.strokeStyle='rgba(20,40,70,.35)';c.lineWidth=3;c.stroke();}});
  V.ball=mesh(new THREE.SphereGeometry(.125,32,24),mat(0xffffff,{map:bt,roughness:.45}),0,0,0,V.play);
  const TN=V.TN=18;V.trG=new THREE.BufferGeometry();V.trG.setAttribute('position',new THREE.BufferAttribute(new Float32Array(TN*6),3));V.trG.setAttribute('color',new THREE.BufferAttribute(new Float32Array(TN*8),4));const ix=[];for(let i=0;i<TN-1;i++){const a=i*2;ix.push(a,a+1,a+2,a+1,a+3,a+2);}V.trG.setIndex(ix);V.trail=new THREE.Mesh(V.trG,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:2}));V.trail.frustumCulled=false;V.play.add(V.trail);V.trP=[];
  // ground markers
  const ring=(a,b,c,o)=>{const m=new THREE.Mesh(new THREE.RingGeometry(a,b,48),new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:o,depthWrite:false,side:2}));m.rotation.x=-Math.PI/2;m.position.y=.035;m.renderOrder=3;V.play.add(m);return m;};
  const blob=canvasTex(128,128,(c)=>{const g=c.createRadialGradient(64,64,6,64,64,62);g.addColorStop(0,'rgba(40,25,10,.62)');g.addColorStop(.55,'rgba(40,25,10,.4)');g.addColorStop(1,'rgba(40,25,10,0)');c.fillStyle=g;c.fillRect(0,0,128,128);});
  V.sh=new THREE.Mesh(new THREE.PlaneGeometry(.56,.56),new THREE.MeshBasicMaterial({map:blob,transparent:true,depthWrite:false}));V.sh.rotation.x=-Math.PI/2;V.sh.position.y=.03;V.play.add(V.sh);
  V.landR=ring(.2,.27,0xffffff,.85);V.cueIn=ring(.4,.48,0xffd23f,.95);V.cueOut=ring(.955,1,0xffffff,.9);V.tgt=ring(1.07,1.15,0xffd23f,.9);
  V.ret=[0xff3d1f,0x1557c0].map(c=>{const g=new THREE.Group();const a=ring(.33,.42,c,.95),d=ring(0,.08,c,.95);a.position.y=d.position.y=0;g.add(a,d);for(let i=0;i<4;i++){const b=new THREE.Mesh(new THREE.PlaneGeometry(.05,.2),a.material);b.rotation.x=-Math.PI/2;b.rotation.z=i*Math.PI/2;b.position.set(Math.sin(i*Math.PI/2)*.5,0,Math.cos(i*Math.PI/2)*.5);g.add(b);}g.position.y=.045;V.play.add(g);return g;});
  V.you=[0xffd23f,0x8ee6ff].map(c=>{const m=new THREE.Mesh(new THREE.ConeGeometry(.1,.2,4),new THREE.MeshBasicMaterial({color:c}));m.rotation.x=Math.PI;V.play.add(m);return m;});
  // sand spray + ball marks + footprints
  V.PN=160;V.part=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.032,0),V.sand.clone(),V.PN);V.part.material.map=null;V.part.frustumCulled=false;V.play.add(V.part);V.ps=Array.from({length:V.PN},()=>({l:0,x:0,y:-9,z:0,vx:0,vy:0,vz:0}));V.pi=0;
  V.MN=90;V.marks=new THREE.InstancedMesh(new THREE.CircleGeometry(1,14),new THREE.MeshBasicMaterial({color:0x7a5426,transparent:true,opacity:.17,depthWrite:false}),V.MN);V.marks.frustumCulled=false;V.mi=0;const z0=new THREE.Matrix4().makeScale(0,0,0);for(let i=0;i<V.MN;i++)V.marks.setMatrixAt(i,z0);V.play.add(V.marks);
  V.tmp=new THREE.Object3D();V.camP=new THREE.Vector3(0,5,14);V.camL=new THREE.Vector3();V.shake=0;V.cheer=0;V.time=0;
  V.guys=[makeGuy(0x1f63e0,0x0c3a9a,0xffffff),makeGuy(0x2fa8e8,0x1672ac,null),makeGuy(0xff5a3c,0xb5301a,null),makeGuy(0xff8a3c,0xc2541a,0xffffff)];
  setSky('noon');
}
function setCourt(){const[a,b,c,d]=V.lines;V.cw=HW;a.scale.set(HW*2+.12,1,.07);b.scale.copy(a.scale);c.scale.set(.07,1,HL*2);d.scale.copy(c.scale);a.position.z=-HL;b.position.z=HL;c.position.x=-HW;d.position.x=HW;V.ant[0].position.x=-HW-.05;V.ant[1].position.x=HW+.05;V.trP=[];}
function setSky(n){const k=SKY[n]||SKY.noon;V.skyN=n;V.skyM.uniforms.a.value.set(k.top);V.skyM.uniforms.b.value.set(k.bot);V.skyM.uniforms.s.value.set(k.sun);V.skyM.uniforms.d.value.set(n==='sunset'?-40:n==='night'?60:k.pos[0]*6,n==='sunset'?14:60,-130);
  V.sun.color.set(k.sun);V.sun.intensity=k.si;V.sun.position.set(...k.pos);V.hemi.color.set(n==='sunset'?0xe6d0e0:n==='night'?0x8fb0ea:0xd6f1ff);V.hemi.groundColor.set(k.gnd);V.hemi.intensity=k.amb;V.scene.fog.color.set(k.bot);V.sand.color.set(k.sand);V.part.material.color.set(k.sand);
  V.seaA=new THREE.Color(k.sea);V.seaB=new THREE.Color(k.sea2);V.seaM.color.set(0xffffff);V.flood.visible=n==='night';V.cloudM.color.set(n==='sunset'?0xffc6a6:n==='night'?0x44598a:0xffffff);V.cloudM.emissive.set(n==='night'?0x0:n==='sunset'?0xff9a70:0xffffff);
  const c=V.seaG.attributes.color,p=V.seaG.attributes.position,t=new THREE.Color();for(let i=0;i<c.count;i++){t.copy(V.seaA).lerp(V.seaB,Math.pow(clamp((p.getY(i)+100)/200,0,1),.5));t.offsetHSL(0,0,rnd(-.018,.018));c.setXYZ(i,t.r,t.g,t.b);}c.needsUpdate=true;}
function spray(x,z,n,v){for(let i=0;i<n;i++){const p=V.ps[V.pi=(V.pi+1)%V.PN],a=rnd(TAU),s=rnd(v);p.x=x;p.y=.05;p.z=z;p.vx=Math.cos(a)*s;p.vz=Math.sin(a)*s;p.vy=rnd(.8,1.6+v);p.l=1;}}
function mark(x,z,r){V.tmp.position.set(x,.026,z);V.tmp.rotation.set(-Math.PI/2,0,0);V.tmp.scale.set(r,r*.85,1);V.tmp.updateMatrix();V.marks.setMatrixAt(V.mi=(V.mi+1)%V.MN,V.tmp.matrix);V.marks.instanceMatrix.needsUpdate=true;}
function resize(){const c=V.r.domElement,w=c.clientWidth||innerWidth,h=c.clientHeight||innerHeight;V.r.setPixelRatio(Math.min(devicePixelRatio||1,V.low?1:1.75));V.r.setSize(w,h,false);V.cam.aspect=w/h;V.cam.fov=V.fp?clamp(72*Math.max(1,1.1/V.cam.aspect),72,92):clamp(46*Math.max(1,1.25/V.cam.aspect),46,74);V.cam.updateProjectionMatrix();}
function drawWorld(G,dt,ui){
  V.time+=dt;const t=V.time,b=G.ball,w=G.wind,ws=hyp(w.x,w.z);
  if(V.cw!==HW)setCourt();V.play.rotation.y=V.f<0?Math.PI:0;
  G.P.forEach((p,i)=>{V.guys[i].g.visible=!p.gone;if(p.gone)return;poseGuy(V.guys[i],p,G,dt);const sp=hyp(p.vx,p.vz);p._st=(p._st||0)+sp*dt;if(p._st>.85&&p.y===0){p._st=0;p._f=-(p._f||1);mark(p.x+Math.cos(p.yaw)*.1*p._f,p.z-Math.sin(p.yaw)*.1*p._f,.1);if(sp>4)spray(p.x,p.z,2,.7);}});
  V.ball.position.set(b.x,b.y,b.z);const sm=hyp(b.sx,b.sy,b.sz),rs=sm||hyp(b.vx,b.vy,b.vz)*.5;if(rs>.1)V.ball.rotateOnWorldAxis(sm?new THREE.Vector3(b.sx/sm,b.sy/sm,b.sz/sm):new THREE.Vector3(1,0,0),rs*dt*.6);
  V.sh.position.set(b.x,.03,b.z);const q=clamp(1-b.y/9,.25,1);V.sh.scale.setScalar(1.7-q*.8);V.sh.material.opacity=.35+.6*q;
  // trail
  V.trP.unshift([b.x,b.y,b.z]);if(V.trP.length>V.TN)V.trP.pop();const live=G.state==='rally'||G.state==='dead',sp=hyp(b.vx,b.vy,b.vz),al=live?clamp((sp-8)/10,0,.75):0,pa=V.trG.attributes.position,ca=V.trG.attributes.color;
  if(G.state==='serve')V.trP.length=1;for(let i=0;i<V.TN;i++){const p=V.trP[Math.min(i,V.trP.length-1)],r=.11*(1-i/V.TN),a=al*(1-i/V.TN);pa.setXYZ(i*2,p[0]-r*.7,p[1]+r*.7,p[2]);pa.setXYZ(i*2+1,p[0]+r*.7,p[1]-r*.7,p[2]);ca.setXYZW(i*2,1,1,.85,a);ca.setXYZW(i*2+1,1,1,.85,a);}pa.needsUpdate=ca.needsUpdate=true;
  // particles
  const T=V.tmp;T.rotation.set(0,0,0);for(let i=0;i<V.PN;i++){const p=V.ps[i];if(p.l>0){p.l-=dt*1.6;p.vy-=9*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;if(p.y<.02){p.y=.02;p.vx=p.vz=0;}}T.position.set(p.x,p.y,p.z);T.scale.setScalar(p.l>0?Math.min(1,p.l*1.4):0);T.updateMatrix();V.part.setMatrixAt(i,T.matrix);}V.part.instanceMatrix.needsUpdate=true;
  // net ripple
  const np=V.netG.attributes.position,wo=Math.max(0,G.wobble);for(let i=0;i<np.count;i++){const x=np.getX(i),y=np.getY(i),e=1-Math.pow(x/4.25,2);np.setZ(i,e*(Math.sin(t*2+x*1.3)*.012*(1+ws*.5)*(1-Math.abs(y))+wo*wo*.22*Math.exp(-Math.pow((x-(G.wobX||0))*.9,2))*Math.sin(t*26)));}np.needsUpdate=true;
  // sea, foam, clouds, flag, palms
  const s=V.seaG.attributes.position;if((V.sk=!V.sk)){for(let i=0;i<s.count;i++){const x=s.getX(i),y=s.getY(i);s.setZ(i,Math.sin(x*.12+t*.9)*.28+Math.sin(y*.21-t*1.2+x*.05)*.34);}s.needsUpdate=true;}
  V.foam.forEach((f,i)=>{const c=(t*.11+i/3)%1;f.position.set(0,-.18-.1*(1-c)*1.5,-31+6.6*Math.sin(c*Math.PI*.5)-1);f.position.y=-(Math.max(0,-20-f.position.z)*.09)+.05;f.material.opacity=.8*Math.sin(c*Math.PI)*(V.skyN==='night'?.45:1);});
  V.clouds.forEach((c,i)=>{c.position.x+=dt*(.5+i*.05);if(c.position.x>230)c.position.x=-230;});V.boats.forEach((o,i)=>{o.position.x+=dt*(i%2?-.5:.6);o.rotation.z=Math.sin(t*.8+i)*.05;if(Math.abs(o.position.x)>110)o.position.x*=-.98;});
  const fp=V.flagG.attributes.position;for(let i=0;i<fp.count;i++){const x=fp.getX(i);fp.setZ(i,Math.sin(x*6-t*(4+ws*2.5))*.09*x);}fp.needsUpdate=true;V.flag.rotation.y=-Math.atan2(w.z*V.f,w.x*V.f);V.flag.rotation.z=-Math.max(0,.9-ws*.4);
  V.palms.forEach((p,i)=>{p.rotation.x=Math.sin(t*1.1+i)*.03*(1+ws*.5);p.rotation.z=Math.sin(t*.9+i*2)*.03*(1+ws*.5);});
  V.cheer=Math.max(0,V.cheer-dt*.55);V.spots.forEach((o,i)=>{const[x,y,z]=o.p,h=calm?0:Math.max(0,Math.sin(t*9*o.j+o.ph))*.3*V.cheer*o.j+Math.sin(t*1.3+o.ph)*.012;T.position.set(x,y+.36+h,z);T.scale.setScalar(1);T.updateMatrix();V.cb.setMatrixAt(i,T.matrix);T.position.y+=.46;T.updateMatrix();V.ch.setMatrixAt(i,T.matrix);});V.cb.instanceMatrix.needsUpdate=V.ch.instanceMatrix.needsUpdate=true;
  markers(G,ui,t);const me1=ui.cam==='first'&&!ui.menu&&!ui.two;if(me1!==V.fp)setFP(me1,ui);if(me1)eyes(G,dt,ui);else camera(G,dt,ui);V.r.render(V.scene,V.cam);
}
function markers(G,ui,t){
  const hs=G.P.filter(p=>p.human>=0),live=G.state==='rally',pl=live?G.plan:null,me=pl&&(pl.p.human>=0||G.demo&&pl.p.id===0)?pl.p:null,as=G.opt.assist&&!ui.menu;
  V.landR.visible=as&&live;if(V.landR.visible){V.landR.position.set(G.land.x,.036,G.land.z);const o=Math.abs(G.land.x)>HW+R||Math.abs(G.land.z)>HL+R;V.landR.material.color.set(o?0xff3d1f:0xffffff);}
  const c=ui.cue=me&&as&&!(G.out&&G.n===0&&G.lastTeam!==me.team)?cueFor(G,me,pl):null;V.cueIn.visible=V.cueOut.visible=!!c;
  if(c){V.cueIn.position.set(pl.sx,.04,pl.sz);V.cueOut.position.set(pl.sx,.042,pl.sz);const r=.46+clamp(c.left,0,1.4)*1.5;V.cueOut.scale.setScalar(r);const hot=Math.abs(c.left)<.11;V.cueIn.material.color.set(hot?0x39d98a:0xffd23f);V.cueOut.material.color.set(hot?0x39d98a:0xffffff);V.cueOut.material.opacity=clamp(1.3-c.left,.15,.95);}
  for(let k=0;k<2;k++){const p=hs.find(h=>h.human===k);V.ret[k].visible=!!p&&!ui.menu&&!(G.opt.drill==='pass'||G.opt.drill==='set'||G.opt.drill==='block');V.you[k].visible=!!p&&!ui.menu&&!V.fp;if(p){V.ret[k].position.set(p.aim.x,.045,p.aim.z);V.you[k].position.set(p.x,p.y+2.25+Math.sin(t*4)*.04,p.z);V.you[k].rotation.y=t*2;}}
  const d=G.opt.drill;V.tgt.visible=!ui.menu&&(d==='pass'||d==='set');if(V.tgt.visible)V.tgt.position.set(d==='pass'?clamp(G.P[0].x*.35+G.P[1].x*.3,-2.4,2.4):G.P[1].x,.036,d==='pass'?1.8:1.05);
}
function cueFor(G,me,pl){const sp=pl.kind==='spike';if(sp&&me.y===0)return{left:pl.jt-G.t,txt:'Jump'};return{left:pl.t-G.t,txt:sp?'Spike':pl.kind==='set'?'Set':G.n>=2?'Send it over':'Pass'};}
// First person: the camera rides in your head and follows the ball the way a player's eyes do.
function setFP(on,ui){V.fp=on;ui.snap=true;V.cam.near=on?.07:.1;V.trail.material.opacity=on?.45:1;V.hid&&V.hid!==V.guys[ui.me]&&V.hid.head.traverse(o=>{if(o._m)o.material=o._m;});V.hid=V.guys[ui.me||0];V.hid.head.traverse(o=>{if(!o.isMesh)return;o._m=o._m||o.material;if(!o._g){o._g=o._m.clone();o._g.colorWrite=false;o._g.depthWrite=false;}o.material=on?o._g:o._m;});V.yaw=V.pit=0;resize();}
function eyes(G,dt,ui){
  const p=G.P[ui.me||0],g=V.guys[ui.me||0],F=V.f,b={x:G.ball.x*F,y:G.ball.y,z:G.ball.z*F},h=V.eye||(V.eye=new THREE.Vector3());g.g.updateMatrixWorld(true);g.head.getWorldPosition(h);h.y+=.05;h.x+=Math.sin(V.yaw)*.1;h.z-=Math.cos(V.yaw)*.1;
  const P=V.camP,mine=p===G.server&&(G.state==='serve'||G.state==='toss'),f=ui.snap?1:1-Math.exp(-dt*(p.dive>0?16:24));P.x+=(h.x-P.x)*f;P.y+=(h.y-P.y)*f;P.z+=(h.z-P.z)*f;if(ui.snap)P.copy(h);
  let dx=b.x-P.x,dz=b.z-P.z,hd=hyp(dx,dz),yaw=Math.atan2(dx,-dz)*clamp((hd-.25)/1.3,0,1),pit=Math.atan2(b.y-P.y,Math.sin(yaw)*dx-Math.cos(yaw)*dz+.12);pit=pit>2.4||pit<-1.6?-.7:pit*(pit>0?.86:.8);
  if(mine){yaw=0;pit=G.state==='toss'?clamp(pit*.86,-.1,1.15):-.1;}
  else if(G.state==='serve'){yaw=clamp(yaw,-.5,.5);pit=-.05;}
  else if(G.state==='dead'||G.state==='over'){yaw=clamp(yaw,-1.2,1.2);pit=clamp(pit,-.45,.4);}
  yaw=clamp(yaw,-1.5,1.5);pit=clamp(pit,-.7,1.42);const k=ui.snap?1:1-Math.exp(-dt*((calm?6:9)+(calm?5:13)*Math.min(1,Math.abs(pit-V.pit)+Math.abs(yaw-V.yaw)*.6)));ui.snap=false;V.yaw+=(yaw-V.yaw)*k;V.pit+=(pit-V.pit)*k;
  V.shake=Math.max(0,V.shake-dt*2.6);const s=calm?0:V.shake*V.shake*.05;V.cam.position.set(P.x+rnd(-s,s),P.y+rnd(-s,s),P.z);V.cam.rotation.set(V.pit,-V.yaw,0,'YXZ');
}
function camera(G,dt,ui){
  const P=V.camP,L=V.camL,b=G.ball;let px,py,pz,lx,ly,lz,k=3.2;
  if(ui.menu){const a=calm?.5:V.time*.07+.35;px=Math.sin(a)*13;pz=Math.cos(a)*15;py=4.6+Math.sin(a*.7);lx=0;ly=1.5;lz=0;k=1.2;if(Math.abs(px)>7.6)px=Math.sign(px)*7.6;}
  else{const mt=V.f<0?1:0,hs=G.P.filter(p=>p.human>=0&&p.team===mt),F=V.f,fx=F*hs.reduce((a,p)=>a+p.x,0)/(hs.length||1),fz=Math.max(...hs.map(p=>p.z*F),5),hi=ui.cam==='high';
    px=fx*.5+F*b.x*.12;pz=Math.max(hi?14:14.2,fz+7.4);py=(hi?10.5:5.3)+(fz>HL?.5:0);lx=fx*.3+F*b.x*.16;ly=(hi?0:1.35)+clamp((b.y-3.5)*.13,0,.8);lz=(hi?-.6:-.4)+(fz>HL?1.2:0);}
  const f=ui.snap?1:1-Math.exp(-dt*k);ui.snap=false;P.x+=(px-P.x)*f;P.y+=(py-P.y)*f;P.z+=(pz-P.z)*f;L.x+=(lx-L.x)*f;L.y+=(ly-L.y)*f;L.z+=(lz-L.z)*f;
  V.shake=Math.max(0,V.shake-dt*2.6);const s=calm?0:V.shake*V.shake*.14;V.cam.position.set(P.x+rnd(-s,s),P.y+rnd(-s,s),P.z);V.cam.lookAt(L);
}

// ===== Sound (all synthesised) =====
const A={on:true,c:null};
function audio(){if(A.c||!A.on)return;try{const C=A.c=new(window.AudioContext||window.webkitAudioContext)();A.m=C.createGain();A.m.gain.value=.5;A.m.connect(C.destination);const n=C.sampleRate*3,bf=A.nb=C.createBuffer(1,n,C.sampleRate),d=bf.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;
  const s=C.createBufferSource();s.buffer=bf;s.loop=true;const f=C.createBiquadFilter();f.type='lowpass';f.frequency.value=480;const g=C.createGain();g.gain.value=.05;const l=C.createOscillator(),lg=C.createGain();l.frequency.value=.11;lg.gain.value=.035;l.connect(lg).connect(g.gain);l.start();s.connect(f).connect(g).connect(A.m);s.start();}catch(e){A.c=null;}}
function tone(f0,f1,d,v,ty='sine',at=0){if(!A.c||!A.on)return;const C=A.c,o=C.createOscillator(),g=C.createGain(),t=C.currentTime+at;o.type=ty;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g).connect(A.m);o.start(t);o.stop(t+d+.02);}
function noise(fr,q,d,v,att=.002){if(!A.c||!A.on)return;const C=A.c,s=C.createBufferSource(),f=C.createBiquadFilter(),g=C.createGain(),t=C.currentTime;s.buffer=A.nb;f.type='bandpass';f.frequency.value=fr;f.Q.value=q;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+att);g.gain.exponentialRampToValueAtTime(.0005,t+d);s.connect(f).connect(g).connect(A.m);s.start(t,Math.random()*1.5);s.stop(t+d+.05);}
const sfx={touch(k,v){if(k==='spike'||k==='serve'){tone(240,70,.16,.5+v*.012);noise(1500,.8,.09,.5);}else if(k==='block'){tone(190,80,.14,.6);noise(900,.7,.1,.5);}else if(k==='set'){tone(420,260,.06,.22);noise(2200,1,.03,.1);}else{tone(260,120,.11,.45);noise(700,.8,.05,.22);}},
  sand(v){noise(420,.6,.22,clamp(v*.04,.08,.6));},net(){noise(1200,.5,.16,.22);},whistle(n=1){for(let i=0;i<n;i++){tone(2350,2300,.2,.07,'square',i*.26);tone(2480,2420,.2,.06,'square',i*.26);}},cheer(v){noise(1050,.45,1.7,.22*v,.2);noise(1900,.6,1.2,.1*v,.25);},ui(){tone(520,700,.06,.1,'triangle');},good(){tone(660,660,.1,.14,'triangle');tone(990,990,.16,.14,'triangle',.09);}};
