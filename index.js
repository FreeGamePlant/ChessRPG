import * as THREE from "three";
import { act1Map } from "./data/regions/the-glommy-fog/acts/act-1.js";

const panels = {
  main: document.querySelector("#main-menu"),
  start: document.querySelector("#start-panel"),
  settings: document.querySelector("#settings-panel"),
};
const status = document.querySelector("#screen-status");
let worldInitialized = false;
let worldCleanup = null;

function showPanel(name) {
  for (const [panelName, panel] of Object.entries(panels)) panel.hidden = panelName !== name;
  const activePanel = panels[name];
  activePanel?.querySelector("button")?.focus();
  if (name === "start") {
    status.textContent = "Mapa de exploração: Região The Glommy Fog, Ato 1.";
    if (!worldInitialized) {
      worldCleanup = createWorldMap();
      worldInitialized = true;
    } else {
      worldCleanup?.resize();
    }
  } else if (name === "settings") {
    status.textContent = "As configurações serão adicionadas posteriormente.";
  } else {
    status.textContent = "Menu principal.";
  }
}

function createWorldMap() {
  const host = document.querySelector("#world-scene");
  const viewport = document.querySelector("#world-viewport");
  const loading = document.querySelector("#world-loading");
  const dialog = document.querySelector("#phase-dialog");
  const title = document.querySelector("#phase-title");
  const description = document.querySelector("#phase-description");
  const selection = document.querySelector("#world-selection");
  const enter = document.querySelector("#phase-enter");
  const close = document.querySelector("#phase-close");
  if (!host || !viewport) return null;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#000000");
  scene.fog = new THREE.Fog("#000000", 48, 105);
  const camera = new THREE.PerspectiveCamera(43, 1, .1, 120);
  camera.position.set(0, 18, 20);
  camera.lookAt(0, 0, 0);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  host.appendChild(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xffd7a1, 0x29212a, 1.05));
  const sun = new THREE.DirectionalLight("#ffb66d", 2.35 * act1Map.lighting.strengthPercent / 65);
  const angle = act1Map.lighting.angleDegrees * Math.PI / 180;
  sun.position.set(Math.cos(angle) * 18, 20, Math.sin(angle) * 18);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -20; sun.shadow.camera.right = 20;
  sun.shadow.camera.top = 20; sun.shadow.camera.bottom = -20;
  scene.add(sun, new THREE.AmbientLight("#e99a62", .28));
  const coolFill = new THREE.DirectionalLight("#8da9c9", .38);
  coolFill.position.set(-12, 9, -10);
  scene.add(coolFill);

  const ground = new THREE.Group();
  const scenery = new THREE.Group();
  const phaseMeshes = [];
  scene.add(ground, scenery);
  const material = (color, roughness = .88, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  const tileMaterial = (color) => material(color, 1);
  const centerX = (x) => x - act1Map.width / 2 + .5;
  const centerZ = (y) => y - act1Map.height / 2 + .5;
  const isDark = (x,y) => (x+y)%2===1;
  const addMesh = (parent, geometry, mat, x,y,z) => {
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.position.set(x,y,z); mesh.castShadow = true; mesh.receiveShadow = true;
    parent.add(mesh); return mesh;
  };

  for (let y=0; y<act1Map.height; y++) for (let x=0; x<act1Map.width; x++) {
    addMesh(ground, new THREE.BoxGeometry(.99,.22,.99), tileMaterial(isDark(x,y)?act1Map.floor.primary:act1Map.floor.secondary), centerX(x),-.13,centerZ(y));
  }
  addMesh(ground, new THREE.BoxGeometry(act1Map.width,.22,act1Map.height), material("#252b35"),0,-.36,0);

  // Endless dark lake surrounding the map.
  const waterMaterial = new THREE.MeshPhysicalMaterial({
    color: "#102c3a", roughness: .24, metalness: .38,
    clearcoat: .72, clearcoatRoughness: .2
  });
  const endlessLake = new THREE.Mesh(new THREE.PlaneGeometry(240,240), waterMaterial);
  endlessLake.rotation.x = -Math.PI / 2;
  endlessLake.position.y = -.505;
  endlessLake.receiveShadow = true;
  scene.add(endlessLake);

  // Soft fog banks form an irregular border around the board.
  const fogMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { fogColor: { value: new THREE.Color("#a9b8c2") }, fogOpacity: { value: .2 } },
    vertexShader: `varying vec2 vUv;
      void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `varying vec2 vUv; uniform vec3 fogColor; uniform float fogOpacity;
      void main(){
        vec2 p=(vUv-0.5)*2.0;
        float d=length(vec2(p.x,p.y*1.35));
        float alpha=(1.0-smoothstep(.12,1.0,d))*fogOpacity;
        gl_FragColor=vec4(fogColor,alpha);
      }`
  });
  const fogBanks = new THREE.Group();
  const fogSpots = [
    [-7.5,-8.1,10,4.8],[-1.5,-8.8,9,4.2],[5.8,-8.2,10,4.5],
    [-8.2,7.8,10,4.5],[0,8.4,12,4.8],[8.2,7.8,10,4.5],
    [-10.2,-1.5,5.5,9],[-10.4,4.2,5.5,8],[10.2,-4.5,5.5,8],[10.4,3.5,5.5,8]
  ];
  for (const [x,z,w,d] of fogSpots) {
    const bank = new THREE.Mesh(new THREE.PlaneGeometry(w,d),fogMaterial);
    bank.rotation.x = -Math.PI/2;
    bank.position.set(x,-.475,z);
    bank.renderOrder = 2;
    fogBanks.add(bank);
  }
  scene.add(fogBanks);

  function buildObject(o) {
    const group = new THREE.Group();
    group.position.set(centerX(o.x),0,centerZ(o.y));
    group.userData.mapObject = o;
    const wood=material("#806044"), stone=material("#737d88"), gold=material("#d3a849");
    const add=(geo,mat,x=0,y=0,z=0)=>addMesh(group,geo,mat,x,y,z);
    switch(o.kind) {
      case "road":
        add(new THREE.BoxGeometry(.98,.035,.98),material(isDark(o.x,o.y)?"#70452b":"#b98250"),0,.015,0); break;
      case "lake":
        add(new THREE.BoxGeometry(.98,.035,.98),material(isDark(o.x,o.y)?"#12466f":"#328fc0",.28,{metalness:.08}),0,.015,0); break;
      case "mountain":
        add(new THREE.ConeGeometry(.48,1.35,5),stone,0,.65,0);
        add(new THREE.ConeGeometry(.19,.35,5),material("#d8dde0"),0,1.18,0); break;
      case "lamp":
        add(new THREE.CylinderGeometry(.035,.055,.78,8),wood,0,.39,0);
        add(new THREE.BoxGeometry(.32,.09,.25),wood,0,.79,0);
        add(new THREE.SphereGeometry(.09,12,10),material("#ffe2a0",.3,{emissive:"#ffbd52",emissiveIntensity:.7}),0,.68,0); break;
      case "locked-gate": {
        const darkWood=material("#493326"),iron=material("#3f4a55",.38,{metalness:.78}),ironEdge=material("#89939b",.32,{metalness:.82});
        // Heavy stone feet and timber pillars frame the barred doorway.
        for(const x of [-.43,.43]){
          add(new THREE.BoxGeometry(.22,.2,.24),stone,x,.1,0);
          add(new THREE.BoxGeometry(.15,.78,.16),wood,x,.55,0);
          add(new THREE.BoxGeometry(.21,.1,.22),darkWood,x,.96,0);
          add(new THREE.ConeGeometry(.12,.2,4),gold,x,1.11,0).rotation.y=Math.PI/4;
        }
        add(new THREE.BoxGeometry(1,.17,.2),darkWood,0,1.02,0);
        add(new THREE.BoxGeometry(.96,.09,.16),wood,0,.91,0);
        add(new THREE.BoxGeometry(.82,.1,.2),darkWood,0,.09,0);
        for(let x=-.3;x<=.301;x+=.15){
          add(new THREE.CylinderGeometry(.035,.045,.72,8),iron,x,.49,0);
          add(new THREE.SphereGeometry(.055,10,8),ironEdge,x,.87,0);
        }
        // Reinforced crossbars and a prominent central lock.
        add(new THREE.BoxGeometry(.72,.075,.12),iron,0,.29,-.025);
        add(new THREE.BoxGeometry(.72,.075,.12),iron,0,.69,-.025);
        add(new THREE.BoxGeometry(.2,.24,.1),gold,0,.49,-.105);
        add(new THREE.TorusGeometry(.065,.018,8,16,Math.PI),ironEdge,0,.64,-.12).rotation.z=Math.PI;
        add(new THREE.BoxGeometry(.045,.105,.025),material("#2b2420"),0,.48,-.163);
        add(new THREE.SphereGeometry(.022,8,8),gold,0,.445,-.18);
        break;
      }
      default: {
        const colors={"phase-easy":"#6dbb79","phase-medium":"#72a9d7","phase-hard":"#d98243","phase-special":"#b78ce5","phase-sub-boss":"#c58a58","phase-boss":"#d65d5d"};
        const color=colors[o.kind]||"#d5ae42";
        add(new THREE.CylinderGeometry(.36,.42,.15,24),material("#303744"),0,.08,0);
        const marker=add(new THREE.CylinderGeometry(.26,.26,.14,24),material(color),0,.2,0);
        add(new THREE.SphereGeometry(.12,16,12),material("#f4e6c4"),0,.36,0);
        marker.userData.phaseObject=o; phaseMeshes.push(marker);
        group.userData.phaseObject=o;
      }
    }
    scenery.add(group);
  }
  act1Map.objects.forEach(buildObject);

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let yaw=0, pitch=.78, distance=18.5, target=new THREE.Vector3(0,0,0), drag=null;
  function updateCamera() {
    pitch=Math.max(.25,Math.min(1.35,pitch));
    camera.position.set(target.x+distance*Math.sin(pitch)*Math.sin(yaw),target.y+distance*Math.cos(pitch),target.z+distance*Math.sin(pitch)*Math.cos(yaw));
    camera.lookAt(target);
  }
  updateCamera();

  function resize() {
    const w=viewport.clientWidth,h=viewport.clientHeight;
    if(!w||!h)return;
    camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);
  }
  const observer=new ResizeObserver(resize);observer.observe(viewport);resize();
  let frame=0;
  function animate(){frame=requestAnimationFrame(animate);renderer.render(scene,camera)}
  animate();
  loading.hidden=true;

  function selectPhase(o) {
    enter.disabled=false; enter.textContent="Selecionar fase";
    title.textContent=o.name;
    const kind=o.kind==="phase-easy"?"Fase fácil":o.kind==="phase-medium"?"Fase média":o.kind==="phase-hard"?"Fase difícil":"Fase especial";
    description.textContent=kind+" · The Glommy Fog · Ato 1";
    selection.textContent="Selecionada: "+o.name;
    enter.dataset.phaseId=o.id;
    dialog.hidden=false;
  }
  function pointerPosition(e) {
    const r=renderer.domElement.getBoundingClientRect();
    pointer.x=((e.clientX-r.left)/r.width)*2-1;
    pointer.y=-((e.clientY-r.top)/r.height)*2+1;
    raycaster.setFromCamera(pointer,camera);
  }
  const canvas=renderer.domElement;
  canvas.addEventListener("pointerdown",e=>{drag={x:e.clientX,y:e.clientY,moved:false,button:e.button};canvas.setPointerCapture(e.pointerId)});
  canvas.addEventListener("pointermove",e=>{
    if(!drag)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(Math.abs(dx)+Math.abs(dy)>2)drag.moved=true;
    if(drag.button===2||e.shiftKey){target.x-=dx*distance*.0015;target.z+=dy*distance*.0015}
    else {yaw-=dx*.006;pitch-=dy*.006}
    drag.x=e.clientX;drag.y=e.clientY;updateCamera();
  });
  canvas.addEventListener("pointerup",e=>{
    if(!drag)return;const moved=drag.moved,button=drag.button;drag=null;
    if(moved||button===2)return;
    pointerPosition(e);
    const hit=raycaster.intersectObjects(phaseMeshes,false).find(h=>h.object.userData.phaseObject);
    if(hit)selectPhase(hit.object.userData.phaseObject);
  });
  canvas.addEventListener("contextmenu",e=>e.preventDefault());
  canvas.addEventListener("wheel",e=>{e.preventDefault();distance=Math.max(10,Math.min(36,distance*Math.exp(e.deltaY*.001)));updateCamera()},{passive:false});
  close.addEventListener("click",()=>{dialog.hidden=true;selection.textContent="Selecione uma fase no mapa"});
  enter.addEventListener("click",()=>{const o=act1Map.objects.find(item=>item.id===enter.dataset.phaseId);if(o){description.textContent="A fase foi selecionada. O sistema de batalhas e rodadas será conectado nesta etapa.";enter.textContent="Fase selecionada";enter.disabled=true}});
  const onResize=()=>resize();
  return {resize:onResize,destroy(){cancelAnimationFrame(frame);observer.disconnect();renderer.dispose();canvas.remove();}};
}

document.addEventListener("click", event => {
  const button=event.target.closest("button[data-action]");
  if(!button)return;
  if(button.dataset.action==="start")showPanel("start");
  else if(button.dataset.action==="settings")showPanel("settings");
  else if(button.dataset.action==="back")showPanel("main");
});
document.addEventListener("keydown",event=>{if(event.key==="Escape"){if(!panels.start.hidden){document.querySelector("#phase-dialog").hidden=true;showPanel("main")}else if(!panels.settings.hidden)showPanel("main")}});
