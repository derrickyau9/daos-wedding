// Browsers | Three.js r187 WebGPU / WebGL2 | loaded only for the garden spread
import * as T from 'three/webgpu';
import * as N from 'three/tsl';
import {pathX,meadow} from './meadow.mjs';
import {arch} from './arch.mjs';
import {cherry} from './cherry.mjs';
import {jewels} from './jewels.mjs';
import {dawn} from './dawn.mjs';

// Time, distance along the aisle, eye height, eyeline, offset, vertical lens angle.
// The lens settles at the diamond plane before the camera can be turned by hand.
const portrait=[
 [0,14,1.51,2.18,1.04,61],[2.3,11.2,1.63,2.39,.88,63],
 [4.4,7.56,1.55,1.95,.41,64],[6.7,5.34,1.48,1.51,.045,64],
 [8.35,2.45,1.45,1.27,0,61],[9.85,.54,1.36,1.058,0,56],
 [11.25,-.55,1.24,1.006,0,51],[12.9,-.823,1.158,1.009,0,55]];
const wide=[
 [0,16.6,1.51,3.28,1.62,39],[2.3,13.6,1.6,3.67,1.66,42],
 [4.4,9.06,1.54,2.64,.86,43],[6.7,5.6,1.47,1.65,.17,42],
 [8.35,2.74,1.46,1.25,0,43],[9.85,.66,1.39,1.06,0,41],
 [11.25,-.5,1.235,1.005,0,35],[12.9,-.827,1.158,1.008,0,34]];
const {lerp,clamp,smoothstep}=T.MathUtils;
function travel(keys,t){
  let i=0;
  while(i<keys.length-2&&t>keys[i+1][0])i++;
  const a=keys[i],b=keys[i+1],span=b[0]-a[0],u=clamp((t-a[0])/span,0,1);
  const slope=(j,k)=>{
    if(j===0||j===keys.length-1)return 0;
    const l=keys[j-1],v=keys[j],r=keys[j+1];
    const x=(v[k]-l[k])/(v[0]-l[0]),y=(r[k]-v[k])/(r[0]-v[0]);
    return x*y<=0?0:2*x*y/(x+y);
  };
  const result=[];
  for(let k=1;k<6;k++)result.push(lerp(a[k],b[k],u*u*(3-2*u))+
    span*u*(1-u)*((1-u)*slope(i,k)-u*slope(i+1,k)));
  return result;
}

function compose(camera,t,yaw,pitch){
  const landscape=smoothstep(camera.aspect,.66,1.66);
  const w=travel(wide,t);
  const [z,h,focus,offset,fov]=travel(portrait,t).map((x,i)=>lerp(x,w[i],landscape));
  const close=smoothstep(t,10,12.9);
  const step=smoothstep(t,.1,1)*(1-smoothstep(t,7.55,10.3));
  const x=.64*pathX(z)+step*.016*Math.sin(t*5.1)+.046*Math.sin(t*1.86)*(1-close);
  const y=h+step*.011*Math.sin(t*10.2);
  const theta=yaw*close, radius=z+1.15;
  camera.position.set(x+Math.sin(theta)*radius,y+pitch*close,radius*Math.cos(theta)-1.15);
  camera.fov=fov;
  camera.updateProjectionMatrix();
  camera.lookAt(offset+Math.sin(yaw)*.65*(1-close),focus+pitch*(1-close),-1.15);
}

function cleanScene(scene){
  const assets=new Set();
  scene.traverse(obj=>{
    if(obj.isInstancedMesh)assets.add(obj);
    if(obj.shadow)assets.add(obj.shadow);
    if(obj.geometry)assets.add(obj.geometry);
    for(const m of [].concat(obj.material||[])){
      assets.add(m);
      if(m.userData?.lookup)assets.add(m.userData.lookup);
      for(const value of Object.values(m))if(value?.isTexture)assets.add(value);
    }
  });
  if(scene.environment)assets.add(scene.environment);
  for(const item of assets){item.dispose?.();if(item.isTexture)item.image?.close?.();}
  scene.clear();
}

export async function createGarden({canvas,signal,onLost,forceGL,high,assets}){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,1,.012,148);
  const time=N.uniform(0);
  const small=matchMedia('(pointer:coarse)').matches||innerWidth<810;
  const renderer=new T.WebGPURenderer({canvas,alpha:false,antialias:high&&!small,forceWebGL:forceGL,
    powerPreference:small?'low-power':'high-performance'});
  let dead=false,init=true,fault=null;
  const lost=error=>{
    if(dead||signal.aborted)return;
    fault=Error(error.message||error.reason||'Graphics device lost');
    if(!init)onLost(fault);
  };
  renderer.onDeviceLost=renderer.onError=lost;
  canvas.addEventListener('webglcontextlost',lost);
  function dispose(){
    if(dead)return;
    dead=true;
    canvas.removeEventListener('webglcontextlost',lost);
    signal.removeEventListener('abort',dispose);
    cleanScene(scene);
    void renderer.dispose().catch(()=>{});
  }
  function check(){
    if(signal.aborted||dead)throw new DOMException('Garden released','AbortError');
    if(fault)throw fault;
  }
  try{
    await renderer.init();
    check();
    performance.mark('garden:device');
    const webgpu=renderer.backend.isWebGPUBackend===true;
    if(webgpu&&renderer.backend.device?.adapterInfo?.isFallbackAdapter)throw Error('Software adapter');
    const detailed=high;
    renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.toneMappingExposure=.98;
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFShadowMap;
    const stages=await Promise.allSettled([dawn,meadow,cherry,arch,jewels].map(async fn=>{
      const root=new T.Group();
      root.name=fn.name;
      scene.add(root);
      // Keep input responsive when all textures arrive from a fast connection.
      if(fn!==dawn){
        if(globalThis.scheduler?.yield)await scheduler.yield();
        else await new Promise(resolve=>setTimeout(resolve,0));
        check();
      }
      return fn({T,N,root,time,high:detailed,signal,scene,assets});
    }));
    check();
    const updates=stages.map(r=>{if(r.status==='rejected')throw r.reason;return r.value;}).filter(Boolean);

    let width=0,height=0,lastSample=0,count=0,quality=1;
    const cap=detailed?(small?1310000:2170000):840000;
    function draw(t,clock,yaw=0,pitch=0){
      check();
      const w=canvas.clientWidth||390,h=canvas.clientHeight||695;
      const scale=Math.min(devicePixelRatio||1,Math.sqrt(cap/(w*h)))*quality;
      const W=Math.round(w*scale),H=Math.round(h*scale);
      if(width!==W||height!==H){
        width=W;height=H;renderer.setSize(width,height,false);
      }
      camera.aspect=w/h;
      time.value=clock;
      compose(camera,t,yaw,pitch);
      for(const update of updates)update(clock,camera);
      renderer.render(scene,camera);
      if(!lastSample||clock-lastSample>2.5){lastSample=clock;count=0;}
      if(++count>=30){
        const avg=(clock-lastSample)/count;
        if(avg>.029)quality=Math.max(.57,quality*.85);
        else if(avg<.019)quality=Math.min(1,quality+.055);
        count=0;lastSample=clock;
      }
    }
    performance.mark('garden:models');
    compose(camera,0,0,0);
    await renderer.compileAsync(scene,camera);
    check();
    performance.mark('garden:compiled');
    init=false;
    signal.addEventListener('abort',dispose,{once:true});
    return {draw,dispose,backend:webgpu?'webgpu':'webgl2'};
  }catch(error){dispose();throw error;}
}
