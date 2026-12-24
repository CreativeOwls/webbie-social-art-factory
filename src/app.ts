type Mode = 'walk'|'curate';
type ScreenName = 'lobby'|'avatar'|'collection'|'play';
type Art = {id:string,title:string,artist:string,year:number,image:string,medium:string,category:string,series:string,description:string};
type Look = {skin:string,hair:string,jacket:string,hairStyle:string};
type SessionState = {mode:Mode,look:Look,playing:boolean,sound:boolean,autoWalk:boolean,distance:number,strafe:number,yaw:number,pitch:number,moving:boolean,camera:'first'|'third',nearSlot:boolean,nearbyArt:Art|null,selectedArt:string|null,selectedSlot:number,side:string,installed:Record<number,string>,seen:string[],collection:string[],totals:{distance:number,best:number,visited:number,hung:number}};
type GalleryEvent = {type:string,art?:Art,message:string};
interface Controller {
  state:SessionState; start():void; pause():void; tick(dt:number):void;
  setLook(look:Partial<Look>):void; setMode(mode:Mode):void; setCamera(mode:'third'|'first'):void;
  setSound(on:boolean):void; setAutoWalk(on:boolean):void; chooseArt(id:string):boolean;
  collectArt(id:string):boolean; removeSaved(id:string):void; interact():string|null;
  control(key:string,pressed:boolean):void; look(dx:number,dy:number):void; clearControls():void;
  startAmbient():void; ambientTick():void;
}
interface World {available:boolean;ready:boolean;setLook(look:Look):void;setState(state:SessionState & {preview?:boolean,previewAngle?:number}):void;setArtworks(art:Art[]):void;render(time:number):void}
interface Window {WebbieArt:Art[];WebbieGame:new (config:{onChange:(s:SessionState)=>void,onEvent:(e:GalleryEvent)=>void})=>Controller;WebbieWorld:new (canvas:HTMLCanvasElement,options?:object)=>World;}

(() => {
  'use strict';
  const el = <T extends HTMLElement=HTMLElement>(id:string) => document.getElementById(id) as T;
  const all = <T extends HTMLElement=HTMLElement>(selector:string) => Array.from(document.querySelectorAll<T>(selector));
  const safe = (value:unknown) => String(value??'').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]!));
  const glyph = (name:string) => '<i data-icon="'+name+'">'+icon(name)+'</i>';
  const drawIcons = () => all('i[data-icon]').forEach(node => { if (!node.firstChild) node.innerHTML=icon(node.dataset.icon!); });
  const arts=window.WebbieArt;
  let venue='gallery';
  const venueNames={gallery:'West Hall',factory:'The Foundry',glasshouse:'Glasshouse'};
  let uploads:Art[]=[];
  try{const saved=localStorage.getItem('webbie.venue');if(saved&&Object.hasOwn(venueNames,saved))venue=saved;
    uploads=JSON.parse(localStorage.getItem('webbie.uploads')||'[]').filter((a:Art)=>a.id.startsWith('local-')&&a.image.startsWith('data:image/jpeg;base64,'));arts.push(...uploads);
  }catch{}
  const byId=new Map(arts.map(art=>[art.id,art]));
  const dialog=el<HTMLDialogElement>('dialog');
  let page:ScreenName='lobby', filter='all', previewAngle=0.13, dialogType='';
  let canvas=el<HTMLCanvasElement>('world-canvas'),world:World|null=null,toastTimer=0,previousTime=0;
  let previousMode='',previousSound:boolean|undefined,previousLook:Look|undefined,detailId='',dialogReturn='resume';
  let animation=0,gesture=false;
  const game=new window.WebbieGame({onChange:update,onEvent:handleEvent});
  const lookChoices={
    skin:[['Umber','#70432e'],['Sienna','#a66d49'],['Ochre','#c58e66'],['Honey','#dbac86'],['Rose','#ecc5ad']],
    jacket:[['Terracotta','#b15a39'],['Lichen','#738366'],['Indigo','#536b83'],['Ink','#414341'],['Oat','#c2af89']],
    hair:[['Espresso','#302520'],['Chestnut','#6b4531'],['Auburn','#9a543e'],['Flax','#c7a874'],['Silver','#a9aaa0']],
    hairStyle:[['Crop','crop'],['Curls','curls'],['Bob','bob']]
  };
  function notify(message:string) {
    const box=el('toast');box.textContent=message;box.hidden=false;
    window.clearTimeout(toastTimer);toastTimer=window.setTimeout(()=>{box.hidden=true},2400);
  }
  function renderPortrait(look:Look) {
    const ctx=el<HTMLCanvasElement>('profile-canvas').getContext('2d');
    if(!ctx)return;
    ctx.fillStyle='#bfb39b';ctx.fillRect(0,0,80,80);
    const ellipse=(x:number,y:number,rx:number,ry:number,color:string) => {ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill()};
    ellipse(40,78,32,22,look.jacket);ctx.fillStyle=look.skin;ctx.fillRect(34,45,13,17);
    ellipse(40,36,16,22,look.skin);ellipse(24.5,38,2.7,5,look.skin);ellipse(55.5,38,2.7,5,look.skin);
    ellipse(40,25,17,14,look.hair);
    if(look.hairStyle==='curls'){for(let n=0;n<9;n++)ellipse(40+Math.cos(n*.46+Math.PI*.91)*15,27+Math.sin(n*.46+Math.PI*.91)*13,5,5,look.hair)}
    if(look.hairStyle==='bob'){ellipse(24,35,4,15,look.hair);ellipse(56,35,4,15,look.hair)}
    ellipse(34,39,1.2,1.3,'#34281f');ellipse(46,39,1.2,1.3,'#34281f');ctx.strokeStyle='#784e39';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(37,49);ctx.quadraticCurveTo(40,50.5,44,48.5);ctx.stroke();
  }
  function ensureWorld(){
    if(world)return;
    try { const native=new window.WebbieWorld(canvas,{});if(native.ready) world=native; }
    catch(error){console.warn('3D gallery initialization',error)}
    if(!world){
      const replacement=canvas.cloneNode(false) as HTMLCanvasElement;
      canvas.replaceWith(replacement);canvas=replacement;world=new window.WebbieWorld(canvas,{force2D:true});
    }
    world.setArtworks(arts);world.setLook(game.state.look);
    canvas.tabIndex=0;
    let drag:{id:number,x:number,y:number}|null=null;
    canvas.addEventListener('pointerdown',e=>{
      if(e.button!==0)return;
      drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);e.preventDefault();
    });
    canvas.addEventListener('pointermove',e=>{
      if(!drag||drag.id!==e.pointerId)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;
      if(page==='avatar')previewAngle+=dx*.012;
      else if(page==='play'&&!dialog.open)game.look(dx*.005,-dy*.004);
    });
    const endDrag=()=>{drag=null};
    canvas.addEventListener('lostpointercapture',endDrag);canvas.addEventListener('pointerup',endDrag);canvas.addEventListener('pointercancel',endDrag);
  }
  function frame(time:number){
    const dt=previousTime?Math.min(.12,(time-previousTime)/1000):0;previousTime=time;
    if(!document.hidden){
      if(page==='play'&&world){
        game.tick(dt);world.setState({...game.state,venue,preview:false});
        if(!dialog.open)world.render(time/1000);
      }else{
        if(page==='avatar'&&world){world.setState({...game.state,venue,preview:true,previewAngle});world.render(time/1000)}
        if(gesture&&!dialog.open&&game.state.sound)game.ambientTick?.();
      }
    }
    animation=requestAnimationFrame(frame);
  }
  function switchPage(next:ScreenName){
    if(!['lobby','collection','avatar','play'].includes(next))return;
    if(dialog.open){dialog.close();dialogType=''}
    if(page==='play'&&next!=='play')game.pause();
    page=next;
    all('[data-screen]').forEach(section=>{section.hidden=section.id!==next});
    all<HTMLButtonElement>('nav [data-page]').forEach(button=>{
      const active=button.dataset.page===page;button.classList.toggle('active',active);
      if(active)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');
    });
    el('topbar').hidden=next==='play';document.body.classList.toggle('in-game',next==='play');
    if(next==='play'||next==='avatar'){
      el(next==='play'?'game-stage':'avatar-stage').append(canvas);canvas.hidden=false;ensureWorld();
      if(next==='play'){game.start();canvas.focus({preventScroll:true})}else{renderLook();world?.setState({...game.state,venue,preview:true,previewAngle})}
    }else{
      canvas.hidden=true;
      if(next==='collection')renderCollection();
    }
    if(next!=='play'&&gesture&&game.state.sound)game.startAmbient?.();
    update(game.state);window.scrollTo(0,0);
  }
  function update(s:SessionState){
    if(s.mode!==previousMode){
      previousMode=s.mode;
      const walk=s.mode==='walk';
      el('hero-title').innerHTML=walk?'The Endless<br><em>Gallery<span>.</span></em>':'The Curator’s<br><em>Studio<span>.</span></em>';
      el('hero-description').textContent=walk?'Wander a living gallery of original art. Discover new works, collect your favorites, and make the walls your own.':'Step inside your own exhibition. Carry a work through the hall, find its place, and build a gallery that keeps growing.';
      el('enter-label').textContent=walk?'Enter gallery':'Enter studio';
      all<HTMLButtonElement>('[data-mode]').forEach(button=>{
        const chosen=button.dataset.mode===s.mode;button.classList.toggle('selected',chosen);button.setAttribute('aria-pressed',String(chosen));button.querySelector('.mode-state')!.innerHTML=chosen?icon('check'):'';
      });
    }
    if(s.sound!==previousSound){
      previousSound=s.sound;
      all<HTMLButtonElement>('[data-action="sound"]').forEach(button=>{button.innerHTML=glyph(s.sound?'soundOn':'soundOff')+(button.classList.contains('sound-control')?'<span>Sound '+(s.sound?'on':'off')+'</span>':'');button.setAttribute('aria-pressed',String(s.sound));button.setAttribute('aria-label',s.sound?'Mute sound':'Enable sound')});
    }
    if(previousLook!==s.look){world?.setLook(s.look);renderPortrait(s.look);previousLook=s.look}
    if(page==='play'){
      el('hud-mode').textContent=s.mode==='walk'?'ENDLESS WALK':'CURATOR STUDIO';
      el('hud-distance').textContent=Math.floor(s.distance).toLocaleString()+' m';
      el('auto-btn').setAttribute('aria-pressed',String(s.autoWalk));el('rack-btn').hidden=s.mode!=='curate';
      el('interact-label').textContent=s.mode==='walk'?'View artwork':s.selectedArt?'Hang artwork':'Pick artwork';
      el('game-hint').textContent=s.selectedArt?'Carrying “'+byId.get(s.selectedArt)?.title+'” · '+(s.nearSlot?'Hang on the '+s.side+' wall':'Walk to a frame'):!s.nearSlot?'Walk to the next frame':s.mode==='walk'?(s.nearbyArt?.title||'')+' · '+s.side+' wall':(s.nearbyArt?s.nearbyArt.title:'Open frame')+' · '+s.side+' wall';
    }else{
      el('distance-stat').innerHTML=Math.floor(s.totals.distance).toLocaleString()+'<span> m</span>';
      el('seen-stat').textContent=String(s.seen.length);el('hung-stat').textContent=String(s.totals.hung);
      const band=Math.floor(s.totals.best/100);el('next-goal').textContent=((band+1)*100).toLocaleString()+' m';
      el<HTMLProgressElement>('milestone-progress').value=s.totals.best-band*100;
    }
  }
  function artCard(art:Art){
    return '<button class="art-card" data-art="'+safe(art.id)+'"><span class="art-media"><img loading="lazy" src="'+safe(art.image)+'" alt="'+safe(art.title)+'"><span class="art-tag">'+safe(art.category)+'</span></span><span class="art-name">'+safe(art.title)+glyph('diagonal')+'</span><span class="art-credit">'+safe(art.artist)+' · '+art.year+'</span></button>';
  }
  function renderCollection(){
    const s=game.state,q=el<HTMLInputElement>('search').value.trim().toLowerCase();
    const items=arts.filter(art=>(filter==='all'||(filter==='seen'?s.seen:s.collection).includes(art.id))&&[art.title,art.artist,art.category,art.medium,art.series].join(' ').toLowerCase().includes(q));
    all<HTMLButtonElement>('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===filter)));
    el('collection-count').textContent=items.length+' '+(items.length===1?'work':'works');
    el('collection-cards').innerHTML=items.length?items.map(artCard).join(''):'<div class="empty-state"><strong>'+(q?'No matching works':filter==='seen'?'Your discoveries start in the hall.':'Your saved collection starts here.')+'</strong>'+(q?'Try another title, artist, or medium.':filter==='seen'?'Enter Endless Walk and approach a frame.':'Open any artwork and choose Save work.')+'</div>';
  }
  function renderLook(){
    const labels={skin:'Skin tone',jacket:'Jacket color',hair:'Hair color',hairStyle:'Hairstyle'};
    el('look-fields').innerHTML=(Object.keys(lookChoices) as (keyof Look)[]).map(key=>{
      const isStyle=key==='hairStyle';
      return '<div class="look-field"><span>'+labels[key]+'</span><div class="'+(isStyle?'style-options':'swatches')+'" role="group" aria-label="'+labels[key]+'">'+lookChoices[key].map(([label,value])=>'<button data-look="'+key+'" data-value="'+value+'" aria-label="'+label+'" title="'+label+'" aria-pressed="'+(game.state.look[key]===value)+'" '+(isStyle?'':'class="swatch" style="--swatch:'+value+'"')+'>'+(isStyle?label:'')+'</button>').join('')+'</div></div>';
    }).join('');
  }
  function openDialog(type:string,html:string,wide=false){
    if(page==='play'&&game.state.playing)game.pause();
    dialogType=type;dialog.classList.toggle('wide',wide);
    el('dialog-content').innerHTML=html;const title=el('dialog-content').querySelector('h2');if(title){title.id='modal-title';dialog.setAttribute('aria-labelledby','modal-title')}
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0;
  }
  function closeDialog(){
    if(dialogType==='help'&&dialogReturn==='pause'&&page==='play'){dialogReturn='resume';showPause();return}
    dialog.close();dialogType='';dialogReturn='resume';
    if(page==='play'){game.start();canvas.focus({preventScroll:true})}
    else if(gesture&&game.state.sound)game.startAmbient?.();
  }
  function showHelp(){
    dialogReturn=dialogType==='pause'?'pause':'resume';
    openDialog('help','<p class="eyebrow">GALLERY GUIDE</p><h2>How to play</h2><p>In Endless Walk, approach a frame to discover it. Open the artwork to read its label and save it. In Curator Studio, pick a work from the art rack, face a wall, and hang it.</p><ul class="control-list"><li>Walk <kbd>W A S D / ↑ ↓</kbd></li><li>Look around <kbd>Drag / ← →</kbd></li><li>Run <kbd>Shift</kbd></li><li>View, pick, or hang <kbd>E</kbd></li><li>Auto-walk / change camera <kbd>R / C</kbd></li><li>Pause <kbd>Esc</kbd></li></ul><p>On touchscreens, use the direction pad, drag the scene to look, and tap the action buttons.</p><div class="modal-buttons"><button class="button orange" data-action="close">Got it '+glyph('check')+'</button></div>');
  }
  function showPause(){
    openDialog('pause','<p class="eyebrow">WEBBIE ART FACTORY</p><h2>Walk paused.</h2><p>'+Math.floor(game.state.distance)+' m into the hall · '+game.state.seen.length+' of '+arts.length+' works discovered</p><div class="modal-buttons"><button class="button orange" data-action="close">'+glyph('play')+' Resume</button><button class="button secondary" data-action="help">Controls</button><button class="button secondary" data-page="lobby">Back to lobby</button></div>');
  }
  function showDetail(art:Art){
    detailId=art.id;const saved=game.state.collection.includes(art.id);
    openDialog('detail','<div class="detail-layout"><img class="detail-image" src="'+safe(art.image)+'" alt="'+safe(art.title)+'"><div><p class="eyebrow">'+safe(art.series.toUpperCase())+'</p><h2>'+safe(art.title)+'</h2><div class="detail-meta">'+safe(art.artist)+' · '+art.year+'</div><p>'+safe(art.description)+'</p><p>'+safe(art.medium)+'</p><div class="modal-buttons"><button class="button '+(saved?'secondary':'orange')+'" data-action="save" aria-pressed="'+saved+'">'+glyph(saved?'check':'bookmark')+(saved?'Saved · Remove':'Save work')+'</button></div></div></div>',true);
  }
  const venueSelect=el<HTMLSelectElement>('venue-select');
  function showVenue(){
    venueSelect.value=venue;document.querySelector('.hero-location span')!.textContent=venueNames[venue].toUpperCase();
    const hero=document.querySelector<HTMLElement>('.hero-image')!;
    const poster=window['WebbieVenuePosters']?.[venue];
    hero.style.backgroundImage=poster?'url("'+poster+'")':'';hero.classList.toggle('venue-preview',!!poster);
  }
  venueSelect.onchange=()=>{venue=venueSelect.value;try{localStorage.setItem('webbie.venue',venue)}catch{}showVenue()};
  showVenue();
  el<HTMLInputElement>('art-file').onchange=async e=>{
    const picker=e.target as HTMLInputElement,file=picker.files?.[0];picker.value='';if(!file)return;
    const url=URL.createObjectURL(file);
    try{
      if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Choose a JPEG, PNG, or WebP image.');
      const img=new Image();img.src=url;await img.decode();
      const c=document.createElement('canvas'),scale=Math.min(1,960/Math.max(img.width,img.height));
      c.width=Math.max(1,Math.round(img.width*scale));c.height=Math.max(1,Math.round(img.height*scale));
      const ctx=c.getContext('2d')!;ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);
      const item={id:'local-'+crypto.randomUUID(),title:file.name.replace(/\.[^.]+$/,'').slice(0,90),artist:'Your studio',category:'Imported',series:'Creator archive',medium:'Digital image',description:'Imported from your device.',year:new Date().getFullYear(),image:c.toDataURL('image/jpeg',.77),width:c.width,height:c.height};
      try{localStorage.setItem('webbie.uploads',JSON.stringify([...uploads,item]))}catch{throw Error('Device storage is full. Try a smaller image.')}
      uploads.push(item);arts.push(item);byId.set(item.id,item);world?.setArtworks(arts);
      if(dialogType==='rack'){game.chooseArt(item.id);closeDialog();notify('Ready to hang '+item.title)}else{filter='all';el<HTMLInputElement>('search').value='';renderCollection();notify('Added '+item.title+' to your art rack')}
    }catch(error){notify(error.message||'This image could not be imported.')}finally{URL.revokeObjectURL(url)}
  };
  function showRack(){
    openDialog('rack','<p class="eyebrow">CURATOR STUDIO</p><h2>Pick an artwork.</h2><p>Choose a piece to carry, then hang it on the left or right wall.</p><button class="button secondary" data-action="import">＋ Import your artwork</button><div class="rack-grid">'+arts.map(art=>'<button data-pick="'+safe(art.id)+'"><img src="'+safe(art.image)+'" alt=""><span>'+safe(art.title)+'</span></button>').join('')+'</div>',true);
  }
  function handleEvent(event:GalleryEvent){
    if(event.type==='inspect'&&event.art){showDetail(event.art);return}
    if(event.type==='choose'){showRack();return}
    if(page==='play'&&['hung','milestone','hint','discovery'].includes(event.type))notify(event.message);
  }
  function toggleCamera(){game.setCamera(game.state.camera==='first'?'third':'first');notify(game.state.camera==='first'?'First-person view':'Third-person view')}
  function toggleAuto(){game.setAutoWalk(!game.state.autoWalk);notify('Auto-walk '+(game.state.autoWalk?'on':'off'))}
  const actions:Record<string,()=>void>={
    import:()=>el<HTMLInputElement>("art-file").click(),session:()=>openDialog("session",'<p class="eyebrow">SESSION</p><h2>Solo visit</h2><p>Explore and curate at your own pace. A future companion mode could let you invite a virtual curator or another artist to walk and talk with you.</p><button class="button orange" data-action="close">Continue solo</button>'),sound:()=>game.setSound(!game.state.sound),help:showHelp,pause:showPause,close:closeDialog,rack:showRack,interact:()=>game.interact(),camera:toggleCamera,auto:toggleAuto,
    'rotate-left':()=>{previewAngle-=Math.PI/5},'rotate-right':()=>{previewAngle+=Math.PI/5},
    save:()=>{if(game.state.collection.includes(detailId))game.removeSaved(detailId);else game.collectArt(detailId);showDetail(byId.get(detailId)!);if(page==='collection')renderCollection()}
  };
  function enableGesture(){
    if(gesture)return;gesture=true;
    if(page!=='play'&&game.state.sound)game.startAmbient?.();
  }
  document.addEventListener('pointerdown',enableGesture,{once:true});
  document.addEventListener('click',e=>{
    const target=(e.target as Element).closest<HTMLButtonElement>('button');if(!target)return;
    enableGesture();const d=target.dataset;
    if(d.page){switchPage(d.page as ScreenName);return}
    if(d.enter!==undefined){switchPage('play');return}
    if(d.mode){game.setMode(d.mode as Mode);return}
    if(d.action){actions[d.action]?.();return}
    if(d.art){const art=byId.get(d.art);if(art)showDetail(art);return}
    if(d.filter){filter=d.filter;renderCollection();return}
    if(d.look&&d.value){game.setLook({[d.look]:d.value});renderLook();el('look-fields').querySelector<HTMLButtonElement>('[data-look="'+d.look+'"][data-value="'+d.value+'"]')?.focus({preventScroll:true});return}
    if(d.pick){game.chooseArt(d.pick);closeDialog();notify('Carrying '+byId.get(d.pick)?.title);return}
  });
  el('search').addEventListener('input',renderCollection);
  dialog.addEventListener('cancel',e=>{e.preventDefault();closeDialog()});
  dialog.addEventListener('click',e=>{if(e.target===dialog)closeDialog()});
  const keyMap:Record<string,string>={KeyW:'forward',ArrowUp:'forward',KeyS:'back',ArrowDown:'back',KeyA:'left',KeyD:'right',ShiftLeft:'run',ShiftRight:'run',ArrowLeft:'turnLeft',ArrowRight:'turnRight'};
  document.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    enableGesture();if(page!=='play'||dialog.open)return;
    if(keyMap[e.code]){e.preventDefault();game.control(keyMap[e.code],true);return}
    const action:Record<string,()=>void>={Escape:showPause,KeyE:()=>game.interact(),KeyR:toggleAuto,KeyC:toggleCamera,KeyM:actions.sound};
    if(action[e.code]&&!e.repeat){e.preventDefault();action[e.code]()}
  });
  document.addEventListener('keyup',e=>{if(keyMap[e.code])game.control(keyMap[e.code],false)});
  all('[data-hold]').forEach(b=>{
    const release=()=>game.control(b.dataset.hold!,false);
    b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);game.control(b.dataset.hold!,true)});
    b.addEventListener('pointerup',release);b.addEventListener('pointercancel',release);b.addEventListener('lostpointercapture',release);
  });
  window.addEventListener('blur',()=>game.clearControls());
  document.addEventListener('visibilitychange',()=>{if(document.hidden){game.clearControls();if(page==='play'&&!dialog.open)showPause()}else if(page!=='play'&&gesture&&game.state.sound)game.startAmbient?.()});
  window.addEventListener('pagehide',()=>cancelAnimationFrame(animation));
  window.addEventListener('pageshow',event=>{if(event.persisted){previousTime=0;animation=requestAnimationFrame(frame)}});
  el('shelf-cards').innerHTML=arts.slice(0,4).map(artCard).join('');
  document.querySelector('.dust')!.innerHTML=Array.from({length:18},(_,i)=>'<span style="left:'+(39+(i*11)%54)+'%;top:'+(7+(i*17)%82)+'%;animation-delay:-'+(i*.73)+'s"></span>').join('');
  if(!window['WebbieAudioAssets']?.music){all<HTMLButtonElement>('[data-action=sound]').forEach(b=>{b.disabled=true;b.title='Audio unavailable in this local build'});}drawIcons();update(game.state);animation=requestAnimationFrame(frame);
})();


