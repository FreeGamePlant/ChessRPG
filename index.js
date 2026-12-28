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

  // Atmosfera externa: muralha de nuvens na borda e céu cósmico em pixel art.
  const atmosphere = new THREE.Group();
  scene.add(atmosphere);

  const cloudMaterial = new THREE.MeshStandardMaterial({
    color: "#d8e0e8",
    roughness: 1,
    transparent: true,
    opacity: .9,
    depthWrite: false
  });
  const cloudShadowMaterial = new THREE.MeshStandardMaterial({
    color: "#8999ad",
    roughness: 1,
    transparent: true,
    opacity: .48,
    depthWrite: false
  });
  const cloudGeometry = new THREE.SphereGeometry(1, 10, 8);
  function cloudPuff(x, y, z, sx, sy, sz, shadow = false) {
    const puff = new THREE.Mesh(cloudGeometry, shadow ? cloudShadowMaterial : cloudMaterial);
    puff.position.set(x, y, z);
    puff.scale.set(sx, sy, sz);
    atmosphere.add(puff);
  }

  // Nuvens densas contornam o mapa sem cobrir o interior do tabuleiro.
  const edgeX = act1Map.width / 2 + .12;
  const edgeZ = act1Map.height / 2 + .12;
  for (let side = 0; side < 4; side++) {
    const horizontal = side < 2;
    const length = horizontal ? act1Map.width + 1.5 : act1Map.height + 1.5;
    const steps = Math.ceil(length / .72);
    for (let i = 0; i <= steps; i++) {
      const t = -length / 2 + length * i / steps;
      const wobble = Math.sin(i * 1.73 + side * 2.1) * .22;
      const x = horizontal ? t : (side === 2 ? -edgeX : edgeX) + wobble;
      const z = horizontal ? (side === 0 ? -edgeZ : edgeZ) + wobble : t;
      const scale = .62 + (Math.sin(i * 2.37 + side) + 1) * .2;
      cloudPuff(x, .48 + (i % 3) * .12, z, scale, .48 + scale * .16, scale * 1.12, true);
      cloudPuff(x + wobble * .45, .76 + (i % 4) * .1, z - wobble * .35, scale * .82, .55 + scale * .2, scale, false);
      if (i % 2 === 0) {
        cloudPuff(x - .18, 1.12 + (i % 3) * .07, z + .12, scale * .66, .43, scale * .72, false);
      }
    }
  }
  // Reforço volumétrico nos quatro cantos da muralha.
  for (const x of [-edgeX, edgeX]) for (const z of [-edgeZ, edgeZ]) {
    for (let i = 0; i < 5; i++) {
      cloudPuff(x + Math.cos(i * 1.25) * .48, .55 + i * .17, z + Math.sin(i * 1.25) * .48,
        .72 - i * .045, .52, .72 - i * .045, i < 2);
    }
  }

  // Estrelas quadradas espalhadas pelo céu; o exterior continua preto puro.
  const starColors = ["#ffffff", "#b8d5ff", "#e5caff", "#ffe4aa", "#83baff"];
  let seed = 73129;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 520; i++) {
    const x = (random() - .5) * 88;
    const y = 9 + random() * 39;
    const z = (random() - .5) * 88;
    const size = .035 + random() * .075;
    const star = new THREE.Mesh(
      new THREE.BoxGeometry(size, size, size),
      new THREE.MeshBasicMaterial({ color: starColors[Math.floor(random() * starColors.length)] })
    );
    star.position.set(x, y, z);
    atmosphere.add(star);
  }

  // Pequenas galáxias em espiral, compostas por blocos quadrados luminosos.
  function pixelGalaxy(cx, cy, cz, radius, arms, tint) {
    const palette = [tint, "#c9b8ff", "#8ba9ff", "#fff0c9"];
    for (let i = 0; i < 150; i++) {
      const arm = i % arms;
      const progress = random();
      const angle = arm * Math.PI * 2 / arms + progress * Math.PI * 2.25;
      const spread = .18 + progress * radius;
      const x = cx + Math.cos(angle) * spread + (random() - .5) * .75;
      const y = cy + (random() - .5) * (1.3 + progress * 1.8);
      const z = cz + Math.sin(angle) * spread + (random() - .5) * .75;
      const size = .055 + random() * .11;
      const pixel = new THREE.Mesh(
        new THREE.BoxGeometry(size, size, size),
        new THREE.MeshBasicMaterial({ color: palette[Math.floor(random() * palette.length)] })
      );
      pixel.position.set(x, y, z);
      atmosphere.add(pixel);
    }
    const core = new THREE.Mesh(
      new THREE.BoxGeometry(.42, .22, .42),
      new THREE.MeshBasicMaterial({ color: tint })
    );
    core.position.set(cx, cy, cz);
    atmosphere.add(core);
  }
  pixelGalaxy(-27, 29, -25, 3.8, 3, "#d9a7ff");
  pixelGalaxy(25, 34, -30, 4.6, 4, "#83c7ff");
  pixelGalaxy(-31, 24, 28, 3.2, 3, "#ffca91");
  pixelGalaxy(30, 27, 25, 2.7, 2, "#a6b5ff");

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
        add(new THREE.SphereGeometry(.09,12,10),material("#ffe2a0",.55,{emissive:"#000000",emissiveIntensity:0}),0,.68,0); break;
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
    // The camera orbits the map's fixed center; panning is intentionally disabled.
    yaw-=dx*.006;
    pitch-=dy*.006;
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
  canvas.addEventListener("wheel",e=>{e.preventDefault()},{passive:false});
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
