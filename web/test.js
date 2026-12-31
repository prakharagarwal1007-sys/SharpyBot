const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Readable}=require('node:stream');
const server=require('./server.js');
const {Chess}=require('./chess.js');

function request(moves,depth=5,url="/move",extra={}){
  return new Promise(resolve=>{
    const req=Readable.from([JSON.stringify({depth,moves,...extra})]);
    Object.assign(req,{url,method:'POST',headers:{'content-type':'application/json'}});
    let code;
    server.emit('request',req,{
      writeHead(status){code=status;},
      end(data){resolve({code,...JSON.parse(data)});}
    });
  });
}
test('reject illegal moves, arbitrary depth and finished games',async()=>{
  assert.equal((await request(['e2e5'])).code,400);
  assert.equal((await request([],999)).code,400);
  assert.equal((await request(['f2f3','e7e5','g2g4','d8h4'])).code,400);
});
test('engine plays legal moves on both sides at all levels',async()=>{
  const moves=[], game=new Chess();
  for(let i=0;i<100 && !game.game_over();i++){
    const {code,move}=await request(moves,[2,5,10][i] || 2);
    assert.equal(code,200);
    assert.ok(game.move({from:move.slice(0,2),to:move.slice(2,4),promotion:move[4]}));
    moves.push(move);
  }
  console.log(game.pgn());
});
test('analysis records both colors and final moves',async()=>{
  for(const moves of [['e2e4'],['e2e4','c7c5'],['f2f3','e7e5','g2g4'],['f2f3','e7e5','g2g4','d8h4']]){
    const r=await request(moves,2,'/analyze');
  
    assert.equal(r.code,200);
    assert.equal(r.analysis.ply,moves.length);
    assert.equal(!!r.move,moves.length!==4);
    if(moves.length===4) assert.equal(r.analysis.loss,0);
  }
  assert.equal((await request([],5,'/chat',{message:' '})).code,400);
  if(!process.env.GEMINI_API_KEY) assert.equal((await request([],5,'/chat',{message:'Help'})).source,'disabled');
});

test('Gemini transport gets server FEN, handles quota and keeps key out of body',async()=>{
  const original=global.fetch;
  const env=process.env;
  const modulePath=require.resolve('./coach.js');
  const cached=require.cache[modulePath];
  try{
    process.env={...env,GEMINI_API_KEY:'dummy-secret',COACH_DAILY_LIMIT:'5'};
    for(const status of [200,429,503]){
      delete require.cache[modulePath];
      const coach=require('./coach.js');
      let sent;
      global.fetch=async(url,options)=>{
        sent=options;
        return {ok:status===200,status,json:async()=>({candidates:[{content:{parts:[{text:'Develop a knight.'}]}}]})};
      };
      const game=new Chess();
      game.move('e4');
      const r=await coach.chat(game,{message:'Why?',fen:'incorrect'});
      assert.equal(sent.headers['x-goog-api-key'],'dummy-secret');
      assert.ok(sent.body.includes(game.fen()) && !sent.body.includes('dummy-secret'));
      assert.equal(r.source,({200:'gemini',429:'limit',503:'unavailable'})[status]);
      if(status===200) assert.equal(r.reply,'Develop a knight.');
    }
  }finally{
    global.fetch=original;
    process.env=env;
    require.cache[modulePath]=cached;
  }
});