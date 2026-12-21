import * as T from "./three.module.js";

// Entire sea in a single draw. Wavelets are anchored to world space so a
// following camera doesn't drag the highlights along with the boat.
export function sea() {
  const material = new T.ShaderMaterial({
    uniforms: {clock: {value: 0}, boundary: {value: 0}},
    vertexShader: `
      varying vec3 p;
      void main() {
        p=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec3 p;
      uniform float clock, boundary;
      void main(){
        float t=clock*.77;
        vec2 uv=p.xz;
        float d=length(p-cameraPosition)*min(1.,14.5/cameraPosition.y);
        float a=sin(uv.x*1.6+t)+sin(uv.y*2.8-t)+sin(uv.x*.67+uv.y*1.6+t);
        float b=cos(uv.x*1.8-uv.y*2.8+t)+cos(uv.y*4.8+t+a*.7);
        float f=sin(uv.x*.38-uv.y*.62+t*.23)+cos(uv.x*.43+uv.y*.32+t*.4);
        vec3 c=mix(vec3(.015,.41,.75),vec3(.04,.84,.85),clamp(.5+f*.12+(d-8.)*.024,.0,1.));
        c+=vec3(.03,.05,.038)*smoothstep(.58,.78,a+b*.34);
        c+=vec3(.12,.08,.046)*smoothstep(1.75,1.85,b+sin(uv.x+uv.y+t)*.35);
        float sparkle=sin(uv.x*3.+uv.y*5.+t*2.)+sin(uv.x*.88-uv.y*8.+t)+cos(uv.x*1.76+uv.y*3.-t*.77);
        c+=vec3(.76,.55,.4)*smoothstep(2.86,2.99,sparkle)*(1.-smoothstep(13.,28.,d));
        float edge=max(abs(uv.x)-24.,abs(uv.y)-18.);
        c=mix(c,c*vec3(.5,.7,.86),boundary*smoothstep(-.1,.2,edge));
        c=mix(c,vec3(.7,.99,1),boundary*(1.-smoothstep(.03,.09,abs(edge+.05*a))));
        c=mix(c,vec3(.58,.92,.98),smoothstep(23.,56.,d));
        gl_FragColor=vec4(c,1.);
      }`
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(420,420), material);
  mesh.rotation.x=-Math.PI/2;
  mesh.position.y=-.04;
  return mesh;
}

// One repeating swatch for the grass beyond the sand. Keep it quieter
// than the water so the chart still reads at the phone's smallest zoom.
export function meadow() {
  const tile=document.createElement("canvas");
  tile.width=tile.height=384;
  const c=tile.getContext("2d");
  c.fillStyle="#6bc457";
  c.fillRect(0,0,384,384);
  c.lineWidth=68;
  c.strokeStyle="#77cd58";
  for(let i=-384;i<=384;i+=192) {
    c.beginPath();c.moveTo(i-68,-68);c.lineTo(i+452,452);c.stroke();
  }
  function leaf(x,y,w,h,a,color) {
    c.beginPath();c.ellipse(x,y,w,h,a,0,Math.PI*2);c.fillStyle=color;c.fill();
  }
  for(let i=1;i<=28;i++) {
    const x=17+i*151%350,y=16+i*113%350;
    const tint=i%3?"#58b460":"#92db61";
    leaf(x-3,y,2.7,6.8,-.5,tint);
    leaf(x+4,y-2,2.4,7.5,.51,tint);
    if(i%5===0) leaf(x+9,y-6,3.7,3.7,0,"#ffe997");
  }
  const texture=new T.CanvasTexture(tile);
  texture.colorSpace=T.SRGBColorSpace;
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.repeat.setScalar(1/15);
  return new T.MeshBasicMaterial({map:texture});
}
