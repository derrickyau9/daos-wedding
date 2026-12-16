// Browser | ES modules | Three.js r187 WebGPU / WebGL 2
// Units are metres, Y up. Flowers are tiny reusable meshes, not camera-facing sprites.
const {sin,cos,PI,sqrt,abs,exp,pow}=Math;
const tau=PI*2, golden=PI*(3-sqrt(5)), top=.88, tableZ=-1.25;
function shapes(T){
  const xyz=[],rgb=[],tri=[];
  function vertex(x,y,z,r,g,b){
    xyz.push(x,y,z);rgb.push(r,g,b);
    return xyz.length/3-1;
  }
  function patch(w,h,emit){
    for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
      const a=xyz.length/3;
      emit(i/w,j/h,i,j);
      if(i&&j){const b=a-w-1;tri.push(b-1,b,a-1,a-1,b,a);}
    }
  }
  function finish(){
    const mesh=new T.BufferGeometry();
    mesh.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    mesh.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    mesh.setIndex(tri);mesh.computeVertexNormals();mesh.computeBoundingSphere();
    return mesh;
  }
  return {vertex,patch,finish};
}

// Cup-shaped garden rose. The outer guard petals open out and the innermost
// petals fold over one another, making a spiral with a strongly shaded throat.
function rose(T,high){
  const {patch,vertex,finish}=shapes(T);
  for(let k=0;k<20;k++){
    const f=k/19,angle=k*golden, spread=.83+.25*f;
    const outside=pow(1-f,.86), radius=.065+.95*outside;
    const tall=.49+f*.68-.23*f*f+.045*cos(k*3);
    patch(high&&k<11?6:4,high?3:2,(u,v)=>{
      const edge=u*2-1, a=angle+edge*spread*(.65+.35*v)+v*.42;
      const scallop=.031*sin(u*5*PI+k*2.14)*v*v;
      const curl=pow(v,3)*outside;
      const h=v*(tall-(.15+.13*outside)*edge*edge+scallop+.067*edge)+.04*f;
      const r=radius*(.19+.75*sin(v*1.71)+.05*edge-.155*edge*edge+scallop)+.13*curl-.048*v*v*f;
      const brightness=.18+.91*v-.17*f+.044*edge;
      vertex(r*cos(a),h,r*sin(a),brightness+.075*(1-v),brightness*(.68+.31*v-.14*f),brightness*(.73+.27*v-.11*f));
    });
  }
  patch(9,3,(u,v)=>{
    const r=.155+.44*v;
    vertex(r*cos(u*tau),v*.27-.06,r*sin(u*tau),.55,.23,.25);
  });
  return finish();
}

// A softly rounded mophead made of individually cupped, four-lobed florets.
function hydrangea(T,high){
  const {patch,vertex,finish}=shapes(T),flowers=high?23:15;
  for(let i=0;i<flowers;i++){
    const a=i*golden, y=1-(i+.3)*1.16/flowers, radial=sqrt(1-y*y);
    const x=cos(a)*radial,z=sin(a)*radial;
    const size=(high ? .39:.49)*(.95+.11*cos(2.6*i));
    for(let k=0;k<4;k++){
      const q=k*PI*.5+i*1.359;
      patch(2,high?2:1,(u,t)=>{
        const s=2*u-1;
        const depth=size*(.035+.98*t)*(1-.32*s*s), width=size*s*(.069+.38*t+.24*sin(t*PI));
        const w=depth*cos(q)+width*sin(q),h=depth*sin(q)-width*cos(q);
        const r=.798+.045*sin(i*7)+size*(.3*t+.16*s*s-.16*sin(t*PI));
        const b=(.76+.22*y)*(.52+.55*t+.08*s*s);
        vertex(r*x-w*sin(a)+h*y*cos(a),r*y-h*radial,r*z+w*cos(a)+h*y*sin(a),b+.08,b*(.86+.14*t),b*(.9+.1*t));
      });
    }
  }
  return finish();
}

function anemone(T,high){
  const {patch,vertex,finish}=shapes(T);
  for(let i=0;i<6;i++){
    const a=tau*i/6,b=.39+.16*sin(i*7);
    patch(4,high?3:2,(u,v)=>{
      const t=2*u-1,r=(.06+.9*v)*(1-.25*t*t);
      const w=t*(.14+.5*v+.136*sin(v*PI));
      const c=.52+.57*v;
      vertex(r*cos(a)-w*sin(a),v*(b+.06*sin(12*u))+.13*t*t,r*sin(a)+w*cos(a),c,c*(.77+.23*v),c*(.43+.57*v));
    });
  }
  patch(9,3,(u,v)=>{
    const a=tau*u,r=.235*sin(v*1.68);
    vertex(r*cos(a),.078+.165*cos(v*1.68)+.027*sin(6*a),r*sin(a),1.06,.45+.17*cos(a*5),.069);
  });
  return finish();
}

function jasmine(T){
  const {patch,vertex,finish}=shapes(T);
  for(let i=0;i<5;i++){
    const a=i*tau/5;
    patch(2,2,(u,v)=>{
      const s=u*2-1,r=(.05+.86*v)*(1-.31*s*s),w=(.13+.43*v)*s;
      const c=.62+.47*v;
      vertex(r*cos(a)-w*sin(a),v*v*.55+s*s*.07,r*sin(a)+w*cos(a),c,c*.93,c*.86);
    });
  }
  return finish();
}

function leaf(T){
  const {patch,vertex,finish}=shapes(T);
  patch(2,5,(u,v)=>{
    const edge=2*u-1,b=.39+.51*v+.08*edge;
    vertex(edge*.24*(.012+pow(sin(PI*v),.82))+.04*v*v,v,.168*sin(4.3*v)+edge*edge*.052+.068*edge*v,b,b+.085,b*.88);
  });
  return finish();
}

function stem(buffer,p,q,r){
  const dx=q.x-p.x,dy=q.y-p.y,dz=q.z-p.z;
  const flat=Math.hypot(dx,dz),len=Math.hypot(flat,dy)||1;
  const ax=flat?dz/flat:1,az=flat?-dx/flat:0;
  buffer.patch(4,1,(u,t)=>{
    const c=cos(tau*u)*r,s=sin(tau*u)*r;
    buffer.vertex(p.x+dx*t+ax*c+dy*az*s/len,p.y+dy*t+flat*s/len,p.z+dz*t+az*c-dy*ax*s/len,.24,.225,.115);
  });
}

// A single drape pattern is shared by the linen and the satin runner, from
// the back hem around the rolled edge to the front. The runner ends higher.
function linen(T,table,high){
  const width=high?80:56, span=high?14:10;
  for(const ribbon of [false,true]){
    const {vertex,patch,finish}=shapes(T);
    const base=new T.Color(ribbon?0xf0aead:0xfff5e4);
    const cols=ribbon?2*span:width, steps=high?18:12;
    const edge=ribbon ? .88:.8788;
    patch(cols,steps,(s,t)=>{
      const a=PI*(s-.5)*cols/width;
      const x=.56*sin(a),z=.56*cos(a)*(2*t-1);
      const clothShadow=exp(-pow((abs(x)-.365)/.13,2)-pow((z+.072*x)/.172,2));
      const amount=(1-.66*clothShadow)*(ribbon ? .985+.017*cos(5*s*PI):1);
      vertex(x,edge,z+tableZ,base.r*amount,base.g*amount,base.b*amount);
    });
    for(const side of [-1,1]){
      // Runner and underlying cloth share vertex columns to avoid seams on the folds.
      patch(cols,ribbon?Math.round(2+(steps-2)*.72):steps,(s,t,_,j)=>{
        const a=PI*(s-.5)*cols/width;
        const f=side>0?a:PI-a;
        const v=Math.max(0,(j-2)/(steps-2));
        const round=Math.min(j/2,1)*PI/2;
        const phase=v+.7*sin(3*f);
        const fold=.6*sin(16*f+phase)+.34*sin(11*f-.32*v)+.22*sin(23*f-phase*.4)+.12*sin(29*f+.37*v);
        const r=.56+.012*sin(round)+.066*v*v+.075*fold*pow(v,.84)+(ribbon ? .003*sin(round):0);
        const y=edge-.012*(1-cos(round))-.87*v+(.014*sin(9*f)+.012*fold)*v*v;
        const b=(1-(.09+.08*fold)*v-.33*pow(v,8))*(1+.127*fold*sqrt(v));
        vertex(sin(a)*r,y,tableZ+side*cos(a)*r,b*base.r,b*base.g,b*base.b);
      });
    }
    const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:ribbon ? .53:.82});
    const mesh=new T.Mesh(finish(),material);
    mesh.name=ribbon?'Blush satin runner':'Pleated ivory linen';
    mesh.castShadow=true;mesh.receiveShadow=true;
    table.add(mesh);
  }
}

export async function arch({T,root,high,signal}){
  signal?.throwIfAborted();
  const gateway=new T.Group(),table=new T.Group();
  gateway.name='Garden rose arch';table.name='Silk and ivory';
  root.add(gateway,table);
  linen(T,table,high);
  let seed=120127;
  const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const range=(a,b)=>a+random()*(b-a);
  const pick=colors=>colors[Math.floor(random()*colors.length)];
  const vec=(x,y,z)=>new T.Vector3(x,y,z);
  const up=vec(0,1,0),obj=new T.Object3D();
  const roses=rose(T,high),cloud=hydrangea(T,high),daisy=anemone(T,high),blade=leaf(T),star=jasmine(T);
  const material=new T.MeshStandardMaterial({
    vertexColors:true,side:T.DoubleSide,roughness:.74,emissive:0x311314,emissiveIntensity:.39,
  });
  const cream=[0xfff3de,0xfff9ed,0xffe2d4,0xffeddc];
  const blush=[0xffcdc6,0xf8b7b8,0xffd5d1,0xf4acaa,0xffe3d6];
  const pink=[0xf38c97,0xe47682,0xec828a,0xf69a9b,0xea7184];
  const sage=[0x798644,0x6d7134,0x87924d,0x9c9b60,0x555927];

  function arrange(parent){
    const batches=new Map(),throats=[];
    function add(shape,center,direction,radius,color,depth=1){
      obj.quaternion.setFromUnitVectors(up,direction.clone().normalize());
      obj.rotateY(random()*tau);
      obj.position.copy(center);
      obj.scale.set(radius,radius*depth,radius*range(.88,1.07));
      obj.updateMatrix();
      if(shape===roses||shape===daisy){
        const p=vec(0,shape===roses ? .68:.29,0).applyMatrix4(obj.matrix);
        throats.push({p,r2:radius*radius*.29});
      }
      if(!batches.has(shape))batches.set(shape,[]);
      batches.get(shape).push([obj.matrix.clone(),new T.Color(color)]);
    }
    function bake(){
      for(const [geometry,arranged] of batches){
        // Don't let leaves emerge from the heart of a bloom.
        const instances=geometry!==blade?arranged:arranged.filter(([matrix])=>{
          const tip=vec(0,.89,-.08).applyMatrix4(matrix);
          const mid=vec(0,.59,.08).applyMatrix4(matrix);
          for(const {p,r2} of throats){
            if(tip.distanceToSquared(p)<r2||mid.distanceToSquared(p)<r2)return false;
          }
          return true;
        });
        if(!instances.length)continue;
        const m=new T.InstancedMesh(geometry,material,instances.length);
        m.name=geometry===roses?'Garden roses':geometry===cloud?'Hydrangeas':geometry===blade?'Olive foliage':'Wild anemones';
        m.castShadow=geometry!==blade;m.receiveShadow=true;
        instances.forEach(([matrix,color],i)=>{
          m.setMatrixAt(i,matrix);m.setColorAt(i,color);
        });
        m.computeBoundingSphere();
        parent.add(m);
      }
      batches.clear();
    }
    return {add,bake};
  }
  // An arc-length parameter keeps stem spacing continuous at the shoulders.
  const bend=1.33,shoulder=3.20-bend,length=2*shoulder+PI*bend;
  function point(s,a=0,d=0){
    const t=Math.max(0,Math.min(PI,(s-shoulder)/bend));
    const h=s<shoulder?s:s>length-shoulder?length-s:shoulder;
    return vec((-bend+cos(a)*d)*cos(t),h+sin(t)*(bend-cos(a)*d),sin(a)*d);
  }
  const greens=shapes(T),archFlowers=arrange(gateway);
  for(let ring=0;ring<4;ring++){
    let last;
    for(let i=0;i<=128;i++){
      const s=length*i/128,p=point(s,tau*ring/4+2.15*s,.044);
      if(last)stem(greens,last,p,.032);
      last=p;
    }
  }
  const heads=high?267:227;
  for(let i=0;i<heads;i++){
    const s=.025+(length-.05)*(i+random())/heads;
    const a=golden*i+range(-.2,.2);
    const cluster=exp(-pow((s-2.11)/.53,2))+.82*exp(-pow((s-5.64)/.6,2))+.94*exp(-pow(Math.min(s,length-s)/.48,2));
    const r=range(.084,.123)+.026*cluster;
    const p=point(s,a,r),normal=p.clone().sub(point(s)).normalize();
    const direction=normal.clone().add(vec(range(-.3,.3),range(-.24,.47),range(.08,.47))).normalize();
    const kind=random(),hue=.49+.19*sin(5*s)+.13*sin(13*s)+range(-.49,.49);
    const pigment=pick(hue>.80?pink:hue>.30?blush:cream);
    const radius=range(.083,.116)*(1+.15*cluster)*(high?1:1.08);
    if(kind<.5){
      archFlowers.add(roses,p,direction,radius,pigment,range(.86,1.21));
    }else if(kind<.82){
      archFlowers.add(cloud,p,direction,radius*1.17,pick(random()<.54?cream:blush));
    }else{
      archFlowers.add(daisy,p.clone().addScaledVector(normal,.055),direction,radius*.84,pick(cream));
    }
    const stemBase=point(s,a,.045);
    stem(greens,stemBase,p,.008);
    for(let j=0;j<3;j++){
      const q=point(s+range(-.09,.09),a+range(-.67,.67),.075);
      const lean=vec(range(-.59,.59),range(-.64,.89),range(-.62,.61)).add(normal);
      archFlowers.add(blade,q,lean,range(.093,.192),pick(sage));
    }
  }
  // Loose sprays break up the arc silhouette, with cream flowers hanging
  // slightly into the sunlight in the middle of the opening.
  const drops=high?18:13;
  for(let j=0;j<drops;j++){
    const s=length*(.418+.171*(j+random())/drops);
    let anchor=point(s,.52,.116);
    const steps=Math.floor(range(4,9));
    for(let k=1;k<=steps;k++){
      const next=anchor.clone().add(vec(range(-.017,.017),range(-.052,-.027),range(-.012,.013)));
      stem(greens,anchor,next,.0014);
      archFlowers.add(star,next,vec(range(-1,1),-.74,range(.15,.86)),range(.012,.026),pick(random()<.27?blush:cream));
      anchor=next;
    }
  }
  const vines=new T.Mesh(greens.finish(),material);
  vines.name='Braided willow and jasmine';gateway.add(vines);
  archFlowers.bake();

  const bouquet=arrange(table);
  for(const sign of [-1,1]){
    const center=vec(sign*.369,top+.016,tableZ+(sign>0?-.036:.018));
    for(let i=0;i<11;i++){
      const a=golden*i,dist=sqrt(i/11),radius=range(.042,.068);
      const p=center.clone().add(vec(.104*dist*cos(a),.053*(1-dist*dist),.174*dist*sin(a)));
      const direction=vec(dist*cos(a),1.06-.62*dist,.36+dist*sin(a));
      const shape=i<5?roses:i<8?cloud:daisy;
      bouquet.add(shape,p,direction,radius,pick(i<3?pink:i<7?blush:cream));
    }
    for(let i=0;i<26;i++){
      const a=golden*i;
      const p=center.clone().add(vec(.075*cos(a),-.012,.125*sin(a)));
      const dir=vec(cos(a),range(.29,.79),sin(a));
      bouquet.add(blade,p,dir,range(.061,.101),pick(sage));
    }
  }
  bouquet.bake();
  return (_,camera)=>{
    // Stop submitting the high-overdraw flowers once the lens has passed them.
    gateway.visible=camera.position.z>-.36;
  };
}
