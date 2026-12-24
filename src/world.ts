// @ts-nocheck
// Original WebGL gallery, with meter-scale architecture and a procedural biped.
(() => {
  "use strict";
  const TAU = Math.PI * 2;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const norm = a => { const l = Math.hypot(...a) || 1; return a.map(x => x/l); };
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const add = (a,b) => a.map((v,i)=>v+b[i]);
  const scale = (a,s) => a.map(v=>v*s);
  const rgb = h => {
    if (Array.isArray(h)) return h;
    let s = String(h || '#888888').replace('#','');
    if (s.length === 3) s = s.split('').map(c=>c+c).join('');
    const n = parseInt(s,16);
    return [n>>16&255,n>>8&255,n&255].map(v=>v/255);
  };
  const basis=(x,y,z,p)=>new Float32Array([...x,0,...y,0,...z,0,...p,1]);
  const translate=(x,y,z)=>basis([1,0,0],[0,1,0],[0,0,1],[x,y,z]);
  const rotX=a=>basis([1,0,0],[0,Math.cos(a),Math.sin(a)],[0,-Math.sin(a),Math.cos(a)],[0,0,0]);
  const rotY=a=>basis([Math.cos(a),0,-Math.sin(a)],[0,1,0],[Math.sin(a),0,Math.cos(a)],[0,0,0]);
  function mul(a,b) {
    const c = new Float32Array(16);
    for(let i=0;i<4;i++) for(let j=0;j<4;j++)
      c[i*4+j]=a[j]*b[i*4]+a[4+j]*b[i*4+1]+a[8+j]*b[i*4+2]+a[12+j]*b[i*4+3];
    return c;
  }
  function viewProjection(p,dir,aspect,fov) {
    const z=norm(scale(dir,-1)),x=norm(cross([0,1,0],z)),y=cross(z,x);
    const view=new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,p),-dot(y,p),-dot(z,p),1]);
    const near=.06,far=87,f=1/Math.tan(fov/2);
    return mul(new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)/(near-far),-1,0,0,2*far*near/(near-far),0]),view);
  }
  class Geometry {
    constructor(){this.v=[];}
    point(p,n,u,v,c,m){this.v.push(...p,...n,u,v,...c,m);}
    quad(a,b,c,d,color,mat=0,n=null){
      const normal=n || norm(cross(sub(b,a),sub(d,a))), col=rgb(color);
      for(const [p,u,v] of [[a,0,0],[b,1,0],[c,1,1],[a,0,0],[c,1,1],[d,0,1]]) this.point(p,normal,u,v,col,mat);
    }
    box(x,y,z,w,h,d,col,mat=0) {
      const X=w/2,Y=h/2,Z=d/2;
      const a=[x-X,y-Y,z-Z],b=[x+X,y-Y,z-Z],c=[x+X,y+Y,z-Z],e=[x-X,y+Y,z-Z];
      const f=[x-X,y-Y,z+Z],g=[x+X,y-Y,z+Z],i=[x+X,y+Y,z+Z],j=[x-X,y+Y,z+Z];
      this.quad(f,g,i,j,col,mat);this.quad(b,a,e,c,col,mat);this.quad(g,b,c,i,col,mat);
      this.quad(a,f,j,e,col,mat);this.quad(j,i,c,e,col,mat);this.quad(a,b,g,f,col,mat);
    }
    beam(a,b,r,col,mat=0,sides=7,r2=r){
      const axis=norm(sub(b,a)), u=norm(cross(axis,Math.abs(axis[1])>.9?[1,0,0]:[0,1,0])),v=cross(axis,u);
      const colr=rgb(col);
      for(let i=0;i<sides;i++){
        const theta=TAU*i/sides,phi=TAU*(i+1)/sides;
        const n=add(scale(u,Math.cos(theta)),scale(v,Math.sin(theta))),q=add(scale(u,Math.cos(phi)),scale(v,Math.sin(phi)));
        const p0=add(a,scale(n,r)),p1=add(a,scale(q,r)),p2=add(b,scale(q,r2)),p3=add(b,scale(n,r2));
        for(const [p,normal] of [[p0,n],[p1,q],[p2,q],[p0,n],[p2,q],[p3,n]])this.point(p,normal,0,0,colr,mat);
      }
    }
    rings(x,y,z,levels,color,mat=0,n=14) {
      const col=rgb(color);
      for(let k=0;k<levels.length-1;k++){
        const lo=levels[k],hi=levels[k+1];
        const ring=(l,i)=>[x+l[1]*Math.cos(TAU*i/n),y+l[0],z+(l[3]||0)+l[2]*Math.sin(TAU*i/n)];
        for(let i=0;i<n;i++){
          const a=ring(lo,i),b=ring(lo,i+1),c=ring(hi,i+1),d=ring(hi,i);
          const nr=(i,j)=>{
            const lower=levels[Math.max(0,j-1)],upper=levels[Math.min(levels.length-1,j+1)];
            const slope=(lower[1]-upper[1]+lower[2]-upper[2])/(2*(upper[0]-lower[0]||1));
            return norm([Math.cos(TAU*i/n),slope,Math.sin(TAU*i/n)]);
          };
          for(const [p,no] of [[a,nr(i,k)],[b,nr(i+1,k)],[c,nr(i+1,k+1)],[a,nr(i,k)],[c,nr(i+1,k+1)],[d,nr(i,k+1)]])this.point(p,no,0,0,col,mat);
        }
      }
    }
    ellipsoid(x,y,z,rx,ry,rz,color,m=0,n=10) {
      const levels=[];for(let i=0;i<=8;i++){const a=-Math.PI/2+Math.PI*i/8;levels.push([Math.sin(a)*ry,Math.cos(a)*rx,Math.cos(a)*rz]);}
      this.rings(x,y,z,levels,color,m,n);
    }
  }
  const vs=`
    attribute vec3 aPos,aNorm,aCol; attribute vec2 aUV; attribute float aMat;
    uniform mat4 uModel,uVP; uniform float uTime;
    varying vec3 vP,vN,vC; varying vec2 vUV; varying float vM;
    void main(){vec4 w=uModel*vec4(aPos,1.);vP=w.xyz;vN=mat3(uModel)*aNorm;vC=aCol;vUV=aUV;vM=aMat;gl_Position=uVP*w;}
  `;
  const fs=`
    precision highp float;
    varying vec3 vP,vN,vC; varying vec2 vUV; varying float vM;
    uniform vec3 uEye; uniform float uTime,uGlow,uPhase;uniform sampler2D uTex;
    float hash(vec2 x){return fract(sin(dot(x,vec2(127.1,311.7)))*43758.5453);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
    float bars(float p,float spacing,float a,float b){return smoothstep(a,b,abs(mod(p+spacing*.5,spacing)-spacing*.5));}
    float sunpatch(vec3 p){
      float x=p.x-p.y*.62, z=p.z+uPhase-p.y*.57;
      float localX=x*.92+z*.18;
      float weight=smoothstep(-4.,-1.6,x)*(1.-smoothstep(2.8,4.1,x));
      float pane=bars(z+x*.36,8.,.20,.85)*bars(z+x*.36,2.,.025,.14)*bars(localX,2.3,.03,.13);
      return weight*pane;
    }
    void main(){
      vec3 N=normalize(vN), V=normalize(uEye-vP);vec3 P=vP;P.z+=uPhase;
      float dist=length(uEye-vP), m=vM;
      vec3 base=vC;
      float dirt=noise(P.xz*2.1+vec2(P.y*.63,P.y*1.9));
      vec2 surf=abs(N.x)>.62?P.zy:(abs(N.z)>.62?P.xy:P.xz);
      float fleck=noise(surf*63.);
      float metal=0., emiss=0., alpha=1.;
      if(m<.5){base*=.90+.12*dirt+.035*fleck;}
      else if(m<1.5){
        float grain=noise(vec2(surf.x*32.+sin(surf.y*3.),surf.y*1.3));base*=.78+.27*grain+.10*dirt;
      }else if(m<2.5){metal=1.;base*=.86+.12*dirt+.07*fleck;}
      else if(m<3.5){base*=.86+.15*dirt+.05*fleck;}
      else if(m<4.5){
        vec2 pp=vec2(abs(P.x)*.707-P.z*.707,abs(P.x)*.707+P.z*.707); 
        vec2 cell=floor(pp/vec2(.16,.8));float tone=hash(cell);
        vec2 edge=min(fract(pp/vec2(.16,.8)),1.-fract(pp/vec2(.16,.8)))*vec2(.16,.8);
        float seam=smoothstep(.0003,.008,min(edge.x,edge.y));
        float wood=noise(vec2(pp.x*64.+sin(pp.y*2.+tone*7.),pp.y*2.3+tone*20.));
        base*=mix(.83,1.13,tone)*(.89+.16*wood)*mix(.76,1.,seam);
        float edgeAO=smoothstep(0.,1.5,4.-abs(P.x));base*=mix(.56,1.,edgeAO);
      }else if(m<5.5){
        float sky=noise(surf*.44+vec2(8.,2.));base=mix(vec3(.61,.78,.77),vec3(1.,.94,.72),sky*.85+max(0.,N.y)*.09);
        base+=.08*(1.-smoothstep(0.,.18,min(min(vUV.x,1.-vUV.x),min(vUV.y,1.-vUV.y))));emiss=1.;
      }else if(m<6.5){base*=1.14;emiss=1.;}
      else if(m<7.5){base=texture2D(uTex,clamp(vUV,0.,1.)).rgb;}
      else if(m<8.5){base*=.93+.1*fleck;}
      else if(m<9.5){metal=.32;base*=.90+.15*dirt;}
      else if(m<10.5){base*=.8+.24*dirt;}
      else if(m<11.5){float rr=length(vUV*2.-1.);gl_FragColor=vec4(vec3(.09,.07,.042),.28*pow(max(0.,1.-rr*rr),2.));return;}
      else if(m<12.5){float end=sin(vUV.y*3.14159);alpha=.033*sin(3.14159*vUV.x)*end*end;gl_FragColor=vec4(1.,.90,.61,alpha);return;}
      float seg=mod(P.z+3.+4.,8.)-4.;float wall=smoothstep(1.7,3.9,abs(P.x));
      float pictureWash=exp(-seg*seg*.56)*exp(-pow(abs(P.y-2.64)*.69,2.))*wall;
      float ambient=.43+.34*(N.y*.5+.5)+.065*(1.-smoothstep(3.,6.,P.y));
      float soft=max(dot(N,normalize(vec3(.72,.69,-.32))),0.);
      vec3 illum=vec3(ambient*.94,ambient*.99,ambient)+(.28+.28*sunpatch(vP))*soft*vec3(1.,.87,.64);
      illum+=vec3(.35,.24,.11)*pictureWash;
      float archEdge=exp(-pow((abs(seg)-3.87)*2.55,2.));illum*=1.-archEdge*wall*.24;
      if(m>6.5&&m<7.5)illum=mix(illum,vec3(1.03,.99,.91),.64);
      vec3 col=base*mix(illum,vec3(1.),emiss);
      if(m>3.5&&m<4.5){
        float sun=sunpatch(vP);col+=vec3(.142,.104,.058)*sun;
        float shine=pow(max(0.,1.-V.y),3.);col+=vec3(.071,.084,.073)*shine*(.4+.6*sun);
      }
      if(metal>.01){float fres=pow(1.-max(0.,dot(N,V)),2.6);float spec=pow(max(0.,dot(reflect(-normalize(vec3(.45,.8,-.31)),N),V)),22.);col+=metal*(fres*.21+spec*.42)*vec3(1.,.8,.52);}
      if(m>1.5&&m<2.5)col+=vec3(1.,.55,.15)*uGlow*.35;
      float fog=(1.-exp(-dist*.018))*(.70+.12*max(N.y,0.));col=mix(col,vec3(.66,.63,.49),fog);
      vec2 uv=gl_FragCoord.xy;col+=(hash(uv)-.5)*.010;
      gl_FragColor=vec4(clamp(col,0.,1.),alpha);
    }
  `;
  const WALL='#81958b', INSET='#748c80', GREEN='#38554d', RAIL='#52685a', BRASS='#ba965e',IRON='#34413c',STONE='#b3b3a0';
  function alternateHall(glass){
    const g=new Geometry(),steel=glass?'#c6d6d6':'#353c44', floor=glass?'#cee0db':'#737479';
    g.box(0,-.1,0,8.3,.2,8,floor,3);
    for(const side of [-1,1]){
      const x=side*4;
      if(glass){
        // Freestanding exhibition fins leave views into the planted courtyard.
        g.box(x,2.03,0,.16,4.06,3.48,'#e2e7db');
        g.box(side*6,-.08,0,4,.16,8,'#6d9269');
        for(let i=0;i<5;i++){
          const z=-3.3+i*1.6,tx=side*(6.2+.6*Math.sin(i*2.4));
          g.beam([tx,0,z],[tx,3.8,z],.085,'#796955');
          for(let j=0;j<3;j++)g.beam([tx,1.7+j*.7,z],[tx,3.9+j*.7,z],1.1-j*.19,['#648d74','#7ea382','#a5bb91'][j],0,9,.02);
        }
        for(const z of [-4,-2,0,2]){
          g.box(x,2.85,z,.08,5.7,.065,steel,2);
          g.beam([x,5.68,z],[0,7.25,z],.042,steel,2);
          g.quad([x,5.67,z+.06],[0,7.23,z+.06],[0,7.23,z+1.94],[x,5.67,z+1.94],'#c3e0df',5);
        }
        g.box(x,5.62,0,.13,.14,8,steel,2);
      }else{
        g.box(x+side*.12,2.95,0,.22,5.9,8,'#a86b54');
        for(let i=0;i<14;i++)g.box(x, .25+i*.42,0,.015,.028,8,'#82665c');
        for(let i=0;i<6;i++)g.box(x,4.85,-2.7+i,.06,1.36,.91,'#b0bbbd',5);
        g.box(x-side*.08,3,-3.83,.2,6,.24,steel,9);
        for(const y of [4.02,4.2])g.beam([side*3.74,y,-4],[side*3.74,y,4],.065,'#ac7045',2,10);
        g.box(side*3.05,.011,0,.065,.015,8,'#e4aa47');
        g.beam([x,5.75,-3.83],[0,6.58,-3.83],.095,steel,9);
        g.beam([x,5.72,-3.83],[0,5.72,-3.83],.08,steel,9);
        for(let j=0;j<4;j++)g.beam([side*j,5.72,-3.83],[side*(j+1),6.56-(j+1)*.20,-3.83],.045,steel,9);
      }
    }
    if(!glass){g.box(0,6.76,0,8.2,.14,8,'#646269',9);g.box(0,5.48,0,1.7,.095,.18,'#eadcc0',5);}
    return g;
  }
  function architecture(){
    const g=new Geometry();
    // The parquet, stone border, and narrow brass inlay follow the length of the nave.
    g.box(0,-.095,0,8.1,.19,8,'#89684c',4);
    for(const s of [-1,1]){
      g.box(s*3.75,.003,0,.49,.006,8,'#76796a',3);
      for(const x of [3.44,3.51])g.box(s*x,.007,0,.015,.007,8,BRASS,2);
      g.box(s*4.1,2.23,0,.23,4.46,8,WALL);
      g.box(s*3.965,.15,0,.11,.29,8,'#34443c',1);
      g.box(s*3.98,.735,0,.09,.91,8,GREEN,1);
      for(let j=-3;j<=3;j++){
        const z=j*1.06;
        g.box(s*3.927,.72,z,.025,.65,.92,RAIL,1);
        g.box(s*3.910,.72,z,.025,.584,.857,GREEN,1);
      }
      for(const [y,x,w,h,col,m] of [[.295,3.917,.075,.066,RAIL,1],[1.16,3.91,.11,.074,RAIL,1],[1.222,3.888,.12,.058,BRASS,2],[1.26,3.91,.11,.042,GREEN,1]])g.box(s*x,y,0,w,h,8,col,m);
      // Deep painted panel reveals with a triple tier moulding and a picture rail.
      for(const z of [-3.38,3.38]){
        g.box(s*3.969,2.83,z,.043,2.87,.048,'#a3ad9a');
        g.box(s*3.95,2.83,z+s*.032,.026,2.87,.026,INSET);
      }
      for(const y of [1.402,4.254])g.box(s*3.964,y,0,.052,.052,6.81,'#a3ad9a');
      for(const [y,w,h,col] of [[4.35,.18,.07,RAIL],[4.43,.28,.11,STONE],[4.52,.33,.07,'#7b8273']])g.box(s*3.94,y,0,w,h,8,col);
      // A glazed clerestory brings daylight to the plaster and the floor.
      g.box(s*4.045,5.07,0,.08,1.06,8,'#c3d5c8',5);
      for(let z=-4;z<=4;z+=.8)g.box(s*3.982,5.06,z,.073,1.1,.047,IRON,9);
      g.box(s*3.974,5.10,0,.062,.035,8,IRON,9);
      g.box(s*3.94,5.61,0,.25,.14,8,IRON,9);
      // A pilaster, cut-stone capital, rosette, and spring point to each arch.
      const z=-3.87;
      g.box(s*3.91,2.3,z,.32,4.6,.38,'#6b8175',0);
      g.box(s*3.81,2.56,z,.24,3.08,.313,'#adab95',0);
      for(const offset of [-.087,0,.087])g.box(s*3.683,2.58,z+offset,.031,2.92,.024,'#748677');
      for(const [y,w,h,d,col] of [[.23,.66,.46,.66,'#738274'],[.53,.5,.12,.52,STONE],[.62,.44,.08,.46,RAIL],[4.08,.43,.10,.43,RAIL],[4.18,.51,.12,.53,STONE],[4.31,.60,.14,.62,'#a4ac98'],[4.42,.68,.09,.70,BRASS]])g.box(s*3.85,y,z,w,h,d,col);
      // Brass picture lamp and its spill above the artwork.
      g.beam([s*3.96,3.99,0],[s*3.64,4.06,0],.024,BRASS,2);
      g.beam([s*3.63,4.06,-.39],[s*3.63,4.06,.39],.057,'#c0a171',2,12);
      g.box(s*3.63,4.006,0,.061,.015,.72,'#ffe2a5',6);
    }
    // Paired bowstring ribs, skylight panes, and slender diagonal truss webbing.
    const segments=16;
    const arc=(i,rise,span,z)=>{const a=Math.PI*i/segments;return [Math.cos(a)*span,4.44+Math.sin(a)*rise,z]};
    for(let i=0;i<segments;i++){
      const a=arc(i,2.51,3.89,-3.87),b=arc(i+1,2.51,3.89,-3.87);
      const c=arc(i,2.97,4.02,-3.87),d=arc(i+1,2.97,4.02,-3.87);
      g.beam(a,b,.069,IRON,9,6);g.beam(c,d,.060,IRON,9,6);
      g.beam(i%2?a:c,i%2?d:b,.024,IRON,9,5);
      g.beam(a,c,.024,IRON,9,5);
    }
    const profile=[[-4.12,5.63],[-3.04,6.53],[-1.64,7.10],[0,7.47],[1.64,7.10],[3.04,6.53],[4.12,5.63]];
    for(let i=0;i<profile.length-1;i++){
      const a=profile[i],b=profile[i+1];
      g.quad([a[0],a[1],-4],[b[0],b[1],-4],[b[0],b[1],4],[a[0],a[1],4],i===0||i===5?'#a4b5a2':'#c6d4c1',5,[0,-1,0]);
      g.beam([a[0],a[1]-.03,-4],[a[0],a[1]-.03,4],.043,IRON,9);
      for(let j=-4;j<4;j+=2)g.beam([a[0],a[1]-.04,j],[b[0],b[1]-.04,j],.033,IRON,9);
    }
    return g;
  }
  function stoneArch(){
    const g=new Geometry(),colors=['#b8b19a','#c1b69d','#aba68e','#c8bca0','#b4ac94'];
    const arch=(a,r,z)=>[Math.cos(a)*(r?4.04:3.65),4.43+Math.sin(a)*(r?2.82:2.40),z];
    for(let i=0;i<23;i++){
      const a=Math.PI*i/23+.0008,b=Math.PI*(i+1)/23-.0008;
      const front=-3.60,back=-4.04,c=colors[(i*3)%colors.length];
      for(const z of [front,back])g.quad(arch(a,0,z),arch(a,1,z),arch(b,1,z),arch(b,0,z),c,3,[0,0,z===front?1:-1]);
      g.quad(arch(a,0,front),arch(b,0,front),arch(b,0,back),arch(a,0,back),c,3,[-Math.cos((a+b)/2),-Math.sin((a+b)/2),0]);
      g.quad(arch(a,1,back),arch(b,1,back),arch(b,1,front),arch(a,1,front),c,3);
    }
    return g;
  }
  function fitting(){
    const g=new Geometry();
    g.beam([0,7.42,0],[0,4.98,0],.014,'#423e32',9);
    g.rings(0,4.91,0,[[0,.08,.08],[.07,.065,.065],[.12,.025,.025]],BRASS,2,16);
    g.rings(0,4.66,0,[[0,.37,.37],[.045,.37,.37],[.095,.26,.26],[.24,.081,.081],[.27,.06,.06]],'#526153',9,20);
    g.rings(0,4.65,0,[[0,.352,.352],[.029,.378,.378]],BRASS,2,20);
    g.ellipsoid(0,4.65,0,.345,.045,.345,'#ffe6ad',6,18);
    return g;
  }
  function furniture(){
    const g=new Geometry();
    // Upholstered viewing bench with separate stitched cushions and a cast footrest.
    for(const z of [-.76,.76]){
      for(const x of [-.23,.23])g.beam([x,.035,z],[x*.87,.435,z*.94],.03,'#3c4841',9);
      g.box(0,.11,z,.50,.055,.07,'#796b50',2);
    }
    g.box(0,.402,0,.60,.09,1.96,'#584435',1);
    for(let k=0;k<3;k++){
      const z=(k-1)*.64;
      g.box(0,.46,z,.616,.086,.624,'#77553e',8);
      g.box(0,.509,z,.589,.020,.604,'#a27752',8);
    }
    return g;
  }
  function planter(){
    const g=new Geometry(), brass='#967b51';
    g.rings(0,0,0,[[.01,.18,.18],[.03,.21,.21],[.07,.18,.18],[.12,.15,.15],[.15,.19,.19],[.46,.265,.265],[.51,.285,.285],[.55,.285,.285]],'#5c6558',9,18);
    g.rings(0,0,0,[[.08,.173,.173],[.10,.173,.173],[.109,.162,.162]],brass,2,18);
    g.rings(0,0,0,[[.51,.289,.289],[.55,.29,.29],[.56,.27,.27]],brass,2,18);
    g.ellipsoid(0,.535,0,.264,.024,.264,'#3d392e');
    const colors=['#506a45','#667c45','#374f34','#738151','#455e3d'];
    for(let k=0;k<14;k++){
      const a=k*2.39,dir=[Math.cos(a),0,Math.sin(a)],len=.34+.17*((k*3)%7)/6,height=.59+.73*((k*5)%13)/12;
      const pos=t=>[dir[0]*len*t,.54+height*(Math.sin(t*1.87)),dir[2]*len*t];
      const side=[-dir[2],0,dir[0]];
      for(let j=0;j<7;j++){
        const t=j/7,p=pos(t),q=pos((j+1)/7);
        g.beam(p,q,.006,colors[1],10,4);
        if(j<1)continue;
        for(const s of [-1,1]){
          const spread=.12*Math.sin(Math.PI*t)+.04,tip=add(add(q,scale(side,s*spread)),[dir[0]*.11,-.058,dir[2]*.11]);
          const edge=add(scale(add(p,tip),.5),[0,.038,0]);
          g.quad(p,edge,tip,q,colors[(j+k)%colors.length],10,[.2,.92,.2]);
        }
      }
    }
    return g;
  }
  const ART_W=2.03,ART_H=2.436;
  function frame(){
    const g=new Geometry();
    function mould(w,h,z,t,d,c,m){
      for(const s of [-1,1]){
        g.box(0,s*(h+t)*.5,z,w+2*t,t,d,c,m);
        g.box(s*(w+t)*.5,0,z,t,h,d,c,m);
      }
    }
    const w=ART_W,h=ART_H;
    g.box(0,0,-.03,w+.224,h+.224,.049,'#393c31',1);
    mould(w+.14,h+.14,.012,.048,.115,'#674f37',1);
    mould(w+.105,h+.105,.071,.022,.026,'#bf9b59',2);
    mould(w+.042,h+.042,.051,.038,.054,'#8c6d45',2);
    mould(w+.014,h+.014,.067,.017,.055,'#cbac71',2);
    mould(w,h,.052,.01,.023,'#453b2b',1);
    return g;
  }
  function artPlane(w=ART_W,h=ART_H){
    const g=new Geometry();
    g.quad([-w/2,-h/2,.053],[w/2,-h/2,.053],[w/2,h/2,.053],[-w/2,h/2,.053],'#ffffff',7);
    return g;
  }
  function marker(){
    const g=new Geometry(),w=ART_W/2+.17,h=ART_H/2+.17;
    for(const s of [-1,1])for(const t of [-1,1]){
      g.box(s*(w-.09),t*h,.09,.18,.017,.013,'#ffe1a1',6);
      g.box(s*w,t*(h-.09),.09,.017,.18,.013,'#ffe1a1',6);
    }
    return g;
  }
  function emptyTexture(){
    const c=document.createElement('canvas');c.width=400;c.height=480;
    const a=c.getContext('2d');a.fillStyle='#aca38c';a.fillRect(0,0,400,480);
    for(let i=0;i<480;i+=2){a.fillStyle=i%4?'#b3a992':'#b7ae99';a.fillRect(0,i,400,1);}
    a.strokeStyle='#877f6a';a.lineWidth=1;a.strokeRect(23,23,354,434);
    a.translate(200,220);a.rotate(Math.PI/4);a.strokeRect(-12,-12,24,24);a.rotate(-Math.PI/4);
    a.beginPath();a.moveTo(-7,0);a.lineTo(7,0);a.moveTo(0,-7);a.lineTo(0,7);a.stroke();
    a.fillStyle='#514d40';a.font='13px Georgia';a.textAlign='center';a.fillText('Open frame',0,53);
    return c;
  }
  function fallbackTexture(id){
    const c=document.createElement('canvas');c.width=320;c.height=384;const a=c.getContext('2d');
    const palette=[['#ceb895','#7a7050','#263f44','#bb714e'],['#bfc5ad','#778879','#9b6c4e','#383f36'],['#d3b893','#b97555','#384a51','#a68a60']][id%3];
    const grad=a.createLinearGradient(0,0,90,300);grad.addColorStop(0,palette[0]);grad.addColorStop(1,palette[1]);a.fillStyle=grad;a.fillRect(0,0,320,384);
    a.fillStyle=palette[3];a.beginPath();a.arc(90+id%4*35,117,40,0,TAU);a.fill();
    for(let r=0;r<3;r++){a.fillStyle=palette[(r+1)%4];a.beginPath();a.moveTo(0,384);
      for(let x=0;x<=320;x+=4)a.lineTo(x,184+r*48+Math.sin(x/(49+r*7)+id+r)*32);
      a.lineTo(320,384);a.fill();}
    return c;
  }
  function plaque(art,id){
    const c=document.createElement('canvas');c.width=480;c.height=192;const a=c.getContext('2d');
    a.fillStyle='#eee8d7';a.fillRect(0,0,c.width,c.height);a.fillStyle='#403f35';
    a.font='bold 16px Arial';a.fillText('WEBBIE  /  COLLECTION',28,42);a.fillRect(28,58,424,2);
    a.font='29px Georgia';a.fillText(art?.title||'Available frame',28,107,423);
    a.fillStyle='#666354';a.font='18px Arial';a.fillText(art?.artist||art?.medium||'Webbie Art Factory',29,148,350);
    a.textAlign='right';a.font='16px monospace';a.fillText(String(id+1).padStart(2,'0'),452,149);
    return c;
  }
  function avatar(look){
    const {skin='#ad785b',jacket='#ae5637',hair='#302b27',pants='#42474b',shoes='#e3d9b9',hairStyle='curls'}=look;
    const torso=new Geometry(),head=new Geometry(), leftArm=new Geometry(),rightArm=new Geometry(), leftLeg=new Geometry(),rightLeg=new Geometry();
    const dark=rgb(jacket).map(n=>n*.67),light=rgb(jacket).map(n=>Math.min(1,n*1.13));
    const hairShade=rgb(hair).map(n=>Math.min(1,n*1.10+.006));
    // An asymmetric portfolio sling makes the creator readable from the gallery camera.
    const leather='#342b30',piping='#8d7786';
    const strap=[[-.175,1.443,.085],[-.103,1.344,.153],[.002,1.199,.149],[.109,1.055,.145],[.176,.965,.100]];
    for(let i=1;i<strap.length;i++){
      const a=strap[i-1],b=strap[i];
      torso.quad([a[0]-.022,a[1],a[2]],[a[0]+.022,a[1],a[2]],[b[0]+.022,b[1],b[2]],[b[0]-.022,b[1],b[2]],leather,8);
      torso.beam([a[0]-.018,a[1],a[2]+.004],[b[0]-.018,b[1],b[2]+.004],.002,piping,8,5);
    }
    torso.rings(.146,.922,.122,[[-.088,.084,.027],[-.067,.112,.043],[.057,.110,.041],[.086,.083,.033]],leather,8,20);
    torso.box(.148,.959,.163,.171,.006,.006,'#d5c8b4',2);
    torso.box(.192,.951,.17,.009,.022,.005,BRASS,2);
    torso.rings(0,0,0,[[.86,.19,.111],[.95,.225,.138],[1.13,.217,.131],[1.32,.25,.146],[1.416,.254,.133],[1.47,.142,.094],[1.48,.068,.065]],jacket,8,18);
    // A vented studio chore coat, with shaped side panels and a turned-up cuff.
    torso.rings(0,0,0,[[.824,.204,.127],[.843,.212,.134],[.924,.221,.136],[.986,.218,.132]],jacket,8,24);
    torso.rings(0,0,0,[[.824,.206,.129],[.835,.211,.132]],dark,8,24);
    torso.beam([0,.830,.128],[0,.910,.141],.003,dark,8,6);
    torso.quad([-.084,1.445,-.112],[.086,1.445,-.112],[.025,1.247,-.149],[-.025,1.247,-.149],'#dbcfad',8,[0,0,-1]);
    for(const s of [-1,1]){
      torso.beam([s*.024,1.194,.135],[s*.214,1.280,.082],.0038,dark,8,5);
      torso.beam([s*.211,1.279,.081],[s*.236,1.369,.052],.0038,dark,8,5);
      torso.quad([s*.124,1.449,-.110],[s*.066,1.467,-.101],[s*.025,1.251,-.153],[s*.116,1.373,-.147],light,8,[0,0,-1]);
      torso.box(s*.134,1.231,-.124,.103,.084,.017,light,8);
      torso.box(s*.134,1.263,-.137,.111,.028,.009,dark,8);
      torso.beam([s*.175,.995,-.087],[s*.125,1.080,-.117],.006,dark,8,5);
    }
    torso.box(.010,1.104,-.137,.031,.30,.009,light,8);
    for(const y of [.94,1.035,1.132,1.228])torso.ellipsoid(.012,y,-.148,.008,.008,.004,BRASS,2,6);
    head.rings(0,0,0,[[1.411,.063,.056],[1.548,.072,.062]],skin,0);
    head.rings(0,0,0,[[1.503,.046,.057,-.018],[1.526,.083,.072,-.019],[1.56,.108,.086,-.014],[1.633,.125,.109,-.002],[1.70,.124,.11],[1.756,.104,.097],[1.802,.050,.049],[1.808,0,0]],skin,0,20);
    head.ellipsoid(0,1.619,-.107,.019,.031,.021,skin,0,16);
    for(const s of [-1,1]){
      head.ellipsoid(s*.121,1.629,-.003,.019,.033,.018,skin);
      head.ellipsoid(s*.052,1.653,-.101,.023,.0075,.005,'#e1d2b6',0,8);
      head.ellipsoid(s*.052,1.653,-.106,.009,.009,.004,'#332e29',0,8);
      head.beam([s*.030,1.671,-.108],[s*.078,1.675,-.087],.0057,hair,8,6);
      // Rounded acetate frames, carefully fitted to the cheekbones.
      const rim=[];
      for(let j=0;j<=18;j++){
        const a=j*Math.PI/9,x=.052+.042*Math.cos(a);
        rim.push([s*x,1.648+.023*Math.sin(a),-.124+.19*x]);
      }
      for(let j=1;j<rim.length;j++)head.beam(rim[j-1],rim[j],.0033,'#392f37',8,6);
      head.beam([s*.092,1.653,-.107],[s*.126,1.652,.005],.0035,'#55464a',8,6);
      head.ellipsoid(s*.130,1.604,-.008,.007,.010,.006,'#e4be81',2,8);
    }
    head.beam([-.011,1.653,-.123],[.011,1.653,-.123],.003,'#44373a',8,6);
    head.beam([-.025,1.571,-.100],[0,1.568,-.109],.0037,rgb(skin).map(x=>x*.62),0,6);
    head.beam([0,1.568,-.109],[.026,1.572,-.100],.0037,rgb(skin).map(x=>x*.62),0,6);
    head.ellipsoid(0,1.735,.016,.13,.091,.116,hair,8,16);
    head.ellipsoid(0,1.664,.075,.108,.089,.05,hair,8,14);
    if(hairStyle==='curls'||hairStyle==='curly'){
      for(let i=0;i<78;i++){const a=i*2.39996, height=(i+.5)/78,r=Math.sqrt(1-height*height);
        const x=.12*r*Math.cos(a),z=.11*r*Math.sin(a);
        head.ellipsoid(x,1.708+.103*height+.018*Math.sin(a)*r,z+.011,.026,.025+.002*Math.sin(a*3.),.026,i%5===0?hairShade:hair,8,7);}
    }else if(hairStyle==='crop'){
      for(let i=0;i<15;i++){
        const x=(i-7)*.013,z=-.069+.027*Math.pow(i/14,2);
        head.ellipsoid(x,1.744+.023*Math.sin(i*.27),z,.035,.050-i*.0016,.046,i%4===0?hairShade:hair,8,12);
      }
    }else if(hairStyle==='bob'||hairStyle==='long'){
      for(const s of [-1,1])head.ellipsoid(s*.109,1.645,.023,.037,.130,.083,hair,8,12);
      head.ellipsoid(0,1.628,.093,.114,.121,.056,hair,8,12);
    }
    for(const [s,arm,leg] of [[-1,leftArm,leftLeg],[1,rightArm,rightLeg]]){
      arm.rings(0,0,0,[[-.485,.054,.048,-.015],[-.455,.058,.054,-.008],[-.33,.066,.059,.013],[-.27,.068,.067,.027],[-.10,.08,.075,.009],[-.039,.09,.083],[.033,.061,.059],[.048,.029,.038]],jacket,8,12);
      arm.rings(0,0,0,[[-.505,.05,.047,-.018],[-.466,.06,.052,-.014]],dark,8,12);
      arm.rings(0,0,0,[[-.482,.059,.052,-.015],[-.475,.063,.055,-.015],[-.448,.062,.054,-.012]],light,8,16);
      arm.ellipsoid(0,-.557,-.022,.043,.072,.031,skin,0,12);
      arm.ellipsoid(-s*.031,-.542,-.045,.019,.038,.017,skin,0,10);
      leg.rings(0,0,0,[[-.81,.080,.080],[-.785,.085,.086],[-.73,.078,.077],[-.60,.085,.087,.012],[-.48,.083,.094],[-.42,.086,.099,-.015],[-.36,.092,.098,-.008],[-.17,.106,.114,.009],[-.054,.110,.111,.008],[.045,.096,.089]],pants,8,20);
      leg.rings(0,0,0,[[-.877,.078,.134,-.028],[-.84,.079,.148,-.039],[-.815,.071,.127,-.034],[-.777,.064,.081]],shoes,8,14);
      leg.rings(0,0,0,[[-.89,.076,.134,-.029],[-.866,.081,.141,-.03]],'#635d50',8);
      for(const z of [-.051,-.076,-.102])leg.beam([-.044,-.812,z],[.044,-.812,z-.009],.005,'#e7e2d3',8,6);
    }
    return {torso,head,leftArm,rightArm,leftLeg,rightLeg};
  }
  function studio(){
    const g=new Geometry();
    g.box(0,-.095,0,30,.18,30,'#736e83',3);
    g.box(0,5,3.8,30,10,.15,'#938ca4',0);
    for(let i=-10;i<=10;i++)g.box(i*.58,2.5,3.67,.025,5,.085,'#817a93',0);
    g.box(-1.65,1.8,1.7,.043,3.5,.05,'#c8b8ff',5);
    g.box(1.65,1.8,1.7,.043,3.5,.05,'#c8b8ff',5);
    g.rings(0,0,0,[[-.012,.82,.82],[.039,.82,.82],[.057,.802,.802]],'#746f60',3,72);
    g.ellipsoid(0,.053,0,.801,.005,.801,'#a3977f',3,64);
    g.rings(0,.046,0,[[-.02,.823,.823],[-.012,.823,.823]],BRASS,2,72);
    return g;
  }
  function entrance(){
    const g=new Geometry();
    g.box(0,3.7,0,8.1,7.4,.25,WALL);
    g.box(0,1.83,-.16,2.45,3.68,.2,'#4e5a4f',1);
    for(const s of [-1,1]){
      g.box(s*.556,1.75,-.29,1.06,3.47,.085,'#574b39',1);
      g.box(s*.556,2.34,-.342,.81,1.88,.023,'#c1ba91',5);
      g.box(s*.556,.77,-.342,.81,1.05,.023,'#776449',1);
      for(const x of [-.18,.18])g.box(s*.556+x,2.34,-.36,.019,1.88,.019,BRASS,2);
      g.box(s*.14,1.37,-.39,.04,.33,.05,BRASS,2);
    }
    return g;
  }
  class WebbieWorld {
    constructor(canvas,options={}){
      this.canvas=canvas;this.options=options;this.arts=[];this.sources=new Map();this.labels=new Map();
      this.state={distance:0,strafe:0,yaw:0,pitch:0,moving:false,mode:'walk',installed:{},selectedSlot:null,camera:'first'};
      this.look={skin:'#ad785b',hair:'#302b27',jacket:'#ae5637',pants:'#42474b',hairStyle:'curls'};
      this.gl=canvas.getContext('webgl',{alpha:false,antialias:true,depth:true,powerPreference:'high-performance',preserveDrawingBuffer:false});
      this.available=!!this.gl;this.ready=false;this.fallback2D=false;this.smoothYaw=0;this.lastWalk=0;
      if(this.gl){
        try{this.initGL();this.ready=true;}
        catch(error){console.warn('Gallery graphics initialization:',error);this.available=false;}
      }else{
        this.ctx=canvas.getContext('2d');this.fallback2D=!!this.ctx;this.ready=this.fallback2D;
      }
      canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();this.ready=false;});
      canvas.addEventListener('webglcontextrestored',()=>{this.initGL();this.ready=true;this.setArtworks(this.arts.slice());});
      options.onReady?.(this);
    }
    initGL(){
      const gl=this.gl;
      const compile=(type,src)=>{
        const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);
        if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(sh));
        return sh;
      };
      const prog=gl.createProgram(),v=compile(gl.VERTEX_SHADER,vs),f=compile(gl.FRAGMENT_SHADER,fs);
      gl.attachShader(prog,v);gl.attachShader(prog,f);gl.linkProgram(prog);gl.deleteShader(v);gl.deleteShader(f);
      if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(prog));
      this.program=prog;gl.useProgram(prog);
      this.attr=['aPos','aNorm','aUV','aCol','aMat'].map(n=>gl.getAttribLocation(prog,n));
      this.u=Object.fromEntries(['uModel','uVP','uTime','uGlow','uTex','uEye','uPhase'].map(n=>[n,gl.getUniformLocation(prog,n)]));
      gl.uniform1i(this.u.uTex,0);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);
      const contact=new Geometry();contact.quad([-.5,.015,-.5],[-.5,.015,.5],[.5,.015,.5],[.5,.015,-.5],'#000000',11);
      const beam=new Geometry();
      for(const side of [-1,1])beam.quad([side*2.23,.06,-1.9],[side*3.68,.06,-.6],[side*1.70,6.48,1.82],[side*.89,6.88,.65],'#fff3bb',12);
      this.mesh=Object.fromEntries(Object.entries({architecture:architecture(),arch:stoneArch(),fitting:fitting(),bench:furniture(),plant:planter(),frame:frame(),plane:artPlane(),marker:marker(),plaque:artPlane(.36,.144),contact,beam,studio:studio(),entrance:entrance()}).map(([k,g])=>[k,this.upload(g)]));
      this.mesh.factory=this.upload(alternateHall(false));this.mesh.glasshouse=this.upload(alternateHall(true));
      this.avatarMesh={};this.updateAvatar();this.sources.clear();this.labels.clear();
      this.emptyTex=this.texture(emptyTexture());
      this.fallback=Array.from({length:3},(_,i)=>this.texture(fallbackTexture(i)));
      this.lightPillar=new Float32Array(3);this.lastMesh=null;
    }
    upload(geometry){const gl=this.gl,buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(geometry.v),gl.STATIC_DRAW);return {buffer,count:geometry.v.length/12};}
    texture(source){
      const gl=this.gl,t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
      const pot=v=>Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),1024,Math.pow(2,Math.ceil(Math.log2(v||1))));
      const width=pot(source.width),height=pot(source.height);
      try{
        let pixels=source;
        if(width!==source.width||height!==source.height){pixels=document.createElement('canvas');pixels.width=width;pixels.height=height;pixels.getContext('2d').drawImage(source,0,0,width,height);}
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,pixels);gl.generateMipmap(gl.TEXTURE_2D);
      }
      catch(e){gl.deleteTexture(t);return null;}
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      const ext=this.aniso||(this.aniso=gl.getExtension('EXT_texture_filter_anisotropic'));
      if(ext)gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      return t;
    }
    setArtworks(works){
      this.arts=Array.isArray(works)?works:[];
      for(const art of this.arts){
        if(this.sources.has(art.id))continue;
        const item={image:null,tex:null};this.sources.set(art.id,item);
        const accept=img=>{
          let surface=img;
          if(String(art.id).startsWith('local-')){
            surface=document.createElement('canvas');surface.width=640;surface.height=768;
            const ctx=surface.getContext('2d'),fit=Math.min(640/img.width,768/img.height);
            const w=img.width*fit,h=img.height*fit;
            ctx.fillStyle='#e9e5dd';ctx.fillRect(0,0,640,768);ctx.drawImage(img,(640-w)/2,(768-h)/2,w,h);
          }
          item.image=surface;if(this.available&&this.ready)item.tex=this.texture(surface);
        };
        if(typeof art.image==='string'){
          const image=new Image();image.onload=()=>accept(image);
          if(!/^(data:|blob:)/.test(art.image)&&location.protocol!=='file:')image.crossOrigin='anonymous';
          image.src=art.image;
        }else if(art.image){
          if(art.image.complete===false)art.image.addEventListener('load',()=>accept(art.image),{once:true});
          else accept(art.image);
        }
      }
    }
    updateAvatar(){
      if(!this.available)return;
      Object.values(this.avatarMesh||{}).forEach(mesh=>this.gl.deleteBuffer(mesh.buffer));
      this.avatarMesh=Object.fromEntries(Object.entries(avatar(this.look)).map(([key,g])=>[key,this.upload(g)]));this.lastMesh=null;
    }
    setLook(look){
      if(!look)return;let changed=false;
      for(const k of ['skin','hair','jacket','pants','shoes','hairStyle']){
        if(look[k]&&look[k]!==this.look[k]){this.look[k]=look[k];changed=true;}
      }
      if(changed)this.updateAvatar();
    }
    setState(next){if(!next)return;Object.assign(this.state,next);if(next.look)this.setLook(next.look);}
    getArtworkForSlot(slot){
      if(slot==null||slot<0)return null;
      const installed=this.state.installed||{};
      if(this.state.mode==='curate'||this.state.mode==='curator')return installed[slot]??null;
      return this.arts.length?this.arts[slot%this.arts.length].id:null;
    }
    getNearby(){
      const s=this.state,bay=Math.max(0,Math.round((s.distance-3)/8));
      const right=Math.abs(s.yaw)>.12?Math.sin(s.yaw)>0:s.strafe>.001;
      const slot=bay*2+(right?1:0),artId=this.getArtworkForSlot(slot),side=right?'right':'left';
      return {slot,slotId:slot,artId,side,bay,empty:artId==null,distance:Math.abs(bay*8+3-s.distance),range:Math.hypot(bay*8+3-s.distance,(right?3.9:-3.9)-s.strafe)};
    }
    draw(mesh,model,tex){
      const gl=this.gl;
      if(mesh!==this.lastMesh){
        gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);const sizes=[3,3,2,3,1],offsets=[0,12,24,32,44];
        for(let i=0;i<5;i++){const a=this.attr[i];if(a>=0){gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,sizes[i],gl.FLOAT,false,48,offsets[i]);}}
        this.lastMesh=mesh;
      }
      if(tex)gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.uniformMatrix4fv(this.u.uModel,false,model);gl.drawArrays(gl.TRIANGLES,0,mesh.count);
    }
    drawAvatar(p,angle,phase,walking,time,studioMode){
      const base=mul(translate(...p),rotY(angle));
      const step=walking?Math.sin(phase):0,bob=walking?.019*(1-Math.cos(phase*2)):.004*Math.sin(time*1.9);
      const body=mul(base,translate(step*.014,bob,0)),m=this.avatarMesh;
      this.draw(m.torso,mul(body,rotY(-step*.065)));this.draw(m.head,mul(body,rotY(.028*Math.sin(time*.72)-step*.022)));
      for(const [s,arm,leg] of [[-1,m.leftArm,m.leftLeg],[1,m.rightArm,m.rightLeg]]){
        const armRot=s*step*.45+.11+.024*Math.sin(time*1.4+s);
        this.draw(arm,mul(mul(body,translate(s*.235,1.4,0)),rotX(armRot)));
        this.draw(leg,mul(mul(body,translate(s*.108,.896,0)),rotX(-s*step*.47)));
      }
    }
    camera(time){
      const s=this.state,origin=Math.floor(Math.max(0,s.distance)/8)*8,local=s.distance-origin;
      let eye,dir,fov;
      if(s.preview){
        const aspect=Math.max(.4,this.canvas.clientWidth/Math.max(1,this.canvas.clientHeight));
        const setback=aspect<.65?4.25:3.7;
        eye=[.54,1.18,-setback];dir=norm([-.54,-.19,setback]);fov=.585;
      }else{
        const yaw=s.yaw||0,pitch=clamp(s.pitch||0,-1.32,1.32),third=s.camera==='third'||s.camera==='third-person';
        const walk=s.walkTime??s.distance;
        const bob=s.moving?.026*Math.sin(walk*4.5):0;
        // A broad, shoulder-mounted lens keeps the sightline clear in third person.
        eye=[(s.strafe||0)+Math.cos(yaw)*(third?.38:0)-Math.sin(yaw)*(third?2.65:0),third?1.83+bob*.25:1.67+bob,-local+Math.sin(yaw)*(third?.38:0)+Math.cos(yaw)*(third?2.65:0)];
        const lookPitch=pitch+(third?-.046:.022);
        dir=[Math.sin(yaw)*Math.cos(lookPitch),Math.sin(lookPitch),-Math.cos(yaw)*Math.cos(lookPitch)];
        eye[0]=clamp(eye[0],-3.48,3.48);
        fov=third?.97:1.04;
      }
      return {eye,dir,fov,origin,local};
    }
    render(time=0){
      if(!this.ready)return;
      if(!Number.isFinite(time))time=0;
      const cv=this.canvas,w=Math.max(1,cv.clientWidth||cv.width),h=Math.max(1,cv.clientHeight||cv.height);
      const dpr=Math.min(window.devicePixelRatio||1,1.5,1680/w,1030/h);
      const width=Math.max(1,Math.round(w*dpr)),height=Math.max(1,Math.round(h*dpr));
      if(cv.width!==width||cv.height!==height){cv.width=width;cv.height=height;}
      if(this.fallback2D){this.render2D(time);return;}
      const gl=this.gl,s=this.state,m=this.mesh,cam=this.camera(time);
      gl.viewport(0,0,width,height);gl.useProgram(this.program);gl.clearColor(.69,.67,.53,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(this.u.uTime,time);gl.uniform1f(this.u.uGlow,0);gl.uniform3fv(this.u.uEye,cam.eye);
      gl.uniform1f(this.u.uPhase,s.preview?0:-(cam.origin%8000));gl.uniformMatrix4fv(this.u.uVP,false,viewProjection(cam.eye,cam.dir,w/h,cam.fov));
      this.lastMesh=null;gl.disable(gl.BLEND);gl.depthMask(true);
      const transparent=[];
      const shadow=(x,y,z,sx,sz)=>transparent.push([m.contact,basis([sx,0,0],[0,1,0],[0,0,sz],[x,y,z])]);
      if(s.preview){
        this.draw(m.studio,translate(0,0,0));this.drawAvatar([0,.057,0],s.previewAngle||0,0,false,time,true);shadow(0,.054,0,.82,.56);
      }else{
        const center=cam.origin/8, forward=-cam.dir[2];
        const start=Math.max(-1,center-(forward>.3?1:7)),end=center+(forward<-.3?1:7);
        for(let bay=start;bay<=end;bay++){
          const z=(center-bay)*8-3,bayModel=translate(0,0,z);
          const delta=z-cam.eye[2];if(Math.abs(delta)>12&&delta*cam.dir[2]<-3)continue;
          if(s.venue==='factory'||s.venue==='glasshouse')this.draw(m[s.venue],bayModel);
          else{this.draw(m.architecture,bayModel);this.draw(m.arch,bayModel);
          if((bay&1)===0)this.draw(m.fitting,bayModel);}
          if(bay===-1)this.draw(m.entrance,translate(0,0,z+4));
          for(const side of [-1,1]){
            const slot=bay*2+(side>0?1:0);
            const artId=bay<0?(this.arts[side>0?1:0]?.id??null):this.getArtworkForSlot(slot);
            const hasArt=artId!=null, art=this.arts.find(a=>a.id===artId);
            const tex=hasArt?(this.sources.get(artId)?.tex||this.fallback[(slot+3)%3]):this.emptyTex;
            const model=basis([0,0,side],[0,1,0],[-side,0,0],[side*3.894,2.66,z]);
            this.draw(m.frame,model);
            this.draw(m.plane,model,tex);
            if(bay>=0&&s.selectedSlot!=null&&Number(s.selectedSlot)===slot&&(s.mode==='curate'||s.mode==='curator'))this.draw(m.marker,model);
            if(Math.abs(delta)<16){
              const k=art?.id||'empty';if(!this.labels.has(k))this.labels.set(k,this.texture(plaque(art,Math.max(0,this.arts.indexOf(art)))));
              this.draw(m.plaque,mul(model,translate(ART_W/2+.36,-.81,-.026)),this.labels.get(k));
            }
          }
          const side=(bay&1)?1:-1;
          if((bay%3+3)%3===1){
            this.draw(m.bench,translate(side*2.85,0,z+.20));shadow(side*2.85,0,z+.20,1.12,2.6);
          }else if((bay%3+3)%3===0){
            this.draw(m.plant,translate(side*3.22,0,z-2.93));shadow(side*3.22,0,z-2.93,1.18,1.26);
          }
          transparent.push([m.beam,bayModel]);
        }
        if(s.camera==='third'||s.camera==='third-person'){
          const angle=-(s.avatarYaw??0);
          this.drawAvatar([s.strafe||0,0,-cam.local],angle,(s.walkTime??s.distance)*2.85,s.moving,time,false);
          shadow(s.strafe||0,0,-cam.local,.87,.64);
        }
      }
      gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
      for(const [mesh,model] of transparent)this.draw(mesh,model);
      gl.depthMask(true);gl.disable(gl.BLEND);
    }
    render2D(time){
      const a=this.ctx, cv=this.canvas,w=cv.width,h=cv.height,s=this.state,cam=this.camera(time);
      const right=norm(cross(cam.dir,[0,1,0])),up=cross(right,cam.dir),f=h/(2*Math.tan(cam.fov/2)),queue=[];
      const bg=a.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#c2ccb8');bg.addColorStop(.5,'#c2b390');bg.addColorStop(1,'#8c7053');a.fillStyle=bg;a.fillRect(0,0,w,h);
      const cameraPoint=p=>{const d=sub(p,cam.eye);return [dot(d,right),dot(d,up),dot(d,cam.dir)];};
      const project=p=>[w*.5+f*p[0]/p[2],h*.5-f*p[1]/p[2]];
      function poly(pts,color,bias=0){
        const p=pts.map(cameraPoint),q=[];
        for(let i=0;i<p.length;i++){const v=p[i],n=p[(i+1)%p.length];if(v[2]>.10)q.push(v);
          if((v[2]>.10)!==(n[2]>.10)){const t=(.10-v[2])/(n[2]-v[2]);q.push(v.map((k,j)=>k+t*(n[j]-k)));}}
        if(q.length<3)return;const out=q.map(project);
        if(out.every(v=>v[0]<0)||out.every(v=>v[0]>w)||out.every(v=>v[1]<0)||out.every(v=>v[1]>h))return;
        queue.push({z:q.reduce((v,p)=>v+p[2],0)/q.length+bias,p:out,color});
      }
      function bitmap(p0,p1,p2,p3,img){
        if(!img)return;const camPts=[p0,p1,p2,p3].map(cameraPoint);if(camPts.some(p=>p[2]<.11))return;
        const z=camPts.reduce((n,p)=>n+p[2],0)/4;
        queue.push({z:z-.11,draw:()=>{
          for(let j=0;j<16;j++){
            const n=j/16,k=(j+1)/16;
            const interp=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
            const A=project(interp(camPts[0],camPts[1],n)),B=project(interp(camPts[0],camPts[1],k)),D=project(interp(camPts[3],camPts[2],n));
            a.save();a.transform(B[0]-A[0],B[1]-A[1],D[0]-A[0],D[1]-A[1],A[0],A[1]);
            a.drawImage(img,img.width*n,0,img.width/16,img.height,0,0,1.04,1);a.restore();
          }
        }});
      }
      const surface=(side,x,low,high,z1,z2)=>[[side*x,low,z1],[side*x,low,z2],[side*x,high,z2],[side*x,high,z1]];
      if(!s.preview){
        const center=cam.origin/8,start=Math.max(-1,center-6),end=center+6;
        for(let bay=start;bay<=end;bay++){
          const z=(center-bay)*8-3,near=z+4,far=z-4;
          for(let j=0;j<6;j++){const z0=near-j*8/6,z1=z0-8/6;
            for(let k=-3;k<3;k++){const x=k*1.34;
              poly([[x,0,z0],[x+1.34,0,z0],[x+1.34,0,z1],[x,0,z1]],['#9e7b59','#a38060','#aa8866'][(bay*18+j*7+k+333)%3]);}
          }
          for(const side of [-1,1]){
            const glass=s.venue==='glasshouse',factory=s.venue==='factory';
            poly(surface(side,4,0,4.5,glass?z+1.75:near,glass?z-1.75:far),glass?'#d9e4e2':factory?'#a86b54':'#849389',.7);
            poly(surface(side,3.96,0,1.18,near,far),'#4b6257',.48);
            poly(surface(side,3.94,1.17,1.235,near,far),'#b59968',.4);
            poly(surface(side,3.98,4.47,5.62,near,far),'#d3d7bb',.7);
            for(let j=0;j<8;j++)poly(surface(side,3.94,4.47,5.62,near-j,near-j-.05),'#556156',.3);
            poly(surface(side,3.83,0,4.5,far+.36,far),'#a7a991',.1);
            poly(surface(side,3.70,.08,.51,far+.50,far-.1),'#8a8c77');
            const slot=bay*2+(side>0?1:0),id=this.getArtworkForSlot(Math.max(0,slot)),img=this.sources.get(id)?.image;
            poly(surface(side,3.90,1.335,3.985,z-1.14,z+1.14),'#927747',-.035);
            poly(surface(side,3.88,1.397,3.923,z-1.077,z+1.077),'#d2ab6d',-.06);
            poly(surface(side,3.86,1.442,3.878,z-1.015,z+1.015),'#b9ae8f',-.085);
            bitmap([side*3.85,3.878,z-side*1.015],[side*3.85,3.878,z+side*1.015],[side*3.85,1.442,z+side*1.015],[side*3.85,1.442,z-side*1.015],img);
          }
          if(s.venue==='factory'||s.venue==='glasshouse'){
            const rise=s.venue==='factory'?.55:1.55;
            for(const side of [-1,1])poly([[side*4,5.5,far],[0,5.5+rise,far],[0,5.63+rise,far],[side*4,5.63,far]],s.venue==='factory'?'#3b4249':'#d6e5e5');
          }else for(let j=0;j<15;j++){const arc=(k,r)=>[Math.cos(Math.PI*k/15)*(r?4.03:3.65),4.45+Math.sin(Math.PI*k/15)*(r?2.84:2.4),far+.16];
            poly([arc(j,0),arc(j,1),arc(j+1,1),arc(j+1,0)],j%3===0?'#b6ad94':'#bfb69d',-.12);}
        }
      }
      if(s.preview||s.camera==='third'){
        if(!this.cpuAvatar||this.cpuLook!==JSON.stringify(this.look)){this.cpuAvatar=avatar(this.look);this.cpuLook=JSON.stringify(this.look);}
        if(s.preview){a.fillStyle='#b2a792';a.fillRect(0,h*.72,w,h*.28);a.fillStyle='#938977';a.beginPath();a.ellipse(w*.5,h*.84,w*.17,h*.034,0,0,TAU);a.fill();}
        const body=mul(translate(s.preview?0:s.strafe||0,s.preview?.057:0,s.preview?0:-cam.local),rotY(s.preview?s.previewAngle||0:0));
        const phase=s.moving?Math.sin((s.walkTime??s.distance)*2.85):0;
        const scatter=(part,x,y,z,a)=>{
          const M=mul(mul(body,translate(x,y,z)),rotX(a)),verts=part.v;
          for(let i=0;i<verts.length;i+=36){
            const pts=[];
            for(let j=i;j<=i+24;j+=12){const X=verts[j],Y=verts[j+1],Z=verts[j+2];pts.push([M[0]*X+M[4]*Y+M[8]*Z+M[12],M[1]*X+M[5]*Y+M[9]*Z+M[13],M[2]*X+M[6]*Y+M[10]*Z+M[14]]);}
            const n=cross(sub(pts[1],pts[0]),sub(pts[2],pts[0]));const N=norm(n);const light=.76+.23*Math.abs(N[1])+.15*N[0];
            poly(pts,'rgb('+verts.slice(i+8,i+11).map(c=>clamp(Math.round(c*light*255),0,255)).join(',')+')');
          }
        };
        const m=this.cpuAvatar;scatter(m.torso,0,0,0,0);scatter(m.head,0,0,0,0);
        for(const [side,arm,leg] of [[-1,m.leftArm,m.leftLeg],[1,m.rightArm,m.rightLeg]]){
          scatter(arm,side*.235,1.4,0,side*phase*.45);scatter(leg,side*.108,.896,0,-side*phase*.47);
        }
      }
      queue.sort((a,b)=>b.z-a.z);
      for(const it of queue){if(it.draw){it.draw();continue;}a.beginPath();a.moveTo(...it.p[0]);for(const p of it.p.slice(1))a.lineTo(...p);a.closePath();a.fillStyle=it.color;a.fill();}
    }
  }
  window.WebbieWorld=WebbieWorld;
})();
