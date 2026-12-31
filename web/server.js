const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const {execFile} = require('node:child_process');
const {promisify} = require('node:util');
const {Chess} = require('./chess.js');
const binary = process.env.ENGINE_PATH || path.resolve(__dirname, '../engine', process.platform === 'win32' ? 'engine.exe' : 'engine');
const files = {'/':'index.html','/style.css':'style.css','/app.js':'app.js','/chess.js':'chess.js'};
const types = {html:'text/html',css:'text/css',js:'text/javascript'};
let busy = false;

const coach=require('./coach.js');
const asMove=m=>({from:m.slice(0,2),to:m.slice(2,4),promotion:m[4]});

async function evaluate(positions){
  // One process and transposition table per request, even for multiple positions.
  const child=promisify(execFile)(binary,[],{
    timeout:12000,killSignal:'SIGKILL',maxBuffer:65536,
    env:{PATH:process.env.PATH,SystemRoot:process.env.SystemRoot}
  });
  child.child.stdin.on('error',()=>{});
  const commands=positions.map(([fen,depth])=>'position fen '+fen+'\ngo depth '+depth+' movetime 1600\n');
  child.child.stdin.end('uci\nisready\n'+commands.join('')+'quit\n');
  const {stdout}=await child;
  const sections=stdout.replace(/\r/g,'').split(/^bestmove /m);
  return positions.map((_,i)=>{
    const best=sections[i+1]?.split('\n')[0].trim();
    const lines=[...sections[i].matchAll(/^info depth (\d+) score (cp|mate) (-?\d+) .* pv (\S+)/gm)];
    const scores=lines.map(([,d,type,v,pv])=>({depth:+d,score:type==='cp'?+v:Math.sign(+v)*10000,pv}));
    if(!best || !scores.length) throw Error('No engine score');
    return {best,scores};
  });
}

async function search(game,depth,analyze){
  const over=game.game_over();
  const positions=[];
  let previous,played,phase;
  if(analyze && game.history().length){
    const ply=game.history().length;
    played=game.undo();
    previous=new Chess(game.fen());
    phase=game.fen().split(' ')[0].replace(/[^nbrq]/gi,'').length<=4?'Endgame':ply<=20?'Opening':'Middlegame';
    positions.push([game.fen(),5]);
    game.move(played);
  }
  if(!over) positions.push([game.fen(),played?Math.max(5,depth):depth]);
  const results=await evaluate(positions);
  const current=over?null:results.pop();
  const result={};
  if(played){
    const prior=results[0];
    const alternative=previous.move(asMove(prior.best));
    if(!alternative) throw Error('Invalid suggestion');
    const before=prior.scores.at(-1);
    const after=over?(game.in_checkmate()?10000:0):
      -(current.scores.find(s=>s.depth===Math.max(1,before.depth-1))||current.scores.at(-1)).score;
    result.analysis=coach.assess(before.score,after,played.san,alternative.san,phase,game.history().length);
  }
  if(current){
    const choice=current.scores.find(s=>s.depth===depth)?.pv||current.best;
    if(!game.move(asMove(choice))) throw Error('Invalid engine reply');
    result.move=choice;
  }
  return result;
}

function serve(req,res) {
  function send(code, data, type='application/json') {
    res.writeHead(code, {'Content-Type':type+'; charset=utf-8','X-Content-Type-Options':'nosniff',
      'Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"});
    res.end(data);
  }
  const url = req.url.split('?')[0];
  if(req.method==='GET' && Object.hasOwn(files,url)){
    const name=files[url];
    return send(200,fs.readFileSync(path.join(__dirname,name)),types[name.split('.').pop()]);
  }
  if(url==='/coach-status'&&req.method==='GET') return send(200,JSON.stringify({enabled:coach.enabled}));
  if(!['/move','/analyze','/chat'].includes(url)||req.method!=='POST') return send(404,'{}');
  if(req.headers['content-type']!=='application/json') return send(415,'{}');
  req.setEncoding('utf8');
  let body='';
  req.on('data',chunk=>{
    if(body.length<=8192) body+=chunk;
  });
  req.on('end',async()=>{
    if(body.length>8192) return send(413,'{}');
    if(busy&&url!=='/chat') return send(503,'{}');
    const game=new Chess();
    let depth,data;
    try{
      data=JSON.parse(body);
      depth=data.depth;
      if((url!=="/chat" && ![2,5,10].includes(depth))||!Array.isArray(data.moves)||data.moves.length>512) throw Error();
      for(const m of data.moves){
        if(typeof m!=='string'||!/^([a-h][1-8]){2}[nbrq]?$/.test(m)||
          !game.move({from:m.slice(0,2),to:m.slice(2,4),promotion:m[4]})) throw Error();
      }
      if(game.game_over() && url==='/move') throw Error();
    } catch { return send(400,'{}'); }
    if(url==='/chat'){
      const reply=await coach.chat(game,data);
      return send(reply.source==='invalid'?400:200,JSON.stringify(reply));
    }
    busy=true;
    try { send(200,JSON.stringify(await search(game,depth,url==='/analyze'))); }
    catch(err){ console.error(err.message); send(502,'{}'); }
    finally {busy=false;}
  });
}
const server=http.createServer(serve);
if(require.main===module) server.listen(process.env.PORT||3000,'0.0.0.0',()=>console.log('SharpyBot on port',server.address().port));
module.exports=server;
