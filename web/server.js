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

async function search(game, depth) {
  const child = promisify(execFile)(binary, [], {timeout:10000,killSignal:'SIGKILL',maxBuffer:65536});
  child.child.stdin.on('error', () => {});
  child.child.stdin.end('uci\nisready\nposition fen '+game.fen()+'\ngo depth '+depth+' movetime 1600\nquit\n');
  const {stdout} = await child;
  const move = stdout.match(/^bestmove ([a-h][1-8][a-h][1-8][nbrq]?)/m)?.[1];
  if (!move || !game.move({from:move.slice(0,2),to:move.slice(2,4),promotion:move[4]}))
    throw Error('Invalid engine reply');
  return move;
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
  if(url!=='/move'||req.method!=='POST') return send(404,'{}');
  if(req.headers['content-type']!=='application/json') return send(415,'{}');
  let body='';
  req.on('data',chunk=>{
    if(body.length<=8192) body+=chunk;
  });
  req.on('end',async()=>{
    if(body.length>8192) return send(413,'{}');
    if(busy) return send(503,'{}');
    const game=new Chess();
    let depth;
    try{
      const data=JSON.parse(body);
      depth=data.depth;
      if(![2,5,10].includes(depth)||!Array.isArray(data.moves)||data.moves.length>512) throw Error();
      for(const m of data.moves){
        if(typeof m!=='string'||!/^([a-h][1-8]){2}[nbrq]?$/.test(m)||
          !game.move({from:m.slice(0,2),to:m.slice(2,4),promotion:m[4]})) throw Error();
      }
      if(game.game_over()) throw Error();
    } catch { return send(400,'{}'); }
    busy=true;
    try { send(200,JSON.stringify({move:await search(game,depth)})); }
    catch(err){ console.error(err.message); send(502,'{}'); }
    finally {busy=false;}
  });
}
const server=http.createServer(serve);
if(require.main===module) server.listen(process.env.PORT||3000,'0.0.0.0',()=>console.log('SharpyBot on port',server.address().port));
module.exports=server;
