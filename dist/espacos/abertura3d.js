// Abertura 3D do "Explore o parque": a Terra no espaço, aproximação até Mato Grosso, mergulho pelas nuvens
// e chegada na foto aérea com os pontos. Cerca de 4,5 segundos. Clique pula para o fim.
import * as THREE from './terra/three.module.min.js';
const MT = [[-58.311, -17.964], [-58.23, -17.894], [-58.047, -17.62], [-57.919, -17.27], [-57.769, -17.09], [-57.806, -16.884], [-57.691, -16.566], [-57.59, -16.531], [-57.396, -16.373], [-57.193, -16.282], [-57.127, -16.107], [-56.914, -16.067], [-56.841, -15.945], [-56.748, -15.968], [-56.523, -15.881], [-55.119, -15.802], [-51.238, -15.553], [-50.153, -15.472], [-50.227, -15.297], [-50.306, -15.216], [-50.362, -14.983], [-50.462, -14.768], [-50.545, -14.673], [-50.59, -14.392], [-50.569, -14.298], [-50.713, -13.832], [-50.622, -13.723], [-50.683, -13.619], [-50.63, -13.453], [-50.665, -13.331], [-50.66, -13.14], [-50.604, -12.898], [-50.666, -12.701], [-50.598, -12.52], [-50.489, -12.483], [-50.505, -12.375], [-50.598, -12.25], [-50.585, -12.099], [-50.683, -11.909], [-50.78, -11.791], [-50.821, -11.658], [-50.888, -11.623], [-50.892, -11.234], [-50.958, -11.217], [-51.037, -10.94], [-51.013, -10.821], [-51.151, -10.455], [-51.225, -10.366], [-51.367, -10.388], [-51.561, -10.285], [-51.704, -10.142], [-51.727, -9.973], [-51.933, -9.553], [-52.294, -9.446], [-52.371, -9.324], [-52.578, -9.195], [-52.575, -9.137], [-52.706, -9.073], [-52.655, -8.939], [-52.674, -8.835], [-52.845, -8.623], [-53.052, -8.501], [-53.078, -8.309], [-53.23, -8.086], [-53.271, -7.805], [-53.094, -7.35], [-53.336, -7.372], [-53.737, -7.362], [-53.99, -7.47], [-53.864, -7.683], [-53.759, -7.73], [-53.694, -8.116], [-53.828, -8.065], [-53.954, -7.914], [-54.139, -7.744], [-54.377, -7.697], [-54.406, -7.791], [-54.508, -7.856], [-54.671, -7.852], [-54.866, -7.718], [-55.137, -7.681], [-55.477, -7.861], [-55.55, -7.969], [-55.724, -8.008], [-56.029, -8.168], [-56.17, -8.135], [-56.246, -8.066], [-56.658, -8.024], [-56.747, -7.858], [-56.855, -7.763], [-56.865, -7.68], [-57.009, -7.55], [-57.283, -7.465], [-57.461, -7.507], [-57.581, -7.585], [-57.647, -7.765], [-57.861, -7.817], [-58.08, -7.977], [-58.225, -8.033], [-58.32, -8.413], [-58.34, -8.614], [-58.226, -8.792], [-58.218, -9.015], [-58.337, -8.967], [-59.959, -8.962], [-60.007, -9.012], [-60.099, -9.728], [-60.456, -10.116], [-60.154, -10.132], [-60.192, -10.598], [-60.382, -10.939], [-60.393, -11.114], [-60.319, -11.234], [-60.414, -11.418], [-60.67, -11.542], [-60.343, -11.8], [-60.248, -12.157], [-60.177, -12.256], [-60.068, -12.305], [-59.996, -12.507], [-59.911, -12.624], [-59.835, -12.859], [-59.908, -12.997], [-59.911, -13.112], [-60.016, -13.322], [-60.093, -13.33], [-60.149, -13.634], [-59.97, -13.857], [-60.072, -14.092], [-60.354, -14.142], [-60.457, -14.118], [-60.523, -14.213], [-61.564, -14.164], [-61.617, -14.206], [-61.598, -14.725], [-61.7, -14.893], [-61.719, -15.093], [-61.682, -15.295], [-61.735, -15.425], [-61.656, -15.521], [-61.806, -15.831], [-61.731, -15.93], [-61.761, -16.022], [-61.703, -16.242], [-61.839, -16.38], [-58.685, -16.542], [-58.563, -16.753], [-58.585, -16.882], [-58.491, -17.043], [-58.465, -17.183], [-58.547, -17.477], [-58.38, -17.71], [-58.384, -17.883], [-58.311, -17.964]];
const PARK = [-56.0767, -15.4578];
const CSS = `.c3d{position:absolute;top:0;bottom:0;width:100%;z-index:8;overflow:hidden;background:#02060d;cursor:pointer;transition:opacity .35s}
.c3d canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.c3d .fl{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none}
.c3d .vg{position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at center,rgba(0,0,0,0) 55%,rgba(0,0,0,.55) 100%)}
.c3d .bb::before,.c3d .bb::after{content:"";position:absolute;left:0;right:0;height:9%;background:#000;transition:transform .8s cubic-bezier(.6,0,.2,1)}
.c3d .bb{position:absolute;inset:0;pointer-events:none}.c3d .bb::before{top:0}.c3d .bb::after{bottom:0}
.c3d.ab .bb::before{transform:translateY(-100%)}.c3d.ab .bb::after{transform:translateY(100%)}
.c3d .ln{position:absolute;left:0;right:0;bottom:15%;text-align:center;color:#fff;pointer-events:none}
.c3d .ln small{display:block;font:500 clamp(12px,1.2vw,17px) var(--d);letter-spacing:.55em;text-transform:uppercase;color:rgba(255,255,255,.8);opacity:0;transition:opacity .5s,letter-spacing 1.4s}
.c3d .ln b{display:block;margin-top:10px;font:800 clamp(30px,5vw,78px)/.92 var(--d);text-transform:uppercase;letter-spacing:.04em;opacity:0;filter:blur(8px);transition:opacity .5s,filter .5s,letter-spacing 1.4s}
.c3d .ln.on small{opacity:1;letter-spacing:.42em}.c3d .ln.on b{opacity:1;filter:blur(0);letter-spacing:.01em}
.c3d .ln.out small,.c3d .ln.out b{opacity:0;transition:opacity .3s}
.c3d.fim{opacity:0;pointer-events:none}`;
export function abertura(xh, aoChegar){
  const w = document.createElement('div'); w.className = 'c3d'; w.setAttribute('aria-hidden','true');
  w.innerHTML = `<style>${CSS}</style><canvas></canvas><div class="fl"></div><div class="vg"></div>
    <div class="ln" data-l="1"><small>No centro da América do Sul</small><b>Mato Grosso</b></div>
    <div class="ln" data-l="2"><small>Onde Mato Grosso se apresenta para o mundo</small><b>Parque Novo Mato Grosso</b></div><div class="bb"></div>`;
  const segue = () => { w.style.left = xh.scrollLeft + 'px'; }; segue(); xh.addEventListener('scroll', segue);
  xh.appendChild(w);
  const cv = w.querySelector('canvas'), fl = w.querySelector('.fl'), l1 = w.querySelector('[data-l="1"]'), l2 = w.querySelector('[data-l="2"]');
  let ren;
  try { ren = new THREE.WebGLRenderer({canvas:cv, antialias:true}); } catch(e){ w.remove(); aoChegar(true); return () => {}; }
  ren.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 2, .001, 100);
  const ll = (lon, lat, r=1) => { const phi=(90-lat)*Math.PI/180, th=(lon+180)*Math.PI/180; return new THREE.Vector3(-r*Math.sin(phi)*Math.cos(th), r*Math.cos(phi), r*Math.sin(phi)*Math.sin(th)); };
  const base = new URL('./terra/', import.meta.url).href;
  const mgr = new THREE.LoadingManager(), tl = new THREE.TextureLoader(mgr);
  const tex = (n, cor) => { const t = tl.load(base + n); if(cor) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const sun = ll(-82, 18).normalize();
  const earth = new THREE.Mesh(new THREE.SphereGeometry(1, 160, 160), new THREE.ShaderMaterial({
    uniforms:{day:{value:tex('earth.jpg',1)}, night:{value:tex('lights.jpg')}, spec:{value:tex('spec.jpg')}, sun:{value:sun}},
    vertexShader:`varying vec2 vUv;varying vec3 vN;varying vec3 vW;void main(){vUv=uv;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`uniform sampler2D day,night,spec;uniform vec3 sun;varying vec2 vUv;varying vec3 vN;varying vec3 vW;
    void main(){vec3 n=normalize(vN);float d=dot(n,sun);float l=smoothstep(-.18,.32,d);
    vec3 dc=texture2D(day,vUv).rgb;dc=pow(dc,vec3(.92))*1.12;dc=mix(vec3(dot(dc,vec3(.33))),dc,1.25);
    vec3 nc=texture2D(night,vUv).r*vec3(1.,.78,.45)*1.6;
    vec3 v=normalize(cameraPosition-vW);vec3 h=normalize(sun+v);float s=pow(max(dot(n,h),0.),120.)*texture2D(spec,vUv).r*.45;
    vec3 c=mix(nc,dc*(.32+.95*max(d,0.)),l)+s*vec3(1.,.95,.85)*l;
    float f=pow(1.-max(dot(n,v),0.),3.);c+=vec3(.25,.55,1.)*f*.55*l;gl_FragColor=vec4(c,1.);}`}));
  scene.add(earth);
  const cloudM = new THREE.MeshLambertMaterial({color:0xffffff, alphaMap:tex('clouds.jpg'), transparent:true, depthWrite:false});
  const clouds = new THREE.Mesh(new THREE.SphereGeometry(1.012, 128, 128), cloudM); scene.add(clouds);
  scene.add(new THREE.AmbientLight(0x334466, .25)); const dl = new THREE.DirectionalLight(0xffffff, 2.2); dl.position.copy(sun).multiplyScalar(10); scene.add(dl);
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(1.09, 96, 96), new THREE.ShaderMaterial({side:THREE.BackSide, transparent:true, blending:THREE.AdditiveBlending, depthWrite:false, uniforms:{sun:{value:sun}},
    vertexShader:`varying vec3 vN;varying vec3 vW;void main(){vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`uniform vec3 sun;varying vec3 vN;varying vec3 vW;void main(){vec3 v=normalize(cameraPosition-vW);float i=pow(max(0.,.72-dot(-vN,v)),3.2)*3.;float l=smoothstep(-.4,.5,dot(normalize(vW),sun));gl_FragColor=vec4(vec3(.35,.65,1.)*i*(.25+.9*l),1.);}`})));
  const sg = new THREE.BufferGeometry(), sp = []; for(let i=0;i<3000;i++){ const v = new THREE.Vector3().randomDirection().multiplyScalar(40+Math.random()*10); sp.push(v.x,v.y,v.z); }
  sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); scene.add(new THREE.Points(sg, new THREE.PointsMaterial({color:0xffffff, size:.06, transparent:true, opacity:.8, depthWrite:false})));
  const mtPts = MT.map(p => ll(p[0], p[1], 1.0025)), mtG = new THREE.BufferGeometry().setFromPoints(mtPts);
  const mtL = new THREE.Line(mtG, new THREE.LineBasicMaterial({color:0x7CE068, transparent:true, opacity:0})); scene.add(mtL);
  const pP = ll(PARK[0], PARK[1], 1.003);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(.0045, 16, 16), new THREE.MeshBasicMaterial({color:0xffffff, transparent:true, opacity:0})); dot.position.copy(pP); scene.add(dot);
  const ringM = new THREE.MeshBasicMaterial({color:0x9FE08F, transparent:true, opacity:0, side:THREE.DoubleSide, depthWrite:false});
  const ring = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 64), ringM); ring.position.copy(pP); ring.lookAt(pP.clone().multiplyScalar(2)); scene.add(ring);
  const cl = x => Math.max(0, Math.min(1, x)), seg = (t,a,b) => cl((t-a)/(b-a)), ease = t => t<.5 ? 4*t*t*t : 1-Math.pow(-2*t+2,3)/2, eo = t => 1-Math.pow(1-t,3), ei = t => t*t*t, lerp = (a,b,t) => a+(b-a)*t;
  const startDir = ll(-8, 12).normalize(), endDir = pP.clone().normalize();
  const q0 = new THREE.Quaternion(), qa = new THREE.Quaternion().setFromUnitVectors(startDir, endDir), up = new THREE.Vector3(0,1,0);
  const size = () => { const W = xh.clientWidth, H = xh.clientHeight; ren.setSize(W, H, false); cam.aspect = W/H; cam.updateProjectionMatrix(); };
  size(); addEventListener('resize', size);
  function frame(t){
    const o = ease(seg(t,0,2200)), dir = startDir.clone().applyQuaternion(new THREE.Quaternion().slerpQuaternions(q0, qa, o));
    const p = ease(seg(t,1500,3100)), dv = ei(seg(t,3100,3900));
    let dist = lerp(4.2, 2.1, ease(seg(t,0,2200))); dist = lerp(dist, 1.5, p); dist = lerp(dist, 1.0045, dv);
    const side = new THREE.Vector3().crossVectors(dir, up).normalize(), tilt = lerp(0, .22, p)*(1-dv*.6);
    cam.position.copy(dir.clone().multiplyScalar(dist).add(side.multiplyScalar(tilt*(dist-1))));
    cam.up.set(0,1,0); cam.lookAt(new THREE.Vector3().lerpVectors(new THREE.Vector3(), pP, cl(p*1.2+dv)));
    cam.fov = lerp(32, 40, dv); cam.updateProjectionMatrix();
    const m = seg(t,1700,2900); mtG.setDrawRange(0, Math.floor(mtPts.length*eo(m))); mtL.material.opacity = m>0 ? .95*(1-seg(t,3300,3700)) : 0;
    const d2 = seg(t,2300,2700), ph = (t%1600)/1600; dot.material.opacity = d2; ring.scale.setScalar(.004+ph*.03*Math.max(.15,dist-1)); ringM.opacity = d2*(1-ph)*.9; dot.scale.setScalar(Math.max(.25,dist-1));
    ren.render(scene, cam);
    cv.style.filter = dv>0 ? `blur(${(dv*dv*6).toFixed(2)}px) saturate(${1+dv*.3})` : '';
    fl.style.opacity = Math.sin(Math.PI*seg(t,3650,4250))*.95;
  }
  let t0 = 0, raf = 0, ev = {}, acabou = false;
  const once = (k,t,at,fn) => { if(!ev[k] && t>=at){ ev[k]=1; fn(); } };
  const fim = () => { if(acabou) return; acabou = true; cancelAnimationFrame(raf); w.classList.add('fim'); aoChegar(); xh.removeEventListener('scroll', segue);
    removeEventListener('resize', size); setTimeout(() => { w.remove(); ren.dispose(); }, 500); };
  function loop(now){
    const t = now - t0; frame(t);
    once('ab',t,100,() => w.classList.add('ab'));
    once('l1',t,500,() => l1.classList.add('on')); once('l1o',t,1900,() => l1.classList.add('out'));
    once('l2',t,2200,() => l2.classList.add('on')); once('l2o',t,3500,() => l2.classList.add('out'));
    if(t >= 3950){ fim(); return; }
    raf = requestAnimationFrame(loop);
  }
  w.addEventListener('click', e => { e.stopPropagation(); fim(); });
  let comecou = false; const vai = () => { if(comecou || acabou) return; comecou = true; t0 = performance.now(); raf = requestAnimationFrame(loop); };
  mgr.onLoad = vai; mgr.onError = () => fim(); setTimeout(() => { if(!comecou) fim(); }, 6000);
  return fim;
}
