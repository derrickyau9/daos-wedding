import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

function lightMap(T,star){
  const side=128,rgba=new Uint8Array(side*side*4);
  for(let y=0;y<side;y++)for(let x=0;x<side;x++){
    const a=(x-63.5)/64,b=(y-63.5)/64,d=Math.hypot(a,b);
    const ray=Math.exp(-55*Math.min(Math.abs(a),Math.abs(b)))*(1-d)**2;
    const value=star?Math.min(1,Math.exp(-d*13)+ray*.91):
      Math.max(0,1-Math.pow(Math.abs(a)**4+Math.abs(b)**4,.25))**1.5;
    const i=(y*side+x)*4;
    rgba[i]=rgba[i+1]=rgba[i+2]=255;
    rgba[i+3]=d<1?value*255:0;
  }
  const map=new T.DataTexture(rgba,side,side);
  map.magFilter=map.minFilter=T.LinearFilter;
  map.needsUpdate=true;
  return map;
}

// Bake a small cloth texture in the local space of the satin lining. The two
// cushions share one continuous sheet, with occlusion along the welt and ring seats.
function lining(T){
  const size=512,satin=new Uint8Array(size*size*4),cushions=new Uint8Array(satin.length);
  // Each row has a symmetric welt and pair of seats. Keep the intermediate
  // values in double precision and apply directional light and grain afterwards.
  const powers=Float64Array.from({length:size},(_,i)=>Math.abs((i+.5)/size*2-1)**8);
  const welt=new Float64Array(size),seat=new Float64Array(size);
  function write(pixels,k,light,fibre){
    const base=Math.min(255,Math.max(0,light*236+fibre*37));
    pixels[k]=base;pixels[k+1]=base;pixels[k+2]=base;pixels[k+3]=255;
  }
  let state=6732;
  for(let j=0;j<size;j++){
    const y=(j+.5)/size*2-1;
    const shade=.17*Math.exp(-3.7*(1+y));
    const crease=.32*Math.exp(-Math.abs(y+.052)*14);
    for(let i=0;i<size/2;i++){
      const seam=Math.pow(powers[i]+powers[j],.125);
      const room=Math.max(0,1-seam);
      const pos=Math.abs((i+.5)/size*2-1)-.44;
      welt[i]=welt[size-1-i]=1-.33*Math.exp(-16*room)-.065*seam**2;
      seat[i]=seat[size-1-i]=.32*Math.exp(-pos*pos*35-(y+.025)**2*16);
    }
    for(let i=0;i<size;i++){
      const x=(i+.5)/size*2-1,k=(i+j*size)*4;
      state=(Math.imul(state,1664525)+1013904223)>>>0;
      const fibre=state/4294967296-.5;
      const light=welt[i]+.09*x+.05*y;
      write(satin,k,light-shade+.03*Math.sin(x*6+y*2.3),fibre);
      write(cushions,k,light-seat[i]-crease,fibre);
    }
  }
  return [satin,cushions].map(pixels=>{
    const map=new T.DataTexture(pixels,size,size);
    map.generateMipmaps=true;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
    map.anisotropy=4;map.needsUpdate=true;
    return map;
  });
}


// The red velvet case, comfort-fit bands and rose-cut gem are made here in
// metres. Keeping the hinge, lining and rings separate preserves parallax.
export function jewels({ T, root, high }) {
  const mount = new T.Group()
  mount.position.set(0, .881, -1.15)
  mount.scale.setScalar(1.16)
  root.add(mount)

  function place(parent, geo, material, x, y, z) {
    const mesh = new T.Mesh(geo, material)
    mesh.position.set(x, y, z)
    mesh.castShadow = mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }

  function pad(parent, mat, w, h, d, r, y, z) {
    return place(parent, new RoundedBoxGeometry(w, h, d, high ? 6 : 4, r), mat, 0, y, z)
  }

  const [satin, cushions] = lining(T)
  const velvet = new T.MeshStandardMaterial({ color: 0x921228, roughness: .92 })
  const seam = new T.MeshStandardMaterial({ color: 0x630c20, roughness: .93 })
  const gold = new T.MeshStandardMaterial({ color: 0xffcc83, roughness: .23, metalness: .86, envMapIntensity: 1.35 })
  const blush = new T.MeshStandardMaterial({ color: 0xffb389, roughness: .13, metalness: .96, envMapIntensity: 1.53 })
  const silver = new T.MeshStandardMaterial({ color: 0xfaf9ff, roughness: .14, metalness: .99, envMapIntensity: 1.42 })
  const liningMaterial = (map) => new T.MeshStandardMaterial({
    color: new T.Color(1.32, 1.115, .936), roughness: .75, map, bumpMap: map, bumpScale: .000021
  })

  // Bake soft contact shading into the table and into the seats.
  const shadow = lightMap(T, false)
  function contact(w, h, x, y, z, opacity) {
    const mat = new T.MeshBasicMaterial({color: 0x410d09, map: shadow, transparent: true, depthWrite: false, opacity})
    const plane = place(mount, new T.PlaneGeometry(w, h), mat, x, y, z)
    plane.rotation.x = -Math.PI / 2
    plane.castShadow = false
  }
  contact(.35, .28, .003, .0003, -.004, .64)
  contact(.24, .21, 0, .0006, 0, .82)

  function piping(parent, w, d, y, r, thread, material) {
    const path = new T.Path()
    for (let i = 0; i < 4; i++) {
      const x = (i === 0 || i === 3 ? 1 : -1) * (w / 2 - r)
      const z = (i < 2 ? 1 : -1) * (d / 2 - r)
      path.absarc(x, z, r, i * Math.PI / 2, (i + 1) * Math.PI / 2, false)
    }
    const points = path.getPoints(9).map(({x, y: z}) => new T.Vector3(x, y, z))
    const curve = new T.CatmullRomCurve3(points.slice(0, -1), true)
    place(parent, new T.TubeGeometry(curve, 128, thread, 6, true), material, 0, 0, 0)
  }

  pad(mount, seam, .153, .016, .126, .008, .008, 0)
  pad(mount, velvet, .16, .070, .132, .012, .04, 0)
  piping(mount, .1598, .1318, .058, .012, .0008, gold)
  piping(mount, .1597, .1317, .055, .012, .0006, seam)
  pad(mount, liningMaterial(cushions), .143, .025, .115, .010, .076, 0)
  piping(mount, .144, .116, .077, .011, .00085, gold)
  const clasp = place(mount, new T.CylinderGeometry(.0053, .0058, .0025, 32), gold, 0, .046, .067)
  clasp.rotation.x = Math.PI / 2

  const hinge = new T.Group()
  mount.add(hinge)
  hinge.position.set(0, .065, -.067)
  hinge.rotation.x = -Math.PI / 2 - .34
  pad(hinge, velvet, .161, .031, .132, .012, 0, .066)
  pad(hinge, liningMaterial(satin), .144, .017, .115, .008, -.014, .066)
  const rim = new T.Group()
  hinge.add(rim)
  rim.position.z = .066
  piping(rim, .147, .118, -.014, .011, .0009, gold)
  piping(rim, .138, .109, -.0218, .011, .0006, liningMaterial(satin))

  // A pair of tiny interlocking loops embossed in the lid, with no wordmark.
  for (const sign of [-1, 1]) {
    const loop = place(hinge, new T.TorusGeometry(.008, .00065, 8, 48), gold,
      sign * .005, -.023 + sign * .0003, .073)
    loop.rotation.x = Math.PI / 2
  }

  const glints = []
  const star = lightMap(T, true)
  function sparkle(parent, x, y, z) {
    const glow = new T.Sprite(new T.SpriteMaterial({ map: star, transparent: true, depthWrite: false,
      blending: T.AdditiveBlending, color: 0xfff8ea }))
    glow.position.set(x, y, z)
    parent.add(glow)
    glints.push(glow)
  }

  function band(x, r, width, alloy) {
    const holder = new T.Group()
    mount.add(holder)
    holder.position.set(x, .099, .004)
    holder.rotation.y = -x * 6
    holder.rotation.x = .13
    const d = width / 2
    const profile = [[-.0028, -d*.75], [-.0025, -d*.94], [-.0018, -d], [-.0007, -d],
      [-.0002, -d*.84], [0, -d*.44], [0, d*.44], [-.0002, d*.84],
      [-.0007, d], [-.0018, d], [-.0025, d*.94], [-.0028, d*.75],
      [-.00295, d*.4], [-.00295, -d*.4], [-.0028, -d*.75]]
    const contour = profile.map(([offset, z]) => new T.Vector2(r + offset, z))
    const mesh = place(holder, new T.LatheGeometry(contour, high ? 128 : 80), alloy, 0, 0, 0)
    mesh.rotation.x = Math.PI / 2
    for (const side of [-1, 1]) {
      place(holder, new T.TorusGeometry(r - .00057, .00023, 6, 80), alloy, 0, 0, side * d)
    }
    contact(.065, .063, x, .0887, .004, .46)
    for (const sign of [-1, 1]) {
      contact(.015, .037, x + sign * (r - .004), .089, .003 + sign * x * .12, .8)
    }
    sparkle(holder, r * -.74, r * .67, d + .0004)
    return holder
  }

  band(-.032, .022, .0095, silver)
  const bride = band(.032, .0205, .0058, blush)
  const gem = new T.MeshStandardMaterial({ color: 0xe4f4ff, roughness: .044, metalness: .65,
    flatShading: true, envMapIntensity: 2.8, emissive: 0x5d524b })
  const cuts = [[.0001, -.003], [.0055, .0004], [.0056, .0009], [.003, .0032], [0, .0032]]
  const stone = new T.LatheGeometry(cuts.map(([x, y]) => new T.Vector2(x, y)), 12)
  place(bride, stone, gem, 0, .023, 0)
  sparkle(bride, -.002, .0265, .002)
  const prong = new T.CapsuleGeometry(.00058, .004, 4, 8)
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3
    place(bride, prong, blush, .005 * Math.sin(a), .022, .005 * Math.cos(a))
  }

  return (clock, camera) => {
    const amount = T.MathUtils.smoothstep(-camera.position.z, -.3, .74)
    glints.forEach((sprite, i) => {
      const cosine = Math.cos(clock * 1.52 - 1.62 * i + camera.position.x * 21)
      const glint = Math.exp((cosine - 1) * 38)
      sprite.visible = amount > .15
      sprite.scale.setScalar(.008 + .017 * glint)
      sprite.material.opacity = amount * (.33 + glint * .66)
      sprite.material.rotation = .31 + .15 * Math.sin(clock + 1.3 * i)
    })
  }
}
