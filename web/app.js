const $ = id => document.getElementById(id);
const icons = {
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3q-1 0-1 2M12 17h.01',
  code:'M8 6l-6 6 6 6M16 6l6 6-6 6M14 3l-4 18',
  list:'M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1',
  save:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  undo:'M9 5 3 11l6 6M3 11h11q7 0 7 8',
  flip:'M4 10a8 8 0 0 1 15-2l1 1m0-5v5h-5M20 14a8 8 0 0 1-15 2l-1-1m0 5v-5h5',
  plus:'M12 4v16M4 12h16',
  person:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0'
};
const icon = key => '<svg aria-hidden="true" class="ico" viewBox="0 0 24 24"><path d="'+icons[key]+'"/></svg>';
document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)));

// Each silhouette is drawn in a 64-unit square. The second path is engraved detail.
const shapes = {
 p:['M19 50Q27 42 27 32Q17 27 22 17A11 11 0 1 1 37 32Q37 42 45 50Z','M24 33H40'],
 r:['M17 50L21 27 14 22V9H22V16H28V9H36V16H42V9H50V22L43 27 47 50Z','M20 26H44M21 31H43'],
 n:['M13 51Q14 42 27 34L32 25 21 33 14 36 8 29 20 13 20 5 30 11C49 11 54 30 50 51Z','M23 19L21 21M29 15Q46 19 43 43M14 29L15 28'],
 b:['M15 50Q29 42 26 39C7 30 26 15 30 11A4 4 0 1 1 34 11C38 15 57 30 38 39Q35 42 49 50Z','M39 18 30 29M23 38H41M25 34H39'],
 q:['M18 50 10 20 22 31 21 14 29 29 32 10 36 29 44 14 42 31 55 20 46 50Z','M18 40Q32 35 46 40M19 45Q32 41 45 45'],
 k:['M17 50C19 39 2 25 15 20Q23 17 32 26Q41 17 49 20C62 25 45 39 47 50Z','M32 5V33M25 11H39M17 40Q32 34 47 40M18 45Q32 40 46 45']
};
function piece(type,color){
  const [body,detail]=shapes[type];
  const dots=type==='q'?[[10,19],[21,13],[32,9],[44,13],[55,19]]:[];
  return `<svg aria-hidden="true" class="piece" viewBox="0 0 64 64" fill="${color==='w'?'#fffaf0':'#222935'}" stroke="#111722" stroke-width="2.7" stroke-linejoin="round" stroke-linecap="round">
    <path d="${body}"/>${dots.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="3.2"/>`).join('')}
    <path d="M11 56L15 49H49L53 56V58H11Z"/>
    <path fill="none" stroke="${color==='w'?'#151a21':'#adb9c6'}" stroke-width="2.5" d="${detail}"/>
  </svg>`;
}
const board=$('board'), names={p:'pawn',k:'king',q:'queen',b:'bishop',n:'knight',r:'rook'};
const levels={2:'Easy',5:'Medium',10:'Hard'};
let game=new Chess(), human='w', depth=5, flipped=false, selected=null, waiting=false, failed=false, generation=0;
const colorName=c=>c==='w'?'White':'Black';
const botTurn=()=>depth && game.turn()!==human && !game.game_over();
const uci=m=>m.from+m.to+(m.promotion||'');
const history=()=>game.history({verbose:true});
function drawBoard(last){
  const legal=selected?game.moves({square:selected,verbose:true}):[];
  const check=game.in_check();
  for(let i=0;i<64;i++){
    const index=flipped?63-i:i, file='abcdefgh'[index%8], rank=8-Math.floor(index/8);
    const sq=file+rank, p=game.get(sq);
    const tile=board.children[i] || board.appendChild(document.createElement('button'));
    tile.dataset.square=sq;
    tile.className='sq'+((index%8+rank)%2?' dark':'')+
      (last && [last.from,last.to].includes(sq)?' last':'')+(selected===sq?' selected':'')+
      (legal.some(m=>m.to===sq)?' target':'')+(check&&p?.type==='k'&&p.color===game.turn()?' check':'');
    tile.setAttribute('aria-label',sq+(p?' '+colorName(p.color)+' '+names[p.type]:''));
    tile.innerHTML=(i%8===0?'<i class="rank">'+rank+'</i>':'')+
      (i>=56?'<i class="file">'+file+'</i>':'')+(p?piece(p.type,p.color):'');
  }
}
const tips={
  Opening:'Develop a minor piece and check whether your king can castle safely.',
  Middlegame:'Compare two candidate moves and the strongest reply to each.',
  Endgame:'Look for passed pawns and ways to bring your king closer to them.',
  Captures:'List every capture, then calculate the recapture before you move.',
  Defense:'Identify the opponent’s immediate threat before making your own.',
  'King safety':'Check every opposing check and count the escape squares for your king.',
  'Finishing attacks':'Look at forcing checks first. Test each possible escape.'
};
let notes=[], gameId=Date.now(), chatId=0, chatBusy=false, enabled=false, recent=[];
const storageKey='sharpy.games.v1';
let saved=[], persistent=true;
try{saved=JSON.parse(localStorage.getItem(storageKey)||'[]');if(!Array.isArray(saved)) saved=[];}
catch{persistent=false;}
function persist(){
  try{localStorage.setItem(storageKey,JSON.stringify(saved));}
  catch{persistent=false;}
}
function tab(name){
  document.querySelectorAll('[data-tab]').forEach(el=>{
    const active=el.dataset.tab===name;
    el.setAttribute('aria-pressed',String(active));
    $(el.dataset.tab).hidden=!active;
  });
  if(name==='coach') $('feed').scrollTop=$('feed').scrollHeight;
  if(name==='notation') $('log').scrollTop=$('log').scrollHeight;
}
document.querySelectorAll('[data-tab]').forEach(el=>el.onclick=()=>tab(el.dataset.tab));
function add(parent,tag,text,cls=''){
  const el=document.createElement(tag);
  el.className=cls;
  el.textContent=text;
  parent.appendChild(el);
  return el;
}
function numbers(parent,values){
  const row=add(parent,'div','','numbers');
  for(const [name,value] of Object.entries(values)){
    const cell=add(row,'div','');
    add(cell,'b',value);
    add(cell,'span',name);
  }
}
function summarize(list){
  const total=list.length;
  const count=quality=>list.filter(n=>n.quality===quality).length;
  return {accuracy:total?Math.round(100*count('Best')/total)+'%':'—',
    acpl:total?Math.round(list.reduce((sum,n)=>sum+n.loss,0)/total):'—',
    blunders:count('Blunder'),mistakes:count('Mistake'),inaccuracies:count('Inaccuracy')};
}
function practice(parent,list){
  const errors=list.filter(n=>n.loss>30);
  const groups={};
  for(const n of errors) groups[n.focus]=(groups[n.focus]||0)+1;
  const focus=Object.keys(groups).sort((a,b)=>groups[b]-groups[a])[0];
  if(focus) add(parent,'div',focus+' · '+groups[focus]+' to review\n'+tips[focus],'advice');
  else if(list.length) add(parent,'div','No major slips detected. '+tips[list.at(-1).phase],'advice');
}
function review(parent,list){
  parent.replaceChildren();
  if(!list.length){
    add(parent,'p',depth?'Your move scores appear here after the first analysis.':'Choose SharpyBot as your opponent for scored game reviews.');
    return;
  }
  const s=summarize(list);
  numbers(parent,{'Accuracy':s.accuracy,'Avg. CP loss':s.acpl,'Blunders':s.blunders});
  add(parent,'p',list.length+' scored · '+s.mistakes+' mistakes · '+s.inaccuracies+' inaccuracies');
  practice(parent,list);
  add(parent,'h3','Your moves');
  for(const n of list.slice().reverse()){
    const row=add(parent,'div','','record');
    add(row,'span',Math.ceil(n.ply/2)+(n.ply%2?'. ':'… ')+n.played+' · '+n.quality);
    add(row,'span',n.played===n.alternative?'Top choice':'Try '+n.alternative);
  }
  add(parent,'p','Accuracy is the share within 10 centipawns of the engine’s choice. Scores are shallow estimates. A forced mate is valued at 10,000 cp.');
}
function recordGame(){
  if(!depth||!game.game_over()||saved.some(g=>g.id===gameId)) return;
  const result=game.in_checkmate()?(game.turn()===human?0:1):0.5;
  const prior=saved[0]?.rating??1200;
  const expected=1/(1+10**((({2:900,5:1200,10:1500})[depth]-prior)/400));
  const rating=Math.round(prior+32*(result-expected));
  saved.unshift({id:gameId,when:Date.now(),side:human,result,rating,depth,notes:[...notes],moves:game.history()});
  saved=saved.slice(0,50);
  persist();
}
$('stats').onclick=()=>{
  const panel=$('profile');
  panel.replaceChildren();
  numbers(panel,{Games:saved.length,Wins:saved.filter(g=>g.result===1).length,'Practice rating':saved[0]?.rating??1200});
  add(panel,'p',persistent?'Last 50 completed bot games on this browser.':'Storage unavailable. Results last only for this page session.');
  add(panel,'p','Practice ratings start at 1200 and use assumed bot strengths. They are not official Elo.');
  if(saved.length){
    const ratings=saved.slice(0,12).reverse().map(g=>g.rating);
    const low=Math.min(...ratings)-10, high=Math.max(...ratings);
    add(panel,'h3','Rating · '+ratings[0]+' → '+ratings.at(-1));
    const chart=add(panel,'div','','trend');
    for(const value of ratings){
      const bar=add(chart,'i','');
      bar.style.height=100*(value-low)/(high-low)+'%';
      bar.title=String(value);
    }
    add(panel,'h3','Practice focus · last 5 games');
    practice(panel,saved.slice(0,5).flatMap(g=>g.notes));
    add(panel,'h3','Game history');
    for(const g of saved){
      const entry=add(panel,'button','','record');
      add(entry,'span',new Date(g.when).toLocaleDateString()+' · '+levels[g.depth]+' · '+colorName(g.side));
      add(entry,'span',({0:'Loss',1:'Win',0.5:'Draw'})[g.result]+' · '+g.rating+' ›');
      entry.onclick=()=>{
        review(panel,g.notes);
        add(panel,'p',g.moves.map((m,i)=>(i%2?'':(1+i/2)+'. ')+m).join(' '));
        add(panel,'button','Back to profile','primary').onclick=()=>$('stats').click();
        $('dashboard').scrollTop=0;
      };
    }
  }
  if(!$('dashboard').open) $('dashboard').showModal();
};
function resetChat(){
  chatId++;chatBusy=false;recent=[];
  $('messages').replaceChildren();
  $('question').value='';
}
function controls(){
  $('question').disabled=$('submit').disabled=chatBusy||waiting;
  $('privacy').textContent=chatBusy?'Thinking…':enabled?'Send your question, board and recent chat to Gemini.':'Engine tips only · Gemini isn’t connected.';
}
function feedback(){
  const box=$('feedback'), n=notes.at(-1);
  box.replaceChildren();
  add(box,'b',n?n.played+' · '+n.quality:'SharpyBot coach');
  add(box,'span',n?(n.played===n.alternative?'You found the engine’s first choice.':'Compare '+n.alternative+' · '+n.loss+' cp lost.')+
    (n.loss>30?' '+tips[n.focus]:''):depth?'Play a move to see how it compares with the engine’s choice.':'Local game · Ask about the current position.');
  controls();
  review($('review'),notes);
}
$('ask').onsubmit=async e=>{
  e.preventDefault();
  const question=$('question').value.trim();
  if(!question||waiting||chatBusy) return;
  const id=++chatId;
  const latest=notes.at(-1);
  const local=game.in_check()&&!game.game_over()?'You’re in check. Legal replies include '+game.moves().slice(0,3).join(', ')+'.':
    latest?'For '+latest.played+', the engine preferred '+latest.alternative+'. '+tips[latest.focus]:tips.Opening;
  $('question').value='';
  add($('messages'),'div',question,'mine');
  chatBusy=true;controls();
  $('feed').scrollTop=$('feed').scrollHeight;
  let data={source:'unavailable'};
  try{
    const response=await fetch('/chat',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({message:question,moves:history().map(uci),side:depth?human:null,analysis:latest,recent}),
      signal:AbortSignal.timeout(19000)});
    if(response.ok) data=await response.json();
  }catch{}
  if(id!==chatId) return;
  if(data.reply){
    recent.push({question,answer:data.reply.slice(0,320)});
    recent=recent.slice(-2);
    add($('messages'),'div',data.reply);
  }else{
    const reason={disabled:'Gemini isn’t connected.',limit:'Coach request limit reached. Try again later.'};
    add($('messages'),'div',(reason[data.source]||'Gemini is unavailable.')+'\nEngine tip · '+local);
  }
  chatBusy=false;controls();
  $('feed').scrollTop=$('feed').scrollHeight;
};
fetch('/coach-status').then(r=>r.json()).then(data=>{enabled=data.enabled;controls();}).catch(()=>{});
tab('coach');

function render(){
  const moves=history(), over=game.game_over(), turn=game.turn();
  drawBoard(moves.at(-1));
  feedback();
  document.querySelectorAll('.player').forEach((el,i)=>{
    const c=(flipped?!i:i)?'w':'b', bot=depth&&c!==human;
    el.innerHTML=`<span class="avatar ${bot?'bot':''}">${bot?'<svg viewBox="0 0 140 130"><use href="#robot"/></svg>':icon('person')}</span>
      ${bot?'SharpyBot':depth?'You':'Player '+(c==='w'?1:2)}<em>${colorName(c)}</em>
      ${!over&&turn===c?'<span class="turn">'+(waiting?'Thinking':'To move')+'</span>':''}`;
  });
  $('mode').textContent=depth?'VS ENGINE · '+levels[depth].toUpperCase():'LOCAL GAME';
  $('status').textContent=failed?'Engine offline':game.in_checkmate()?colorName(turn==='w'?'b':'w')+' wins':over?'Draw':waiting?'Thinking…':depth?'Your move':colorName(turn)+' to move';
  $('detail').textContent=failed?'Try again or play locally.':game.in_checkmate()?'Checkmate':game.in_stalemate()?'Stalemate':game.insufficient_material()?'Insufficient material':game.in_threefold_repetition()?'Threefold repetition':over?'Fifty-move rule':waiting?'SharpyBot is searching.':game.in_check()?'Your king is in check.':!moves.length?'Select a piece to start.':'Move '+(1+Math.floor(moves.length/2))+' · '+colorName(turn)+' to play';
  $('retry').hidden=!failed;
  $('undo').disabled=!moves.length || !!(depth&&human==='b'&&moves.length===1);
  $('save').disabled=!moves.length;
  const log=$('log');
  log.innerHTML=moves.length?'':'<div class="empty">'+piece('p','b')+'No moves yet</div>';
  for(let i=0;i<moves.length;i+=2){
    log.insertAdjacentHTML('beforeend',`<div class="row"><span>${i/2+1}.</span><span class="${i===moves.length-1?'latest':''}">${moves[i].san}</span><span class="${i===moves.length-2?'latest':''}">${moves[i+1]?.san||''}</span></div>`);
  }
  log.scrollTop=log.scrollHeight;
}
async function advance(){
  selected=null;
  failed=false;
  if(chatBusy) resetChat();
  const finalMove=depth&&game.game_over()&&game.turn()!==human&&notes.at(-1)?.ply!==history().length;
  waiting=!!(botTurn()||finalMove);
  render();
  if(!waiting) return;
  const id=++generation;
  try{
    for(let attempt=0;attempt<4;attempt++){
      if(id!==generation) return;
      const response=await fetch('/analyze',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({depth,moves:history().map(uci)}),signal:AbortSignal.timeout(15000)});
      if(response.status===503 && attempt<3){
        await new Promise(resolve=>setTimeout(resolve,700));
        continue;
      }
      if(!response.ok) throw Error();
      const {move,analysis}=await response.json();
      if(id!==generation) return;
      if(analysis) notes.push(analysis);
      if(!finalMove&&!game.move({from:move.slice(0,2),to:move.slice(2,4),promotion:move[4]})) throw Error();
      break;
    }
  }catch{if(id===generation) failed=true;}
  if(id===generation){
    waiting=false;
    if(game.game_over()&&!failed){recordGame();tab('review');}
    render();
    if(!$('coach').hidden) $('feed').scrollTop=0;
  }
}
function choose(square){
  if(waiting||failed||game.game_over()) return;
  if(selected && game.moves({square:selected,verbose:true}).some(m=>m.to===square)){
    const from=selected;
    const play=promotion=>{game.move({from,to:square,promotion});advance();};
    if(game.get(from).type==='p'&&/[18]$/.test(square)){
      const modal=$('promotion'), options=modal.querySelector('div');
      options.replaceChildren();
      for(const t of ['q','r','b','n']){
        const btn=options.appendChild(document.createElement('button'));
        btn.innerHTML=piece(t,game.turn());
        btn.setAttribute('aria-label',names[t]);
        btn.onclick=()=>{modal.close();play(t);};
      }
      modal.showModal();
    }else play();
  }else{
    selected=selected!==square&&game.get(square)?.color===game.turn()?square:null;
    drawBoard(history().at(-1));
  }
}
let drag;
board.onpointerdown=e=>{
  if(e.button!==0||!e.isPrimary||waiting||failed||game.game_over()) return;
  const tile=e.target.closest('.sq');
  if(!tile) return;
  board.setPointerCapture(e.pointerId);
  drag={tile,x:e.clientX,y:e.clientY,id:e.pointerId,source:tile.dataset.square};
};
board.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId||game.get(drag.source)?.color!==game.turn()) return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!drag.active&&Math.hypot(dx,dy)<6) return;
  if(!drag.active){drag.active=true;selected=drag.source;drawBoard(history().at(-1));}
  drag.tile.style.zIndex=2;
  drag.tile.querySelector('svg').style.transform='translate('+dx+'px,'+dy+'px)';
};
board.onlostpointercapture=()=>{
  if(drag){drag.tile.style.zIndex='';drag=null;drawBoard(history().at(-1));}
};
board.onpointerup=e=>{
  if(!drag||drag.id!==e.pointerId) return;
  const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('.sq')?.dataset.square;
  const old=drag;
  old.tile.style.zIndex='';
  drag=null;
  drawBoard(history().at(-1));
  if(target&&(!old.active||target!==old.source)) choose(target);
};
board.onclick=e=>{if(e.detail===0&&e.target.dataset.square) choose(e.target.dataset.square);};
$('flip').onclick=()=>{flipped=!flipped;render();};
$('undo').onclick=()=>{
  generation++;
  if(saved[0]?.id===gameId){saved.shift();persist();}
  resetChat();
  game.undo();
  if(depth&&game.turn()!==human) game.undo();
  notes=notes.filter(n=>n.ply<=history().length);
  tab("coach");
  advance();
};
$('retry').onclick=advance;
$('help').onclick=()=>$('guide').showModal();
$('new').onclick=()=>{
  $('setup').returnValue='';
  $('warning').hidden=!history().length;
  $('setup').showModal();
};
$('level').onchange=()=>{$('side').disabled=$('level').value==='0';};
$('setup').onclose=()=>{
  if($('setup').returnValue!=='start') return;
  generation++;
  game=new Chess();
  notes=[];gameId=Date.now();resetChat();tab("coach");
  depth=Number($('level').value);
  human=!depth?'w':$('side').value==='r'?(Math.random()<.5?'w':'b'):$('side').value;
  if(!depth) tab('notation');
  flipped=human==='b';
  advance();
};
$('save').onclick=()=>{
  const result=game.in_checkmate()?(game.turn()==='w'?'0-1':'1-0'):game.game_over()?'1/2-1/2':'*';
  const name=c=>depth?(human===c?'You':'SharpyBot'):colorName(c);
  game.header('Event','SharpyBot','White',name('w'),'Black',name('b'),'Result',result);
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([game.pgn()],{type:'application/x-chess-pgn'}));
  link.download='SharpyBot.pgn';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
};
advance();
