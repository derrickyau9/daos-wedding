// Three.js WebGPU / WebGL 2 · TSL vertex animation, metres, +Y up.
import { TAU, random, geometry, surface, instances } from './common.mjs';

const {abs, cos, sin, sqrt} = Math;
function fade(a,b,v){
  const t=Math.min(1,Math.max(0,(v-a)/(b-a)));
  return t*t*(3-2*t);
}
export function pathX(z){
  return fade(3,6,z)*(.50*sin((z-3)*.54)+.16*sin((z-3)*.96));
}
function width(z,side){
  return .662+.047*sin(1.55*z+side)+.043*cos(.83*z)-.020*sin(4.7*z-side)+.012*cos(8.15*z)
    +.095*fade(.4,2.1,-z);
}
function altitude(x,z){
  // A level ceremony platform, with low folds leading into distant layers of hills.
  const d=Math.hypot(x,z*.9);
  const bank=fade(.88,3.3,abs(x-pathX(z)))*fade(2.1,6.2,d);
  const folds=.14*sin(x*.64+z*.23)+.10*sin(x*.47-z*.47)+.052*cos(z*.8+x*.13);
  const field=fade(4,16,d)*Math.max(fade(1.15,3,abs(x-pathX(z))),fade(2,6,-z))*(.23+.14*sin(z*.64+x*.39)+.04*sin(x*1.15+z*.82));
  const hills=fade(13,54,d)*(1.45+1.24*sin(z*.13+x*.059)+.64*cos(x*.166-z*.24)+.15*sin(x*.38+z*.65));
  return bank*folds+field+hills;
}
function shade(x,z){
  const tree=(x-3.45)**2+(z+.85)**2;
  const leaf=sin(x*3+z*1.74)*sin(z*3.5+x*.52)+.6*sin(z*7.4-x*4.3);
  return (1-.63*Math.exp(-tree*.78))*(1-(.31+.085*leaf)*Math.exp(-tree*.049));
}
function ground(kit,turf,soil,normal){
  const {T,high}=kit;
  const X=high?94:72,Z=high?103:76,p=[],idx=[],uv=[],tint=[];
  for(let j=0;j<=Z;j++){
    const s=j/Z;
    const z=16-29*(1-s)-66*(1-s)**6;
    for(let k=0;k<=X;k++){
      const t=k/X*2-1,x=t*(8.4+78*t**4);
      const q=p.length/3;
      p.push(x,altitude(x,z),z);
      uv.push(x*.377+.08*sin(z*.42),z*.377+.06*sin(x*.5));
      const light=shade(x,z)*(.72+.12*sin(x*.78-z*.65)+.08*cos(x*1.61+z*.36));
      tint.push(light*.98,light*.76,light*.77);
      if(j&&k)idx.push(q,q-X-1,q-1,q-X-1,q-X-2,q-1);
    }
  }
  surface(kit,'Pasture · foothills',geometry(T,p,idx,uv,tint),
    new T.MeshStandardMaterial({map:turf,vertexColors:true,roughness:1}),false,true);
  const r=[],ii=[],st=[],color=[],cols=14,rows=high?130:84;
  for(let j=0;j<=rows;j++){
    const z=j/rows*18.1-2.2;
    for(let k=0;k<=cols;k++){
      const u=k/cols*2-1,x=pathX(z)+u*(width(z,Math.sign(u))+.18);
      const q=r.length/3;
      r.push(x,.009+.0015*cos(z*7+x*21),z);
      st.push(x*.48+.034*sin(z*1.7),z*.498+.053*sin(x*1.8));
      const glint=.09*cos(.73*z+x)+.11*cos(2.47*z+x*2)+.15*cos(z*1.19-x*2.3);
      const v=shade(x,z)*(1.48+glint-.65*u*u);
      const occlusion=.54+.46*fade(.31,.89,Math.hypot(x,z+1.25));
      const f=v*occlusion;
      color.push(f*1.05,f*.967,f*.94,(1-fade(.67,1,abs(u)))*fade(-2.19,-1.37,z));
      if(k&&j)ii.push(q,q-cols-1,q-1,q-cols-1,q-cols-2,q-1);
    }
  }
  const g=geometry(T,r,ii,st);
  g.setAttribute('color',new T.Float32BufferAttribute(color,4));
  surface(kit,'Footpath · warm earth and fine gravel',g,new T.MeshStandardMaterial({
    map:soil,normalMap:normal,normalScale:new T.Vector2(.53,.53),roughness:.94,
    transparent:true,depthWrite:false,vertexColors:true
  }),false,true);
}

// Three's positionLocal already includes instance transforms. UV.y smoothly fixes the
// root and gives each tip the same gust as its neighbours, even across batch borders.
function breeze({N,time},material,strength){
  const p=N.positionLocal, h=N.uv().y;
  const swell=N.sin(p.x.mul(1.54).add(p.z.mul(.83)).sub(time.mul(1.41)));
  const ripple=N.sin(p.z.mul(3.91).sub(p.x.mul(.84)).add(time.mul(2.14)));
  const wave=swell.add(ripple.mul(.27)).mul(strength).mul(h.mul(h));
  material.positionNode=p.add(N.vec3(wave,wave.mul(wave).mul(-.91),wave.mul(.34)));
  return material;
}
function tuft(T,seed){
  const rnd=random(seed),p=[],idx=[],colors=[],uv=[];
  for(let i=0;i<6;i++){
    const phi=i*2.4+rnd()*.51,c=cos(phi),s=sin(phi);
    const len=.64+.42*rnd(),lean=.23+.43*rnd(),w=.015+rnd()*.012;
    const ox=(rnd()-.5)*.4,oz=(rnd()-.5)*.4,base=p.length/3;
    for(const [t,side] of [[0,-1],[0,1],[.45,-1],[.45,1],[.81,-1],[.81,1],[1,0]]){
      const off=w*side*(1.16-t),reach=t*t*lean;
      p.push(ox+c*reach+s*off,len*t-.22*reach*t,oz+s*reach-c*off);
      uv.push((side+1)/2,t);
      const mid=t*.66+.29;
      colors.push(mid*t+.095,mid,.035+t*.22);
    }
    for(const a of [0,2,1,1,2,3,2,4,3,3,4,5,4,6,5])idx.push(base+a);
  }
  return geometry(T,p,idx,uv,colors);
}
// Keep matrices static. Starting with the most distant instances means we can
// drop all the flowers behind the camera just by shortening a draw call.
function border(kit,name,g,material,poses,cast,receive){
  poses.sort((a,b)=>a[2]-b[2]);
  const depths=Float32Array.from(poses,p=>p[2]);
  const batch=instances(kit,name,g,material,poses,cast,receive);
  if(!batch)return;
  kit.thin.push(eye=>{
    let a=0,b=depths.length;
    while(a<b){
      const m=(a+b)>>1;
      if(depths[m]<eye+1.2)a=m+1;
      else b=m;
    }
    batch.count=a;
  });
}
function grass(kit,tuftMap){
  const {T,high}=kit,rnd=random(531546);
  const grasses=[],patches=[];
  const blades=breeze(kit,new T.MeshLambertNodeMaterial({
    vertexColors:true,side:T.DoubleSide,emissive:0x222710,emissiveIntensity:.54
  }),.046);
  for(let i=0;i<(high?3660:1840);i++){
    const z=rnd()*19.8-5.1,side=rnd()<.5?1:-1,verge=width(z,side);
    const offset=4.9*rnd()**2.07-.07;
    const x=z < -2? (rnd()-.5)*9 : pathX(z)+side*(verge+offset);
    if(Math.hypot(x-3.45,z+.85)<.54)continue;
    const h=(.23+.33*rnd()+.043*sin(2.1*z+x))* (.4+.6*fade(-.045,.27,offset));
    const w=h*(.7+.45*rnd());
    const v=shade(x,z)*(.61+.51*rnd());
    const tone=new T.Color(.29*v,.47*v,.32*v);
    grasses.push([x,altitude(x,z)-.012,z,0,rnd()*TAU,0,w,h,w,tone]);
  }
  border(kit,'Sunlit blades',tuft(T,172),blades,grasses,false,true);
  // Farther into the field use the existing cutout clumps and a small number
  // of curved ribbons. Alpha testing keeps depth at the silhouettes.
  const fringe=geometry(T,[-.5,0,0,.5,0,0,-.49,.56,.05,.51,.56,.05,-.46,1,.22,.54,1,.22],
    [0,1,2,2,1,3,2,3,4,4,3,5],[0,0,1,0,0,.56,1,.56,0,1,1,1],
    [.23,.26,.14,.23,.26,.14,.88,.97,.76,.88,.97,.76,1.3,1.1,.92,1.3,1.1,.92]);
  const mat=breeze(kit,new T.MeshBasicNodeMaterial({
    map:tuftMap,alphaTest:.22,side:T.DoubleSide,vertexColors:true
  }),.041);
  // Place low grass close to the route so sharp template edges disappear into individual stems.
  const pairCount=high?490:365;
  for(let i=0;i<pairCount;i++){
    const z=-1.68+16*i/pairCount;
    for(const side of [-1,1]){
      const x=pathX(z)+side*(width(z,side)+.12+rnd()*.63);
      const h=.18+.28*rnd(),w=.22+.34*rnd(),v=shade(x,z)*(.72+.47*rnd());
      patches.push([x,altitude(x,z)-.022,z,rnd()*.38,(rnd()-.5)*2.29,(rnd()-.45)*.41,w,h,w,new T.Color(1.04*v,.97*v,.91*v)]);
    }
  }
  for(let i=0;i<(high?8170:4220);i++){
    const far=i%3!==0;
    const z=far?14-49*rnd():14-24*rnd();
    const side=rnd()<.5?1:-1;
    const x=z<-1.88?side*(far?19*rnd()**1.46:6.5*rnd()**1.37):pathX(z)+side*(far?.68+19*rnd():.78+5.6*rnd()**1.25);
    if(z>-2.2&&abs(x-pathX(z))<width(z,side)+.14)continue;
    const d=fade(1.9,10,Math.hypot(x,Math.min(z,0)));
    const mound=.82+.16*sin(z*.85+.29*x)+.15*cos(x*1.74+z*.55);
    const h=(.22+.30*rnd())*(1+.96*d)*mound,w=(.57+.50*rnd())*(1+1.86*d);
    const v=shade(x,z)*(.51+.38*rnd()+.11*mound);
    patches.push([x,altitude(x,z)-.047,z,(rnd()-.5)*.46,(rnd()-.5)*2.7,(rnd()-.5)*.23,w,h,w,new T.Color(1.11*v,.98*v,.83*v)]);
  }
  border(kit,'Patches of bent fescue',fringe,mat,patches,false,false);
}

// Petal cups, petals with a shallow notch at the lip and raised, folded leaves.
// One complete plant per instance keeps stems and blooms in phase in the wind.
function flower(T,hex,rose,count,seed){
  const p=[],idx=[],uv=[],col=[],rnd=random(seed),bloom=new T.Color(hex);
  const stem=new T.Color('#6e9141'),vein=new T.Color('#88a24c');
  const vertex=(x,y,z,c,v=1)=>{
    p.push(x,y,z);uv.push(0,Math.min(1,y));
    col.push(c.r*v,c.g*v,c.b*v);
  };
  const dx=rnd()*.17-.085, dz=rnd()*.10-.05;
  for(const r of [0,Math.PI*.49]){
    const q=p.length/3,a=.007*cos(r),b=.007*sin(r);
    for(const t of [0,.61,1]){
      vertex(dx*t*t-a,t,dz*t*t-b,stem,.54+.5*t);
      vertex(dx*t*t+a,t,dz*t*t+b,stem,.54+.5*t);
    }
    idx.push(q,q+1,q+2,q+1,q+3,q+2,q+2,q+3,q+4,q+4,q+3,q+5);
  }
  for(let i=0;i<5;i++){
    const phi=2.399*i+rnd()*.49, a=cos(phi), b=sin(phi);
    const y=.17+i*.134,x=dx*y*y,z=dz*y*y,w=.062-i*.005,len=.34-.027*i;
    const q=p.length/3;
    vertex(x,y,z,stem,.5);
    vertex(x+.45*len*a-w*b,y+.15,z+.45*len*b+w*a,stem,.83);
    vertex(x+.48*len*a,y+.18,z+.48*len*b,vein);
    vertex(x+.45*len*a+w*b,y+.15,z+.45*len*b-w*a,stem,.73);
    vertex(x+len*a,y+.2,z+len*b,vein,.9);
    idx.push(q,q+1,q+2,q+2,q+1,q+4,q+2,q+4,q+3,q,q+2,q+3);
  }
  const pitch=.5+rnd()*.48,c=cos(pitch),s=sin(pitch),r=rose?.174:.134;
  const tip=(x,y,z,tint,v)=>vertex(dx+x*r,1+r*(c*y-s*z),dz+r*(s*y+c*z),tint,v);
  const whorls=rose?[count,6,4]:[count];
  for(let k=0;k<whorls.length;k++){
    const n=whorls[k],radius=1-.31*k;
    for(let i=0;i<n;i++){
      const phi=i*TAU/n+k*1.38+rnd()*.078,ax=cos(phi),az=sin(phi);
      const q=p.length/3,w=(rose?1.56:1.05)*Math.PI/n*(1-.19*k);
      const rise=(rose?.48+k*.20:.16)+.14*rnd();
      const taper=.86+.23*rnd(),tone=.91+.1*rnd();
      const petal=(t,u,h,v)=>{
        const a=radius*t*taper,b=w*u;
        tip(ax*a-az*b,t*rise+h,az*a+ax*b,bloom,v*tone);
      };
      petal(.04,0,.01,.47);
      petal(.59,-.85,.15,.87);
      petal(.89,-.78,.11,1.03);
      petal(1,0,.01,1.05);
      petal(.89,.79,.15,1);
      petal(.60,.88,.11,.85);
      petal(.58,0,0,.76);
      for(let f=0;f<6;f++)idx.push(q+6,q+(f+1)%6,q+f);
    }
  }
  const bud=rose?bloom:new T.Color('#efb536'),q=p.length/3;
  tip(0,rose?.88:.24,0,bud,rose?.69:1.1);
  for(let i=0;i<10;i++){
    const a=TAU*i/10;
    tip(.23*cos(a),rose?.5:.104+.05*(i%2),.23*sin(a),bud,rose?.47:.68);
    idx.push(q,q+1+(i+1)%10,q+1+i);
  }
  return geometry(T,p,idx,uv,col);
}
function flowerBeds(kit){
  const {T,high}=kit,rnd=random(29173);
  const species=[
    ['Blush roses','#ffa9b1',true,8],
    ['Tea roses','#ffe1ce',true,8],
    ['Ivory cosmos','#fff8eb',false,8],
    ['Rose mallow','#e97f90',false,6],
    ['Lilac poppies','#b7ade4',false,6],
    ['Apricot cosmos','#ffb7a6',false,7],
  ];
  const poses=species.map(()=>[]);
  const mat=breeze(kit,new T.MeshStandardNodeMaterial({
    vertexColors:true,side:T.DoubleSide,roughness:.77,emissive:0x250e0b,emissiveIntensity:.38,
  }),.028);
  const mix=[0,0,0,1,1,2,2,2,2,2,3,3,3,4,4,5,5];
  const speciesId=()=>mix[Math.floor(rnd()*mix.length)];
  for(let i=0;i<(high?123:72);i++){
    const side=i%2?1:-1,center=i<12?-.81+rnd()*1.9:rnd()*15.4-1.6;
    const drift=rnd()**1.85*.57;
    const speciesIndex=speciesId(),highPoint=.36+.25*rnd();
    const n=5+Math.floor(6*rnd());
    for(let j=0;j<n;j++){
      const phi=TAU*rnd(),radius=.49*sqrt(rnd());
      const z=center+radius*cos(phi), x=pathX(z)+side*(width(z,side)+.067+abs(.23+drift+radius*sin(phi)));
      const id=rnd()<.55?speciesIndex:speciesId();
      const h=highPoint*(.74+.49*rnd())+.013,w=(.43+.23*rnd())*(id<2?1.04:.94);
      const v=(.81+.28*rnd())*shade(x,z)**.4;
      poses[id].push([x,altitude(x,z),z,(rnd()-.5)*.7,(rnd()-.5)*2.6,(rnd()-.5)*.49,w,h,w,
        new T.Color(v,v*(.84+.24*rnd()),v*(.77+.36*rnd()))]);
    }
  }
  // A few flowers escape the border, with more sky between distant groups.
  for(let i=0;i<(high?225:118);i++){
    const side=rnd()<.5?-1:1,z=13.8-rnd()*22, x=pathX(z)+side*(1.48+7.4*rnd()**1.6);
    if(Math.hypot(x-3.45,z+.85)<.62)continue;
    const h=.29+rnd()*.33,w=.24+.31*rnd(),id=2+Math.floor(rnd()*4),v=.72+.31*rnd();
    poses[id].push([x,altitude(x,z),z,rnd()*.57,(rnd()-.5)*2.9,rnd()-.5,w,h,w,new T.Color(v,v,v)]);
  }
  species.forEach(([name,color,rose,n],i)=>{
    border(kit,name,flower(T,color,rose,n,1425+i*372),mat,poses[i],false,true);
  });
}
function fallenPetals(kit){
  const {T,high}=kit,rnd=random(8043),poses=[];
  const palette=['#fff0df','#f4beaf','#df9a94','#fff4ea','#e8b2b5'].map(c=>new T.Color(c));
  for(let i=0;i<(high?345:231);i++){
    const z=i%3===0?rnd()*4.9-1.34:rnd()*15-1.75,side=rnd()<.5?-1:1;
    const x=pathX(z)+side*(.95-rnd()**1.61)*width(z,side);
    const size=.009+.033*rnd()**1.2;
    poses.push([x,.0135+rnd()*.002,z,rnd()*.09,rnd()*TAU,rnd()*.15,size,size,size,palette[i%5]]);
  }
  const g=geometry(T,[0,0,0,-.5,.16,.31,-.46,.22,.83,-.13,.18,.99,.41,.17,.89,.48,.13,.51,.28,.06,.21],
    [0,1,2,0,2,3,0,3,4,0,4,5,0,5,6]);
  border(kit,'Fallen blossom',g,new T.MeshStandardMaterial({roughness:.85,side:T.DoubleSide}),poses,false,true);
}

export async function meadow(context){
  const kit={...context,thin:[]};
  const {T,signal,assets}=kit;
  const images=await assets.ground;
  signal.throwIfAborted?.();
  const textures=images.map((img,i)=>{
    const tex=new T.Texture(img);
    if(i!==2)tex.colorSpace=T.SRGBColorSpace;
    if(i!==3)tex.wrapS=tex.wrapT=T.RepeatWrapping;
    tex.anisotropy=kit.high?4:2;
    tex.needsUpdate=true;
    return tex;
  });
  ground(kit,...textures);
  grass(kit,textures[3]);
  flowerBeds(kit);
  fallenPetals(kit);
  return (_,camera)=>{for(const thin of kit.thin)thin(camera.position.z);};
}
