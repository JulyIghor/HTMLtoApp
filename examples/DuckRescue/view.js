import * as T from "./three.module.js";
import {bake, Batch, shadowMaterial} from "./batch.js";
import {duck, boat} from "./toys.js";
import {island, harbor, coastline} from "./islands.js";
import {sea, meadow} from "./sea.js";

const pi=Math.PI;
const titleMap={seed:123,islands:[
  {x:-5.4,z:-3.8,r:2.3,kind:"palm"},
  {x:6.1,z:-5.2,r:2.6,kind:"light"},
  {x:10,z:-3.8,r:1.8,kind:"palm"},
  {x:-11.8,z:-9,r:2.5,kind:"fort"},
  {x:1.5,z:-16,r:2.55,kind:"rock"},
  {x:13,z:-17,r:3,kind:"rock"}
]};
const portraitMap={seed:12,islands:[
  {x:-3.9,z:-4.2,r:1.85,kind:"palm"},
  {x:4.55,z:-6,r:2.02,kind:"light"},
  {x:-6,z:-13,r:2.4,kind:"rock"}
]};

export class Ocean {
  constructor(canvas) {
    const renderer=this.renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:true,powerPreference:"high-performance"});
    const scene=this.scene=new T.Scene();
    scene.background=new T.Color(0x86e2ff);
    scene.fog=new T.Fog(0x9de6fd,19,44);
    this.camera=new T.PerspectiveCamera(47,1,.1,320);
    this.water=sea();
    const sun=new T.DirectionalLight(0xfff5e2,2.05);
    sun.position.set(-5,9,4);
    const rim=new T.DirectionalLight(0xfff4c8,1.25);
    rim.position.set(3,4,-5);
    scene.add(sun,rim,new T.HemisphereLight(0xfffaff,0x95dcff,1.8),this.water);
    this.paint=new T.MeshPhongMaterial({vertexColors:true,shininess:34,specular:0x27231f});
    this.batches=new Map();
    this.shapes=new Map();
    this.resize();
    this.aim=new T.Vector3();
    this.effects=[];
    renderer.setClearAlpha(1);
  }
  resize() {
    const c=this.renderer.domElement,w=c.clientWidth||1,h=c.clientHeight||1;
    this.aspect=w/h;
    this.camera.aspect=this.aspect;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,2,Math.sqrt(2200000/(w*h))));
    this.renderer.setSize(w,h,false);
    this.camera.updateProjectionMatrix();
  }

  batch(key,factory,count=1) {
    if (!this.batches.has(key)) {
      const [geo,mat]=factory();
      this.batches.set(key,new Batch(this.scene,geo,mat||this.paint,count));
    }
    return this.batches.get(key);
  }
  paintIsland(map) {
    if (map===this.map) return;
    this.map=map;
    if (this.land) {
      this.scene.remove(this.land);
      this.land.geometry.dispose();
    }
    if (this.bank) {
      this.scene.remove(this.bank);
      this.bank.geometry.dispose();
      this.bank=null;
    }
    const group=new T.Group();
    for (const [i,item] of map.islands.entries()) {
      const part=island(item.kind, map.seed+i);
      part.scale.setScalar(item.r);
      part.rotation.y=item.angle||0;
      part.position.set(item.x,0,item.z);
      group.add(part);
    }
    if (map.home) {
      const home=harbor();
      home.position.set(map.home.x,0,map.home.z);
      group.add(home);
      if (map.shore) {
        this.grass ??= meadow();
        this.bank=new T.Mesh(coastline(group,map.shore),this.grass);
        this.scene.add(this.bank);
      } else {
        // A buoy line marks the playable boundary.
        const bulb=new T.SphereGeometry(.16,8,6);
        const white=new T.MeshBasicMaterial({color:0xfff9e5});
        const red=new T.MeshBasicMaterial({color:0xff5342});
        for(let i=0;i<84;i++) {
          const b=new T.Mesh(bulb,i%2?white:red);
          const s=i*2;
          b.position.set(s<48?s-24:s<84?24:s<132?108-s:-24,.07,
            s<48?-18:s<84?s-66:s<132?18:150-s);
          group.add(b);
        }
      }
    }
    this.land=new T.Mesh(bake(group),this.paint);
    this.scene.add(this.land);
    this.water.material.uniforms.boundary.value=Number(!!map.home && !map.shore);
  }
  shadow(x,z,r,l=r,yaw=0) {
    const batch=this.batch("shadows",()=>[new T.PlaneGeometry(2,2).rotateX(-pi/2),shadowMaterial()],150);
    batch.add(x+.05,-.022,z-.04,yaw,r,1,l);
  }
  ring(x,z,r,opacity=.48,sz=1,yaw=0) {
    const key=opacity>.54?"foam":"water";
    this.batch(key,()=>[
      new T.RingGeometry(.963,1,40).rotateX(-pi/2),
      new T.MeshBasicMaterial({color:0xf1ffff,transparent:true,opacity:key==="foam"?.76:.29,depthWrite:false})
    ],280).add(x,.012,z,yaw,r,1,r*sz);
  }
  bird(x,z,a,size,style,t,gold=false) {
    const batch=this.batch("d"+style+gold,()=>[bake(duck(style,gold))],104);
    batch.add(x,.048+Math.sin(t*2.45)*.041*size,z,-a,size,size,size,.06*Math.sin(t*1.8),.05*Math.cos(t*2.1));
    this.shadow(x,z,.67*size,.8*size,-a);
    this.ring(x,z,(.5+.035*Math.sin(2*t))*size,.38,1.2,-a);
    if (gold) {
      const star=this.batch("star",()=>[new T.OctahedronGeometry(.14),new T.MeshBasicMaterial({color:0xffed65})],10);
      star.add(x,size*1.45+.13*Math.sin(2*t),z,t*2,1,1.6,1);
    }
  }
  ship(x,z,a,size,skin,t,player=0,speed=0) {
    const batch=this.batch("b"+skin+player,()=>[bake(boat(skin,player))]);
    batch.add(x,.045+Math.sin(t*2.7)*.034,z,-a,size,size,size,.025*Math.sin(t*1.6),.027*Math.cos(t*2.1));
    this.shadow(x,z,.97*size,1.44*size,-a);
    this.ring(x,z,.8*size,.4,1.51,-a);
    if (speed>.4) for(let i=0;i<9;i++) {
      const u=((t*1.8+i/9)%1),d=size*(.85+u*1.45);
      const o=(.24+u*.48)*size;
      for(const side of [-o,o]) this.foam(x-d*Math.sin(a)+side*Math.cos(a),z+d*Math.cos(a)+side*Math.sin(a),size*.15*(1.12-u));
    }
  }
  foam(x,z,size) {
    this.batch("bubble",()=>[new T.SphereGeometry(1,6,4),new T.MeshBasicMaterial({color:0xecfffd})],96)
      .add(x,.055,z,0,size,.6*size,size);
  }

  begin(t,map) {
    this.paintIsland(map);
    this.water.material.uniforms.clock.value=t;
    for (const b of this.batches.values()) b.reset();
    for (const i of map.islands) {
      this.shadow(i.x,i.z,i.r*1.39);
      this.ring(i.x,i.z,i.r*1.055,.8);
      this.ring(i.x,i.z,i.r*(1.136+.024*Math.sin(t*2+i.x)));
    }
  }
  flush() {
    for(const batch of this.batches.values()) batch.ready();
    this.renderer.render(this.scene,this.camera);
  }
  cover(t,skin="tug",style="sailor",showBoat=false) {
    const wide=this.aspect>1.16;
    this.scene.fog.near=19;
    this.scene.fog.far=44;
    this.begin(t,wide?titleMap:portraitMap);
    const cam=this.camera;
    const dist=wide ? Math.max(8.8,12.25/this.aspect) : Math.max(10.2,6.12/this.aspect);
    const aimX=wide ? -Math.min(6,dist*this.aspect*.184):0;
    cam.position.set(aimX,dist*.48+.05*Math.sin(t),dist*.88);
    cam.lookAt(aimX,wide?.75:this.aspect>.5?1.08:1.31,0);
    if (showBoat) {
      this.ship(0,0,2.45,2,skin,t);
      this.bird(-1.6,.88,2.49,1.12,style,t);
    } else {
      this.bird(-.52,0,pi-.58,2.3,style,t);
      this.ship(1.15,1.26,2.03,1.03,skin,t,0,3);
      this.bird(-1.47,1.52,pi-.76,.71,"plain",t+1);
      this.bird(1.94,-.87,pi+.72,.76,"plain",t+2);
    }
    this.flush();
  }
  draw(g,id,t,style="plain",far=false) {
    this.begin(t,g.map);
    const p=g.players[id]||g.players[0];
    const wide=this.aspect>1.25;
    const chart=far && g.map.shore;
    const distance=chart ? Math.max(19,24/this.aspect)/Math.tan(this.camera.fov*pi/360)
      : (far?29:16.4)*(wide?1:Math.min(1.46,1/this.aspect));
    this.scene.fog.near=distance*1.1;
    this.scene.fog.far=distance*2.4;
    if (chart) {
      this.camera.position.set(0,distance,distance*.218);
      this.camera.lookAt(0,0,0);
    } else {
      const x=p.x,z=p.z-.8;
      this.camera.position.set(x,distance*.87,z+distance*.49);
      this.camera.lookAt(x,0,z);
    }
    const h=g.map.home;
    this.bird(h.x,h.z,pi+.38*Math.sin(t*.76),1.48,"sailor",t);
    for (const d of g.ducks) this.bird(d.x,d.z,d.a,.72,style,t+d.id,d.gold);
    for (const [i,v] of g.players.entries()) {
      for(const d of v.trail) this.bird(d.x,d.z,d.a,.7,style,t+d.id,d.gold);
      this.ship(v.x,v.z,v.a,1,v.skin,t,i,v.speed);
      if(v.horn>0) this.ring(v.x,v.z,Math.max(.8,6.5-v.horn*4.56),.8);
    }
    this.flush();
  }
  projection(x,z) {
    const p=this.aim.set(x,.25,z).project(this.camera);
    return [(p.x+1)/2,(1-p.y)/2];
  }
}
