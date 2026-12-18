/* ---------- Trivia: Jeopardy (buzzing on or off) and Multiple Choice ----------
   2 or 3 teams with names the host types in. No leaders: anyone on a team can buzz or lock in.
   Questions live in topics/trivia-bank.js (TRIVIA). This file holds every Trivia screen, the host's
   game logic, what the host sends to phones (trivPub) and what phones show and send (trivFollowAll, data-tpact). */
const TCATS=Object.keys(TRIVIA).sort((a,b)=>a.localeCompare(b));
const TMODES={
 jeo:['Jeopardy','A classic board of categories worth 100 to 500. Teams buzz in from their own phones, or turn buzzing off and take turns. Miss it and the next team can steal.'],
 mc:['Multiple Choice','Teams take turns answering against the clock, four choices each. Miss it and the next team can steal from the choices left.']};
const TT=['ta','tb','tc'];                       // team ids (also the party role ids for trivia teams)
const TCOL={ta:['#0f766e','#e3f4f0'],tb:['#c2410c','#fff0e6'],tc:['#6d28d9','#f1ebff']};
const TJ_ROWS=5,MC_PTS=100,MC_STEAL=50,WAGER_EVERY=10,TBOARD=5;
const TLV=[[1,'100','Easiest'],[2,'200','Easy'],[3,'300','Medium'],[4,'400','Hard'],[5,'500','Hardest']];
const DEFTC={mode:'jeo',buzz:true,cats:['Anime','Basketball','Food','Movies & TV','Video Games'],nq:10,secs:20,lv:[1,2,3,4,5],n:2,teams:['Team 1','Team 2','Team 3']};
let savedTC={};try{savedTC=JSON.parse(localStorage.getItem('dt-tcfg')||'{}')}catch(e){}
const TC=()=>{if(!S.tc){const c={...DEFTC,...savedTC};c.cats=(c.cats||[]).map(x=>x==='Movies'?'Movies & TV':x).filter(x=>TRIVIA[x]);c.n=c.n===3?3:2;c.teams=TT.map((_,i)=>String((c.teams||[])[i]||DEFTC.teams[i]).slice(0,24));if(c.mode==='jbuzz'||c.mode==='jturn'){c.buzz=c.mode==='jbuzz';c.mode='jeo'}if(!TMODES[c.mode])c.mode='jeo';c.buzz=c.buzz!==false;if(![10,20,30].includes(+c.nq))c.nq=10;c.lv=(Array.isArray(c.lv)?c.lv:[]).map(Number).filter(x=>x>=1&&x<=5);if(!c.lv.length)c.lv=[1,2,3,4,5];S.tc=c}return S.tc};
const saveTC=()=>{try{localStorage.setItem('dt-tcfg',JSON.stringify(TC()))}catch(e){}};
const isJ=m=>m==='jeo'||m==='jbuzz'||m==='jturn';
/* the mode the game actually plays: Jeopardy with buzzing on is 'jbuzz', with it off 'jturn' */
const tMode=()=>{const c=TC();return c.mode==='jeo'?(c.buzz?'jbuzz':'jturn'):c.mode};
/* a question's id for 'already asked' checks: flag questions all share the same wording */
const qk=q=>q.f?q.q+' #'+q.f:q.q;
/* the flag picture for a 'Which country's flag is this?' question (FLAGS is in src/flags.js) */
const tFlag=(f,sm)=>f&&FLAGS[f]?`<img class="tflag${sm?' sm':''}" alt="A country's flag" src="data:image/svg+xml;base64,${FLAGS[f]}">`:'';
const tused=()=>S.tused||(S.tused=[]);
const LETTERS=['A','B','C','D'];
const tIds=()=>S.tg&&S.tg.teams||TT.slice(0,TC().n);
/* a team's name, on the host or on a phone */
const tNames=f=>(f&&f.tn)||(typeof S!=='undefined'&&S&&!(party&&!party.host)?TC().teams.slice(0,TC().n):null)||DEFTC.teams;
const tName=(t,f)=>{const i=TT.indexOf(t);return i<0?'':(tNames(f)[i]||DEFTC.teams[i])};
const tSty=t=>`--tc:${(TCOL[t]||TCOL.ta)[0]};--tl:${(TCOL[t]||TCOL.ta)[1]}`;
const tNext=(t,ids)=>ids[(ids.indexOf(t)+1)%ids.length];

/* pick an unused question from a category at a level (falls back to nearby levels, then reuses) */
function tPick(cat,d,taken){const L=TRIVIA[cat],u=tused(),fresh=q=>!u.includes(qk(q))&&!taken.includes(qk(q));
 for(const dd of [d,d+1,d-1,d+2,d-2]){const p=L.filter(q=>q.d===dd&&fresh(q));if(p.length)return p[Math.floor(Math.random()*p.length)]}
 const p=L.filter(q=>!taken.includes(qk(q)));return p.find(q=>q.d===d)||p[0]}

function startTrivia(){const c=TC(),m=tMode(),teams=TT.slice(0,c.n),cats=(S.td&&S.td.cats)||[];S.undo=null;S.fj=null;
 const base={m,teams,sc:Object.fromEntries(teams.map(t=>[t,0])),log:[]};
 if(isJ(m)){const taken=[];
  S.tg={...base,turn:teams[0],board:cats.map(cat=>({cat,tiles:Array.from({length:TJ_ROWS},(_,i)=>{const q=tPick(cat,i+1,taken);taken.push(qk(q));return{v:(i+1)*100,q:{...q,cat},done:0}})})),cur:null};
  S.screen='tboard';render();return}
 const all=shuffle(cats.flatMap(cat=>TRIVIA[cat].map(q=>({...q,cat})))),u=tused(),lv=c.lv&&c.lv.length?c.lv:[1,2,3,4,5];
 const pool=all.filter(q=>lv.includes(q.d)),n=+c.nq||10;   // 10, 20 or 30 questions, with a wager round after every 10
 const list=[...pool.filter(q=>!u.includes(qk(q))),...pool.filter(q=>u.includes(qk(q))),...all.filter(q=>!lv.includes(q.d))].slice(0,n);
 S.tg={...base,cats,list:list.map(mcQ),i:-1,mc:null,wg:null,wn:0};mcNext()}
const mcQ=q=>{const o=shuffle([q.a,...q.w]);return{q:q.q,f:q.f,cat:q.cat,o,a:o.indexOf(q.a)}};
function tAdd(t,p){S.tg.sc[t]+=p;if(p>0)glowQ.add('ts-'+t)}

/* ---------- Jeopardy ---------- */
function tjOpen(ci,ri){const g=S.tg,tl=g.board[ci]&&g.board[ci].tiles[ri];if(!tl||tl.done||g.cur)return;
 g.cur={c:ci,r:ri,v:tl.v,q:tl.q,id:Date.now().toString(36),pk:g.turn,buzz:g.m==='jturn'?g.turn:null,by:'',tried:[],res:null,peek:false};
 tused().push(qk(tl.q));cue('turn');go('tq')}
// a buzz only ever counts for the buzzer's own team: never the judge, the audience or another team (Zuhair, Dec 17)
function tjBuzz(t,by){const g=S.tg,q=g&&g.cur;if(!q||q.res||q.buzz||g.m!=='jbuzz'||!g.teams.includes(t)||q.tried.includes(t))return;
 q.buzz=t;q.by=by||'';cue('int');flash(TCOL[t][0],(by?by+' buzzed in!':tName(t)+' buzzed in!'));render()}
function tjMark(ok){const g=S.tg,q=g&&g.cur;if(!q||q.res||!q.buzz)return;const t=q.buzz;
 if(ok){tAdd(t,q.v);q.res=t;q.peek=true;flash('var(--green)',`${tName(t)} +${q.v}`);beep(1);render();return}
 if(g.m==='jbuzz')tAdd(t,-q.v);q.tried.push(t);q.buzz=null;q.by='';
 const left=g.teams.filter(x=>!q.tried.includes(x));
 if(!left.length){q.res='none';q.peek=true;toast('Nobody got it')}
 else if(g.m==='jturn'){let n=tNext(t,g.teams);while(q.tried.includes(n))n=tNext(n,g.teams);q.buzz=n;toast(`Wrong. ${tName(n)} can steal it`)}
 else toast(`Wrong. ${tName(t)} loses ${q.v}`);
 render()}
function tjNobody(){const q=S.tg&&S.tg.cur;if(!q||q.res)return;q.res='none';q.buzz=null;q.peek=true;render()}
function tjDone(){const g=S.tg,q=g.cur;if(!q||!q.res)return;g.board[q.c].tiles[q.r].done=q.res;
 g.log.push({q:q.q.q,a:q.q.a,w:q.res,p:q.v});
 g.turn=g.m==='jbuzz'?(q.res==='none'?q.pk:q.res):tNext(q.pk,g.teams);g.cur=null;
 go(g.board.every(c=>c.tiles.every(x=>x.done))?'tfinal':'tboard')}

/* scores strip on the host's game screens */
const tScores=(hl)=>`<div class="tscores">${tIds().map(t=>`<div class="tsc${hl===t?' on':''}" style="${tSty(t)}" data-g="ts-${t}"><span>${esc(tName(t))}</span><b>${fmt(S.tg.sc[t]||0)}</b></div>`).join('')}</div>`;
const tjDoneTile=tl=>`<div class="tj-done${tl.done==='none'?' none':''}" style="${tl.done!=='none'?tSty(tl.done):''}">${tl.done==='none'?'<span>No one</span>':`<span>${esc(tName(tl.done))}</span><b>+${tl.v}</b>`}</div>`;
function vTboard(){const g=S.tg,t=g.turn,left=g.board.reduce((n,c)=>n+c.tiles.filter(x=>!x.done).length,0);return`<div class="wrap">
 ${tScores(t)}<div class="turn"><h2 style="color:${TCOL[t][0]}">${esc(tName(t))}, pick a tile${hostPlays(t)?'':'<small class="muted" style="display:block;font-size:15px;font-weight:700;margin-top:4px">From your phone</small>'}</h2><button data-tact="tend" type="button">End game</button></div>
 <div class="tj-board" style="--n:${g.board.length}">${g.board.map(c=>`<div class="tj-cat">${esc(c.cat)}</div>`).join('')}
 ${Array.from({length:TJ_ROWS},(_,r)=>g.board.map((c,ci)=>{const tl=c.tiles[r];return tl.done?tjDoneTile(tl):hostPlays(t)?`<button class="tj-tile" data-tact="topen" data-c="${ci}" data-r="${r}" type="button">${tl.v}</button>`:`<div class="tj-tile">${tl.v}</div>`}).join('')).join('')}</div>
 <p class="muted small" style="padding-bottom:40px">${g.m==='jbuzz'?'Anyone can buzz in. A right answer banks the points and picks next. A wrong answer loses them.':'The team that picks a tile answers it. If they miss, the next team can steal. Teams take turns picking.'} ${left} tile${left===1?'':'s'} left.</p></div>`}
function vTq(){const g=S.tg,q=g.cur,hj=tHostJudges();
 const can=t=>!q.res&&!q.buzz&&!q.tried.includes(t);
 let act='';
 if(q.res)act=`<div class="tj-ans"><small>Answer</small><b>${esc(q.q.a)}</b></div><p class="tj-res">${q.res==='none'?'No points on this one.':`${esc(tName(q.res))} banks <b>${q.v}</b>.`}</p><div class="row" style="justify-content:center"><button class="pri go" data-tact="tback" type="button">Back to the board</button></div>`;
 else if(q.buzz){const steal=q.tried.length>0;act=`<p class="tj-who" style="color:${TCOL[q.buzz][0]}">${esc(q.by?q.by+' ('+tName(q.buzz)+')':tName(q.buzz))} ${g.m==='jbuzz'?'buzzed in':steal?'can steal':'answers'}</p>
  ${hj?`${q.peek?`<div class="tj-ans"><small>Answer</small><b>${esc(q.q.a)}</b></div>`:`<button class="ghost small" data-tact="tpeek" type="button">Show the answer on this screen</button>`}
  <div class="tj-mark"><button class="ok" data-tact="tmark" data-v="c" type="button">Correct</button><button class="no" data-tact="tmark" data-v="w" type="button">Wrong</button></div>`:`<p class="muted" style="text-align:center;margin:0">The judge marks it right or wrong on their phone.</p>`}`}
 else{const mine=g.teams.filter(t=>hostPlays(t)),inP=party&&party.host;
  act=`${mine.length?`<div class="tj-buzz" style="--n:${mine.length}">${mine.map(t=>`<button style="${tSty(t)}" data-tact="tbuzz" data-t="${t}" type="button" ${can(t)?'':'disabled'}><small>${q.tried.includes(t)?'Missed':'Buzz'}</small>${esc(tName(t))}</button>`).join('')}</div>`:''}
  <p class="muted small" style="text-align:center;margin:${mine.length?'0':'18px 0 0'}">${q.tried.length?'A team missed. The others can still buzz in and steal it.':inP?'Buzz in from your phone.':'Tap your team\'s buzzer.'}</p>`}
 return`<div class="wrap tj-wrap">${tScores(q.buzz)}<div class="tj-q"><div class="tj-meta">${esc(q.q.cat)} · ${q.v}</div><h2>${esc(q.q.q)}</h2>${tFlag(q.q.f)}</div>${act}
 ${!q.res&&hj?`<div class="row" style="justify-content:center;margin-top:8px"><button class="ghost" data-tact="tnobody" type="button">Nobody knows it</button></div>`:''}</div>`}

/* ---------- Multiple Choice (take turns, the next team steals on a miss) ---------- */
function mcNext(){const g=S.tg,done=g.i+1;if(done>0&&done%WAGER_EVERY===0&&(g.wn||0)<done/WAGER_EVERY){wgStart();return}g.i++;if(g.i>=g.list.length){g.mc=null;go('tfinal');return}
 const q=g.list[g.i],s=+TC().secs||20,n=g.teams.length,k=g.i%n,t=g.teams[k];tused().push(qk(q));
 g.mc={id:g.i+'-'+Date.now().toString(36),t,queue:Array.from({length:n-1},(_,j)=>g.teams[(k+j+1)%n]),st:'main',out:[],pick:null,res:null,by:'',left:s,run:true,endAt:Date.now()+s*1000,warned:false};cue('turn');go('tmc')}
function mcLock(t,v,by){const g=S.tg,m=g&&g.mc;if(!m||m.res||t!==m.t||m.out.includes(v)||!(v>=0&&v<=3))return;const q=g.list[g.i];
 if(v===q.a){const p=m.st==='main'?MC_PTS:MC_STEAL;tAdd(t,p);m.res=t;m.pick=v;m.by=by||'';m.run=false;flash('var(--green)',`${by?by+' · ':''}${tName(t)} +${p}`);beep(1);g.log.push({q:q.q,a:q.o[q.a],w:t,p})}
 else{m.out.push(v);mcPass(`${tName(t)} missed it.`)}
 render()}
function mcPass(why){const g=S.tg,m=g.mc,q=g.list[g.i];if(!m.queue.length||m.out.length>=3){m.res='none';m.run=false;g.log.push({q:q.q,a:q.o[q.a],w:'none',p:0});toast(why+' Nobody got it.');return}
 const s=+TC().secs||20;m.t=m.queue.shift();m.st='steal';m.left=s;m.endAt=Date.now()+s*1000;m.run=true;m.warned=false;cue('int');toast(`${why} ${tName(m.t)}, steal it!`)}
function mcTimeout(){const m=S.tg.mc;if(!m||m.res)return;beep(2);mcPass('Time\'s up.');render()}
function mcToggle(){const m=S.tg&&S.tg.mc;if(!m||m.res)return;if(m.run){m.left=Math.max(0,(m.endAt-Date.now())/1000);m.run=false}else{m.endAt=Date.now()+m.left*1000;m.run=true}render()}
const mcLeft=m=>m.run?Math.max(0,(m.endAt-Date.now())/1000):m.left;
function vTmc(){const g=S.tg,m=g.mc,q=g.list[g.i],done=!!m.res,t=m.t;
 const opt=i=>{const cls=done?(i===q.a?'right':m.out.includes(i)?'wrong':'dim'):m.out.includes(i)?'wrong':'';
  if(!done&&!hostPlays(t))return`<div class="mc-opt ${cls}"><i>${LETTERS[i]}</i><span>${esc(q.o[i])}</span></div>`;
  return`<button class="mc-opt ${cls}" data-tact="tlock" data-v="${i}" type="button" ${done||m.out.includes(i)?'disabled':''}><i>${LETTERS[i]}</i><span>${esc(q.o[i])}</span></button>`};
 return`<div class="wrap tj-wrap">${tScores(done?m.res:t)}<div class="mc-top"><span class="muted small" style="font-weight:800">Question ${g.i+1} of ${g.list.length} · ${esc(q.cat)}</span>${done?'':`<button class="ghost small" data-tact="ttoggle" type="button">${m.run?'Pause':'Resume'}</button>`}</div>
 <div class="tj-q mc"><h2>${esc(q.q)}</h2>${tFlag(q.f)}</div>
 ${done?`<p class="tj-res">${m.res==='none'?`Nobody got it. The answer was <b>${esc(q.o[q.a])}</b>.`:`${m.by?esc(m.by)+' · ':''}${esc(tName(m.res))} ${m.st==='steal'?'stole it':'got it'} for <b>+${m.st==='steal'?MC_STEAL:MC_PTS}</b>.`}</p>`
  :`<div class="mc-turn" style="${tSty(t)}"><span>${m.st==='steal'?'Steal':'Your turn'}: <b>${esc(tName(t))}</b> for ${m.st==='steal'?MC_STEAL:MC_PTS}</span><b class="mc-clock" data-tclock>${Math.ceil(mcLeft(m))}</b></div>`}
 <div class="mc-grid">${q.o.map((_,i)=>opt(i)).join('')}</div>
 ${done?`<div class="row" style="justify-content:center;margin-top:18px"><button class="pri go" data-tact="tnextq" type="button">${g.i+1>=g.list.length?'See the results':'Next question'}</button></div>`:`<p class="muted small" style="text-align:center">${party&&party.host?(hostPlays(t)?`You're on ${esc(tName(t))}. Tap your answer, or lock in from a phone.`:`Anyone on ${esc(tName(t))} locks in from their phone.`):`${esc(tName(t))}, tap your answer.`}</p>`}</div>`}

/* ---------- setup, lobby, final ---------- */
function vTmodes(){return`<div class="wrap">${back('home','Home')}<div class="lead"><h2>Choose a trivia game</h2><p>2 or 3 teams, ${TCATS.length} categories, from anime to history.</p></div>
 <div class="bigmodes">${Object.entries(TMODES).map(([k,[t,p]])=>`<button data-tact="tmode" data-v="${k}" type="button"><b>${t}</b><p>${p}</p></button>`).join('')}</div></div>`}
function vTsetup(){const c=TC(),j=isJ(c.mode);return`<div class="wrap">${back('tmodes')}
 <div class="lead"><h2>${TMODES[c.mode][0]}</h2></div>
 <section class="sec" style="padding-top:0"><div class="tsec-h"><h2>Teams</h2><div class="seg">${[2,3].map(x=>`<button type="button" data-tact="tn" data-v="${x}" aria-pressed="${c.n===x}">${x} teams</button>`).join('')}</div></div>
  <div class="tteams" style="--n:${c.n}">${TT.slice(0,c.n).map((t,i)=>`<div class="tteam" style="${tSty(t)}"><label for="tn${i}">Team ${i+1}</label><input id="tn${i}" data-tname="${i}" value="${esc(c.teams[i])}" maxlength="24" placeholder="Name your team"></div>`).join('')}</div></section>
 <section class="sec" style="padding-top:0"><h2>Categories</h2><p class="muted" style="margin:-6px 0 0">The teams pick them after the lobby. ${c.n===2?'Each team picks 3. The first 2 are locked in, and a 50/50 spin decides whose 3rd pick makes it.':'Each team picks 2. The first is locked in, and spins decide whose 2nd picks make it.'} That makes ${TBOARD} categories.</p></section>
 ${j?`<section class="sec" style="padding-top:0"><h2>Rules</h2><div class="opts">
  <label>Buzzing<div class="seg">${[[1,'On'],[0,'Off']].map(([x,l])=>`<button type="button" data-tact="tbz" data-v="${x}" aria-pressed="${!!c.buzz===!!x}">${l}</button>`).join('')}</div></label></div>
  <p class="note">${c.buzz?'Teams buzz in from their own phones, and each phone only buzzes for its own team. A right answer banks the points and picks next. A wrong answer loses them, and the other teams can still buzz in.':'Teams take turns. The team that picks a tile answers it. A miss lets the next team steal, with no minus points.'} The judge marks every answer.</p></section>`:`<section class="sec" style="padding-top:0"><h2>Rules</h2><div class="opts">
  <label>Questions<div class="seg">${[10,20,30].map(x=>`<button type="button" data-tact="tnq" data-v="${x}" aria-pressed="${+c.nq===x}">${x}</button>`).join('')}</div></label>
  <label>Seconds to answer<div class="seg">${[15,20,30].map(x=>`<button type="button" data-tact="tsecs" data-v="${x}" aria-pressed="${+c.secs===x}">${x}</button>`).join('')}</div></label></div>
  <p class="note">Teams take turns. A right answer is worth ${MC_PTS}. A miss or running out of time hands the question to the next team to steal for ${MC_STEAL}. After every ${WAGER_EVERY} questions comes a wager round: every team bets any part of its points on one 400 or 500 question. Right wins the bet, wrong loses it. You pick the difficulty after the teams pick categories.</p></section>`}
 <section class="sec" style="padding-top:0;padding-bottom:48px"><button class="pri go" data-tact="tstart" type="button">Next: the lobby</button></section></div>`}
// Only the judge marks Jeopardy answers (Zuhair, Dec 17), so in a party a Jeopardy game can't start without one. The host can be the judge.
/* the host marks answers when it is the judge, or when no judge phone is in the party anymore (the judge left or lost signal
   mid-game), so the game never gets stuck on a question */
const tHostJudges=()=>hostPlays('judge')||(!!(party&&party.host)&&!judgeId());
const tNoJudge=()=>TC().mode!=='mc'&&!!(party&&party.host)&&!judgeId();
// Buzzing needs each team on its own phone, so with no party it can't start (one shared screen would let anyone buzz for anyone)
const tNoPhones=()=>tMode()==='jbuzz'&&!(party&&party.host);
const tBlock=()=>tNoPhones()?'Buzzing needs phones. Tap the QR button to open a party, or turn buzzing off.':tNoJudge()?'Someone needs to take the Judge spot.':'';
function tJoin(v){if(v==='judge'&&judgeTakenBy()){toast(judgeTakenBy()+' is already the judge');return}
 if(party&&party.host){if(party.role===v)return;party.role=v;party.lead=false;PR&&PR.presence({role:v,lead:false}).catch(()=>{});updPartyBtn();renderParty()}
 else{if(S.hrole===v)return;S.hrole=v;S.hlead=false}
 toast(v==='aud'?'You moved to the Audience':`You joined ${v==='judge'?'as the Judge':tName(v)}`);render()}
function vTlobby(){const c=TC(),me=hostRole(),jt=judgeTakenBy(),judge=c.mode!=='mc';
 const tile=(k,sub,sty,cls)=>{const r=roster(k),on=me===k;return`<div class="ltile ${cls}" style="${sty}"><button type="button" class="lhead" data-tact="tjoin" data-v="${k}" aria-pressed="${on}"><span class="lname">${esc(k==='judge'?'Judge':tName(k))}</span><span class="lsub">${sub}</span><span class="lchips">${r.length?r.map(n=>`<span>${esc(n)}</span>`).join(''):'<i>Nobody yet</i>'}</span><span class="ljoin">${on?"You're here ✓":k==='judge'&&jt?'Taken':'Tap to join'}</span></button></div>`};
 const aud=roster('aud');
 return`<div class="wrap lobby">
 <div class="ltop"><div class="audbub"><button type="button" class="audname" data-tact="tjoin" data-v="aud" aria-pressed="${me==='aud'}" title="${esc(aud.join(', ')||'Nobody in the Audience')}">Audience <b>${aud.length}</b></button><button type="button" class="qrbtn" data-act="lqr" aria-label="Show the QR code to join" title="Show the QR code to join"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M3 3h8v8H3V3zm2 2v4h4V5H5zm8-2h8v8h-8V3zm2 2v4h4V5h-4zM3 13h8v8H3v-8zm2 2v4h4v-4H5zm8-2h2v2h-2v-2zm2 2h2v2h-2v-2zm2-2h2v2h-2v-2zm2 2h2v2h-2v-2zm-6 4h2v2h-2v-2zm4 0h4v2h-4v-2zm-2-2h2v2h-2v-2z"/></svg></button></div>
 ${party?`<span class="muted small">Party code <b>${party.code.toUpperCase()}</b></span>`:''}</div>
 <div class="lead" style="padding-top:6px"><h2>${esc(TMODES[c.mode][0])} lobby</h2><p>Tap a team to join it. Everyone who joins with the QR code starts in the Audience and picks their own team.${judge?' The judge marks answers right or wrong and sees the answer on their phone.':''}</p></div>
 <div class="lgrid tl-grid" style="--n:${c.n}">
  ${judge?tile('judge','Marks answers right or wrong','','ljudge'):''}
  ${TT.slice(0,c.n).map(t=>tile(t,tMode()==='jbuzz'?'Anyone on the team can buzz in from their phone':'Anyone on the team can answer',`background:${TCOL[t][0]}`,'')).join('')}
 </div>
 <div class="row" style="margin:22px 0 48px"><button class="pri go" data-tact="tgo" type="button" ${tBlock()?'disabled':''}>Start the game</button><button data-act="rteams" type="button" title="Shuffle everyone except the judge onto the teams">🎲 Random teams</button>${tBlock()?`<span class="muted small" style="align-self:center">${tBlock()}</span>`:''}${tNoPhones()?'<button class="ghost" data-tact="tbz" data-v="0" type="button">Turn buzzing off</button>':''}<button data-act="goto" data-v="tsetup" type="button">Back to settings</button></div></div>`}
function tRank(sc,ids){const top=Math.max(...ids.map(t=>sc[t]||0)),w=ids.filter(t=>(sc[t]||0)===top);return{top,w}}
function vTfinal(){const g=S.tg,ids=tIds(),{w}=tRank(g.sc,ids),order=[...ids].sort((a,b)=>(g.sc[b]||0)-(g.sc[a]||0));return`<div class="wrap" style="padding-block:10px 48px">
 <div class="crown" style="color:${w.length===1?TCOL[w[0]][0]:'var(--ink)'}">${w.length===1?esc(tName(w[0]))+' wins':w.length===ids.length?'It\'s a tie':w.map(t=>esc(tName(t))).join(' and ')+' tie for first'}</div>
 <div class="tfinal" style="--n:${ids.length}">${order.map(t=>`<div style="${tSty(t)}">${esc(tName(t))}<b>${fmt(g.sc[t]||0)}</b></div>`).join('')}</div>
 <div class="loglist">${(g.log||[]).slice(-30).map(l=>`<div><span>${esc(l.q)}${l.a?` <span class="muted small">${esc(l.a)}</span>`:''}</span><span class="tag${l.w==='none'?' tie':''}" style="${l.w!=='none'?`background:${TCOL[l.w][1]};color:${TCOL[l.w][0]}`:''}">${l.w==='none'?'No one':esc(tName(l.w))+' '+(l.p<0?'−'+(-l.p):'+'+l.p)}</span></div>`).join('')}</div>
 <div class="row"><button class="pri go" data-tact="tagain" type="button">Play again</button><button data-act="goto" data-v="tsetup" type="button">Change settings</button><button data-act="goto" data-v="home" type="button">Home</button></div></div>`}
const TVIEWS={tmodes:vTmodes,tsetup:vTsetup,tlobby:vTlobby,tboard:vTboard,tq:vTq,tmc:vTmc,tfinal:vTfinal,tdraft:vTdraft,twg:vTwg};
const TICON=`<svg viewBox="0 0 240 150" aria-hidden="true"><rect x="14" y="20" width="212" height="118" rx="14" fill="#16215c"/>${[0,1,2].map(r=>[0,1,2,3].map(c=>`<rect x="${26+c*50}" y="${32+r*34}" width="42" height="26" rx="5" fill="${r===1&&c===2?'#f5c542':'#2b3a8f'}"/>`).join('')).join('')}<text x="${26+2*50+21}" y="${32+34+19}" text-anchor="middle" font-size="16" font-weight="800" fill="#16215c" font-family="system-ui">?</text></svg>`;
const trivHomePanel=()=>`<button class="panel t" data-act="land" data-v="t" type="button"><div><h1>Trivia</h1><p style="margin-top:12px">Quiz battles for 2 or 3 teams, on sports, anime, movies, history and more.</p></div>${TICON}<ul><li>Jeopardy (buzz in or take turns)</li><li>Multiple Choice</li></ul><span class="cta">Play →</span></button>`;

/* ---------- category draft: teams pick their own categories before the game (Zuhair, Dec 17) ----------
   2 teams: 3 picks each, the first 2 are locked in, one 50/50 spin decides whose 3rd pick makes it.
   3 teams: 2 picks each, the first is locked in. A 3-way spin picks one team's 2nd pick, that team comes off
   the wheel, and a 50/50 spin between the other two picks the last one. Either way the board has 5 categories. */
const tdIds=()=>TT.slice(0,TC().n);
const tdOwner=cat=>tdIds().find(t=>(S.td.picks[t]||[]).includes(cat));
const tdLast=t=>{const a=S.td.picks[t]||[];return a[a.length-1]||''};
const tdFull=()=>tdIds().every(t=>(S.td.picks[t]||[]).length===S.td.need);
const tdSpins=()=>tdIds().length===2?1:2;
function tdStart(){const c=TC(),ids=TT.slice(0,c.n);S.td={id:Date.now().toString(36),need:c.n===2?3:2,picks:Object.fromEntries(ids.map(t=>[t,[]])),sp:null,won:[],cats:null};S.tg=null;go('tdraft')}
function tdPick(t,cat){const d=S.td;if(!d||d.cats||d.sp||!TRIVIA[cat]||!d.picks[t])return;const a=d.picks[t];
 if(a.includes(cat))d.picks[t]=a.filter(x=>x!==cat);
 else{const o=tdOwner(cat);if(o){toast(`${tName(o)} already picked ${cat}`);return}if(a.length>=d.need){toast(`${tName(t)} has all ${d.need} picks. Tap one to take it back.`);return}a.push(cat)}
 render()}
function tdSpin(){const d=S.td;if(!d||d.cats||!tdFull()||spinning(d.sp))return;
 d.sp=spinMake(tdIds().filter(t=>!d.won.includes(t)));cue('turn');render();
 setTimeout(()=>{if(S.td!==d||!d.sp)return;const w=d.sp.w;d.won.push(w);flash(TCOL[w][0],`${tName(w)}'s pick makes it: ${tdLast(w)}`);
  if(d.won.length>=tdSpins()){const g=[];tdIds().forEach(t=>g.push(...d.picks[t].slice(0,-1)));d.won.forEach(t=>g.push(tdLast(t)));d.cats=g.slice(0,TBOARD)}
  render()},SPIN_MS+40)}
const tdNote=need=>need===3?'Only your first 2 picks are locked in. Your 3rd pick goes to a 50/50 spin against the other team\'s 3rd pick.':'Only your 1st pick is locked in. Your 2nd pick goes to a spin. The first winner comes off the wheel, then the last two teams spin for the final spot.';
function vTdraft(){const d=S.td,ids=tdIds(),c=TC(),mc=tMode()==='mc',spin=spinning(d.sp),full=tdFull();
 const slot=(t,i)=>{const x=d.picks[t][i],sp=i===d.need-1,res=d.cats&&sp?(d.won.includes(t)?' in':' out'):'';return`<div class="tdslot${sp?' sp':''}${res}"><small>${sp?(res===' in'?'Won the spin':res?'Lost the spin':'Goes to the spin'):'Locked in'}</small><b>${x?esc(x):'Not picked yet'}</b></div>`};
 const chips=t=>`<div class="tcats sm">${TCATS.map(k=>{const o=tdOwner(k),mine=o===t;return`<button type="button" data-tact="tdp" data-t="${t}" data-v="${esc(k)}" aria-pressed="${mine}" ${o&&!mine?'disabled':''}>${esc(k)}${o&&!mine?`<small>${esc(tName(o))}</small>`:''}</button>`}).join('')}</div>`;
 const card=t=>`<div class="tdteam" style="${tSty(t)}"><h3>${esc(tName(t))}</h3><div class="tdslots">${Array.from({length:d.need},(_,i)=>slot(t,i)).join('')}</div>
  ${!d.sp&&!d.cats?(hostPlays(t)?chips(t):`<p class="small" style="margin:0;font-weight:700">Picking on their phones · ${d.picks[t].length} of ${d.need}</p>`):''}</div>`;
 const wl=d.sp?d.sp.ids:ids.filter(t=>!d.won.includes(t));
 const wheel=full?`<div class="tdspin">${wheelHTML(wl.map(t=>TCOL[t][0]),wl.map(t=>tName(t)),d.sp,d.sp?Date.now()-d.sp.at:0)}
  <div class="tdspin-t">${spin?'<p class="tj-res">Spinning…</p>':d.sp?`<p class="tj-res">It landed on <b style="color:${TCOL[d.sp.w][0]}">${esc(tName(d.sp.w))}</b>. <b>${esc(tdLast(d.sp.w))}</b> makes it.</p>`:`<p class="muted" style="margin:0">On the wheel: ${wl.map(t=>`<b style="color:${TCOL[t][0]}">${esc(tName(t))}</b> (${esc(tdLast(t))})`).join(', ')}</p>`}
  ${!d.cats&&!spin?`<button class="pri go" data-tact="tdspin" type="button">${d.won.length?'Spin again':'Spin the wheel'}</button>`:''}</div></div>`:'';
 const fin=d.cats?`<section class="sec" style="padding-top:0"><h2>The categories</h2><div class="tcats">${d.cats.map(k=>`<span class="tdcat">${esc(k)}</span>`).join('')}</div></section>
  ${mc?`<section class="sec" style="padding-top:0"><h2>Difficulty</h2><p class="muted" style="margin:-6px 0 12px">Pick the levels the questions come from. The wager rounds always use 400 and 500 questions.</p><div class="tcats">${TLV.map(([v,l,w])=>`<button type="button" data-tact="tdlv" data-v="${v}" aria-pressed="${c.lv.includes(v)}">${l}<small>${w}</small></button>`).join('')}</div></section>`:''}
  <div class="row" style="padding-bottom:48px"><button class="pri go" data-tact="tdgo" type="button" ${mc&&!c.lv.length?'disabled':''}>Start the game</button>${mc&&!c.lv.length?'<span class="muted small" style="align-self:center">Pick at least one level.</span>':''}</div>`:'';
 if(spin)setTimeout(()=>{if(S.screen==='tdraft')render()},Math.max(50,SPIN_MS-(Date.now()-d.sp.at)+60));
 return`<div class="wrap"><p class="tdnote">${tdNote(d.need)}</p><div class="lead" style="padding-top:4px"><h2>Pick your categories</h2><p>${d.cats?'All set.':full?'Everyone has picked. Spin to see which picks make it.':`Each team picks ${d.need}. Anyone on a team can pick${party&&party.host?' from their phone':''}, and a category can only be picked once.`}</p></div>
 <div class="tdgrid" style="--n:${ids.length}">${ids.map(card).join('')}</div>${wheel}${fin}</div>`}

/* ---------- Multiple Choice wager round: after every 10 questions, every team bets on one 400 or 500 question ---------- */
const wgMax=t=>Math.max(0,(S.tg&&S.tg.sc[t])||0);
function wgStart(){const g=S.tg,cats=g.cats&&g.cats.length?g.cats:TCATS,all=cats.flatMap(cat=>TRIVIA[cat].filter(q=>q.d>=4).map(q=>({...q,cat}))),seen=new Set([...tused(),...g.list.map(qk)]);
 let p=all.filter(q=>!seen.has(qk(q)));if(!p.length)p=all;const q=p[Math.floor(Math.random()*p.length)];tused().push(qk(q));
 g.wn=(g.wn||0)+1;g.mc=null;g.wg={id:'w'+g.wn+Date.now().toString(36),q:mcQ(q),st:'bet',bets:{},dr:{},ans:{},by:{},res:{},endAt:0,warned:false};
 g.teams.forEach(t=>{if(!wgMax(t))g.wg.bets[t]=0});cue('turn');
 if(g.teams.every(t=>g.wg.bets[t]!=null)){S.screen='twg';wgAsk();return}go('twg')}
function wgBet(t,v,lock,by){const w=S.tg&&S.tg.wg;if(!w||w.st!=='bet'||w.bets[t]!=null||!S.tg.teams.includes(t))return;v=Math.max(0,Math.min(wgMax(t),Math.floor(+v||0)));
 if(!lock){w.dr[t]=v;render();return}
 w.bets[t]=v;if(S.tg.teams.every(x=>w.bets[x]!=null))wgAsk();else{toast(`${by?by+' · ':''}${tName(t)} locked in a bet`);render()}}
function wgAsk(){const w=S.tg&&S.tg.wg;if(!w||w.st!=='bet')return;S.tg.teams.forEach(t=>{if(w.bets[t]==null)w.bets[t]=0});
 const s=Math.round((+TC().secs||20)*1.5);w.st='q';w.endAt=Date.now()+s*1000;w.warned=false;cue('turn');render()}
function wgLock(t,v,by){const w=S.tg&&S.tg.wg;if(!w||w.st!=='q'||w.ans[t]!=null||!(v>=0&&v<=3)||!S.tg.teams.includes(t))return;
 w.ans[t]=v;w.by[t]=by||'';if(S.tg.teams.every(x=>w.ans[x]!=null))wgReveal();else{toast(`${by?by+' · ':''}${tName(t)} locked in an answer`);render()}}
function wgReveal(){const g=S.tg,w=g&&g.wg;if(!w||w.st!=='q')return;w.st='done';beep(2);
 g.teams.forEach(t=>{const b=w.bets[t]||0,ok=w.ans[t]===w.q.a,d=ok?b:-b;w.res[t]=d;if(b){tAdd(t,d);g.log.push({q:w.q.q,a:w.q.o[w.q.a],w:t,p:d})}});render()}
function vTwg(){const g=S.tg,w=g.wg,q=w.q,ids=g.teams,last=g.i+1>=g.list.length;
 const top=`${tScores()}<div class="tj-q mc"><div class="tj-meta">Wager round · ${esc(q.cat)} · 400 or 500</div><h2>${w.st==='bet'?'Place your bets':esc(q.q)}</h2>${w.st==='bet'?'':tFlag(q.f)}</div>`;
 let body='';
 if(w.st==='bet')body=`<p class="muted" style="text-align:center;margin:0">Bet any part of your points. Get it right and you win your bet. Get it wrong and you lose it.</p>
  <div class="tdgrid" style="--n:${ids.length}">${ids.map(t=>{const mx=wgMax(t),lk=w.bets[t]!=null,v=w.dr[t]??0;return`<div class="tdteam" style="${tSty(t)}"><h3>${esc(tName(t))}</h3><p class="small" style="margin:0;font-weight:700">${mx?`Can bet up to ${fmt(mx)}`:'No points to bet, so this team sits out'}</p>
   ${lk?(mx?'<p class="wgok">Bet locked in ✓</p>':''):hostPlays(t)?`<div class="wgbet"><input id="twb-${t}" type="number" inputmode="numeric" min="0" max="${mx}" step="50" value="${v}"><div class="row"><button type="button" class="ghost small" data-tact="twbq" data-t="${t}" data-v="0">0</button><button type="button" class="ghost small" data-tact="twbq" data-t="${t}" data-v="half">Half</button><button type="button" class="ghost small" data-tact="twbq" data-t="${t}" data-v="all">All</button></div><button type="button" class="pri" data-tact="twbl" data-t="${t}">Lock bet</button></div>`:'<p class="small" style="margin:0">Betting on their phones…</p>'}</div>`}).join('')}</div>
  <div class="row" style="justify-content:center"><button class="ghost" data-tact="twq" type="button">Show the question now</button></div><p class="muted small" style="text-align:center;margin:0">A team that hasn't locked a bet bets 0.</p>`;
 else{const done=w.st==='done',opt=i=>`<div class="mc-opt ${done?(i===q.a?'right':'dim'):''}"><i>${LETTERS[i]}</i><span>${esc(q.o[i])}</span></div>`;
  const mine=done?[]:ids.filter(t=>hostPlays(t)&&w.ans[t]==null);
  body=`${done?'':`<div class="mc-turn" style="--tc:var(--ink);--tl:#eef0f7"><span>Every team answers. Talk it over, then lock in.</span><b class="mc-clock" data-tclock>${Math.ceil(Math.max(0,(w.endAt-Date.now())/1000))}</b></div>`}
  <div class="mc-grid">${q.o.map((_,i)=>opt(i)).join('')}</div>
  ${mine.map(t=>`<div class="wgrow" style="${tSty(t)}"><b>${esc(tName(t))}</b>${LETTERS.map((l,i)=>`<button type="button" data-tact="twl" data-t="${t}" data-v="${i}">${l}</button>`).join('')}</div>`).join('')}
  <div class="tdgrid" style="--n:${ids.length}">${ids.map(t=>{const b=w.bets[t]||0,a=w.ans[t],d=w.res[t]||0;return`<div class="tdteam" style="${tSty(t)}"><h3>${esc(tName(t))}</h3>${done?`<p class="small" style="margin:0">Bet ${fmt(b)} · ${a==null?'no answer':'picked '+LETTERS[a]}</p><b class="wgd">${!b?'Sat out':d>0?'+'+fmt(d):'−'+fmt(-d)}</b>`:`<p class="wgok">${a!=null?'Locked in ✓':'Thinking…'}</p>`}</div>`}).join('')}</div>
  ${done?`<div class="row" style="justify-content:center"><button class="pri go" data-tact="twnext" type="button">${last?'See the results':'Next question'}</button></div>`:''}`}
 return`<div class="wrap tj-wrap">${top}${body}</div>`}

/* team names: anyone on a team can rename it from their phone in the lobby. The newest edit wins, a blank name
   keeps "Team N", and names lock once the host starts the game. */
function tNamesFromPhones(){const c=TC(),at=S.tnmAt||(S.tnmAt={});let ch=false;
 TT.slice(0,c.n).forEach((t,i)=>{let best=null;others().forEach(p=>{const e=p.presence.tnm;if(p.presence.role===t&&e&&typeof e==='object'&&+e.at>(best?+best.at:0))best=e});
  if(best&&+best.at>(at[t]||0)){at[t]=+best.at;c.teams[i]=pstr(best.v,24);ch=true}});
 if(ch)saveTC()}

/* host clicks */
document.addEventListener('click',e=>{const b=e.target.closest('[data-tact]');if(!b||!S)return;const a=b.dataset.tact,v=b.dataset.v,c=TC();
 switch(a){
 case'tmode':c.mode=v;saveTC();go('tsetup');break;
 case'tn':c.n=+v===3?3:2;saveTC();render();break;
 case'tnq':c.nq=+v;saveTC();render();break;
 case'tsecs':c.secs=+v;saveTC();render();break;
 case'tstart':c.teams=c.teams.map((x,i)=>String(x).trim()||DEFTC.teams[i]);saveTC();go('tlobby');break;
 case'tjoin':tJoin(v);break;
 case'tgo':case'tagain':if(tBlock()){toast(tBlock());break}c.teams=c.teams.map((x,i)=>String(x).trim()||DEFTC.teams[i]);saveTC();tdStart();break;
 case'tdp':if(hostPlays(b.dataset.t))tdPick(b.dataset.t,v);break;
 case'tdspin':tdSpin();break;
 case'tdlv':{const x=+v;c.lv=c.lv.includes(x)?c.lv.filter(y=>y!==x):[...c.lv,x].sort();saveTC();render();break}
 case'tdgo':if(S.td&&S.td.cats&&(tMode()!=='mc'||c.lv.length))startTrivia();break;
 case'twq':wgAsk();break;
 case'twbq':{const t=b.dataset.t;if(hostPlays(t))wgBet(t,v==='all'?wgMax(t):v==='half'?Math.floor(wgMax(t)/2):+v);break}
 case'twbl':{const t=b.dataset.t;if(hostPlays(t)){const el=document.getElementById('twb-'+t);wgBet(t,el?+el.value:0,true)}break}
 case'twl':{const t=b.dataset.t;if(hostPlays(t))wgLock(t,+v);break}
 case'tbz':c.buzz=v==='1';saveTC();render();break;
 case'topen':if(S.tg&&hostPlays(S.tg.turn))tjOpen(+b.dataset.c,+b.dataset.r);break;
 case'tbuzz':if(hostPlays(b.dataset.t))tjBuzz(b.dataset.t);break;
 case'tpeek':if(S.tg.cur&&tHostJudges()){S.tg.cur.peek=true;render()}break;
 case'tmark':if(tHostJudges())tjMark(v==='c');break;
 case'tnobody':if(tHostJudges())tjNobody();break;
 case'tback':tjDone();break;
 case'tend':go('tfinal');break;
 case'twnext':mcNext();break;
 case'tlock':if(S.tg&&S.tg.mc&&hostPlays(S.tg.mc.t))mcLock(S.tg.mc.t,+v);break;
 case'ttoggle':mcToggle();break;
 case'tnextq':mcNext();break;
 }});
document.addEventListener('input',e=>{const el=e.target;if(!el.dataset||el.dataset.tname===undefined||!S)return;TC().teams[+el.dataset.tname]=el.value.slice(0,24);saveTC()});
/* host clock for Multiple Choice, and the countdown on phones */
let tEnd=0,tLeft=0,tFS=null;
setInterval(()=>{if(party&&!party.host){const el=document.querySelector('[data-tclock]');if(el){const l=tEnd?Math.max(0,(tEnd-Date.now())/1000):tLeft;el.textContent=Math.ceil(l);el.classList.toggle('urg',l<=5)}return}
 if(S&&S.screen==='twg'&&S.tg&&S.tg.wg){const w=S.tg.wg;if(w.st==='q'){const l=Math.max(0,(w.endAt-Date.now())/1000),el=document.querySelector('[data-tclock]');if(el){el.textContent=Math.ceil(l);el.classList.toggle('urg',l<=5)}if(l<=5&&!w.warned){w.warned=true;cue('warn')}if(l<=0)wgReveal()}return}
 if(!S||S.screen!=='tmc'||!S.tg||!S.tg.mc)return;const m=S.tg.mc;if(!m.run||m.res)return;const l=mcLeft(m),el=document.querySelector('[data-tclock]');
 if(el){el.textContent=Math.ceil(l);el.classList.toggle('urg',l<=5)}if(l<=5&&!m.warned){m.warned=true;cue('warn')}if(l<=0)mcTimeout()},200);

/* ---------- what the host sends to phones ---------- */
function trivPub(st){if(st.k!=='trivia')return;const g=S.tg,c=TC(),live=['tboard','tq','tmc','twg','tfinal'].includes(S.screen)&&g;
 st.tm=live?g.m:tMode();st.tt=live?g.teams:TT.slice(0,c.n);st.tn=st.tt.map(t=>tName(t).slice(0,24));st.ts=live?st.tt.map(t=>g.sc[t]||0):null;
 if(S.screen==='tboard'&&g&&g.board)st.tv={t:g.turn,c:g.board.map(c=>[c.cat.slice(0,22),c.tiles.map(x=>x.done?[x.v,x.done]:[x.v])])};
 else if(S.screen==='tq'&&g&&g.cur){const q=g.cur,j=judgeId();st.tv={id:q.id,v:q.v,c:q.q.cat,q:q.q.q,f:q.q.f,b:q.buzz,by:q.by,tr:q.tried,r:q.res,a:q.res||(j&&j!=='host')?q.q.a:null}}
 else if(S.screen==='tmc'&&g&&g.mc){const m=g.mc,q=g.list[g.i];st.tv={id:m.id,i:g.i,n:g.list.length,c:q.cat,q:q.q,f:q.f,o:q.o,t:m.t,st:m.st,out:m.out,r:m.res,by:m.by,a:m.res?q.a:null,left:Math.round(mcLeft(m)*10)/10,run:m.run}}
 else if(S.screen==='twg'&&g&&g.wg){const w=g.wg,q=w.q,ids=g.teams;st.tv={id:w.id,st:w.st,c:q.cat,q:w.st==='bet'?null:q.q,f:w.st==='bet'?null:q.f,o:w.st==='bet'?null:q.o,a:w.st==='done'?q.a:null,mx:ids.map(wgMax),bl:ids.map(t=>w.bets[t]!=null?1:0),al:ids.map(t=>w.ans[t]!=null?1:0),bt:w.st==='done'?ids.map(t=>w.bets[t]||0):null,pk:w.st==='done'?ids.map(t=>w.ans[t]??-1):null,left:w.st==='q'?Math.round(Math.max(0,(w.endAt-Date.now())/1000)*10)/10:0,run:w.st==='q'}}
 else if(S.screen==='tdraft'&&S.td){const d=S.td;st.tv={id:d.id,need:d.need,pk:st.tt.map(t=>d.picks[t]||[]),sp:spinPub(d.sp),won:d.won,cats:d.cats,lv:tMode()==='mc'?c.lv:null}}}
/* taps from phones: buzz, lock in an answer, the judge marks right or wrong */
function trivPhone(){if(!party||!party.host||kindOf(S.screen)!=='trivia')return;const seen=party.seenEv||(party.seenEv={}),g=S.tg,jd=judgeId();
 if(S.screen==='tlobby')tNamesFromPhones();
 others().forEach(p=>{['tbz','tlk','tjm','tpk','tdp','twb','twl'].forEach(k=>{const e=p.presence[k];if(!e||typeof e!=='object'||!e.id||seen[p.peer+k]===e.id)return;seen[p.peer+k]=e.id;if(Math.abs(Date.now()-(+e.at||0))>20000)return;
  const r=p.presence.role,n=pstr(p.presence.nick,20)||'Someone',own=TT.includes(r)&&e.t===r&&jd!==p.peer;   // a tap only ever counts for the tapper's own team
  if(k==='tdp'){if(S.screen==='tdraft'&&S.td&&e.q===S.td.id&&own)tdPick(r,String(e.v));return}
  if(!g)return;
  if(k==='tpk'){if(S.screen==='tboard'&&own&&r===g.turn&&Array.isArray(e.v))tjOpen(+e.v[0],+e.v[1]);return}
  if(k==='twb'){if(S.screen==='twg'&&g.wg&&e.q===g.wg.id&&own&&g.teams.includes(r))wgBet(r,+e.v,true,n);return}
  if(k==='twl'){if(S.screen==='twg'&&g.wg&&e.q===g.wg.id&&own&&g.teams.includes(r))wgLock(r,+e.v,n);return}
  if(k==='tbz'&&S.screen==='tq'&&g.cur&&e.q===g.cur.id&&g.teams.includes(r)&&own)tjBuzz(r,n);
  else if(k==='tlk'&&S.screen==='tmc'&&g.mc&&e.q===g.mc.id&&r===g.mc.t&&jd!==p.peer)mcLock(r,+e.v,n);
  else if(k==='tjm'&&S.screen==='tq'&&g.cur&&e.q===g.cur.id&&r==='judge'&&judgeId()===p.peer){if(e.v==='n'){if(!g.cur.res)tjNobody()}else tjMark(e.v==='c')}})})}

/* ---------- what phones show (the whole phone screen while the host is in Trivia) ---------- */
function trivFollowAll(f,me,head){if(!f||f.k!=='trivia')return null;const x=f.tv,ids=f.tt||TT.slice(0,2),nm=t=>esc(tName(t,f)),col=t=>(TCOL[t]||TCOL.ta)[0];
 const myTeam=ids.includes(me.role)?me.role:null,live=['tdraft','tboard','tq','tmc','twg'].includes(f.s),mi=myTeam?ids.indexOf(myTeam):-1;
 const score=f.ts?`<div class="fscore">${ids.map((t,i)=>`<span style="background:${TCOL[t][1]};color:${TCOL[t][0]}">${nm(t)} <b>${fmt(+f.ts[i]||0)}</b></span>`).join('')}</div>`:'';
 const mates=myTeam?peers.filter(p=>!p.sameTab&&p.presence.role===myTeam).map(p=>esc(p.presence.host?'Host':pstr(p.presence.nick,20)||'Someone')):[];
 const who=myTeam?`<p class="small" style="margin:0;color:${col(myTeam)};font-weight:800">You're on ${nm(myTeam)}${mates.length?' with '+mates.join(', '):''}.</p>`:me.role==='judge'&&f.tm!=='mc'?`<p class="small" style="margin:0;font-weight:800">You're the judge.</p>`:f.s==='tdraft'&&freeSeat(me.role)?`<div class="faud"><b>The game hasn't started yet.</b> Pick a team to jump in.</div><div class="tpick">${[...ids.map(t=>[t,nm(t),`style="--tc:${col(t)}"`]),...(f.tm!=='mc'&&!judgeTakenBy()?[['judge','Judge','class="tjudge"']]:[])].map(([k,l,a])=>`<button type="button" data-tpact="trole" data-v="${k}" ${a}><b>${l}</b><span>${k==='judge'?'Nobody yet':esc(peers.filter(p=>!p.sameTab&&p.presence.role===k).map(p=>p.presence.host?'Host':pstr(p.presence.nick,20)||'Someone').join(', ')||'Nobody yet')}</span></button>`).join('')}</div>`:live?`<div class="faud"><b>You're watching.</b> You can join a team when the host opens the lobby for the next game.</div>`:'';
 let body='';
 if(f.s==='tmodes'||f.s==='tsetup')body=`<h2 class="ftitle">The host is setting up a trivia game</h2><p class="muted">You'll pick your team in the lobby.</p>`;
 else if(f.s==='tlobby'){const all=[...peers.filter(p=>!p.sameTab).map(p=>[pstr(p.presence.role,10),p.presence.host?'Host':pstr(p.presence.nick,20)||'Someone']),[me.role,me.nick+' (you)']];
  const opts=[...ids.map(t=>[t,nm(t),`style="--tc:${col(t)}"`]),...(f.tm!=='mc'?[['judge','Judge','class="tjudge"']]:[]),['aud','Just watch','class="taud"']];
  body=`<h2 class="ftitle">Pick your team</h2><div class="tpick">${opts.map(([k,l,a])=>{const ns=all.filter(y=>y[0]===k).map(y=>esc(y[1])),taken=k==='judge'&&me.role!=='judge'&&judgeTakenBy();return`<button type="button" data-tpact="trole" data-v="${k}" ${a} aria-pressed="${me.role===k}"><b>${l}${me.role===k?' ✓':taken?' · taken':''}</b><span>${ns.length?ns.join(', '):'Nobody yet'}</span></button>`}).join('')}</div>${myTeam?`<label class="tpname" style="--tc:${col(myTeam)}">Your team's name<input id="tpname" data-keep maxlength="24" autocomplete="off" value="${nm(myTeam)}" placeholder="${esc(DEFTC.teams[mi]||'')}"><small>Anyone on your team can change it until the game starts. Leave it blank to keep "${esc(DEFTC.teams[mi]||'')}".</small></label>`:''}<p class="muted small">The host starts the game when everyone's set.</p>`}
 else if(f.s==='tfinal'&&f.ts){const top=Math.max(...f.ts),w=ids.filter((t,i)=>f.ts[i]===top);body=`<div class="crown" style="color:${w.length===1?col(w[0]):'var(--ink)'}">${w.length===1?nm(w[0])+' wins':'It\'s a tie'}</div>`}
 else if(f.s==='tboard'&&x)body=`<h2 class="ftitle" style="color:${col(x.t)}">${nm(x.t)} ${x.t===myTeam?'(your team) ':''}is picking a tile</h2>${x.t===myTeam?'<p class="fnote">Your turn. Tap a tile to pick it.</p>':''}<div class="tj-board sm" style="--n:${x.c.length}">${x.c.map(c=>`<div class="tj-cat">${esc(c[0])}</div>`).join('')}${Array.from({length:TJ_ROWS},(_,r)=>x.c.map((c,ci)=>{const t=c[1][r];return!t?'<div></div>':t[1]?`<div class="tj-done${t[1]==='none'?' none':''}" style="${TCOL[t[1]]?tSty(t[1]):''}"></div>`:x.t===myTeam?`<button type="button" class="tj-tile" data-tpact="tpk" data-c="${ci}" data-r="${r}">${+t[0]}</button>`:`<div class="tj-tile">${+t[0]}</div>`}).join('')).join('')}</div>`;
 else if(f.s==='tdraft'&&x){const own=k=>ids.find((t,i)=>(x.pk[i]||[]).includes(k)),my=mi>=0?x.pk[mi]||[]:[],sp=x.sp,spin=sp&&spinLocal(sp),lockd=!!sp||!!x.cats;
  const wl=sp?sp.ids:ids.filter(t=>!(x.won||[]).includes(t)),full=ids.every((t,i)=>(x.pk[i]||[]).length===x.need);
  body=`<p class="tdnote">${tdNote(x.need)}</p><h2 class="ftitle">${x.cats?'The categories are set':full||sp?'Spinning for the last '+(x.need===3?'category':'categories'):myTeam?'Pick your team\'s categories':'Teams are picking categories'}</h2>
  ${myTeam&&!lockd?`<p class="muted small" style="margin:0">Pick ${x.need}. ${my.length} of ${x.need} picked. Tap a pick again to take it back.</p><div class="tcats sm">${TCATS.map(k=>{const o=own(k),i=my.indexOf(k);return`<button type="button" data-tpact="tdp" data-v="${esc(k)}" aria-pressed="${i>=0}" ${o&&o!==myTeam?'disabled':''}>${i>=0?`<b class="tdn">${i+1}</b>`:''}${esc(k)}${o&&o!==myTeam?`<small>${nm(o)}</small>`:''}</button>`}).join('')}</div>`:''}
  ${full||sp?`<div class="tdspin sm">${wheelHTML(wl.map(t=>col(t)),wl.map(t=>tName(t,f)),sp,sp?spinLocal(sp,1):0)}<p class="tj-res" style="font-size:17px">${spin?'Spinning…':sp?`It landed on <b style="color:${col(sp.w)}">${nm(sp.w)}</b>.`:'The host spins the wheel.'}</p></div>`:''}
  <div class="tdgrid sm">${ids.map((t,i)=>`<div class="tdteam" style="${tSty(t)}"><h3>${nm(t)}${t===myTeam?' (you)':''}</h3><div class="tdslots">${Array.from({length:x.need},(_,j)=>{const k=(x.pk[i]||[])[j],last=j===x.need-1,res=x.cats&&last?((x.won||[]).includes(t)?' in':' out'):'';return`<div class="tdslot${last?' sp':''}${res}"><small>${last?(res===' in'?'Won the spin':res?'Lost the spin':'Goes to the spin'):'Locked in'}</small><b>${k?esc(k):'…'}</b></div>`}).join('')}</div></div>`).join('')}</div>
  ${x.cats?`<div class="tcats sm">${x.cats.map(k=>`<span class="tdcat">${esc(k)}</span>`).join('')}</div><p class="muted small">${x.lv?'The host is picking the difficulty.':'The host starts the game.'}</p>`:''}`}
 else if(f.s==='twg'&&x){const lk=mi>=0&&x.bl[mi],mx=mi>=0?+x.mx[mi]||0:0,al=mi>=0&&x.al[mi],pick=me.twl&&me.twl.q===x.id?me.twl.v:null;
  if(x.st==='q'&&FS!==tFS){tFS=FS;tEnd=Date.now()+(+x.left||0)*1000;tLeft=+x.left||0}
  const opt=i=>`<button class="mc-opt ${x.st==='done'?(i===x.a?'right':'dim'):pick===i?'mine':''}" type="button" ${myTeam&&x.st==='q'&&!al?`data-tpact="twl" data-v="${i}"`:'disabled'}><i>${LETTERS[i]}</i><span>${esc(x.o[i])}</span></button>`;
  body=`<p class="muted small" style="margin:0;font-weight:700">Wager round · ${esc(x.c)} · 400 or 500</p>`;
  if(x.st==='bet')body+=`<h2 class="ftitle">Place your bets</h2><p class="muted small" style="margin:0">Right wins your bet. Wrong loses it. You'll see the question after everyone bets.</p>${!myTeam?'':!mx?'<p class="fnote">Your team has no points to bet, so you sit this one out.</p>':lk?'<p class="fnote">Your team\'s bet is locked in.</p>':`<div class="wgbet ph" style="--tc:${col(myTeam)}"><label>Bet up to ${fmt(mx)}<input id="tpbet" data-keep type="number" inputmode="numeric" min="0" max="${mx}" step="50" value="0"></label><div class="row"><button type="button" class="ghost small" data-tpact="twbq" data-v="0" data-m="${mx}">0</button><button type="button" class="ghost small" data-tpact="twbq" data-v="half" data-m="${mx}">Half</button><button type="button" class="ghost small" data-tpact="twbq" data-v="all" data-m="${mx}">All</button></div><button type="button" class="fbig" style="background:${col(myTeam)};color:#fff" data-tpact="twbl" data-m="${mx}">Lock bet</button><p class="muted small" style="margin:0">The first one on your team to lock it in decides.</p></div>`}`;
  else body+=`<h2 class="ftitle">${esc(x.q)}</h2>${tFlag(x.f,1)}${x.st==='q'?`<div class="mc-turn" style="--tc:var(--ink);--tl:#eef0f7"><span>${myTeam?(al?'Locked in. Waiting for the others.':'Your team answers. The first tap locks it in.'):'Every team answers'}</span><b class="mc-clock" data-tclock>${Math.ceil(+x.left||0)}</b></div>`:`<p class="tj-res">${ids.map((t,i)=>{const b=+x.bt[i]||0,ok=x.pk[i]===x.a;return`${nm(t)} ${!b?'sat out':ok?'+'+fmt(b):'−'+fmt(b)}`}).join(' · ')}</p>`}<div class="mc-grid sm">${x.o.map((_,i)=>opt(i)).join('')}</div>`}
 else if(f.s==='tq'&&x){const tr=x.tr||[],jb=f.tm==='jbuzz';let act='';
  if(x.r)act=`<div class="tj-ans"><small>Answer</small><b>${esc(x.a||'')}</b></div><p class="tj-res">${x.r==='none'?'No points on this one.':nm(x.r)+' banks '+(+x.v)+'.'}</p>`;
  else if(me.role==='judge'&&f.jd===myPeer())act=x.b?`<p class="tj-who" style="color:${col(x.b)}">${x.by?esc(x.by)+' ('+nm(x.b)+')':nm(x.b)} is answering</p><div class="tj-ans"><small>Answer</small><b>${esc(x.a||'')}</b></div><div class="tj-mark"><button class="ok" data-tpact="tjm" data-v="c" type="button">Correct</button><button class="no" data-tpact="tjm" data-v="w" type="button">Wrong</button></div>`:`<div class="tj-ans"><small>Answer (only you see this)</small><b>${esc(x.a||'')}</b></div><p class="muted" style="text-align:center">Waiting for a team to ${jb?'buzz in':'answer'}…</p><div class="row" style="justify-content:center"><button class="tnob" data-tpact="tjm" data-v="n" type="button">Nobody knows it</button></div>`;
  else if(x.b)act=`<p class="tj-who" style="color:${col(x.b)}">${x.by?esc(x.by)+' · ':''}${nm(x.b)}${x.b===myTeam?' (your team)':''} ${jb?'buzzed in':tr.length?'can steal':'answers'}</p>`;
  else if(jb&&myTeam)act=tr.includes(myTeam)?`<p class="fnote">Your team missed this one.</p>`:`<button type="button" class="fbig tbz" style="--tc:${col(myTeam)}" data-tpact="tbz">Buzz in!</button>`;
  else act=`<p class="muted" style="text-align:center">Waiting for a team to buzz in…</p>`;
  body=`<div class="tj-q sm"><div class="tj-meta">${esc(x.c)} · ${+x.v}</div><h2>${esc(x.q)}</h2>${tFlag(x.f,1)}</div>${act}`}
 else if(f.s==='tmc'&&x){const mine=myTeam===x.t,can=mine&&!x.r,lk=me.tlk&&me.tlk.q===x.id&&me.tlk.t===x.t?me.tlk.v:null;
  if(FS!==tFS){tFS=FS;tEnd=x.run?Date.now()+(+x.left||0)*1000:0;tLeft=+x.left||0}
  const opt=i=>{const out=(x.out||[]).includes(i),cls=x.r?(i===x.a?'right':out?'wrong':'dim'):out?'wrong':lk===i?'mine':'';return`<button class="mc-opt ${cls}" type="button" ${can&&!out&&lk===null?`data-tpact="tlk" data-v="${i}"`:'disabled'}><i>${LETTERS[i]}</i><span>${esc(x.o[i])}</span></button>`};
  body=`<p class="muted small" style="margin:0;font-weight:700">Question ${x.i+1} of ${x.n} · ${esc(x.c)}</p><h2 class="ftitle">${esc(x.q)}</h2>${tFlag(x.f,1)}
  ${x.r?`<p class="tj-res">${x.r==='none'?'Nobody got it.':(x.by?esc(x.by)+' · ':'')+nm(x.r)+' got it.'}</p>`:`<div class="mc-turn" style="${tSty(x.t)}"><span>${x.st==='steal'?'Steal':'Turn'}: <b>${nm(x.t)}</b>${mine?' (your team)':''}</span><b class="mc-clock" data-tclock>${Math.ceil(+x.left||0)}</b></div>`}
  <div class="mc-grid sm">${x.o.map((_,i)=>opt(i)).join('')}</div>${mine&&!x.r?'<p class="muted small" style="text-align:center">Talk it over. The first one on your team to tap locks it in.</p>':''}`}
 else body=`<h2 class="ftitle">Trivia</h2>`;
 return head+`<div class="wrap fbody">${score}${who}${body}</div>`}
/* phone taps */
document.addEventListener('click',e=>{const b=e.target.closest('[data-tpact]');if(!b||!party||party.host||!FS)return;const a=b.dataset.tpact;
 if(a==='trole'){const v=b.dataset.v;if(FS.s!=='tlobby'&&!(FS.s==='tdraft'&&freeSeat(party.role)&&v!=='aud')){toast('Pick your team once the host opens the lobby');return}if(v==='judge'&&party.role!=='judge'&&judgeTakenBy()){toast(judgeTakenBy()+' is already the judge');return}
  party.role=v;party.lead=false;party.next=null;party.late=false;PR&&PR.presence({role:v,lead:false}).catch(()=>{});toast(v==='aud'?'You\'re watching':v==='judge'?'You\'re the judge':'You joined '+tName(v,FS));render();return}
 const x=FS.tv;if(!x)return;const ev={id:Math.random().toString(36).slice(2,9),at:Date.now(),q:x.id,t:party.role};
 if(a==='twbq'){const el=document.getElementById('tpbet'),m=+b.dataset.m||0;if(el)el.value=b.dataset.v==='all'?m:b.dataset.v==='half'?Math.floor(m/2):0;return}
 if(a==='tpk'){ev.v=[+b.dataset.c,+b.dataset.r];PR&&PR.presence({tpk:ev}).catch(()=>{});toast('Picked');return}
 if(a==='tdp'){ev.v=b.dataset.v;PR&&PR.presence({tdp:ev}).catch(()=>{});return}
 if(a==='twbl'){const el=document.getElementById('tpbet');ev.v=Math.max(0,Math.min(+b.dataset.m||0,Math.floor(+(el&&el.value)||0)));PR&&PR.presence({twb:ev}).catch(()=>{});toast('Bet locked in: '+fmt(ev.v));return}
 if(a==='twl'){ev.v=+b.dataset.v;party.twl={q:x.id,v:ev.v};PR&&PR.presence({twl:ev}).catch(()=>{});toast('Locked in '+LETTERS[ev.v]);render();return}
 if(a==='tbz'){const t=party.role;if(!(FS.tt||[]).includes(t)||FS.tm!=='jbuzz'||(x.tr||[]).includes(t)||x.b||x.r)return;ev.t=t;party.tbz=ev;PR&&PR.presence({tbz:ev}).catch(()=>{});try{navigator.vibrate&&navigator.vibrate(80)}catch(_){}toast('Buzz sent. The fastest team gets it')}
 else if(a==='tlk'){ev.v=+b.dataset.v;party.tlk={q:x.id,t:x.t,v:ev.v};PR&&PR.presence({tlk:ev}).catch(()=>{});toast('Locked in '+LETTERS[ev.v]);render()}
 else if(a==='tjm'){ev.v=b.dataset.v;PR&&PR.presence({tjm:ev}).catch(()=>{});toast(ev.v==='c'?'Marked correct':ev.v==='n'?'Nobody got it':'Marked wrong')}});

/* a phone renames its team in the lobby: every keystroke is sent, so the last thing typed is what the host keeps */
document.addEventListener('input',e=>{const el=e.target;if(!el||el.id!=='tpname'||!party||party.host||!FS||FS.s!=='tlobby')return;PR&&PR.presence({tnm:{v:el.value.slice(0,24),at:Date.now()}}).catch(()=>{})});
