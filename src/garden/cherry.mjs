// Browser • Three.js WebGPU/TSL. Spring cherry tree.
// The 3 indexed meshes (bole, flowering spurs, tips) and the 2 sets of flowering
// axes share the same millimetric grid. Each flower fans out in world space.
const TAU = Math.PI * 2;
function sequence(seed) {
  return () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
}

// Four different, forked flowering twigs for the curved sections of each spray.
// Painting the small petals once keeps the thousands of stamens out of the geometry.
function blossomMap(T) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const c = canvas.getContext('2d',{willReadFrequently:true});
  const rnd = sequence(53213);
  const petals = ['#f6a5a3', '#fdb9b4', '#ffc5bc', '#ffdbcc', '#fff2df', '#fff8ee'];
  const leaves = ['#626b38','#788341','#9d994c','#909453','#666337'];
  function bloom(x, y, r) {
    c.save();
    c.translate(x, y);
    c.rotate(rnd() * TAU);
    c.scale(r, r * (.55 + .48 * rnd()));
    const tone = rnd() * 4.4;
    for (let k = 0; k < 5; k++) {
      c.rotate(1.257);
      c.fillStyle = petals[Math.floor(tone + rnd() * 1.4)];
      c.beginPath();
      c.moveTo(0, .12);
      c.bezierCurveTo(-.63,-.24,-.63,-1.28,0,-.92);
      c.bezierCurveTo(.52,-1.28,.67,-.27,0,.12);
      c.fill();
    }
    c.fillStyle = '#c75961';
    c.beginPath(); c.arc(0,0,.23,0,TAU); c.fill();
    c.fillStyle = '#ffdd8c';
    for (let i = 0; i < 5; ++i) {
      c.rotate(1.257); c.fillRect(.17,.1,.135,.13);
    }
    c.restore();
  }
  for (let quadrant = 0; quadrant < 4; ++quadrant) {
    c.save();
    c.translate(256*(quadrant%2), 256*(quadrant>>1));
    const curve = rnd()*66-33, flowers = [];
    c.strokeStyle = '#744938';
    c.lineWidth = 2;
    c.beginPath(); c.moveTo(128,246);
    c.quadraticCurveTo(128+curve,146, 126+curve*.7,32); c.stroke();
    for (let j = 0; j < 10; j++) {
      const t = (j+.18*rnd())/10;
      const x = 128 + 1.6*curve*t*(1-t) + curve*.7*t*t;
      const y = 228 - 187*t, sign = j%2 ? 1 : -1;
      const tx = Math.min(218,Math.max(38,x+sign*(40+rnd()*64)*Math.sin(.49+2.65*t)));
      const ty = Math.max(34,y-20-36*rnd());
      c.beginPath(); c.moveTo(x,y);
      c.quadraticCurveTo((tx+x)*.5,ty+20,tx,ty); c.stroke();
      for(let i = 0; i < 4; i++) {
        c.save(); c.translate(tx+(rnd()-.5)*24,ty+16*rnd());
        c.rotate((rnd()-.5)*2.7);
        c.fillStyle=leaves[Math.floor(rnd()*leaves.length)];
        c.beginPath(); c.moveTo(0,0); c.quadraticCurveTo(-10,-16,1,-30);
        c.quadraticCurveTo(10,-14,0,0); c.fill(); c.restore();
      }
      for(let i = 0; i < 7; ++i) {
        const a = TAU*rnd(), radius = Math.sqrt(rnd())*20;
        const f = i===0 ? .3 : 1;
        flowers.push([x+(tx-x)*f+radius*Math.cos(a), y+(ty-y)*f+radius*Math.sin(a),8+9*rnd()]);
      }
    }
    for(const [x,y,r] of flowers) bloom(x,y,r);
    c.restore();
  }
  // Keep petal colours in transparent texels so the distant mip levels don't acquire a black fringe.
  const rgba=c.getImageData(0,0,512,512).data;
  for(let i=0;i<rgba.length;i+=4){
    if(rgba[i+3]===0){rgba[i]=246;rgba[i+1]=184;rgba[i+2]=177;}
  }
  const tex = new T.DataTexture(new Uint8Array(rgba.buffer),512,512);
  tex.generateMipmaps=true;tex.flipY=true;
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
  tex.needsUpdate=true;
  tex.name = 'Prunus • curled calyces and flowering tips';
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function floweringSection(T, variant, high) {
  const pos=[], uv=[], indices=[], steps=high ? 2 : 1;
  const rows=2;
  for (let i=0;i<=rows;i++) for (let k=0;k<=steps;k++) {
    const x=k/steps-.5,t=i/rows;
    pos.push(x*(.75+.25*Math.sin(t*Math.PI)),t,.52*x*x+.16*t*t-.05*Math.sin(t*Math.PI));
    uv.push((variant%2+.025+.95*k/steps)*.5, (1-(variant>>1)+.025+.95*t)*.5);
    if(i&&k){
      const a=pos.length/3-1,b=a-steps-1;
      indices.push(b-1,b,a,a,a-1,b-1);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export async function cherry({T,N,root,time,high,signal,assets}) {
  const [data,woodImage,normalImage]=await Promise.all([assets.tree,assets.bark,high?assets.normal:null]);
  signal.throwIfAborted?.();
  const bark=new T.Texture(woodImage),normal=normalImage?new T.Texture(normalImage):null;
  bark.needsUpdate=true;
  if(normal)normal.needsUpdate=true;
  const file = new DataView(data);
  let offset = 0;
  function count(){
    const n=file.getUint32(offset,true); offset+=4; return n;
  }
  function coordinates(n) {
    const a=new Int16Array(data,offset,n*3);
    offset+=a.byteLength;
    const xyz=new Float32Array(a.length);
    for(let i=0;i<a.length;i++)xyz[i]=a[i]/3000;
    return xyz;
  }
  bark.wrapS=bark.wrapT=T.RepeatWrapping;
  bark.colorSpace=T.SRGBColorSpace;
  bark.anisotropy=4;
  const wood=new T.MeshStandardMaterial({map:bark,color:0xc3a398,roughness:.93,side:T.DoubleSide});
  if(normal){
    normal.wrapS=normal.wrapT=T.RepeatWrapping;
    wood.normalMap=normal;
    wood.normalScale.set(.6,.6);
  }
  root.name='Garden Letter • spring cherry';
  for (const section of ['Sculpted trunk','Flowering spurs','Budding tips']) {
    const n=count(), idx=count(), pos=coordinates(n);
    const triangles=new Uint16Array(data,offset,idx);
    offset+=triangles.byteLength;
    const uv=new Float32Array(n*2);
    for(let i=0;i<n;i++){
      const x=pos[i*3], y=pos[i*3+1], z=pos[i*3+2];
      uv[2*i]=x*.77-z*.6+.035*Math.sin(y*3.8+x*.3);
      uv[2*i+1]=y*.52+.12*Math.sin(x*.9+z*.3);
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.BufferAttribute(pos,3));
    geometry.setAttribute('uv',new T.BufferAttribute(uv,2));
    geometry.setIndex(new T.BufferAttribute(triangles,1));
    geometry.computeVertexNormals();
    const mesh=new T.Mesh(geometry,wood);
    mesh.name=section;
    mesh.receiveShadow=true;
    mesh.castShadow=section==='Sculpted trunk';
    root.add(mesh);
  }
  const rnd=sequence(27201);
  const texture=blossomMap(T);
  const mat=new T.MeshBasicNodeMaterial({map:texture,alphaTest:.32,side:T.DoubleSide});
  mat.forceSinglePass=true;
  // Wind travels across the canopy in two directions; the thin tips flex independently.
  const p=N.positionLocal;
  const drift=N.sin(p.x.mul(.87).add(p.z.mul(.52)).add(time.mul(1.16)));
  const flutter=N.sin(p.y.mul(4.7).add(p.z.mul(2.1)).add(time.mul(1.86)));
  const sway=drift.mul(.035).add(flutter.mul(.014));
  mat.positionNode=p.add(N.vec3(sway,flutter.mul(.014),sway.mul(.42)));
  const sprays=coordinates(count()*2), tassels=coordinates(count()*2);
  const sprayLayers=high?10:7, tasselLayers=high?5:4;
  const capacity=Math.ceil((sprays.length*sprayLayers+tassels.length*tasselLayers)/24);
  const fans=Array.from({length:4},(_,k)=>{
    const mesh=new T.InstancedMesh(floweringSection(T,k,high),mat,capacity);
    mesh.count=0;
    mesh.name='Prunus • blossom fans '+k;
    mesh.castShadow=high&&k===0;
    root.add(mesh);
    return mesh;
  });
  const v=new T.Vector3(),u=new T.Vector3(),right=new T.Vector3(),front=new T.Vector3(),base=new T.Vector3();
  const matrix=new T.Matrix4(),spin=new T.Vector3(),tint=new T.Color();
  let index=0;
  for (const trailing of [false,true]) {
    const axes=trailing?tassels:sprays;
    for (let i=0;i<axes.length/6;i++) {
      base.fromArray(axes,i*6);
      v.fromArray(axes,i*6+3);
      const length=v.length(), phase=rnd()*TAU;
      const layers=trailing?tasselLayers:sprayLayers;
      for(let j=0;j<layers;j++){
        const t=(j+.35*rnd())/layers;
        const angle=phase+2.39996*j;
        const ax=Math.cos(angle), az=Math.sin(angle);
        const spread=trailing ? .27 : .82;
        u.set(ax*spread,(rnd()-.5)*spread+.08,az*spread).addScaledVector(v,1/length).normalize();
        spin.set(Math.sin(phase+j),rnd()-.5,Math.cos(phase+j));
        front.crossVectors(spin,u).normalize();
        right.crossVectors(u,front).normalize();
        const radius=trailing ? .08 : .135;
        const width=(trailing ? .25 : .39)*(.85+.50*rnd())*(high?1:1.14);
        const height=trailing?length*.31+.115:width*(.93+.39*rnd());
        matrix.makeBasis(right.multiplyScalar(width),u.multiplyScalar(height),front.multiplyScalar(width));
        const x=base.x+t*v.x+radius*ax, y=base.y+t*v.y, z=base.z+t*v.z+radius*az;
        matrix.setPosition(x,y,z);
        // Interior occlusion, lit rim and soft colour variation are fixed to the branch.
        const light=Math.min(1.13, .47+.08*(y-3.4)+.15*rnd()+Math.min(.28,Math.abs(x-3.1)*.057)+.10*az);
        tint.setRGB(light,light*(.88+.16*rnd()),light*(.88+.16*rnd()));
        const mesh=fans[index++%4];
        mesh.setMatrixAt(mesh.count,matrix);
        mesh.setColorAt(mesh.count++,tint);
      }
    }
  }
}
