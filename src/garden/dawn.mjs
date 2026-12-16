// Three.js r187 | TSL shared by WebGPU and WebGL2
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';

// Tileable value noise, sampled at different frequencies by the sky dome.
function mist(T){
  let seed=682;
  const data=new Uint8Array(256*256);
  for(let i=0;i<data.length;i++){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    data[i]=seed>>>24;
  }
  const map=new T.DataTexture(data,256,256,T.RedFormat);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}

export async function dawn({T,N,root,time,signal,scene,high,assets}){
  const bytes=await assets.light;
  signal.throwIfAborted?.();
  const hdr=new HDRLoader().createDataTexture(bytes);
  hdr.mapping=T.EquirectangularReflectionMapping;
  scene.environment=hdr;
  scene.environmentIntensity=.78;
  scene.environmentRotation.y=.64;
  scene.fog=new T.FogExp2(0xffdbbd,.022);
  scene.background=new T.Color(0xffeee1);

  const skyMat=new T.MeshBasicNodeMaterial({side:T.BackSide,depthWrite:false,fog:false});
  const ray=N.normalize(N.positionLocal), y=ray.y;
  const haze=N.vec3(1.55,.89,.64),pink=N.vec3(1.34,.53,.62);
  const blue=N.vec3(.134,.46,.99);
  const sky=N.mix(N.mix(haze,pink,N.smoothstep(-.045,.09,y)),blue,N.smoothstep(.06,.37,y));
  const noise=mist(T);
  const u=ray.xz.div(y.max(.04).add(.08)).mul(N.vec2(.031,.095)).add(time.mul(.00026));
  const wisps=N.texture(noise,u).r.mul(.52).add(N.texture(noise,u.mul(2.1)).r.mul(.3))
    .add(N.texture(noise,u.mul(4.3)).r.mul(.18));
  const cloud=N.smoothstep(.49,.79,wisps).mul(N.smoothstep(.035,.23,y)).mul(.24);
  const angle=N.distance(ray,N.normalize(N.vec3(-.118,.091,-1)));
  const radiance=N.exp(angle.mul(-5.7)).mul(.29).add(N.exp(angle.mul(-28)).mul(1.16))
    .add(N.smoothstep(.017,.020,angle).oneMinus().mul(15));
  skyMat.colorNode=N.mix(sky,N.vec3(1.45,1.14,1.1),cloud).add(N.vec3(1,.72,.39).mul(radiance));
  skyMat.userData.lookup=noise;
  const skyDome=new T.Mesh(new T.SphereGeometry(98,40,24),skyMat);
  skyDome.name='Rose dawn';skyDome.renderOrder=-2;root.add(skyDome);
  const light=new T.DirectionalLight(0xffdfb8,2.0);
  light.position.set(-6,8,-11);
  light.target.position.set(.5,0,2.3);
  light.castShadow=true;
  light.shadow.autoUpdate=false;
  light.shadow.needsUpdate=true;
  const shadowSize=high?2048:1024;
  light.shadow.mapSize.set(shadowSize,shadowSize);
  Object.assign(light.shadow.camera,{left:-9,right:9,top:9,bottom:-9,near:.1,far:37});
  light.shadow.camera.updateProjectionMatrix();
  light.shadow.normalBias=.012;light.shadow.bias=-.00028;light.shadow.radius=3;
  const rim=new T.DirectionalLight(0xffe4db,1.01);
  rim.position.set(2,4,6);
  root.add(light,light.target,rim,new T.HemisphereLight(0xfff5f1,0xf2c3a1,.79));

  // A curved surface in each instance gives falling petals two different faces in the sun.
  const petal=new T.PlaneGeometry(1,1,4,4);
  const points=petal.attributes.position;
  for(let i=0;i<points.count;i++){
    const x=points.getX(i),v=points.getY(i);
    points.setXYZ(i,x*Math.sqrt(1.05-3.7*v*v)*(.86+v*.55),v,x*x*.48+v*v*.5+x*v*.15);
  }
  petal.computeVertexNormals();
  const flakes=new T.InstancedMesh(petal,new T.MeshStandardMaterial({color:0xffcfcd,roughness:.82,side:T.DoubleSide}),
    high?112:58);
  flakes.frustumCulled=false;flakes.instanceMatrix.setUsage(T.DynamicDrawUsage);
  root.add(flakes);
  const pose=new T.Object3D();
  const fraction=x=>x-Math.floor(x);
  const seeds=Array.from({length:flakes.count},(_,i)=>{
    const rand=k=>fraction(Math.sin(38.41*i+115*k)*32355.65);
    return [rand(1)*10-4,rand(2),rand(3)*13-1.3,rand(4)*.026+.019,rand(5)*.5+.6];
  });
  return (s,camera)=>{
    skyDome.position.copy(camera.position);
    flakes.visible=camera.position.z>.62;
    if(!flakes.visible)return;
    for(let i=0;i<seeds.length;i++){
      const [x,phase,z,size,r]=seeds[i];
      const w=r*s*.77+i,v=fraction(phase+s*r*.083);
      pose.position.set(x+.32*Math.sin(w)-v*1.4,(1-v)*6-.06,z+.44*Math.sin(.9*w));
      pose.scale.setScalar(size);
      pose.rotation.set(w*1.7,w*.6,Math.cos(w*1.67));
      pose.updateMatrix();
      flakes.setMatrixAt(i,pose.matrix);
    }
    flakes.instanceMatrix.needsUpdate=true;
  };
}
