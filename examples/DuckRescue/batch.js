import * as T from "./three.module.js";

// Bake vertex colors and local transforms once. A whole flock can then be
// rendered in one draw, instead of one draw per beak, eye and wing.
export function bake(root) {
  root.updateMatrixWorld(true);
  const xyz=[], rgb=[], norms=[], index=[];
  const normalMatrix=new T.Matrix3(), v=new T.Vector3();
  root.traverse(part => {
    if (!part.isMesh) return;
    const geometry=part.geometry;
    if (!geometry.attributes.normal) geometry.computeVertexNormals();
    const {position,normal}=geometry.attributes;
    const offset=xyz.length/3;
    const color=part.material.color;
    normalMatrix.getNormalMatrix(part.matrixWorld);
    for (let i=0;i<position.count;i++) {
      v.fromBufferAttribute(position,i).applyMatrix4(part.matrixWorld);
      xyz.push(v.x,v.y,v.z);
      v.fromBufferAttribute(normal,i).applyNormalMatrix(normalMatrix);
      norms.push(v.x,v.y,v.z);
      rgb.push(color.r,color.g,color.b);
    }
    const ids=geometry.index?.array;
    for (let i=0;i<(ids?.length || position.count);i++) index.push(offset+(ids ? ids[i] : i));
  });
  const result=new T.BufferGeometry();
  for (const [name,values] of [["position",xyz],["normal",norms],["color",rgb]]) {
    result.setAttribute(name,new T.Float32BufferAttribute(values,3));
  }
  result.setIndex(index);
  return result;
}

export class Batch {
  constructor(scene,geometry,material,max) {
    const mesh=this.mesh=new T.InstancedMesh(geometry,material,max);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled=false;
    this.temp=new T.Object3D();
    mesh.count=0;
    scene.add(mesh);
  }
  add(x,y,z,yaw,width,height=width,length=width,roll=0,pitch=0) {
    const m=this.mesh,o=this.temp;
    if (m.count>=m.instanceMatrix.count) return;
    o.position.set(x,y,z);
    o.scale.set(width,height,length);
    o.rotation.set(pitch,yaw,roll,"YXZ");
    o.updateMatrix();
    m.setMatrixAt(m.count++,o.matrix);
  }
  reset() { this.mesh.count=0; }
  ready() {
    this.mesh.visible=this.mesh.count>0;
    if (this.mesh.visible) this.mesh.instanceMatrix.needsUpdate=true;
  }
}

export function shadowMaterial() {
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 v;
      void main() {
        v=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 v;
      void main(){
        gl_FragColor=vec4(.005,.18,.37,.47*(1.-smoothstep(.23,1.,dot(v,v))));
      }`
  });
}
