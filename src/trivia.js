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
const TJ_ROWS=5,MC_PTS=100,MC_STEAL=50;
const DEFTC={mode:'jeo',buzz:true,cats:['Anime','Basketball','Food','Movies','Video Games'],nq:12,secs:20,n:2,teams:['Team 1','Team 2','Team 3']};
let savedTC={};try{savedTC=JSON.parse(localStorage.getItem('dt-tcfg')||'{}')}catch(e){}
const TC=()=>{if(!S.tc){const c={...DEFTC,...savedTC};c.cats=(c.cats||[]).filter(x=>TRIVIA[x]);c.n=c.n===3?3:2;c.teams=TT.map((_,i)=>String((c.teams||[])[i]||DEFTC.teams[i]).slice(0,24));if(c.mode==='jbuzz'||c.mode==='jturn'){c.buzz=c.mode==='jbuzz';c.mode='jeo'}if(!TMODES[c.mode])c.mode='jeo';c.buzz=c.buzz!==false;if(![12,18,24].includes(+c.nq))c.nq=12;S.tc=c}return S.tc};
const saveTC=()=>{try{localStorage.setItem('dt-tcfg',JSON.stringify(TC()))}catch(e){}};
const isJ=m=>m==='jeo'||m==='jbuzz'||m==='jturn';
/* the mode the game actually plays: Jeopardy with buzzing on is 'jbuzz', with it off 'jturn' */
const tMode=()=>{const c=TC();return c.mode==='jeo'?(c.buzz?'jbuzz':'jturn'):c.mode};
const tcatOk=()=>{const c=TC(),n=c.cats.length;return isJ(c.mode)?n>=3&&n<=6:n>=1};
const tused=()=>S.tused||(S.tused=[]);
const LETTERS=['A','B','C','D'];
const tIds=()=>S.tg&&S.tg.teams||TT.slice(0,TC().n);
/* a team's name, on the host or on a phone */
const tNames=f=>(f&&f.tn)||(typeof S!=='undefined'&&S&&!(party&&!party.host)?TC().teams.slice(0,TC().n):null)||DEFTC.teams;
const tName=(t,f)=>{const i=TT.indexOf(t);return i<0?'':(tNames(f)[i]||DEFTC.teams[i])};
const tSty=t=>`--tc:${(TCOL[t]||TCOL.ta)[0]};--tl:${(TCOL[t]||TCOL.ta)[1]}`;
const tNext=(t,ids)=>ids[(ids.indexOf(t)+1)%ids.length];

/* pick an unused question from a category at a level (falls back to nearby levels, then reuses) */
function tPick(cat,d,taken){const L=TRIVIA[cat],u=tused(),fresh=q=>!u.includes(q.q)&&!taken.includes(q.q);
 for(const dd of [d,d+1,d-1,d+2,d-2]){const p=L.filter(q=>q.d===dd&&fresh(q));if(p.length)return p[Math.floor(Math.random()*p.length)]}
 const p=L.filter(q=>!taken.includes(q.q));return p.find(q=>q.d===d)||p[0]}

function startTrivia(){const c=TC(),m=tMode(),teams=TT.slice(0,c.n);S.undo=null;S.fj=null;
 const base={m,teams,sc:Object.fromEntries(teams.map(t=>[t,0])),log:[]};
 if(isJ(m)){const taken=[];
  S.tg={...base,turn:teams[0],board:c.cats.slice(0,6).map(cat=>({cat,tiles:Array.from({length:TJ_ROWS},(_,i)=>{const q=tPick(cat,i+1,taken);taken.push(q.q);return{v:(i+1)*100,q:{...q,cat},done:0}})})),cur:null};
  S.screen='tboard';render();return}
 const pool=shuffle(c.cats.flatMap(cat=>TRIVIA[cat].map(q=>({...q,cat})))),u=tused();
 let n=+c.nq||12;n=Math.max(teams.length,n-n%teams.length);   // every team gets the same number of turns
 const list=[...pool.filter(q=>!u.includes(q.q)),...pool.filter(q=>u.includes(q.q))].slice(0,n);
 S.tg={...base,list:list.map(q=>{const o=shuffle([q.a,...q.w]);return{q:q.q,cat:q.cat,o,a:o.indexOf(q.a)}}),i:-1,mc:null};mcNext()}
function tAdd(t,p){S.tg.sc[t]+=p;if(p>0)glowQ.add('ts-'+t)}

/* ---------- Jeopardy ---------- */
function tjOpen(ci,ri){const g=S.tg,tl=g.board[ci].tiles[ri];if(tl.done||g.cur)return;
 g.cur={c:ci,r:ri,v:tl.v,q:tl.q,id:Date.now().toString(36),pk:g.turn,buzz:g.m==='jturn'?g.turn:null,by:'',tried:[],res:null,peek:false};
 tused().push(tl.q.q);cue('turn');go('tq')}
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
 ${tScores(t)}<div class="turn"><h2 style="color:${TCOL[t][0]}">${esc(tName(t))}, pick a tile</h2><button data-tact="tend" type="button">End game</button></div>
 <div class="tj-board" style="--n:${g.board.length}">${g.board.map(c=>`<div class="tj-cat">${esc(c.cat)}</div>`).join('')}
 ${Array.from({length:TJ_ROWS},(_,r)=>g.board.map((c,ci)=>{const tl=c.tiles[r];return tl.done?tjDoneTile(tl):`<button class="tj-tile" data-tact="topen" data-c="${ci}" data-r="${r}" type="button">${tl.v}</button>`}).join('')).join('')}</div>
 <p class="muted small" style="padding-bottom:40px">${g.m==='jbuzz'?'Anyone can buzz in. A right answer banks the points and picks next. A wrong answer loses them.':'The team that picks a tile answers it. If they miss, the next team can steal. Teams take turns picking.'} ${left} tile${left===1?'':'s'} left.</p></div>`}
function vTq(){const g=S.tg,q=g.cur,hj=hostPlays('judge');
 const can=t=>!q.res&&!q.buzz&&!q.tried.includes(t);
 let act='';
 if(q.res)act=`<div class="tj-ans"><small>Answer</small><b>${esc(q.q.a)}</b></div><p class="tj-res">${q.res==='none'?'No points on this one.':`${esc(tName(q.res))} banks <b>${q.v}</b>.`}</p><div class="row" style="justify-content:center"><button class="pri go" data-tact="tback" type="button">Back to the board</button></div>`;
 else if(q.buzz){const steal=q.tried.length>0;act=`<p class="tj-who" style="color:${TCOL[q.buzz][0]}">${esc(q.by?q.by+' ('+tName(q.buzz)+')':tName(q.buzz))} ${g.m==='jbuzz'?'buzzed in':steal?'can steal':'answers'}</p>
  ${hj?`${q.peek?`<div class="tj-ans"><small>Answer</small><b>${esc(q.q.a)}</b></div>`:`<button class="ghost small" data-tact="tpeek" type="button">Show the answer on this screen</button>`}
  <div class="tj-mark"><button class="ok" data-tact="tmark" data-v="c" type="button">Correct</button><button class="no" data-tact="tmark" data-v="w" type="button">Wrong</button></div>`:`<p class="muted" style="text-align:center;margin:0">The judge marks it right or wrong on their phone.</p>`}`}
 else{const mine=g.teams.filter(t=>hostPlays(t)),inP=party&&party.host;
  act=`${mine.length?`<div class="tj-buzz" style="--n:${mine.length}">${mine.map(t=>`<button style="${tSty(t)}" data-tact="tbuzz" data-t="${t}" type="button" ${can(t)?'':'disabled'}><small>${q.tried.includes(t)?'Missed':'Buzz'}</small>${esc(tName(t))}</button>`).join('')}</div>`:''}
  <p class="muted small" style="text-align:center;margin:${mine.length?'0':'18px 0 0'}">${q.tried.length?'A team missed. The others can still buzz in and steal it.':inP?'Buzz in from your phone.':'Tap your team\'s buzzer.'}</p>`}
 return`<div class="wrap tj-wrap">${tScores(q.buzz)}<div class="tj-q"><div class="tj-meta">${esc(q.q.cat)} · ${q.v}</div><h2>${esc(q.q.q)}</h2></div>${act}
 ${!q.res&&hj?`<div class="row" style="justify-content:center;margin-top:8px"><button class="ghost" data-tact="tnobody" type="button">Nobody knows it</button></div>`:''}</div>`}

/* ---------- Multiple Choice (take turns, the next team steals on a miss) ---------- */
function mcNext(){const g=S.tg;g.i++;if(g.i>=g.list.length){g.mc=null;go('tfinal');return}
 const q=g.list[g.i],s=+TC().secs||20,n=g.teams.length,k=g.i%n,t=g.teams[k];tused().push(q.q);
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
 <div class="tj-q mc"><h2>${esc(q.q)}</h2></div>
 ${done?`<p class="tj-res">${m.res==='none'?`Nobody got it. The answer was <b>${esc(q.o[q.a])}</b>.`:`${m.by?esc(m.by)+' · ':''}${esc(tName(m.res))} ${m.st==='steal'?'stole it':'got it'} for <b>+${m.st==='steal'?MC_STEAL:MC_PTS}</b>.`}</p>`
  :`<div class="mc-turn" style="${tSty(t)}"><span>${m.st==='steal'?'Steal':'Your turn'}: <b>${esc(tName(t))}</b> for ${m.st==='steal'?MC_STEAL:MC_PTS}</span><b class="mc-clock" data-tclock>${Math.ceil(mcLeft(m))}</b></div>`}
 <div class="mc-grid">${q.o.map((_,i)=>opt(i)).join('')}</div>
 ${done?`<div class="row" style="justify-content:center;margin-top:18px"><button class="pri go" data-tact="tnextq" type="button">${g.i+1>=g.list.length?'See the results':'Next question'}</button></div>`:`<p class="muted small" style="text-align:center">${party&&party.host?(hostPlays(t)?`You're on ${esc(tName(t))}. Tap your answer, or lock in from a phone.`:`Anyone on ${esc(tName(t))} locks in from their phone.`):`${esc(tName(t))}, tap your answer.`}</p>`}</div>`}

/* ---------- setup, lobby, final ---------- */
function vTmodes(){return`<div class="wrap">${back('home','Home')}<div class="lead"><h2>Choose a trivia game</h2><p>2 or 3 teams, ${TCATS.length} categories, from anime to history.</p></div>
 <div class="bigmodes">${Object.entries(TMODES).map(([k,[t,p]])=>`<button data-tact="tmode" data-v="${k}" type="button"><b>${t}</b><p>${p}</p></button>`).join('')}</div></div>`}
function vTsetup(){const c=TC(),j=isJ(c.mode),n=c.cats.length;return`<div class="wrap">${back('tmodes')}
 <div class="lead"><h2>${TMODES[c.mode][0]}</h2></div>
 <section class="sec" style="padding-top:0"><div class="tsec-h"><h2>Teams</h2><div class="seg">${[2,3].map(x=>`<button type="button" data-tact="tn" data-v="${x}" aria-pressed="${c.n===x}">${x} teams</button>`).join('')}</div></div>
  <div class="tteams" style="--n:${c.n}">${TT.slice(0,c.n).map((t,i)=>`<div class="tteam" style="${tSty(t)}"><label for="tn${i}">Team ${i+1}</label><input id="tn${i}" data-tname="${i}" value="${esc(c.teams[i])}" maxlength="24" placeholder="Name your team"></div>`).join('')}</div></section>
 <section class="sec" style="padding-top:0"><h2>Categories</h2><p class="muted" style="margin:-6px 0 14px">${j?'Pick 3 to 6. Each one becomes a column on the board.':'Questions are mixed from the ones you pick.'} <b>${n} picked</b></p>
  <div class="tcats">${TCATS.map(k=>`<button type="button" data-tact="tcat" data-v="${esc(k)}" aria-pressed="${c.cats.includes(k)}">${esc(k)}<small>${TRIVIA[k].length}</small></button>`).join('')}</div>
  <div class="row" style="margin-top:12px"><button type="button" class="ghost small" data-tact="tcatrand">${j?'Random 5':'All of them'}</button><button type="button" class="ghost small" data-tact="tcatnone">Clear</button></div></section>
 ${j?`<section class="sec" style="padding-top:0"><h2>Rules</h2><div class="opts">
  <label>Buzzing<div class="seg">${[[1,'On'],[0,'Off']].map(([x,l])=>`<button type="button" data-tact="tbz" data-v="${x}" aria-pressed="${!!c.buzz===!!x}">${l}</button>`).join('')}</div></label></div>
  <p class="note">${c.buzz?'Teams buzz in from their own phones, and each phone only buzzes for its own team. A right answer banks the points and picks next. A wrong answer loses them, and the other teams can still buzz in.':'Teams take turns. The team that picks a tile answers it. A miss lets the next team steal, with no minus points.'} The judge marks every answer.</p></section>`:`<section class="sec" style="padding-top:0"><h2>Rules</h2><div class="opts">
  <label>Questions<div class="seg">${[12,18,24].map(x=>`<button type="button" data-tact="tnq" data-v="${x}" aria-pressed="${+c.nq===x}">${x}</button>`).join('')}</div></label>
  <label>Seconds to answer<div class="seg">${[15,20,30].map(x=>`<button type="button" data-tact="tsecs" data-v="${x}" aria-pressed="${+c.secs===x}">${x}</button>`).join('')}</div></label></div>
  <p class="note">Teams take turns. A right answer is worth ${MC_PTS}. A miss or running out of time hands the question to the next team to steal for ${MC_STEAL}.</p></section>`}
 <section class="sec" style="padding-top:0;padding-bottom:48px"><button class="pri go" data-tact="tstart" type="button" ${tcatOk()?'':'disabled'}>Next: the lobby</button>${tcatOk()?'':`<p class="muted small">${j?(n<3?'Pick at least 3 categories.':'Pick 6 or fewer categories.'):'Pick at least one category.'}</p>`}</section></div>`}
// Only the judge marks Jeopardy answers (Zuhair, Dec 17), so in a party a Jeopardy game can't start without one. The host can be the judge.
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
 <div class="row" style="margin:22px 0 48px"><button class="pri go" data-tact="tgo" type="button" ${tBlock()?'disabled':''}>Start the game</button>${tBlock()?`<span class="muted small" style="align-self:center">${tBlock()}</span>`:''}${tNoPhones()?'<button class="ghost" data-tact="tbz" data-v="0" type="button">Turn buzzing off</button>':''}<button data-act="goto" data-v="tsetup" type="button">Back to settings</button></div></div>`}
function tRank(sc,ids){const top=Math.max(...ids.map(t=>sc[t]||0)),w=ids.filter(t=>(sc[t]||0)===top);return{top,w}}
function vTfinal(){const g=S.tg,ids=tIds(),{w}=tRank(g.sc,ids),order=[...ids].sort((a,b)=>(g.sc[b]||0)-(g.sc[a]||0));return`<div class="wrap" style="padding-block:10px 48px">
 <div class="crown" style="color:${w.length===1?TCOL[w[0]][0]:'var(--ink)'}">${w.length===1?esc(tName(w[0]))+' wins':w.length===ids.length?'It\'s a tie':w.map(t=>esc(tName(t))).join(' and ')+' tie for first'}</div>
 <div class="tfinal" style="--n:${ids.length}">${order.map(t=>`<div style="${tSty(t)}">${esc(tName(t))}<b>${fmt(g.sc[t]||0)}</b></div>`).join('')}</div>
 <div class="loglist">${(g.log||[]).slice(-30).map(l=>`<div><span>${esc(l.q)}${l.a?` <span class="muted small">${esc(l.a)}</span>`:''}</span><span class="tag${l.w==='none'?' tie':''}" style="${l.w!=='none'?`background:${TCOL[l.w][1]};color:${TCOL[l.w][0]}`:''}">${l.w==='none'?'No one':esc(tName(l.w))+' +'+l.p}</span></div>`).join('')}</div>
 <div class="row"><button class="pri go" data-tact="tagain" type="button">Play again</button><button data-act="goto" data-v="tsetup" type="button">Change settings</button><button data-act="goto" data-v="home" type="button">Home</button></div></div>`}
const TVIEWS={tmodes:vTmodes,tsetup:vTsetup,tlobby:vTlobby,tboard:vTboard,tq:vTq,tmc:vTmc,tfinal:vTfinal};
const TICON=`<svg viewBox="0 0 240 150" aria-hidden="true"><rect x="14" y="20" width="212" height="118" rx="14" fill="#16215c"/>${[0,1,2].map(r=>[0,1,2,3].map(c=>`<rect x="${26+c*50}" y="${32+r*34}" width="42" height="26" rx="5" fill="${r===1&&c===2?'#f5c542':'#2b3a8f'}"/>`).join('')).join('')}<text x="${26+2*50+21}" y="${32+34+19}" text-anchor="middle" font-size="16" font-weight="800" fill="#16215c" font-family="system-ui">?</text></svg>`;
const trivHomePanel=()=>`<button class="panel t" data-act="land" data-v="t" type="button"><div><h1>Trivia</h1><p style="margin-top:12px">Quiz battles for 2 or 3 teams, on sports, anime, movies, history and more.</p></div>${TICON}<ul><li>Jeopardy (buzz in or take turns)</li><li>Multiple Choice</li></ul><span class="cta">Play →</span></button>`;

/* host clicks */
document.addEventListener('click',e=>{const b=e.target.closest('[data-tact]');if(!b||!S)return;const a=b.dataset.tact,v=b.dataset.v,c=TC();
 switch(a){
 case'tmode':c.mode=v;if(isJ(v)&&c.cats.length>6)c.cats=c.cats.slice(0,6);saveTC();go('tsetup');break;
 case'tn':c.n=+v===3?3:2;saveTC();render();break;
 case'tcat':c.cats=c.cats.includes(v)?c.cats.filter(x=>x!==v):[...c.cats,v].sort((x,y)=>x.localeCompare(y));saveTC();render();break;
 case'tcatrand':c.cats=(isJ(c.mode)?shuffle(TCATS).slice(0,5):[...TCATS]).sort((x,y)=>x.localeCompare(y));saveTC();render();break;
 case'tcatnone':c.cats=[];saveTC();render();break;
 case'tnq':c.nq=+v;saveTC();render();break;
 case'tsecs':c.secs=+v;saveTC();render();break;
 case'tstart':if(!tcatOk())break;c.teams=c.teams.map((x,i)=>String(x).trim()||DEFTC.teams[i]);saveTC();go('tlobby');break;
 case'tjoin':tJoin(v);break;
 case'tgo':case'tagain':if(tBlock()){toast(tBlock());break}startTrivia();break;
 case'tbz':c.buzz=v==='1';saveTC();render();break;
 case'topen':tjOpen(+b.dataset.c,+b.dataset.r);break;
 case'tbuzz':if(hostPlays(b.dataset.t))tjBuzz(b.dataset.t);break;
 case'tpeek':if(S.tg.cur&&hostPlays('judge')){S.tg.cur.peek=true;render()}break;
 case'tmark':if(hostPlays('judge'))tjMark(v==='c');break;
 case'tnobody':if(hostPlays('judge'))tjNobody();break;
 case'tback':tjDone();break;
 case'tend':go('tfinal');break;
 case'tlock':if(S.tg&&S.tg.mc&&hostPlays(S.tg.mc.t))mcLock(S.tg.mc.t,+v);break;
 case'ttoggle':mcToggle();break;
 case'tnextq':mcNext();break;
 }});
document.addEventListener('input',e=>{const el=e.target;if(!el.dataset||el.dataset.tname===undefined||!S)return;TC().teams[+el.dataset.tname]=el.value.slice(0,24);saveTC()});
/* host clock for Multiple Choice, and the countdown on phones */
let tEnd=0,tLeft=0,tFS=null;
setInterval(()=>{if(party&&!party.host){const el=document.querySelector('[data-tclock]');if(el){const l=tEnd?Math.max(0,(tEnd-Date.now())/1000):tLeft;el.textContent=Math.ceil(l);el.classList.toggle('urg',l<=5)}return}
 if(!S||S.screen!=='tmc'||!S.tg||!S.tg.mc)return;const m=S.tg.mc;if(!m.run||m.res)return;const l=mcLeft(m),el=document.querySelector('[data-tclock]');
 if(el){el.textContent=Math.ceil(l);el.classList.toggle('urg',l<=5)}if(l<=5&&!m.warned){m.warned=true;cue('warn')}if(l<=0)mcTimeout()},200);

/* ---------- what the host sends to phones ---------- */
function trivPub(st){if(st.k!=='trivia')return;const g=S.tg,c=TC(),live=['tboard','tq','tmc','tfinal'].includes(S.screen)&&g;
 st.tm=live?g.m:tMode();st.tt=live?g.teams:TT.slice(0,c.n);st.tn=st.tt.map(t=>tName(t).slice(0,24));st.ts=live?st.tt.map(t=>g.sc[t]||0):null;
 if(S.screen==='tboard'&&g&&g.board)st.tv={t:g.turn,c:g.board.map(c=>[c.cat.slice(0,22),c.tiles.map(x=>x.done?[x.v,x.done]:[x.v])])};
 else if(S.screen==='tq'&&g&&g.cur){const q=g.cur,j=judgeId();st.tv={id:q.id,v:q.v,c:q.q.cat,q:q.q.q,b:q.buzz,by:q.by,tr:q.tried,r:q.res,a:q.res||(j&&j!=='host')?q.q.a:null}}
 else if(S.screen==='tmc'&&g&&g.mc){const m=g.mc,q=g.list[g.i];st.tv={id:m.id,i:g.i,n:g.list.length,c:q.cat,q:q.q,o:q.o,t:m.t,st:m.st,out:m.out,r:m.res,by:m.by,a:m.res?q.a:null,left:Math.round(mcLeft(m)*10)/10,run:m.run}}}
/* taps from phones: buzz, lock in an answer, the judge marks right or wrong */
function trivPhone(){if(!party||!party.host||kindOf(S.screen)!=='trivia'||!S.tg)return;const seen=party.seenEv||(party.seenEv={}),g=S.tg;
 others().forEach(p=>{['tbz','tlk','tjm'].forEach(k=>{const e=p.presence[k];if(!e||typeof e!=='object'||!e.id||seen[p.peer+k]===e.id)return;seen[p.peer+k]=e.id;if(Math.abs(Date.now()-(+e.at||0))>20000)return;
  const r=p.presence.role,n=pstr(p.presence.nick,20)||'Someone';
  if(k==='tbz'&&S.screen==='tq'&&g.cur&&e.q===g.cur.id&&g.teams.includes(r)&&e.t===r&&judgeId()!==p.peer)tjBuzz(r,n);
  else if(k==='tlk'&&S.screen==='tmc'&&g.mc&&e.q===g.mc.id&&r===g.mc.t)mcLock(r,+e.v,n);
  else if(k==='tjm'&&S.screen==='tq'&&g.cur&&e.q===g.cur.id&&r==='judge'&&judgeId()===p.peer){if(e.v==='n'){if(!g.cur.res)tjNobody()}else tjMark(e.v==='c')}})})}

/* ---------- what phones show (the whole phone screen while the host is in Trivia) ---------- */
function trivFollowAll(f,me,head){if(!f||f.k!=='trivia')return null;const x=f.tv,ids=f.tt||TT.slice(0,2),nm=t=>esc(tName(t,f)),col=t=>(TCOL[t]||TCOL.ta)[0];
 const myTeam=ids.includes(me.role)?me.role:null,live=['tboard','tq','tmc'].includes(f.s);
 const score=f.ts?`<div class="fscore">${ids.map((t,i)=>`<span style="background:${TCOL[t][1]};color:${TCOL[t][0]}">${nm(t)} <b>${fmt(+f.ts[i]||0)}</b></span>`).join('')}</div>`:'';
 const mates=myTeam?peers.filter(p=>!p.sameTab&&p.presence.role===myTeam).map(p=>esc(p.presence.host?'Host':pstr(p.presence.nick,20)||'Someone')):[];
 const who=myTeam?`<p class="small" style="margin:0;color:${col(myTeam)};font-weight:800">You're on ${nm(myTeam)}${mates.length?' with '+mates.join(', '):''}.</p>`:me.role==='judge'&&f.tm!=='mc'?`<p class="small" style="margin:0;font-weight:800">You're the judge.</p>`:live?`<div class="faud"><b>You're watching.</b> You can join a team when the host opens the lobby for the next game.</div>`:'';
 let body='';
 if(f.s==='tmodes'||f.s==='tsetup')body=`<h2 class="ftitle">The host is setting up a trivia game</h2><p class="muted">You'll pick your team in the lobby.</p>`;
 else if(f.s==='tlobby'){const all=[...peers.filter(p=>!p.sameTab).map(p=>[pstr(p.presence.role,10),p.presence.host?'Host':pstr(p.presence.nick,20)||'Someone']),[me.role,me.nick+' (you)']];
  const opts=[...ids.map(t=>[t,nm(t),`style="--tc:${col(t)}"`]),...(f.tm!=='mc'?[['judge','Judge','class="tjudge"']]:[]),['aud','Just watch','class="taud"']];
  body=`<h2 class="ftitle">Pick your team</h2><div class="tpick">${opts.map(([k,l,a])=>{const ns=all.filter(y=>y[0]===k).map(y=>esc(y[1])),taken=k==='judge'&&me.role!=='judge'&&judgeTakenBy();return`<button type="button" data-tpact="trole" data-v="${k}" ${a} aria-pressed="${me.role===k}"><b>${l}${me.role===k?' ✓':taken?' · taken':''}</b><span>${ns.length?ns.join(', '):'Nobody yet'}</span></button>`}).join('')}</div><p class="muted small">The host starts the game when everyone's set.</p>`}
 else if(f.s==='tfinal'&&f.ts){const top=Math.max(...f.ts),w=ids.filter((t,i)=>f.ts[i]===top);body=`<div class="crown" style="color:${w.length===1?col(w[0]):'var(--ink)'}">${w.length===1?nm(w[0])+' wins':'It\'s a tie'}</div>`}
 else if(f.s==='tboard'&&x)body=`<h2 class="ftitle" style="color:${col(x.t)}">${nm(x.t)} ${x.t===myTeam?'(your team) ':''}is picking a tile</h2><div class="tj-board sm" style="--n:${x.c.length}">${x.c.map(c=>`<div class="tj-cat">${esc(c[0])}</div>`).join('')}${Array.from({length:TJ_ROWS},(_,r)=>x.c.map(c=>{const t=c[1][r];return!t?'<div></div>':t[1]?`<div class="tj-done${t[1]==='none'?' none':''}" style="${TCOL[t[1]]?tSty(t[1]):''}"></div>`:`<div class="tj-tile">${+t[0]}</div>`}).join('')).join('')}</div>`;
 else if(f.s==='tq'&&x){const tr=x.tr||[],jb=f.tm==='jbuzz';let act='';
  if(x.r)act=`<div class="tj-ans"><small>Answer</small><b>${esc(x.a||'')}</b></div><p class="tj-res">${x.r==='none'?'No points on this one.':nm(x.r)+' banks '+(+x.v)+'.'}</p>`;
  else if(me.role==='judge'&&f.jd===myPeer())act=x.b?`<p class="tj-who" style="color:${col(x.b)}">${x.by?esc(x.by)+' ('+nm(x.b)+')':nm(x.b)} is answering</p><div class="tj-ans"><small>Answer</small><b>${esc(x.a||'')}</b></div><div class="tj-mark"><button class="ok" data-tpact="tjm" data-v="c" type="button">Correct</button><button class="no" data-tpact="tjm" data-v="w" type="button">Wrong</button></div>`:`<div class="tj-ans"><small>Answer (only you see this)</small><b>${esc(x.a||'')}</b></div><p class="muted" style="text-align:center">Waiting for a team to ${jb?'buzz in':'answer'}…</p><div class="row" style="justify-content:center"><button class="tnob" data-tpact="tjm" data-v="n" type="button">Nobody knows it</button></div>`;
  else if(x.b)act=`<p class="tj-who" style="color:${col(x.b)}">${x.by?esc(x.by)+' · ':''}${nm(x.b)}${x.b===myTeam?' (your team)':''} ${jb?'buzzed in':tr.length?'can steal':'answers'}</p>`;
  else if(jb&&myTeam)act=tr.includes(myTeam)?`<p class="fnote">Your team missed this one.</p>`:`<button type="button" class="fbig tbz" style="--tc:${col(myTeam)}" data-tpact="tbz">Buzz in!</button>`;
  else act=`<p class="muted" style="text-align:center">Waiting for a team to buzz in…</p>`;
  body=`<div class="tj-q sm"><div class="tj-meta">${esc(x.c)} · ${+x.v}</div><h2>${esc(x.q)}</h2></div>${act}`}
 else if(f.s==='tmc'&&x){const mine=myTeam===x.t,can=mine&&!x.r,lk=me.tlk&&me.tlk.q===x.id&&me.tlk.t===x.t?me.tlk.v:null;
  if(FS!==tFS){tFS=FS;tEnd=x.run?Date.now()+(+x.left||0)*1000:0;tLeft=+x.left||0}
  const opt=i=>{const out=(x.out||[]).includes(i),cls=x.r?(i===x.a?'right':out?'wrong':'dim'):out?'wrong':lk===i?'mine':'';return`<button class="mc-opt ${cls}" type="button" ${can&&!out&&lk===null?`data-tpact="tlk" data-v="${i}"`:'disabled'}><i>${LETTERS[i]}</i><span>${esc(x.o[i])}</span></button>`};
  body=`<p class="muted small" style="margin:0;font-weight:700">Question ${x.i+1} of ${x.n} · ${esc(x.c)}</p><h2 class="ftitle">${esc(x.q)}</h2>
  ${x.r?`<p class="tj-res">${x.r==='none'?'Nobody got it.':(x.by?esc(x.by)+' · ':'')+nm(x.r)+' got it.'}</p>`:`<div class="mc-turn" style="${tSty(x.t)}"><span>${x.st==='steal'?'Steal':'Turn'}: <b>${nm(x.t)}</b>${mine?' (your team)':''}</span><b class="mc-clock" data-tclock>${Math.ceil(+x.left||0)}</b></div>`}
  <div class="mc-grid sm">${x.o.map((_,i)=>opt(i)).join('')}</div>${mine&&!x.r?'<p class="muted small" style="text-align:center">Talk it over. The first one on your team to tap locks it in.</p>':''}`}
 else body=`<h2 class="ftitle">Trivia</h2>`;
 return head+`<div class="wrap fbody">${score}${who}${body}</div>`}
/* phone taps */
document.addEventListener('click',e=>{const b=e.target.closest('[data-tpact]');if(!b||!party||party.host||!FS)return;const a=b.dataset.tpact;
 if(a==='trole'){const v=b.dataset.v;if(FS.s!=='tlobby'){toast('Pick your team once the host opens the lobby');return}if(v==='judge'&&party.role!=='judge'&&judgeTakenBy()){toast(judgeTakenBy()+' is already the judge');return}
  party.role=v;party.lead=false;party.next=null;party.late=false;PR&&PR.presence({role:v,lead:false}).catch(()=>{});toast(v==='aud'?'You\'re watching':v==='judge'?'You\'re the judge':'You joined '+tName(v,FS));render();return}
 const x=FS.tv;if(!x)return;const ev={id:Math.random().toString(36).slice(2,9),at:Date.now(),q:x.id};
 if(a==='tbz'){const t=party.role;if(!(FS.tt||[]).includes(t)||FS.tm!=='jbuzz'||(x.tr||[]).includes(t)||x.b||x.r)return;ev.t=t;party.tbz=ev;PR&&PR.presence({tbz:ev}).catch(()=>{});try{navigator.vibrate&&navigator.vibrate(80)}catch(_){}toast('You buzzed in')}
 else if(a==='tlk'){ev.v=+b.dataset.v;party.tlk={q:x.id,t:x.t,v:ev.v};PR&&PR.presence({tlk:ev}).catch(()=>{});toast('Locked in '+LETTERS[ev.v]);render()}
 else if(a==='tjm'){ev.v=b.dataset.v;PR&&PR.presence({tjm:ev}).catch(()=>{});toast(ev.v==='c'?'Marked correct':ev.v==='n'?'Nobody got it':'Marked wrong')}});
