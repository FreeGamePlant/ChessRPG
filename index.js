import * as THREE from "three";
import { act1Map, phase1Config } from "./data/regions/the-glommy-fog/acts/act1/index.js";
import { createStandardChessPieceModel } from "./data/models/standardChessPiece.js";
import { createMakemakeBattleModel } from "./data/characters/makemake.js";
import { createJokerPawnBattleModel } from "./data/characters/jokerPawn.js";
import { createChessTutorial } from "./data/tutorial.js";

const panels = {
  main: document.querySelector("#main-menu"),
  start: document.querySelector("#start-panel"),
  settings: document.querySelector("#settings-panel"),
};
const status = document.querySelector("#screen-status");
const tutorial = createChessTutorial();
let introStarted = false;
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
    if (!introStarted) { introStarted = true; setTimeout(() => tutorial.start(), 250); }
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
  for (let i = 0; i < 900; i++) {
    const x = (random() - .5) * 100;
    const z = (random() - .5) * 100;
    const central = Math.hypot(x, z) < 20;
    const horizonBand = Math.abs(z) > 34;
    const y = central ? 22 + random() * 28 : horizonBand ? 8 + random() * 12 : 13 + random() * 34;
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
  const firstPhase=act1Map.objects.find(o=>o.id==="phase-easy-0");
  const tutorialArrow=new THREE.Group();tutorialArrow.visible=false;
  const arrowGold=new THREE.MeshStandardMaterial({color:0xffd52e,emissive:0xffb900,emissiveIntensity:1.5,metalness:.25,roughness:.3});
  const arrowShaft=new THREE.Mesh(new THREE.CylinderGeometry(.075,.075,.62,8),arrowGold);arrowShaft.position.y=.48;tutorialArrow.add(arrowShaft);
  const arrowHead=new THREE.Mesh(new THREE.ConeGeometry(.24,.48,8),arrowGold);arrowHead.position.y=1.02;arrowHead.rotation.z=Math.PI;tutorialArrow.add(arrowHead);
  tutorialArrow.position.set(centerX(firstPhase.x),1.5,centerZ(firstPhase.y));scene.add(tutorialArrow);
  window.chessTutorialArrow=(visible)=>{tutorialArrow.visible=Boolean(visible)};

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
  function animate(){frame=requestAnimationFrame(animate);if(tutorialArrow.visible)tutorialArrow.position.y=1.5+Math.sin(performance.now()*.004)*.18;renderer.render(scene,camera)}
  animate();
  loading.hidden=true;

  function selectPhase(o) {
    const isPlayable = o.id === "phase-easy-0";
    enter.disabled=!isPlayable; enter.textContent=isPlayable?"Jogar":"Bloqueada";
    title.textContent=o.name;
    const kind=o.kind==="phase-easy"?"Fase fácil":o.kind==="phase-medium"?"Fase média":o.kind==="phase-hard"?"Fase difícil":"Fase especial";
    description.textContent=kind+" · The Glommy Fog · Ato 1"+(isPlayable?" · Disponível":" · Esta fase ainda não foi desbloqueada");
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
  enter.addEventListener("click",()=>{const o=act1Map.objects.find(item=>item.id===enter.dataset.phaseId);if(o?.id==="phase-easy-0")startPhaseOne();});
  const onResize=()=>resize();
  return {resize:onResize,destroy(){cancelAnimationFrame(frame);observer.disconnect();renderer.dispose();canvas.remove();}};
}


const gameState = {
  gcc: 10,
  inventory: [],
  color: "white",
  deployed: [],
  selectedPiece: null,
  board: [],
  turn: "player",
  busy: false,
  finished: false
};
const inventoryPanel=document.querySelector("#inventory-panel");
const arsenalPanel=document.querySelector("#arsenal-panel");
const battleScreen=document.querySelector("#battle-screen");
const battleContent=document.querySelector("#battle-content");
const battleStatus=document.querySelector("#battle-status");
const symbolFor={pawn:"♟",rook:"♜",knight:"♞",bishop:"♝",queen:"♛",king:"♚"};
const pieceName={pawn:"Peão",rook:"Torre",knight:"Cavalo",bishop:"Bispo",queen:"Dama",king:"Rei"};
function closeGamePanels(){inventoryPanel.hidden=true;arsenalPanel.hidden=true}
function mountPiecePreviews(root){
  root.querySelectorAll('[data-model-preview]').forEach(host=>{
    const type=host.dataset.modelPreview;
    const scene=new THREE.Scene();scene.background=new THREE.Color('#1a2432');
    const camera=new THREE.PerspectiveCamera(36,1,.1,30);camera.position.set(3.2,2.7,4.6);camera.lookAt(0,.9,0);
    const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.25));renderer.setSize(112,112);
    host.appendChild(renderer.domElement);
    scene.add(new THREE.HemisphereLight(0xffffff,0x4c5360,2));
    const light=new THREE.DirectionalLight(0xffe0ae,2.6);light.position.set(-3,5,4);scene.add(light);
    const model=createStandardChessPieceModel(THREE,type==='knight'?'horse':type,{primaryColor:0xe8e1d1,accentColor:0xc8bfae});
    model.scale.setScalar(.68);scene.add(model);
    renderer.render(scene,camera);
    host._cleanup=()=>{renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove()};
  });
}
function renderInventory(){
  document.querySelectorAll("#inventory-cards [data-model-preview]").forEach(el=>el._cleanup?.());
  document.querySelector("#inventory-gcc").textContent="GCCs: "+gameState.gcc;
  document.querySelector("#inventory-cards").innerHTML=gameState.inventory.map(p=>`<article class="piece-card"><div class="piece-view"><div data-model-preview="${p.type}"></div></div><h3>${pieceName[p.type]} · Nível ${p.level}</h3><p>XP: ${p.xp} · Maestria disponível: ${p.masteryPoints}</p><p>Vidas: ${p.lives} · Velocidade: ${p.speedSeconds}s/casa · Reciprocidade: ${p.reciprocity}x</p><div class="card-actions"><button data-mastery="${p.id}">Maestrias</button></div></article>`).join("");
  mountPiecePreviews(document.querySelector('#inventory-cards'));
}
let arsenalPreviewCleanup=null;
function mountArsenalPreviews(root){
  arsenalPreviewCleanup?.();
  const hosts=[...root.querySelectorAll("[data-model-preview]")];
  if(!hosts.length)return;
  root.style.position="relative";
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
  renderer.setClearColor(0x000000,0);
  renderer.autoClear=false;
  renderer.domElement.className="arsenal-preview-canvas";
  renderer.domElement.style.cssText="position:absolute;inset:0;width:100%;height:100%;z-index:3;pointer-events:none";
  root.appendChild(renderer.domElement);
  const views=hosts.map(host=>{
    const type=host.dataset.modelPreview,locked=host.dataset.locked==="true";
    const scene=new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff,0x333b49,1.8));
    const light=new THREE.DirectionalLight(0xffe0ae,2.5);light.position.set(-3,5,4);scene.add(light);
    const camera=new THREE.PerspectiveCamera(36,1,.1,30);camera.position.set(3.2,2.7,4.6);camera.lookAt(0,.9,0);
    const model=createStandardChessPieceModel(THREE,type==="knight"?"horse":type,{primaryColor:locked?0x05070b:0xe8e1d1,accentColor:locked?0x000000:0xc8bfae});
    if(locked)model.traverse(node=>{if(node.isMesh){const black=new THREE.MeshStandardMaterial({color:0x000000,roughness:1,metalness:0});node.material=black;node.castShadow=false;}});
    model.scale.setScalar(.68);scene.add(model);
    return {host,scene,camera};
  });
  function draw(){
    const rect=root.getBoundingClientRect(),w=Math.max(1,Math.floor(rect.width)),h=Math.max(1,Math.floor(rect.height));
    renderer.setSize(w,h,false);renderer.setScissorTest(true);renderer.clear();
    for(const view of views){
      const r=view.host.getBoundingClientRect(),x=Math.floor(r.left-rect.left),y=Math.floor(r.top-rect.top),vw=Math.max(1,Math.floor(r.width)),vh=Math.max(1,Math.floor(r.height));
      view.camera.aspect=vw/vh;view.camera.updateProjectionMatrix();
      renderer.setViewport(x,h-y-vh,vw,vh);renderer.setScissor(x,h-y-vh,vw,vh);renderer.render(view.scene,view.camera);
    }
    renderer.setScissorTest(false);
  }
  draw();
  const observer=new ResizeObserver(draw);observer.observe(root);
  arsenalPreviewCleanup=()=>{observer.disconnect();renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();arsenalPreviewCleanup=null};
}
function renderArsenal(){
  arsenalPreviewCleanup?.();
  document.querySelector("#arsenal-gcc").textContent="GCCs: "+gameState.gcc;
  const types=["pawn","knight","bishop","rook","queen"];
  document.querySelector("#arsenal-cards").innerHTML=types.map((type,i)=>`<article class="piece-card"><div class="piece-view"><div data-model-preview="${type}" data-locked="${i===0?"false":"true"}" aria-label="${i===0?"Peão desbloqueado":"Silhueta 3D bloqueada"}"></div></div><h3>${i?"???":"Peão"}</h3><p>${i?"Informações bloqueadas":"Movimentação: 1 casa para frente (2 no primeiro movimento)."}</p><p>${i?"Descrição oculta":"Ataque: 1 casa na diagonal para frente."}</p><p>${i?"Vidas: ??? · Velocidade: ???":"Vidas iniciais: 3 · Velocidade: 10s por casa"}</p><button class="battle-button" data-recruit="${type}" ${i||gameState.gcc<phase1Config.recruit.pawnCost?"disabled":""}>${i?"Bloqueado":"Recrutar · 10 GCCs"}</button></article>`).join("");
  mountArsenalPreviews(document.querySelector("#arsenal-cards"));
}
document.querySelector("#inventory-open").addEventListener("click",()=>{closeGamePanels();renderInventory();inventoryPanel.hidden=false});
document.querySelector("#arsenal-open").addEventListener("click",()=>{closeGamePanels();renderArsenal();arsenalPanel.hidden=false;tutorial.arsenalOpened()});
document.querySelectorAll("[data-close-panel]").forEach(b=>b.addEventListener("click",()=>{const wasArsenal=!arsenalPanel.hidden;closeGamePanels();if(wasArsenal)tutorial.arsenalClosed()}));
document.querySelector("#inventory-cards").addEventListener("click",e=>{
  const button=e.target.closest("[data-mastery]");if(!button)return;
  const p=gameState.inventory.find(x=>x.id===button.dataset.mastery);if(!p)return;
  const modal=document.createElement("div");modal.className="mastery-modal";
  modal.innerHTML=`<div class="mastery-card"><button class="panel-close" data-mastery-close>×</button><div class="piece-view"><div data-model-preview="${p.type}"></div></div><h3>Maestrias do Peão</h3><p>Pontos disponíveis: ${p.masteryPoints}</p><div class="mastery-options"><button data-upgrade="vidas">+1 vida</button><button data-upgrade="velocidade">Mais velocidade (-1s/casa)</button><button data-upgrade="reciprocidade">+1x reciprocidade</button></div></div>`;
  inventoryPanel.appendChild(modal);
  modal.addEventListener("click",ev=>{
    if(ev.target.closest("[data-mastery-close]")){modal.remove();return}
    const up=ev.target.closest("[data-upgrade]");if(!up||p.masteryPoints<1)return;
    if(up.dataset.upgrade==="vidas")p.lives++;
    if(up.dataset.upgrade==="velocidade")p.speedSeconds=Math.max(1,p.speedSeconds-1);
    if(up.dataset.upgrade==="reciprocidade")p.reciprocity++;
    p.masteryPoints--;modal.remove();renderInventory();
  });
});
document.querySelector("#arsenal-cards").addEventListener("click",e=>{
  const b=e.target.closest("[data-recruit]");if(!b||b.disabled||b.dataset.recruit!=="pawn")return;
  gameState.gcc-=phase1Config.recruit.pawnCost;
  gameState.inventory.push({id:"player-pawn-"+Date.now(),type:"pawn",level:1,xp:0,masteryPoints:0,lives:3,speedSeconds:10,reciprocity:1});
  renderArsenal();
  tutorial.pieceRecruited();
});
function startPhaseOne(){
  closeGamePanels();
  document.querySelector("#phase-dialog").hidden=true;
  battleScreen.hidden=false;
  gameState.deployed=[];gameState.selectedPiece=null;gameState.finished=false;gameState.busy=false;gameState.roundIndex=0;
  tutorial.phaseEntered();
  battleContent.innerHTML='<h3>Escolha seu lado</h3><p>As peças mudarão de cor e suas regras de movimento seguirão o xadrez tradicional.</p><div class="color-choice"><button data-color="white">Jogar de brancas</button><button data-color="black">Jogar de pretas</button></div>';
}
battleContent.addEventListener("click",e=>{
  const color=e.target.closest("[data-color]");if(color){gameState.color=color.dataset.color;renderDeployment();tutorial.sideChosen();return}
  const start=e.target.closest("#begin-battle");if(start){tutorial.beforeBattle(beginBattle);return}

});
document.querySelector("#battle-back").addEventListener("click",()=>{clearRoundTimers?.();activeBattle3DCleanup?.();activeBattle3DCleanup=null;battleScreen.hidden=true;gameState.busy=false});
function playerRows(){return [3,4]}
function enemyPositionForRound(roundIndex){return phase1Config.rounds[roundIndex].enemies[0]}
function roundLabel(){return "Rodada "+(gameState.roundIndex+1)+" / 4"}
function renderDeployment(){
  gameState.board=Array.from({length:5},()=>Array(5).fill(null));
  const enemy=enemyPositionForRound(gameState.roundIndex);
  gameState.board[enemy.y][enemy.x]={id:enemy.id,type:enemy.type,side:"enemy",lives:enemy.lives};
  gameState.deployed=[];gameState.selectedPiece=null;gameState.turn="player";gameState.busy=false;gameState.finished=false;chosenUnit=null;
  battleContent.innerHTML='<div class="battle-round-label">'+roundLabel()+'</div><div class="battle-piece-menu" id="deployment-pieces"></div><div class="battle-board" id="deployment-board"></div><div class="battle-bottom-ui"><span id="deployment-count">Peças posicionadas: 0</span><button class="battle-button" id="begin-battle" disabled>Começar rodada</button></div>';
  renderDeploymentPieces();renderDeploymentBoard();
}
function renderDeploymentPieces(){
  const host=document.querySelector("#deployment-pieces");
  if(!host)return;
  host.innerHTML='<strong>Suas peças</strong>'+gameState.inventory.filter(p=>p.lives>0).map(p=>'<button class="piece-select '+(gameState.selectedPiece?.id===p.id?"active":"")+'" data-deploy="'+p.id+'" '+(gameState.deployed.some(d=>d.id===p.id)?"disabled":"")+'><span class="piece-select-model" data-model-preview="'+p.type+'"></span><span>'+pieceName[p.type]+' · Nv. '+p.level+'</span><small>Vidas: '+p.lives+'</small></button>').join("");
  host.onclick=e=>{const b=e.target.closest("[data-deploy]");if(!b||b.disabled)return;gameState.selectedPiece=gameState.inventory.find(p=>p.id===b.dataset.deploy);renderDeploymentPieces()};mountArsenalPreviews(host);
}
let activeBattle3DCleanup=null;
function renderBattle3D(host){
  activeBattle3DCleanup?.();host._battle3dCleanup?.();
  const scene=new THREE.Scene();scene.background=new THREE.Color("#000000");scene.fog=new THREE.FogExp2(0x10151b,.018);
  const camera=new THREE.PerspectiveCamera(48,1,.1,180);
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;
  host.prepend(renderer.domElement);renderer.domElement.className="battle-3d-canvas";
  scene.add(new THREE.HemisphereLight(0xc5d2e0,0x30343a,1.45));
  const key=new THREE.DirectionalLight(0xffd39a,2.65);key.position.set(-7,12,7);key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.camera.left=-12;key.shadow.camera.right=12;key.shadow.camera.top=12;key.shadow.camera.bottom=-12;scene.add(key);
  const coldFill=new THREE.DirectionalLight(0x8da9c8,.8);coldFill.position.set(8,7,-8);scene.add(coldFill);scene.add(new THREE.AmbientLight(0x9aa7b8,.42));
  const environment=new THREE.Group();scene.add(environment);
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(180,180),new THREE.MeshStandardMaterial({color:0x666b70,roughness:1}));ground.rotation.x=-Math.PI/2;ground.position.y=-.42;ground.receiveShadow=true;environment.add(ground);
  const board=new THREE.Group();scene.add(board);const boardTileMeshes=[];
  for(let y=0;y<5;y++)for(let x=0;x<5;x++){const tile=new THREE.Mesh(new THREE.BoxGeometry(.98,.16,.98),new THREE.MeshStandardMaterial({color:(x+y)%2?0x526274:0xd8c9a6,roughness:.92}));tile.position.set(x-2,0,y-2);tile.receiveShadow=true;tile.castShadow=true;tile.userData.boardX=x;tile.userData.boardY=y;board.add(tile);boardTileMeshes.push(tile)}
  const plinth=new THREE.Mesh(new THREE.BoxGeometry(5.28,.3,5.28),new THREE.MeshStandardMaterial({color:0x302b27,roughness:.9}));plinth.position.y=-.22;plinth.receiveShadow=true;plinth.castShadow=true;board.add(plinth);
  const rockMat=new THREE.MeshStandardMaterial({color:0x454b51,roughness:1}),rockLight=new THREE.MeshStandardMaterial({color:0x747b80,roughness:1});
  const mountainSpots=[[-8,-6,1.8],[-5.8,-8.2,1.35],[-1.8,-8.8,1.7],[3.2,-8.4,1.5],[7.4,-6.5,2],[8.5,-2.4,1.55],[8.2,3.2,1.9],[6.4,7.1,1.55],[2.2,8.5,1.7],[-2.8,8.2,1.9],[-7.1,6.3,1.7],[-8.6,1.8,1.45],[-9.5,-2.4,1.2]];
  mountainSpots.forEach(([x,z,h],i)=>{const m=new THREE.Group(),base=new THREE.Mesh(new THREE.ConeGeometry(.95+(i%3)*.16,h,5),rockMat);base.position.y=h/2-.4;base.rotation.y=i*.37;base.castShadow=true;base.receiveShadow=true;m.add(base);const ridge=new THREE.Mesh(new THREE.ConeGeometry(.36,h*.32,5),rockLight);ridge.position.set(.08,h*.58-.4,.04);ridge.rotation.y=i*.37+.4;ridge.castShadow=true;m.add(ridge);m.position.set(x,-.38,z);environment.add(m)});
  const houseWood=new THREE.MeshStandardMaterial({color:0x554235,roughness:1}),houseRoof=new THREE.MeshStandardMaterial({color:0x302b31,roughness:1}),houseStone=new THREE.MeshStandardMaterial({color:0x777b7d,roughness:1});
  [[-7.2,-3.7],[-6.6,4.4],[6.8,-4.1],[7.1,4.5],[-3.8,8.1],[4.1,-8.1]].forEach(([x,z],i)=>{const h=new THREE.Group(),body=new THREE.Mesh(new THREE.BoxGeometry(1.15,.9,.95),houseWood);body.position.y=.05;body.castShadow=true;body.receiveShadow=true;h.add(body);const roof=new THREE.Mesh(new THREE.ConeGeometry(.92,.72,4),houseRoof);roof.position.y=.86;roof.rotation.y=Math.PI/4;roof.castShadow=true;h.add(roof);const door=new THREE.Mesh(new THREE.BoxGeometry(.2,.48,.035),houseStone);door.position.set(0,-.16,.49);h.add(door);h.position.set(x,-.38,z);h.rotation.y=(i%2)*Math.PI/2;environment.add(h)});
  const fogGroup=new THREE.Group();scene.add(fogGroup);const fogPuffs=[];const fogMat=new THREE.MeshStandardMaterial({color:0xb7c1ca,transparent:true,opacity:.105,roughness:1,depthWrite:false}),puffGeo=new THREE.SphereGeometry(1,10,8);
  const ring=[[-5,-4],[-3.1,-5.2],[0,-5.35],[3.4,-5],[5.1,-3.2],[5.35,0],[5.1,3.2],[3.2,5.25],[0,5.4],[-3.4,5.1],[-5.2,3.2],[-5.4,0]];
  ring.forEach(([x,z],i)=>{for(let layer=0;layer<3;layer++){const p=new THREE.Mesh(puffGeo,fogMat);const a=i/ring.length*Math.PI*2;p.position.set(x+Math.cos(a)*layer*.24,-.12+layer*.22,z+Math.sin(a)*layer*.24);const s=.75+(i%4)*.16+layer*.12;p.scale.set(s,.28+layer*.09,s*1.15);fogGroup.add(p);fogPuffs.push({mesh:p,phase:i*.7+layer*.9,baseX:p.position.x})}});
  const positions=[];let seed=43127;const rnd=()=>{seed=seed*16807%2147483647;return(seed-1)/2147483646};for(let i=0;i<420;i++){const a=rnd()*Math.PI*2,r=5.1+rnd()*3.2;positions.push(Math.cos(a)*r,-.05+rnd()*1.15,Math.sin(a)*r)}
  const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));fogGroup.add(new THREE.Points(geo,new THREE.PointsMaterial({color:0xc0cad3,size:.34,transparent:true,opacity:.2,depthWrite:false,sizeAttenuation:true})));
  const modelTypes={pawn:"pawn",knight:"horse",bishop:"bishop",rook:"rook",queen:"queen"};
  for(let y=0;y<5;y++)for(let x=0;x<5;x++){const p=gameState.board[y]?.[x];if(!p)continue;const light=p.side==="player";const model=createStandardChessPieceModel(THREE,modelTypes[p.type]||"pawn",{primaryColor:light?0xf0e8d8:0x24262b,accentColor:light?0xb9a987:0x090a0d});model.scale.setScalar(.72);model.position.set(x-2,.09,y-2);model.rotation.y=light?0:Math.PI;board.add(model)}
  const playerAtNorth=false,companionZ=4.25,facing=Math.PI;
  const makemake=createMakemakeBattleModel(THREE,{scale:.78,aura:10});makemake.position.set(-1.05,-.37,companionZ);makemake.rotation.y=facing;scene.add(makemake);
  const joker=createJokerPawnBattleModel(THREE,{scale:.78});joker.position.set(1.05,-.37,companionZ);joker.rotation.y=facing;scene.add(joker);
  let yaw=.12,pitch=.68,distance=13.8,drag=null;
  const update=()=>{pitch=Math.max(.22,Math.min(1.35,pitch));camera.position.set(distance*Math.sin(pitch)*Math.sin(yaw),distance*Math.cos(pitch)+1,distance*Math.sin(pitch)*Math.cos(yaw));camera.lookAt(0,.05,0)};update();
  const resize=()=>{const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false)};
  const observer=new ResizeObserver(resize);observer.observe(host);resize();let frame=0;
  const draw=()=>{frame=requestAnimationFrame(draw);const t=performance.now()/1000;makemake.traverse(o=>o.userData.updateAnimation?.(t,10));joker.traverse(o=>o.userData.updateAnimation?.(t));fogPuffs.forEach(({mesh,phase,baseX})=>{mesh.position.y=-.12+Math.sin(t*.42+phase)*.12;mesh.position.x=baseX+Math.sin(t*.18+phase)*.12});renderer.render(scene,camera)};draw();
  let moved=false,suppress=false;const down=e=>{drag={x:e.clientX,y:e.clientY};moved=false},move=e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)+Math.abs(dy)>3)moved=true;yaw-=dx*.006;pitch-=dy*.006;drag={x:e.clientX,y:e.clientY};update()},up=()=>{suppress=moved;drag=null;if(moved)setTimeout(()=>suppress=false,0)},click=e=>{if(suppress){e.stopPropagation();e.preventDefault()}},wheel=e=>{e.preventDefault();distance=Math.max(9,Math.min(21,distance+e.deltaY*.012));update()};
  const pickBoardTile=e=>{if(moved||drag)return;const rect=renderer.domElement.getBoundingClientRect();const ndc=new THREE.Vector2(((e.clientX-rect.left)/rect.width)*2-1,-((e.clientY-rect.top)/rect.height)*2+1);const picker=new THREE.Raycaster();picker.setFromCamera(ndc,camera);const hit=picker.intersectObjects(boardTileMeshes,false)[0];if(!hit)return;const x=hit.object.userData.boardX,y=hit.object.userData.boardY;if(host.id==="deployment-board")handleBattleTile(x,y);else if(host.id==="live-board")handleLiveTile(x,y)};
  const pointerEnd=e=>{const wasDrag=moved;up();if(!wasDrag)pickBoardTile(e)};
  host.addEventListener("pointerdown",down);host.addEventListener("pointermove",move);host.addEventListener("pointerup",pointerEnd);host.addEventListener("pointerleave",up);host.addEventListener("click",click,true);host.addEventListener("wheel",wheel,{passive:false});
  host._battle3dCleanup=()=>{cancelAnimationFrame(frame);observer.disconnect();host.removeEventListener("pointerdown",down);host.removeEventListener("pointermove",move);host.removeEventListener("pointerup",pointerEnd);host.removeEventListener("pointerleave",up);host.removeEventListener("click",click,true);host.removeEventListener("wheel",wheel);renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove()};
  activeBattle3DCleanup=host._battle3dCleanup;
}
function renderDeploymentBoard(){const host=document.querySelector("#deployment-board");if(!host)return;host.innerHTML="";for(let y=0;y<5;y++)for(let x=0;x<5;x++){const cell=document.createElement("button");cell.className="battle-tile "+((x+y)%2?"dark":"");cell.dataset.tile="1";cell.dataset.x=x;cell.dataset.y=y;host.appendChild(cell)}renderBattle3D(host);updateDeploymentUI()}
function updateDeploymentUI(){const count=document.querySelector("#deployment-count"),start=document.querySelector("#begin-battle");if(count)count.textContent="Peças posicionadas: "+gameState.deployed.length;if(start)start.disabled=gameState.deployed.length<1}
function handleBattleTile(x,y){if(gameState.finished||gameState.busy||!document.querySelector("#deployment-board"))return;if(y===2){battleStatus.textContent="A linha central (a3–e3) é proibida.";return}if(!playerRows().includes(y)||gameState.board[y][x]){battleStatus.textContent="Escolha uma casa livre do seu lado, fora da linha central.";return}if(!gameState.selectedPiece){battleStatus.textContent="Selecione uma peça no menu lateral.";return}const p=gameState.selectedPiece;gameState.board[y][x]={id:p.id,type:p.type,side:"player",lives:p.lives,source:p,hasMoved:false};gameState.deployed.push(p);gameState.selectedPiece=null;renderDeploymentPieces();renderDeploymentBoard()}
function beginBattle(){if(!gameState.deployed.length)return;gameState.turn="player";gameState.roundStartedAt=Date.now();gameState.roundDeadline=gameState.roundStartedAt+phase1Config.rules.roundTimeSeconds*1000;renderLiveBoard("Sua vez: selecione uma peça e escolha o destino.");startRoundClock();checkDrowning()}
let chosenUnit=null,roundClock=null,roundAdvanceTimer=null;
function clearRoundTimers(){clearInterval(roundClock);clearTimeout(roundAdvanceTimer);roundClock=null;roundAdvanceTimer=null}
function renderLiveBoard(message){activeBattle3DCleanup?.();battleContent.innerHTML='<div class="battle-round-label">'+roundLabel()+'</div><div class="battle-board" id="live-board"></div><aside class="battle-piece-menu live-menu"><strong>Suas peças</strong>'+gameState.deployed.map(p=>'<div class="piece-select compact"><span>'+pieceName[p.type]+'</span><small>Vidas: '+p.lives+'</small></div>').join("")+'</aside><p id="battle-instruction">'+message+'</p><div class="battle-bottom-ui"><span id="round-clock">Tempo: 02:00</span><span id="battle-reward"></span></div>';
const host=document.querySelector("#live-board");for(let y=0;y<5;y++)for(let x=0;x<5;x++){const c=document.createElement("button");c.className="battle-tile";c.dataset.x=x;c.dataset.y=y;host.appendChild(c)}renderBattle3D(host)}
function legalPawnMoves(x,y,side){const p=gameState.board[y]?.[x];if(!p||p.side!==side)return[];const forward=side==="player"?-1:1, moves=[];const oneY=y+forward;if(oneY>=0&&oneY<5&&!gameState.board[oneY][x]){moves.push({x,y:oneY});const start=side==="player"?4:0,twoY=y+2*forward;if(y===start&&!p.hasMoved&&twoY>=0&&twoY<5&&!gameState.board[twoY][x])moves.push({x,y:twoY})}for(const dx of [-1,1]){const tx=x+dx,ty=y+forward;if(tx>=0&&tx<5&&ty>=0&&ty<5&&gameState.board[ty][tx]?.side!==side&&gameState.board[ty][tx])moves.push({x:tx,y:ty,capture:true})}return moves}
function hasAnyMoves(side){for(let y=0;y<5;y++)for(let x=0;x<5;x++)if(gameState.board[y][x]?.side===side&&legalPawnMoves(x,y,side).length)return true;return false}
function updateRoundClock(){const left=Math.max(0,Math.ceil((gameState.roundDeadline-Date.now())/1000));const el=document.querySelector("#round-clock");if(el)el.textContent="Tempo: "+String(Math.floor(left/60)).padStart(2,"0")+":"+String(left%60).padStart(2,"0");if(left<=0)triggerGameOver("TIME","O tempo da rodada acabou.")}
function startRoundClock(){clearInterval(roundClock);roundClock=setInterval(updateRoundClock,250);updateRoundClock()}
function triggerGameOver(reason,message){if(gameState.finished)return;gameState.finished=true;gameState.busy=false;clearRoundTimers();const overlay=document.createElement("div");overlay.className="battle-result-overlay defeat";overlay.innerHTML='<strong>GAME OVER · '+reason+'</strong><p>'+message+'</p><button id="retry-round">Reiniciar rodada</button>';battleContent.appendChild(overlay);overlay.querySelector("#retry-round").onclick=()=>{overlay.remove();gameState.roundIndex=gameState.roundIndex??0;renderDeployment()}}
function checkDrowning(){if(!hasAnyMoves("player")||!hasAnyMoves("enemy")){triggerGameOver("DROWNING","Afogamento: pelo menos um lado ficou sem movimentos possíveis.");return true}return false}
function completeRound(){if(gameState.finished)return;gameState.finished=true;gameState.busy=false;clearRoundTimers();const overlay=document.createElement("div");overlay.className="battle-result-overlay victory";overlay.innerHTML='<strong>VITÓRIA · '+roundLabel()+'</strong><p>O peão adversário foi eliminado!</p>';battleContent.appendChild(overlay);if(gameState.roundIndex===3){gameState.gcc+=phase1Config.rewards.gcc;gameState.inventory.forEach(p=>{if(gameState.deployed.some(d=>d.id===p.id)){p.xp+=phase1Config.rewards.xp;if(p.xp>=100){p.level++;p.xp-=100;p.masteryPoints++}}});overlay.innerHTML='<strong>FASE CONCLUÍDA!</strong><p>Quatro rodadas vencidas! +'+phase1Config.rewards.gcc+' GCCs e +'+phase1Config.rewards.xp+' XP.</p><button id="finish-phase">Concluir</button>';overlay.querySelector("#finish-phase").onclick=()=>{overlay.remove();activeBattle3DCleanup?.();battleScreen.hidden=true;gameState.busy=false;gameState.finished=true;renderInventory()};return}overlay.innerHTML+='<p>Próxima rodada em 5 segundos…</p>';roundAdvanceTimer=setTimeout(()=>{gameState.roundIndex++;renderDeployment()},5000)}
function handleLiveTile(x,y){if(gameState.turn!=="player"||gameState.busy||gameState.finished)return;const p=gameState.board[y][x];if(p?.side==="player"){chosenUnit={x,y,p};document.querySelector("#battle-instruction").textContent="Peça selecionada. Escolha uma casa válida.";return}if(!chosenUnit)return;const options=legalPawnMoves(chosenUnit.x,chosenUnit.y,"player"),move=options.find(m=>m.x===x&&m.y===y);if(!move){document.querySelector("#battle-instruction").textContent="Movimento inválido para um peão.";return}executePlayerMove(chosenUnit,move)}
function executePlayerMove(unit,move){gameState.busy=true;gameState.turn="enemy";const {x,y,p}=unit,steps=Math.abs(move.y-y),direction=Math.sign(move.y-y);let step=0;const advance=()=>{setTimeout(()=>{if(gameState.finished)return;step++;const ny=y+direction*step;gameState.board[y+direction*(step-1)][x]=null;if(step===steps){const target=gameState.board[move.y][move.x];if(target?.side==="enemy"){gameState.board[move.y][move.x]=null;gameState.board[move.y][move.x]=p;p.hasMoved=true;completeRound();return}gameState.board[move.y][move.x]=p;p.hasMoved=true;gameState.busy=false;chosenUnit=null;renderLiveBoard("Turno da IA…");if(checkDrowning())return;setTimeout(enemyTurn,350)}else{gameState.board[ny][x]=p;renderLiveBoard("Movimento em andamento…");advance()}},(p.source?.speedSeconds??10)*1000)};advance()}
function enemyTurn(){if(gameState.finished)return;const enemies=[];for(let y=0;y<5;y++)for(let x=0;x<5;x++)if(gameState.board[y][x]?.side==="enemy")enemies.push({x,y,p:gameState.board[y][x]});if(!enemies.length){completeRound();return}const enemy=enemies[0],moves=legalPawnMoves(enemy.x,enemy.y,"enemy");if(!moves.length){triggerGameOver("DROWNING","A IA ficou sem movimentos possíveis.");return}const capture=moves.find(m=>gameState.board[m.y][m.x]?.side==="player");let move=capture||moves.find(m=>!m.capture)||moves[0];if(!move){triggerGameOver("DROWNING","A IA ficou sem movimentos possíveis.");return}const target=gameState.board[move.y][move.x];gameState.board[enemy.y][enemy.x]=null;if(target?.side==="player"){gameState.deployed=gameState.deployed.filter(p=>p.id!==target.id);const stored=gameState.inventory.find(p=>p.id===target.id);if(stored){stored.lives=Math.max(0,stored.lives-1);target.source.lives=stored.lives}if(stored?.lives<=0){triggerGameOver("ELIMINATION","Sua peça perdeu sua última vida.");return}gameState.board[move.y][move.x]=enemy;triggerGameOver("ELIMINATION","Sua peça foi eliminada. Uma vida foi perdida.");return}gameState.board[move.y][move.x]=enemy;enemy.p.hasMoved=true;gameState.turn="player";gameState.busy=false;renderLiveBoard("Sua vez: selecione uma peça e escolha o destino.");if(checkDrowning())return}


document.addEventListener("click", event => {
  const button=event.target.closest("button[data-action]");
  if(!button)return;
  if(button.dataset.action==="start")showPanel("start");
  else if(button.dataset.action==="settings")showPanel("settings");
  else if(button.dataset.action==="back")showPanel("main");
});
document.addEventListener("keydown",event=>{if(event.key==="Escape"){if(!panels.start.hidden){document.querySelector("#phase-dialog").hidden=true;showPanel("main")}else if(!panels.settings.hidden)showPanel("main")}});
