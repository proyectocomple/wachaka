import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const between=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
let b='', picks=[], players=[], G={};
const DBG={card:''}, box={classList:{remove(){},add(){}},offsetWidth:0};
const ctx={window:{},autoTurn(){},G,DBG,cu:()=>G.players[G.cur], SUITS:['♠'], cardV:c=>c.r, rnd:a=>a[0], shuf:a=>a,
 mkDeck:()=>[], esc:String, sfx(){},toast(){},renderSide(){},renderHost(){},confetti(){},mpEmit(){},$:()=>box,nb:'|NEXT|',
 drink(p,n,o){p.sips+=n;if(o?.seco)p.seco++;return true;}, drinkAll(n){G.players.forEach(p=>p.sips+=n);},
 pick:(...a)=>{picks.push(a);return '|PICK|';}, rk:(_,v)=>{b=v;}, PEN:['Penitencia A','Penitencia B'],CULT:['Marcas'],NUNCA:['probado algo']};
vm.createContext(ctx);vm.runInContext(between('const CARDS=','const CULT=')+between('function penanceBody(){','function truthDare(')+between('function drawCard(){','function podcast(){')+'\nglobalThis.draw=drawCard;',ctx);
function start(n=3){players=Array.from({length:n},(_,i)=>({name:'P'+i,g:i%2,sips:0,seco:0}));Object.assign(G,{players,cur:0,deck:[{}],kings:0});}
function draw(c){DBG.card=c;b='';picks=[];ctx.draw();return {text:b,picks,sips:players.map(p=>p.sips),cups:players.map(p=>p.seco)};}
start();assert.deepEqual(draw('A').sips,[2,2,2]);
start();assert.deepEqual(draw('2').sips,[0,0,2]);
start();assert.deepEqual(draw('3').sips,[0,2,0]);G.cur=2;assert.deepEqual(draw('3').sips,[2,2,0]);
start();assert.deepEqual(draw('4').picks,[[2]]);assert.match(b,/Cuenta cuentos/i);
start();assert.match(draw('5').text,/Penitencia para ti/);assert.equal(G.penAll,false);assert.match(b,/Escribir otra/);assert.doesNotMatch(b,/Verdad o Reto/);
start();assert.match(draw('6').text,/Chancho inflado/);assert.equal(players[0].joker,1);
start();assert.deepEqual(draw('7').picks,[[2]]);assert.match(b,/Cultura chupística/i);
start();assert.deepEqual(draw('8').picks,[[2,undefined,1,0]]);assert.deepEqual(players.map(p=>p.sips),[0,0,0]);
start(1);assert.deepEqual(draw('8').picks,[]);assert.match(b,/No hay otros jugadores/);
start();assert.deepEqual(draw('9').picks,[[1]]);assert.match(b,/Yo nunca nunca/);assert.doesNotMatch(b,/Rima/);
start();assert.deepEqual(draw('10').sips,[2,0,0]);
start();assert.deepEqual(draw('J').sips,[2,0,2]);
start();assert.deepEqual(draw('Q').sips,[0,2,0]);
start();for(let i=1;i<=3;i++){draw('K');assert.equal(G.kings,i);assert.equal(players[0].seco,0);}
const fourth=draw('K');assert.equal(G.kings,0);assert.deepEqual(fourth.sips,[0,0,0]);assert.deepEqual(fourth.cups,[1,0,0]);assert.match(fourth.text,/reto sin beber/);
const w={};vm.runInNewContext(fs.readFileSync(new URL('../interaction.js',import.meta.url),'utf8'),{window:w,document:{createElement(){return{}},head:{append(){}}},setTimeout,clearTimeout,console});
const desc={id:'stage',actor:'a',players:[{id:'a'},{id:'b'},{id:'c'}],kind:'distribute',n:2,excluded:0};const row=values=>({stage:'stage',player_id:'a',action:{type:'pick',values}});
assert.equal(w.WachakaInteractions.authorize(desc,row([0,1,1])),true);assert.equal(w.WachakaInteractions.authorize(desc,row([0,2,0])),true);assert.equal(w.WachakaInteractions.authorize(desc,row([1,1,0])),false);assert.equal(w.WachakaInteractions.authorize(desc,row([0,1,0])),false);assert.equal(w.WachakaInteractions.authorize(desc,row([0,2,1])),false);
console.log('PASS: 13 cartas, derecha/izquierda circular, reparto sin autoconsumo y reto opcional.');
