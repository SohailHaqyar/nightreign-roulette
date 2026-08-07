const fs=require('fs');
const {JSDOM}=require('jsdom');
const SRC='/Users/sohail.haqyar/fun/nightreign-roulette.html';
const src=fs.readFileSync(SRC,'utf8');
const shipped=src.replace(/\/\*[\s\S]*?\*\//g,'').replace(/^\s*\/\/.*$/gm,'');

const dom=new JSDOM(src,{runScripts:'dangerously',pretendToBeVisual:true});
const w=dom.window, d=w.document;
const V=e=>w.eval(e);                       // reach top-level const/let bindings
const $=s=>d.querySelector(s), $$=s=>[...d.querySelectorAll(s)];

let pass=0,fail=0;
const ok=(n,c,x='')=>c?(pass++,console.log('  PASS  '+n)):(fail++,console.log('  FAIL  '+n+(x?'  → '+x:'')));
const hdr=t=>console.log('\n=== '+t+' ===');

const rows=()=>$$('#poolList .name-row');
const inputs=()=>$$('#poolList input');
function setPool(names){
  d.getElementById('poolList').innerHTML='';
  names.forEach(n=>V(`addRow(${JSON.stringify(n)})`));
  V('updatePoolCount()');
}
function key(input,k){
  const e=new w.KeyboardEvent('keydown',{key:k,bubbles:true,cancelable:true});
  input.dispatchEvent(e); return e;
}
function type(input,v){
  input.value=v;
  input.dispatchEvent(new w.Event('input',{bubbles:true}));
}
function paste(input,text){
  const e=new w.Event('paste',{bubbles:true,cancelable:true});
  e.clipboardData={getData:()=>text};
  input.dispatchEvent(e); return e;
}
const setRules=on=>V('DEPTH_TOGGLES').forEach(t=>d.getElementById(t.id).checked=on);

hdr('pool: a list, not a textarea');
ok('the textarea is gone', !/<textarea/.test(src));
ok('starts with three empty rows', rows().length===3, String(rows().length));
ok('count is blank while empty', d.getElementById('poolCount').textContent==='');
type(inputs()[0],'Sohail');
ok('count reflects one name', d.getElementById('poolCount').textContent==='1 name');
type(inputs()[1],'Dave');
ok('count pluralises', d.getElementById('poolCount').textContent==='2 names');
ok('blank rows are not counted as players', V('poolNames()').length===2);

hdr('pool: keyboard');
const before=rows().length;
key(inputs()[0],'Enter');
ok('Enter inserts a row', rows().length===before+1);
ok('the new row lands directly after the current one',
   rows()[1].querySelector('input').value==='' &&
   rows()[0].querySelector('input').value==='Sohail');
ok('Enter is prevented from submitting', key(inputs()[0],'Enter').defaultPrevented);
const n2=rows().length;
key(rows()[1].querySelector('input'),'Backspace');
ok('Backspace on an empty row removes it', rows().length===n2-1);
type(inputs()[0],'Sohail');
ok('Backspace in a row WITH text does not remove it',
   (key(inputs()[0],'Backspace'), rows().length===n2-1));
setPool(['Solo']);
ok('the last row cannot be deleted away',
   (key(inputs()[0],'Backspace'), rows().length===1));

hdr('pool: mouse + paste');
setPool(['A','B','C']);
rows()[1].querySelector('.rm').click();
ok('the remove button drops that row', rows().length===2);
ok('it drops the right one', V('poolNames()').join()==='A,C');
d.getElementById('addName').click();
ok('add button appends a row', rows().length===3);
setPool(['']);
const pe=paste(inputs()[0],'Eman, Nathan\nDpart\nShiki');
ok('a pasted list is split across rows', rows().length===4, String(rows().length));
ok('pasted names land in order', V('poolNames()').join()==='Eman,Nathan,Dpart,Shiki');
ok('default paste is prevented when splitting', pe.defaultPrevented);
setPool(['x']);
ok('a single-value paste is left to the browser', !paste(inputs()[0],'Justin').defaultPrevented);

hdr('pool: ten names without scrolling');
setPool(['Sohail','Dave','Marc','Jules','Ren','Kit','Eman','Nathan','Dpart','Shiki']);
ok('all ten rows exist', rows().length===10);
ok('all ten are read back', V('poolNames()').length===10);
ok('the list is a grid so rows flow into columns',
   /\.pool-list\{[^}]*display:grid/.test(src.replace(/\s*\n\s*/g,'')));
ok('each row is its own labelled input',
   inputs().every(i=>i.getAttribute('aria-label')==='Player name'));
ok('remove buttons are labelled for screen readers',
   $$('#poolList .rm').every(b=>b.getAttribute('aria-label')==='Remove this name'));

hdr('per-squad rules');
setRules(true); V('roll()');
let sq=V('SQUADS');
ok('10 players + auto -> 4 squads (3,3,2,2)',
   sq.length===4 && sq.map(g=>g.size).join()==='3,3,2,2', sq.map(g=>g.size).join());
ok('each squad has its own rule set',
   sq.every(g=>Object.keys(g.rules).length===V('DEPTH_TOGGLES').length));
ok('squads draw different curses (independent runs)',
   new Set(sq.map(g=>JSON.stringify(g.draws.curses))).size>1);
ok('every value is drawn regardless of toggles',
   sq.every(g=>g.members.every(p=>p.cls&&p.ban&&p.level>=1&&p.level<=15)));

const snapshot=JSON.stringify(V('SQUADS')[1].rules);
// Each click replaces the squad's DOM, so chips must be re-queried, never
// captured up front — a held reference is detached the moment it is used.
const clickChip=(gi,r)=>$(`#squad-${gi} .chip[data-r="${r}"]`).click();
clickChip(0,'tCurse'); clickChip(0,'tColor');
sq=V('SQUADS');
ok('clicking chips drops those rules for squad 0',
   sq[0].rules.tCurse===false&&sq[0].rules.tColor===false);
ok('squad 1 is completely untouched', JSON.stringify(sq[1].rules)===snapshot);
ok('squad 0 lost its curse block', !$('#squad-0 .rule-block.curses'));
ok('squad 1 kept its curse block', !!$('#squad-1 .rule-block.curses'));
ok('squad 0 kept its pickups', !!$('#squad-0 .rule-block.pickup'));
ok('squad 0 still renders its players', $$('#squad-0 .p-name').length===3);
ok('dropped chip is visually off', !$('#squad-0 .chip[data-r="tCurse"]').classList.contains('on'));
ok('dropped chip reports aria-pressed=false',
   $('#squad-0 .chip[data-r="tCurse"]').getAttribute('aria-pressed')==='false');
ok('squad depth dropped below its neighbour',
   V('rulesDepth(SQUADS[0].rules)') < V('rulesDepth(SQUADS[1].rules)'));
ok('squad header carries its own depth',
   $('#squad-0').dataset.d===String(V('depthNumber(rulesDepth(SQUADS[0].rules))')));
ok('clicking a chip again restores the block',
   (clickChip(0,'tCurse'), !!$('#squad-0 .rule-block.curses')));
ok('restoring does NOT reroll the draw',
   JSON.stringify(V('SQUADS')[0].draws.curses)===JSON.stringify(sq[0].draws.curses));
let guard=0;
while($('#squad-0 .chip.on') && guard++ < 20) $('#squad-0 .chip.on').click();
ok('every chip on squad 0 could be switched off', guard<20 && !$('#squad-0 .chip.on'));
ok('a squad with every rule off keeps its cards but loses the rules panel',
   $$('#squad-0 .p-name').length===3 && !$('#squad-0 .rules.show'));

hdr('ban / pickup collision, per squad (2000 rolls)');
let collisions=0,sizes=new Set(),caps=true,kinds=new Set();
for(let i=0;i<2000;i++){
  V('roll()');
  V('SQUADS').forEach(g=>{
    const bans=new Set(g.members.map(p=>p.ban[0]));
    if(g.draws.pickups.some(p=>bans.has(p[0]))) collisions++;
    sizes.add(g.draws.pickups.length);
    g.draws.pickups.forEach(p=>kinds.add(p[2]));
    if(g.members.filter(p=>p.role==='Captain').length!==1) caps=false;
  });
}
ok('never both banned and compulsory in one squad', collisions===0, String(collisions));
ok('pickups draw 2 or 3', [...sizes].sort().join()==='2,3', String([...sizes]));
ok('exactly one captain per squad, every roll', caps);
ok('both curses and boons surface as pickups',
   kinds.has('curse')&&(kinds.has('attack')||kinds.has('negation')), [...kinds].join());

hdr('easter eggs');
const HITS={
 'The server booster':['eman','Eman','EMAN','e-man','e man','e_man'],
 'No Damage Nathan':['nathan','Nathan','NATHAN'],
 "Everyone's favorite australian":['dpart','DPART','D-part','D_Part','d part'],
 'Footprints':['meandering footnotes','Meandering','footnotes','meandering_footnotes'],
 'Totally using a seed checker':['shiki','Shiki','shikiramu','Shiki-ramu','shiki ramu']};
Object.entries(HITS).forEach(([ep,ns])=>ns.forEach(n=>
  ok(`"${n}" -> ${ep}`, V(`epithetFor(${JSON.stringify(n)})`)===ep)));
ok('five distinct eggs', new Set(V('EGGS').map(e=>e[1])).size===5);
['Emanuel','Emmanuel','Eamon','Freeman','German','Nathaniel','Jonathan','Nathan Drake',
 'Depart','Departed','Apart','Sparta','Footnote','Meander','Shikigami','Shikimori',
 'Ramu','Dave',''].forEach(n=>
  ok(`"${n}" is left alone`, V(`epithetFor(${JSON.stringify(n)})`)===null));

hdr('eggs through the real render path');
setPool(['E-Man','nathan','D-Part','meandering','Shiki','Dave','Emanuel']);
setRules(true); V('roll()');
[['E-Man','The server booster'],['nathan','No Damage Nathan'],['D-Part',"Everyone's favorite australian"],
 ['meandering','Footprints'],['Shiki','Totally using a seed checker']].forEach(([nm,ep])=>{
  const card=$$('.card').find(c=>c.querySelector('.p-name').textContent===nm);
  ok(`"${nm}" shows ✦ ${ep}`, card && card.querySelector('.p-epithet') &&
     card.querySelector('.p-epithet').textContent==='✦ '+ep);
});
ok('exactly 5 epithets among 7 players', $$('.p-epithet').length===5, String($$('.p-epithet').length));
ok('innocent names get none',
   ['Dave','Emanuel'].every(nm=>!$$('.card').find(c=>c.querySelector('.p-name').textContent===nm)
     .querySelector('.p-epithet')));

hdr('escaping');
setPool(['<img src=x onerror=alert(1)>','Dave']);
V('roll()');
ok('a script-y name renders as text, not markup', !$('#output img'));
ok('and keeps its literal characters',
   $$('.p-name').some(n=>n.textContent==='<img src=x onerror=alert(1)>'));

hdr('depth meter');
const W=Object.fromEntries(V('DEPTH_TOGGLES').map(t=>[t.id,t.w]));
ok('all rules on sums to exactly 5.00', V('DEPTH_TOGGLES').reduce((a,t)=>a+t.w,0)===5);
ok('every weight is a clean quarter', V('DEPTH_TOGGLES').every(t=>Number.isInteger(t.w*4)));
ok('level ceiling heaviest', W.tLevel===Math.max(...Object.values(W)));
ok('designated router lightest', W.tRoles===Math.min(...Object.values(W)));
const depthOf=ids=>{setRules(false);ids.forEach(i=>d.getElementById(i).checked=true);
  V('updateDepth()');return +d.getElementById('depthNum').textContent;};
ok('nothing on -> 0', depthOf([])===0);
ok('router alone -> 1, never 0', depthOf(['tRoles'])===1);
ok('everything on -> 5', depthOf(Object.keys(W))===5);
depthOf(['tRoles']);
ok('0.25 lights the first segment a quarter',
   $$('#depth .seg')[0].style.getPropertyValue('--fill')==='0.25');
depthOf(['tLevel']);
ok('1.25 fills seg1 then a quarter of seg2',
   $$('#depth .seg')[0].style.getPropertyValue('--fill')==='1' &&
   $$('#depth .seg')[1].style.getPropertyValue('--fill')==='0.25');

hdr('markup + copy invariants');
ok('no leftover global rules panel', !/id="rules"|id="curseGrid"|id="colorBlock"/.test(src));
ok('no "must be running" language reaches the user', !/must be running/i.test(shipped));
ok('the reasoning stays documented in a comment', /must be running/i.test(src));
ok('no combat roles remain', !/COMBAT_ROLES|tCombat/.test(src));
ok('no narrator remains', !/[Nn]arrator/.test(src));
// Anchored on the toggle row itself: a looser id="(t\w+)" also catches the
// #teammode <select>, which has no weight and is not a rule.
const tRows=[...src.matchAll(/<label class="toggle"><input type="checkbox" id="(\w+)"[^>]*>[\s\S]*?<span class="lbl">([^<]+)<\/span><span class="desc">([^<]+)<\/span><\/span><span class="w">\+([\d.]+)</g)];
ok('every rule toggle has a description', tRows.length===V('DEPTH_TOGGLES').length);
ok('displayed weights match the real weights',
   tRows.every(m=>W[m[1]]===parseFloat(m[4])),
   tRows.filter(m=>W[m[1]]!==parseFloat(m[4])).map(m=>m[1]).join());
ok('every rule has a chip label', V('DEPTH_TOGGLES').every(t=>t.chip&&t.chip.length<10));
const css=src.match(/<style>([\s\S]*?)<\/style>/)[1];
ok('CSS braces balance', css.count===undefined&&(css.split('{').length===css.split('}').length));

hdr('level ceiling');
const rolls=V('Array.from({length:200000},()=>randInt(1,MAX_LEVEL))');
const counts={}; rolls.forEach(r=>counts[r]=(counts[r]||0)+1);
const f=Object.values(counts).map(c=>c/rolls.length);
ok('flat 1..15, every value reachable', Object.keys(counts).length===15);
ok('no weighting', Math.max(...f)-Math.min(...f)<0.004);
ok('15 reads as free', V('levelBand(15)')[0]==='free');
ok('1 reads as brutal', V('levelBand(1)')[0]==='brutal');

hdr('partition');
[[1,'1'],[4,'2,2'],[5,'3,2'],[7,'3,2,2'],[8,'3,3,2'],[10,'3,3,2,2'],[9,'3,3,3'],[6,'3,3']]
  .forEach(([n,exp])=>ok(`auto ${n} -> ${exp}`, V(`partition(${n},'auto')`).join()===exp,
    V(`partition(${n},'auto')`).join()));

console.log(`\n${pass} passed, ${fail} failed\n`);
process.exit(fail?1:0);
