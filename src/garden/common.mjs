/** Local metre-space geometry; the approach is +Z, the ceremony is on the -Z end of the path. */
export const TAU = Math.PI * 2;
export const pathX = z => .47 * Math.sin(z * .22) - .16;
export function random(seed) {
  return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
}
export function geometry(T, pos, index, uv, colors) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setIndex(index);if (uv?.length) g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  if (colors?.length) g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.computeVertexNormals();g.computeBoundingSphere();return g;
}
export function surface(kit, name, geometry, material, cast = true, receive = true) {
  const mesh = new kit.T.Mesh(geometry, material);
  mesh.name=name;mesh.castShadow=cast;mesh.receiveShadow=receive;kit.root.add(mesh);return mesh;
}
export function instances(kit,name,geometry,material,poses,cast=true,receive=true){
  if(!poses.length)return null;
  const T=kit.T,mesh=new T.InstancedMesh(geometry,material,poses.length),dummy=new T.Object3D();
  for(let i=0;i<poses.length;i++) {
    const p=poses[i];dummy.position.set(p[0],p[1],p[2]);dummy.rotation.set(p[3],p[4],p[5]);
    dummy.scale.set(p[6],p[7],p[8]);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
    if(p[9])mesh.setColorAt(i,p[9]);
  }
  mesh.name=name;mesh.castShadow=cast;mesh.receiveShadow=receive;mesh.computeBoundingSphere();kit.root.add(mesh);return mesh;
}
