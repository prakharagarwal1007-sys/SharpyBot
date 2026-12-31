const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Readable}=require('node:stream');
const server=require('./server.js');
const {Chess}=require('./chess.js');

function request(moves,depth=5){
  return new Promise(resolve=>{
    const req=Readable.from([JSON.stringify({depth,moves})]);
    Object.assign(req,{url:'/move',method:'POST',headers:{'content-type':'application/json'}});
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