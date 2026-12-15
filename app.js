(() => {
  'use strict';
  const STORE_KEY = 'kallanum-policum-v1';
  const ROLE_DEFS = [
    {ml:'രാജാവ്',en:'King',points:1000,icon:'👑'},
    {ml:'പോലീസ്',en:'Police',points:500,icon:'👮'},
    {ml:'കള്ളൻ',en:'Thief',points:0,icon:'🕵️'},
    {ml:'മന്ത്രി',en:'Minister',points:800,icon:'📜'},
    {ml:'രാജ്ഞി',en:'Queen',points:900,icon:'👸'},
    {ml:'സേനാപതി',en:'Commander',points:700,icon:'🛡️'},
    {ml:'ഭടൻ',en:'Soldier',points:600,icon:'⚔️'},
    {ml:'സേവകൻ',en:'Servant',points:400,icon:'🪷'},
    {ml:'വൈദ്യൻ',en:'Doctor',points:300,icon:'🌿'},
    {ml:'കവി',en:'Poet',points:250,icon:'✍️'},
    {ml:'കർഷകൻ',en:'Farmer',points:200,icon:'🌾'},
    {ml:'ദൂതൻ',en:'Messenger',points:150,icon:'📯'}
  ];
  const app = document.getElementById('app');
  const toastEl = document.getElementById('toast');
  let toastTimer;
  app.addEventListener('click',event=>{if(event.target.closest('[data-restart-game]'))newGame();});
  let data = loadData();
  let phase = 'setup';
  let roles = [];
  let currentIndex = 0;
  let roundScores = [];
  let decision = null;
  let scratching = false;
  let scratchReady = false;
  let resetNotice = '';

  function cleanPlayerList(list) {
    return Array.isArray(list) ? list.slice(0,12).map((p,i) => ({name: String(p.name ?? '').slice(0,40), total: Math.max(0, Number(p.total)||0)})) : [];
  }
  function loadData(){
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
      if (!saved || !Array.isArray(saved.players)) return {players:[{name:'Player 1',total:0},{name:'Player 2',total:0},{name:'Player 3',total:0}],completed:0,started:false,inProgress:false,roundsPerSet:10,selectedRoles:null,roleSelectionCount:0};
      const roundsPerSet=Math.min(50,Math.max(1,Number(saved.roundsPerSet)||10));
      return {players:cleanPlayerList(saved.players),completed:Math.min(roundsPerSet,Math.max(0,Number(saved.completed)||0)),started:!!saved.started,inProgress:!!saved.inProgress,roundsPerSet,selectedRoles:Array.isArray(saved.selectedRoles)?saved.selectedRoles: null,roleSelectionCount:Math.max(0,Number(saved.roleSelectionCount)||0)};
    } catch (_) { return {players:[{name:'Player 1',total:0},{name:'Player 2',total:0},{name:'Player 3',total:0}],completed:0,started:false,inProgress:false,roundsPerSet:10,selectedRoles:null,roleSelectionCount:0}; }
  }
  function persist(){
    try { localStorage.setItem(STORE_KEY, JSON.stringify({players:data.players.map(p=>({name:p.name,total:p.total})),completed:data.completed,started:data.started,inProgress:data.inProgress,roundsPerSet:data.roundsPerSet,selectedRoles:data.selectedRoles||null,roleSelectionCount:data.roleSelectionCount||0})); }
    catch(_){ showToast('Could not save on this browser. Keep the page open.'); }
  }
  function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  function title(eyebrow, heading, lead=''){return `<div class="eyebrow">${eyebrow}</div><h2 class="title">${heading}</h2>${lead?`<p class="lead">${lead}</p>`:''}`;}
  function restartButton(){return `<div class="undo-row"><button class="undo-btn" type="button" data-restart-game>↻ Restart game / കളി വീണ്ടും തുടങ്ങുക</button></div>`;}
  function showToast(text){toastEl.textContent=text;toastEl.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toastEl.classList.remove('show'),2600);}
  function roleSet(){return ROLE_DEFS.slice(0,data.players.length);}
  function resetRoleSelection(){data.selectedRoles=roleSet().map(r=>r.en);data.roleSelectionCount=data.players.length;}
  function ensureRoleSelection(){
    if(!Array.isArray(data.selectedRoles)||Number(data.roleSelectionCount)!==data.players.length){resetRoleSelection();persist();return;}
    const chosen=new Set(data.selectedRoles.filter(id=>ROLE_DEFS.some(r=>r.en===id)));
    chosen.add('Police');chosen.add('Thief');
    if(chosen.size>data.players.length){
      const trimmed=['Police','Thief'];
      for(const role of ROLE_DEFS){if(role.en!=='Police'&&role.en!=='Thief'&&chosen.has(role.en)&&trimmed.length<data.players.length)trimmed.push(role.en);}
      data.selectedRoles=trimmed;
    }else data.selectedRoles=ROLE_DEFS.filter(r=>chosen.has(r.en)).map(r=>r.en);
    data.roleSelectionCount=data.players.length;
  }
  function selectedRoleSet(){return ROLE_DEFS.filter(r=>data.selectedRoles.includes(r.en));}
  function normalizedName(s){return s.trim().toLocaleLowerCase();}
  function validatePlayers(){
    const names=data.players.map(p=>p.name.trim());
    if(names.some(n=>!n)){showToast('Enter a name for every player · എല്ലാവർക്കും പേര് നൽകുക');return false;}
    if(new Set(names.map(normalizedName)).size!==names.length){showToast('Names must be unique · പേരുകൾ വ്യത്യസ്തമായിരിക്കണം');return false;}
    if(names.length<3||names.length>12){showToast('Choose 3 to 12 players · 3 മുതൽ 12 വരെ കളിക്കാർ');return false;}
    return true;
  }
  function renderSetup(){
    phase='setup';
    ensureRoleSelection();
    const rows=data.players.map((p,i)=>`<div class="player-row"><div class="player-number">${String(i+1).padStart(2,'0')}</div><input class="player-input" type="text" maxlength="40" autocomplete="off" aria-label="Player ${i+1} name" placeholder="Player ${i+1} · കളിക്കാരൻ ${i+1}" value="${esc(p.name)}" data-player="${i}"><button class="icon-btn remove-player" type="button" aria-label="Remove player ${i+1}" data-remove="${i}" ${data.players.length<=3?'disabled':''}>×</button></div>`).join('');
    const startLogo=!data.started?'<div class="setup-logo"><img src="logo.png" alt="കള്ളനും പോലീസും · Kallanum Policum" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><div class="logo-fallback" hidden>കള്ളനും പോലീസും<br>Kallanum Policum</div></div>':'';
    app.innerHTML=`${startLogo}${title('SET UP · തയ്യാറാക്കൂ','കള്ളനും പോലീസും','Add 3–12 players. Each player gets one secret role, shuffled every round.')}<div class="section-head"><h2>Players <span class="bilingual">കളിക്കാർ</span></h2><span class="count">${data.players.length} / 12</span></div><div class="players">${rows}</div><button class="add-btn" id="addPlayer" type="button" ${data.players.length>=12?'disabled':''}>Add player / കളിക്കാരനെ ചേർക്കുക</button><div class="rule-note"><div><b>Choose roles after entering names.</b> Police and Thief are always included.<br><span lang="ml">പേരുകൾ നൽകിയ ശേഷം വേഷങ്ങൾ തിരഞ്ഞെടുക്കൂ. പോലീസും കള്ളനും എപ്പോഴും ഉൾപ്പെടും.</span></div></div><div class="section-head"><h2>Rounds per set <span class="bilingual">റൗണ്ടുകൾ</span></h2><div style="display:flex;align-items:center;gap:8px"><button class="icon-btn setting-step" type="button" data-setting="roundsPerSet" data-change="-1" aria-label="Decrease rounds per set" ${data.started||data.roundsPerSet<=1?'disabled':''}>−</button><span class="count" id="roundsValue">${data.roundsPerSet}</span><button class="icon-btn setting-step" type="button" data-setting="roundsPerSet" data-change="1" aria-label="Increase rounds per set" ${data.started||data.roundsPerSet>=50?'disabled':''}>+</button></div></div><button class="primary-btn" id="chooseRoles" type="button">Choose roles / റോളുകൾ തിരഞ്ഞെടുക്കൂ →</button>${data.started?'<button class="quiet-btn" id="resetGame" style="width:100%;margin-top:10px" type="button">New game / പുതിയ കളി</button>':''}`;
    app.querySelectorAll('.player-input').forEach(input=>input.addEventListener('input',e=>{data.players[Number(e.target.dataset.player)].name=e.target.value;persist();}));
    app.querySelectorAll('.remove-player').forEach(btn=>btn.addEventListener('click',()=>{if(data.players.length<=3)return;data.players.splice(Number(btn.dataset.remove),1);resetRoleSelection();persist();renderSetup();}));
    document.getElementById('addPlayer').addEventListener('click',()=>{if(data.players.length<12){data.players.push({name:'',total:0});resetRoleSelection();persist();renderSetup();app.querySelector(`[data-player="${data.players.length-1}"]`).focus();}});
    app.querySelectorAll('.setting-step').forEach(btn=>btn.addEventListener('click',()=>{if(data.started)return;const delta=Number(btn.dataset.change);data.roundsPerSet=Math.max(1,Math.min(50,(Number(data.roundsPerSet)||1)+delta));persist();renderSetup();}));
    document.getElementById('chooseRoles').addEventListener('click',()=>{if(!validatePlayers())return;ensureRoleSelection();renderRolePicker();});
    const reset=document.getElementById('resetGame'); if(reset)reset.addEventListener('click',newGame);
  }
  function renderRolePicker(){
    phase='roleSelect';
    ensureRoleSelection();
    const selectedCount=data.selectedRoles.length;
    const full=selectedCount>=data.players.length;
    const rows=ROLE_DEFS.map((role,i)=>{
      const required=role.en==='Police'||role.en==='Thief';
      const selected=data.selectedRoles.includes(role.en);
      const disabled=!required&&!selected&&full;
      const status=required?'Locked · നിർബന്ധം':selected?'Selected · തിരഞ്ഞെടുത്തു':'Optional · ഐച്ഛികം';
      const control=required?`<button class="icon-btn" type="button" disabled aria-label="${esc(role.en)} is locked and selected">✓</button>`:`<button class="icon-btn role-toggle" type="button" data-role="${esc(role.en)}" aria-label="${selected?'Remove':'Add'} ${esc(role.en)}" ${disabled?'disabled':''}>${selected?'−':'+'}</button>`;
      return `<div class="score-row"><div class="score-rank">${String(i+1).padStart(2,'0')}</div><div><div class="score-name">${role.ml} / ${role.en}</div><div class="score-role">${status}</div></div><div class="score-total">${role.points}</div>${control}</div>`;
    }).join('');
    app.innerHTML=`${title('ROLE SELECTION · റോളുകൾ','Choose roles / റോളുകൾ തിരഞ്ഞെടുക്കൂ','Select exactly one role for each player. Police and Thief are always selected and locked.')}<div class="section-head"><h2>Roles / വേഷങ്ങൾ</h2><span class="count">${selectedCount} / ${data.players.length} selected · തിരഞ്ഞെടുത്തു</span></div><div class="score-list">${rows}</div><div class="rule-note"><div>When all slots are filled, remove a selected role before adding another.<br><span lang="ml">എല്ലാ സ്ഥാനങ്ങളും നിറഞ്ഞാൽ, മറ്റൊന്ന് ചേർക്കുന്നതിന് മുമ്പ് തിരഞ്ഞെടുത്ത വേഷം നീക്കുക.</span></div></div><button class="primary-btn" id="startGame" type="button" ${selectedCount!==data.players.length?'disabled':''}>Start / തുടങ്ങുക →</button><button class="quiet-btn" id="backToPlayers" style="width:100%;margin-top:10px" type="button">Edit player names / പേരുകൾ തിരുത്തുക</button>`;
    app.querySelectorAll('.role-toggle').forEach(btn=>btn.addEventListener('click',()=>{
      const id=btn.dataset.role;
      const selected=new Set(data.selectedRoles);
      if(selected.has(id)){selected.delete(id);}else if(selected.size<data.players.length){selected.add(id);}
      data.selectedRoles=ROLE_DEFS.filter(r=>selected.has(r.en)).map(r=>r.en);
      persist();renderRolePicker();
    }));
    document.getElementById('startGame').addEventListener('click',()=>{
      if(data.selectedRoles.length!==data.players.length)return;
      if(!validatePlayers())return;
      if(!data.started){data.started=true;data.completed=0;data.players.forEach(p=>p.total=0);}
      persist();startRound();
    });
    document.getElementById('backToPlayers').addEventListener('click',renderSetup);
  }
  function shuffle(array){for(let i=array.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[array[i],array[j]]=[array[j],array[i]];}return array;}
  function startRound(){
    if(!validatePlayers())return;
    if(data.completed>=data.roundsPerSet){renderGameOver();return;}
    ensureRoleSelection();if(data.selectedRoles.length!==data.players.length){renderRolePicker();return;}roles=shuffle(selectedRoleSet().map(r=>({...r}))); currentIndex=0;roundScores=[];decision=null;phase='passing';data.inProgress=true;persist();renderPass();
  }
  function renderPass(){
    phase='passing'; scratchReady=false; scratching=false;
    const player=data.players[currentIndex];
    app.innerHTML=`${title(`ROUND ${data.completed+1} OF ${data.roundsPerSet} · റൗണ്ട് ${data.completed+1} / ${data.roundsPerSet}`,'Pass the phone','Only the named player should look. Keep the screen angled away from everyone else.')}<div class="pass-bubble"><strong>Give the phone to ${esc(player.name)}</strong><span>${esc(player.name)}-ന് ഫോൺ നൽകുക</span></div><div class="progress-track" aria-label="Reveal progress"><div class="progress-fill" style="width:${(currentIndex/data.players.length)*100}%"></div></div><div class="progress-label">Player ${currentIndex+1} of ${data.players.length} · കളിക്കാരൻ ${currentIndex+1} / ${data.players.length}</div><p class="lead" style="text-align:center;margin:18px 0 10px">Scratch the card to reveal your secret role.<br><span lang="ml">രഹസ്യ വേഷം കാണാൻ കാർഡ് ചുരണ്ടുക.</span></p><div class="scratch-wrap" id="scratchWrap"><div class="role-under"><div class="role-seal">SECRET ROLE · രഹസ്യ വേഷം</div><div class="role-ml" lang="ml">${roles[currentIndex].ml}</div><div class="role-en">${roles[currentIndex].en}</div><div class="points">${roles[currentIndex].points} points · പോയിന്റ്</div></div><canvas id="scratchCanvas" aria-label="Scratch this card to reveal your role"></canvas></div><p class="scratch-hint" id="scratchHint">Use your finger or mouse · <b>ചുരണ്ടി തുറക്കൂ</b></p><button class="done-btn" id="doneBtn" type="button" disabled>Done / കഴിഞ്ഞു ✓</button>${restartButton()}`;
    prepareScratch();
    document.getElementById('doneBtn').addEventListener('click',nextPlayer);
  }
  function prepareScratch(){
    const canvas=document.getElementById('scratchCanvas');if(!canvas)return;
    const wrap=document.getElementById('scratchWrap');const rect=wrap.getBoundingClientRect();const dpr=Math.min(window.devicePixelRatio||1,1.5);
    canvas.width=Math.max(1,Math.round(rect.width*dpr));canvas.height=Math.max(1,Math.round(rect.height*dpr));
    const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.scale(dpr,dpr);
    const w=rect.width,h=rect.height;
    const grad=ctx.createLinearGradient(0,0,w,h);grad.addColorStop(0,'#d5d9cc');grad.addColorStop(.5,'#b9c3ae');grad.addColorStop(1,'#a8b7a4');ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
    ctx.save();ctx.strokeStyle='#ffffff50';ctx.lineWidth=1;
    for(let x=-h;x<w;x+=22){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+h,h);ctx.stroke();}ctx.restore();
    ctx.fillStyle='#355444';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='800 18px system-ui, sans-serif';ctx.fillText('SCRATCH HERE · ഇവിടെ ചുരണ്ടുക',w/2,h/2-4);
    ctx.font='700 12px system-ui, sans-serif';ctx.fillText('SCRATCH TO REVEAL',w/2,h/2+36);
    canvas.style.width='100%';canvas.style.height='100%';
    let lastCheck=0;
    function point(e){const r=canvas.getBoundingClientRect();return {x:(e.clientX-r.left),y:(e.clientY-r.top)};}
    function begin(e){e.preventDefault();scratching=true;try{canvas.setPointerCapture(e.pointerId);}catch(_){}const p=point(e);ctx.globalCompositeOperation='destination-out';ctx.beginPath();ctx.arc(p.x,p.y,24,0,Math.PI*2);ctx.fill();}
    function move(e){if(!scratching)return;e.preventDefault();const p=point(e);ctx.globalCompositeOperation='destination-out';ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=48;ctx.beginPath();ctx.moveTo(move.lastX??p.x,move.lastY??p.y);ctx.lineTo(p.x,p.y);ctx.stroke();move.lastX=p.x;move.lastY=p.y;const now=Date.now();if(now-lastCheck>220){lastCheck=now;checkProgress(ctx,canvas);}}
    function end(e){if(!scratching)return;scratching=false;move.lastX=undefined;move.lastY=undefined;checkProgress(ctx,canvas);}
    canvas.addEventListener('pointerdown',begin,{passive:false});canvas.addEventListener('pointermove',move,{passive:false});canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',end);canvas.addEventListener('lostpointercapture',end);
    function checkProgress(context,can,force){if(scratchReady)return;const data=context.getImageData(0,0,can.width,can.height).data;let clear=0,total=0;const stride=16;for(let i=3;i<data.length;i+=4*stride){total++;if(data[i]<100)clear++;}if(force||clear/total>.34){scratchReady=true;can.style.transition='opacity .24s ease';can.style.opacity='0';document.getElementById('doneBtn').disabled=false;const hint=document.getElementById('scratchHint');if(hint)hint.innerHTML='Role revealed · Your turn is private · <b>വേഷം കണ്ടോ? തീർന്നാൽ Done അമർത്തുക.</b>';}}
  }
  function nextPlayer(){if(!scratchReady)return;if(currentIndex<data.players.length-1){currentIndex++;renderPass();}else{phase='police';renderPolice();}}
  function renderPolice(){
    phase='police';const pi=roles.findIndex(r=>r.en==='Police');const police=data.players[pi];
    app.innerHTML=`${title(`ROUND ${data.completed+1} OF ${data.roundsPerSet} · റൗണ്ട് ${data.completed+1} / ${data.roundsPerSet}`,'Police, make your guess','The Police is the only role shown now. Say aloud who you think the Thief is.')}<div class="police-card"><small>POLICE · പോലീസ്</small><div class="person">${esc(police.name)}</div></div><div class="question">Who do you think is the Thief?<span class="bilingual" lang="ml">കള്ളൻ ആരാണെന്ന് നിങ്ങൾ കരുതുന്നു?</span></div><div class="guess-buttons"><button class="yes-btn" type="button" data-result="yes">Yes, correct<span>ശരി · പോലീസ് കണ്ടെത്തി</span></button><button class="no-btn" type="button" data-result="no">No, wrong<span>തെറ്റ് · കണ്ടെത്തിയില്ല</span></button></div><div class="rule-note"><div>Police says their guess aloud, then tap the matching result. A confirmation comes before the scores are shown.<br><span lang="ml">പോലീസ് പേര് പറയുക, ശേഷം ശരിയായ ഫലം തിരഞ്ഞെടുക്കുക.</span></div></div><div class="undo-row"><button class="undo-btn" id="cancelRound" type="button">Cancel this round / റൗണ്ട് റദ്ദാക്കുക</button></div>${restartButton()}`;
    app.querySelectorAll('[data-result]').forEach(b=>b.addEventListener('click',()=>confirmDecision(b.dataset.result)));
    document.getElementById('cancelRound').addEventListener('click',()=>{if(confirm('Cancel this unfinished round? No points will be awarded. / ഈ റൗണ്ട് റദ്ദാക്കട്ടേ?')){data.inProgress=false;persist();renderResume(true);}});
  }
  function confirmDecision(result){
    const yes=result==='yes';const message=yes?'Confirm: the Police guessed correctly? / പോലീസ് ശരിയായി കണ്ടെത്തിയോ?':'Confirm: the Police guessed incorrectly? / പോലീസ് തെറ്റായി കണ്ടെത്തിയോ?';
    if(!confirm(message))return;
    decision=result;const policeIndex=roles.findIndex(r=>r.en==='Police');const thiefIndex=roles.findIndex(r=>r.en==='Thief');
    roundScores=roles.map((role,i)=>{if(!yes&&i===policeIndex)return 0;if(!yes&&i===thiefIndex)return 500;return role.points;});
    roundScores.forEach((score,i)=>data.players[i].total+=score);
    data.completed++;data.inProgress=false;persist();renderResults();
  }
  function renderResults(){
    phase='results';
    const rows=roles.map((r,i)=>({name:data.players[i].name,role:r,points:roundScores[i],total:data.players[i].total})).sort((a,b)=>b.total-a.total||a.name.localeCompare(b.name));
    const list=rows.map((x,i)=>`<div class="score-row"><div class="score-rank">${i+1}</div><div><div class="score-name">${esc(x.name)}</div><div class="score-role">${x.role.ml} / ${x.role.en} · ${x.role.points} base</div></div><div class="score-round">+${x.points}</div><div class="score-total">${x.total}</div></div>`).join('');
    const outcome=decision==='yes'?'Police guessed correctly · പോലീസ് ശരിയായി കണ്ടെത്തി':'Police guessed wrong · പോലീസ് തെറ്റായി കണ്ടെത്തി';
    const last=data.completed>=data.roundsPerSet;
    app.innerHTML=`${title(outcome,`Round ${data.completed} of ${data.roundsPerSet}`,'Here are the revealed roles, points for this round and running totals.')}<div class="score-head"><span>Player / കളിക്കാരൻ</span><span>Round +</span><span>Total</span></div><div class="score-list round-results">${list}</div><div class="undo-row"><button class="undo-btn" id="undoDecision" type="button">↶ Undo decision / തീരുമാനം മാറ്റുക</button></div>${last?'<button class="primary-btn" id="toWinner" type="button">See the winner / വിജയിയെ കാണുക →</button>':'<button class="primary-btn" id="nextRound" type="button">Next round / അടുത്ത റൗണ്ട് →</button>'}${restartButton()}`;
    document.getElementById('undoDecision').addEventListener('click',undoDecision);
    if(last)document.getElementById('toWinner').addEventListener('click',renderGameOver);
    else document.getElementById('nextRound').addEventListener('click',startRound);
  }
  function undoDecision(){
    if(!roundScores.length)return;
    roundScores.forEach((score,i)=>data.players[i].total=Math.max(0,data.players[i].total-score));
    data.completed=Math.max(0,data.completed-1);data.inProgress=true;persist();roundScores=[];decision=null;renderPolice();showToast('Decision undone. Choose the result again.');
  }
  function renderGameOver(){
    phase='over';data.inProgress=false;persist();
    const sorted=data.players.map(p=>({...p})).sort((a,b)=>b.total-a.total||a.name.localeCompare(b.name));
    const best=sorted[0]?.total??0;
    const winners=sorted.filter(p=>p.total===best).map(p=>p.name);
    const board=sorted.map((p,i)=>`<div class="score-row${p.total===best?' winner':''}"><div class="score-rank">${i+1}</div><div><div class="score-name">${esc(p.name)}${p.total===best?' · Winner':''}</div><div class="score-role">${i===0?'Top score · ഉയർന്ന സ്കോർ':`Rank ${i+1} · സ്ഥാനം ${i+1}`}</div></div><div class="score-numbers"><div class="score-total">${p.total}</div><div class="score-round">points · പോയിന്റ്</div></div></div>`).join('');
    const winnerText=winners.length>1?`Joint winners: ${winners.map(esc).join(' & ')}`:esc(winners[0]||'');
    app.innerHTML=`${title('GAME COMPLETE · കളി പൂർത്തിയായി','Game complete!','Here is the final ranked leaderboard.')}<div class="winner-box"><h2>${winners.length>1?'Joint winners!':'Winner!'}</h2><div class="winner-names">${winnerText}</div><p>${best} points · പോയിന്റ്</p></div><div class="score-head final-head"><span>Final leaderboard · അന്തിമ പട്ടിക</span><span>Score</span></div><div class="score-list final-list">${board}</div><div class="button-row"><button class="primary-btn" id="newGame" type="button">Restart game / കളി വീണ്ടും തുടങ്ങുക</button><button class="quiet-btn" id="newPlayers" type="button">New players / പുതിയ കളിക്കാർ</button></div>`;
    document.getElementById('newGame').addEventListener('click',newGame);
    document.getElementById('newPlayers').addEventListener('click',newPlayers);
  }
  function newGame(){if(!confirm('Start a new game? Scores will reset to zero. You can review players and change rounds before starting. / പുതിയ കളി തുടങ്ങട്ടേ? എല്ലാ സ്കോറുകളും പൂജ്യമാകും. തുടങ്ങുന്നതിന് മുമ്പ് കളിക്കാരെയും റൗണ്ടുകളുടെ എണ്ണവും മാറ്റാം.'))return;data.players.forEach(p=>p.total=0);data.completed=0;data.started=false;data.inProgress=false;roles=[];currentIndex=0;roundScores=[];decision=null;persist();renderSetup();}
  function newPlayers(){const roundsPerSet=data.roundsPerSet;data={players:[{name:'',total:0},{name:'',total:0},{name:'',total:0}],completed:0,started:false,inProgress:false,roundsPerSet,selectedRoles:null,roleSelectionCount:0};resetRoleSelection();roles=[];persist();renderSetup();app.querySelector('.player-input')?.focus();}
  function renderResume(interrupted=false){
    phase='resume';roles=[];currentIndex=0;roundScores=[];decision=null;
    if(data.completed>=data.roundsPerSet){renderGameOver();return;}
    const round=data.completed+1;
    app.innerHTML=`${title('SAFE TO PASS · സുരക്ഷിതമായി തുടരാം',`Ready for round ${round}`,'Progress is saved on this device. Secret roles are never saved, so this screen is safe to show after reload.')}<div class="notice">${interrupted?'An unfinished round was reset to protect the hidden roles. Start this round again. / രഹസ്യ വേഷങ്ങൾ സംരക്ഷിക്കാൻ പൂർത്തിയാകാത്ത റൗണ്ട് പുനഃസജ്ജമാക്കി.':'All finished rounds and running scores are saved. Roles from a previous round are not shown again after reload. / പൂർത്തിയായ റൗണ്ടുകളും സ്കോറുകളും സംരക്ഷിച്ചു; പഴയ വേഷങ്ങൾ വീണ്ടും കാണിക്കില്ല.'}</div><div class="round-chip">Round ${round} of ${data.roundsPerSet} · റൗണ്ട് ${round} / ${data.roundsPerSet}</div><div class="section-head"><h2>Running scores <span class="bilingual">നിലവിലെ സ്കോർ</span></h2></div><div class="score-list resume-list">${data.players.slice().sort((a,b)=>b.total-a.total).map((p,i)=>`<div class="score-row"><div class="score-rank">${i+1}</div><div class="score-name">${esc(p.name)}</div><div class="score-numbers"><div class="score-total">${p.total}</div><div class="score-round">points</div></div></div>`).join('')}</div><button class="primary-btn" id="resumeRound" type="button">Start round ${round} / റൗണ്ട് തുടങ്ങുക →</button><button class="quiet-btn" id="editPlayers" style="width:100%;margin-top:10px" type="button">Edit players / കളിക്കാരെ തിരുത്തുക</button>${restartButton()}`;
    document.getElementById('resumeRound').addEventListener('click',startRound);
    document.getElementById('editPlayers').addEventListener('click',()=>{data.started=true;data.inProgress=false;persist();renderSetup();});
  }
  function safeOnBack(){
    if(phase==='passing'){
      // A browser back action must never bring back a revealed card. Restart the current player's scratch card.
      renderPass();showToast('Card covered again · കാർഡ് വീണ്ടും മറച്ചു');
    } else if(phase==='results'){
      // Result roles are memory-only; hide them on a history navigation.
      renderResume(false);showToast('Roles hidden for privacy · വേഷങ്ങൾ മറച്ചു');
    } else if(phase==='police'){
      renderPolice();
    }
    try{history.pushState({kallanum:true},'',location.href);}catch(_){}
  }
  window.addEventListener('popstate',safeOnBack);
  window.addEventListener('pageshow',event=>{if(event.persisted){if(phase==='passing')renderPass();else if(phase==='results')renderResume(false);}});
  try{history.pushState({kallanum:true},'',location.href);}catch(_){}
  // Reload recovery: no role assignments or round-role details are stored in localStorage.
  if(data.started){const interrupted=data.inProgress;data.inProgress=false;persist();renderResume(interrupted);}else renderSetup();
  const splash=document.getElementById('splash');
  let splashClosed=false;
  function closeSplash(){if(splashClosed)return;splashClosed=true;splash.classList.add('is-leaving');setTimeout(()=>splash.remove(),320);}
  splash.addEventListener('pointerdown',closeSplash,{once:true});
  splash.querySelector('.splash-skip').addEventListener('click',closeSplash,{once:true});
  const reducedMotion=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const splashDuration=reducedMotion?550:1700;
  const splashElapsed=performance.now()-(window.__splashStartedAt||performance.now());
  setTimeout(closeSplash,Math.max(0,splashDuration-splashElapsed));
})();
