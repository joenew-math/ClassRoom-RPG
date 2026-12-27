const fs=require('node:fs'), assert=require('node:assert/strict'),{deflateSync,crc32}=require('node:zlib');
const dir='Lession/dungeon/',file=dir+'game.html',out='dungeon-art';
const list=JSON.parse(fs.readFileSync(dir+'monsters.json','utf8').replace(/^\uFEFF/,''));
assert(Array.isArray(list));
let html=fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n');
const begin='/* AUTO-MONSTERS BEGIN */',end='/* AUTO-MONSTERS END */';
const previous=html.split(begin)[1]?.split(end)[0];
if(previous){
 assert(previous.includes('const additions=')&&html.includes(end));
 const old=JSON.parse(previous.split('const additions=')[1].split(';\n')[0]);
 for(const {id} of old)assert(list.some(m=>m.id===id),'Preserve existing id '+id);
 html=html.replace(begin+previous+end+'\n','');
}
const engine=html.match(/const DungeonSprites=\(\(\)=>\{[\s\S]*?return \{raster,roster\};\s*\}\)\(\);/);
assert(engine,'Missing sprite engine');
const art=Function(engine[0]+'return DungeonSprites')();
const base=Object.keys(art.roster),shapes=new Set(),names=new Set(),ids=new Set();
assert(base.length>=212);
const forms=[...new Set(Object.values(art.roster).map(row=>row[0]))];
const words='菇 蝙蝠 骷 騎士 史萊姆 蛾 石像鬼 小鬼 鷹 雲 蟹 幽魂 骰 泰坦 衛兵 眼 國王 燈 甲蟲 鼠 魔像 水滴 蜂 齒輪 狼 雙子 狐 岩 蜘蛛 仙子 龜 螢火 蜥 傀儡 犬 獅 鏡 蛇 水母 鹿 貓 蠍 鳥 兔 球 芽 蟻 水獺 羊 魟 魚 浣熊 刺蝟 鷗 螳螂 海馬 蜂鳥 樹 天秤 犀 花 龍 熊 孔雀 鯨 馬 巨人 女王 鳳 麒麟 魔王 守護'.split(' ');
const families='cap bat skull knight slime moth garg imp hawk cloud crab ghost dice titan guard eye king lamp beetle mouse golem drop bee gear wolf twin fox rock spider fairy turtle firefly lizard puppet dog lion mirror snake jelly deer cat scorpion bird rabbit orb sprout ant otter ram ray fish raccoon hedgehog gull mantis seahorse humming tree scale rhino flower dragon bear peacock whale horse giant queen phoenix kirin demon guardian'.split(' ');
assert.equal(words.length,families.length);
const pairs=words.map((word,i)=>[word,families[i]]).concat([['狗','dog'],['鷹','hawk'],['飛隼','hawk'],['鳳凰','phoenix'],['蝶','moth'],['靈','ghost'],['虎','lion']]).sort((a,b)=>b[0].length-a[0].length);
function signature(p){
 assert.equal(p.length,16384);
 let bits='',area=0;
 for(let i=0;i<4096;i++){
  const a=p[i*4+3];assert(a===0||a===255);
  if(a){area++;assert(i>=64&&i<4032&&i%64!==0&&i%64!==63)}
  bits+=a?'1':'0';
 }
 assert(area>400&&area<3700);
 return bits;
}
function png(p){
 function num(n){const b=Buffer.alloc(4);b.writeUInt32BE(n);return b}
 function chunk(tag,body){const buf=Buffer.concat([Buffer.from(tag),body]);return Buffer.concat([num(body.length),buf,num(crc32(buf))])}
 const scan=Buffer.alloc(64*257);
 for(let y=0;y<64;y++)scan.set(p.subarray(256*y,256*y+256),y*257+1);
 return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',Buffer.concat([num(64),num(64),Buffer.from([8,6,0,0,0])])),chunk('IDAT',deflateSync(scan)),chunk('IEND',Buffer.alloc(0))]);
}
fs.mkdirSync(out,{recursive:true});
for(const id of base){
 const p=art.raster(id),bits=signature(p);
 assert(!shapes.has(bits),id);shapes.add(bits);
 assert(/^[\w-]+$/.test(id));fs.writeFileSync(out+'/'+id+'.png',png(p));
}
const additions=list.map(m=>{
 const {id,name,zone=1,hp=36+12*(zone-1),atk=6+2*(zone-1)}=m;
 assert(typeof id==='string'&&/^wild_[a-z0-9_]{1,35}$/.test(id)&&!ids.has(id)&&!(id in art.roster),'Invalid or duplicate id '+id);
 assert(typeof name==='string'&&/^[\p{L}\p{N}・]{1,18}$/u.test(name)&&!names.has(name),'Invalid or duplicate name');
 ids.add(id);names.add(name);
 for(const [x,max] of [[zone,6],[hp,9999],[atk,999]])assert(Number.isInteger(x)&&x>0&&x<=max);
 const seed=Buffer.from(id).reduce((s,v)=>(Math.imul(s,31)+v)>>>0,0);
 const form=m.shape??pairs.find(([w])=>name.includes(w))?.[1]??['slime','wolf','golem','fairy','fox','bird'][seed%6];
 assert(forms.includes(form),'Unknown shape '+form);
 const palette=m.palette??['火炎赤','紫毒','雪冰藍','森草葉','土沙','桃粉','銀鋼','夜暗影','綠','石','海水潭','雷星'].findIndex(set=>[...set].some(c=>name.includes(c)));
 assert(Number.isInteger(palette)&&palette>=-1&&palette<12);
 for(let j=0;j<64;j++){
  const key=id+'_'+j,v=(seed+j)%16;
  const row=[form,palette<0?seed%12:palette,1,v,0,(seed+j)%7];
  art.roster[key]=row;
  const p=art.raster(key),bits=signature(p);
  if(shapes.has(bits))continue;
  shapes.add(bits);
  fs.writeFileSync(out+'/'+id+'.png',png(p));
  return {id,name,zone,hp,atk,row};
 }
 throw Error('Choose another shape for '+id);
});
function register(additions){
 for(const {id,name,zone,hp,atk,row} of additions){
  DungeonSprites.roster[id]=row;
  FOES[id]={n:name,hp,atk,art:id,floorSpecial:1,battleType:'ward',abilityName:name+'・守護'};
  FLOOR_MONSTER_LOOK[id]={k:id,n:name,hp,atk,col:'#638eda',hi:'#fff1aa',form:row[3]%6};
  COMPANIONS[id]={ic:'🐾',skill:name+'・守護',type:'block',value:6+zone};
  SQUADS['floor_'+id]={icon:id,n:name+'巡隊',speed:1,delta:1,trait:null,roster:()=>[id,id]};
 }
}
const anchor='const GEO=[';
assert.equal(html.split(anchor).length,2);
const hook='const zs=[...Z.squads',newHook='const zs=[...dungeonWild.filter(m=>m.zone===(S.zone||0)+1).map(m=>"floor_"+m.id),...Z.squads';
if(!html.includes(newHook)){assert(html.includes(hook));html=html.replace(hook,newHook)}
const block=begin+'\nconst dungeonWild=(()=>{\nconst additions='+JSON.stringify(additions)+';\n('+register.toString()+')(additions);\nreturn additions;\n})();\n'+end+'\n';
html=html.replace(anchor,()=>block+anchor);
for(const [,js] of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(js);
const rt=Function(engine[0]+'const FOES={},SQUADS={},COMPANIONS={},FLOOR_MONSTER_LOOK={};'+block+'return {DungeonSprites,SQUADS,FOES,COMPANIONS}')();
for(const {id} of additions){
 assert(rt.FOES[id]&&rt.COMPANIONS[id]&&rt.SQUADS['floor_'+id].roster()[0]===id);
 assert.deepEqual(png(rt.DungeonSprites.raster(id)),fs.readFileSync(out+'/'+id+'.png'));
}
fs.writeFileSync(file,html);
console.log('Verified',shapes.size,'unique sprites, including',additions.length,'new wild monsters');
