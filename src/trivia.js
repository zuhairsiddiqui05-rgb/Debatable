/* ---------- Trivia: Jeopardy (buzz in), Jeopardy (take turns), Multiple Choice ----------
   Questions live in topics/trivia-bank.js (TRIVIA). This file holds every Trivia screen, the host's
   game logic, what the host sends to phones (trivPub) and what phones show and send (trivFollow, data-tpact). */
const TCATS=Object.keys(TRIVIA).sort((a,b)=>a.localeCompare(b));
const TMODES={
 jbuzz:['Jeopardy: Buzz in','A classic board of categories worth 100 to 500. Anyone can buzz in. Right answers bank the points, wrong ones lose them, and the other team can steal.'],
 jturn:['Jeopardy: Take turns','The same classic board, but teams take turns. The team that picks a tile answers it. Miss it and the other team gets one try to steal.'],
 mc:['Multiple Choice','Teams take turns answering against the clock, four choices each. Miss it and the other team can steal from the choices left.']};
const TSCREENS=['tmodes','tsetup','tboard','tq','tmc','tfinal'];
const TJ_ROWS=5,MC_PTS=100,MC_STEAL=50;
const DEFTC={mode:'jbuzz',cats:['Anime','Basketball','Food','Movies','Video Games'],nq:10,secs:20};
let savedTC={};try{savedTC=JSON.parse(localStorage.getItem('dt-tcfg')||'{}')}catch(e){}
const TC=()=>{if(!S.tc){S.tc={...DEFTC,...savedTC};S.tc.cats=(S.tc.cats||[]).filter(c=>TRIVIA[c])}return S.tc};
const saveTC=()=>{try{localStorage.setItem('dt-tcfg',JSON.stringify(TC()))}catch(e){}};
const isJ=m=>m==='jbuzz'||m==='jturn';
const tcatOk=()=>{const c=TC(),n=c.cats.length;return isJ(c.mode)?n>=3&&n<=6:n>=1};
const tused=()=>S.tused||(S.tused=[]);
const LETTERS=['A','B','C','D'];
/* someone on a team may act: their team's leader if the team has one on a phone, else anyone on it */
const tCanLock=(t,id)=>{const ld=leadId(t);return!ld||ld===id};

/* pick an unused question from a category at a level (falls back to nearby levels, then reuses) */
function tPick(cat,d,taken){const L=TRIVIA[cat],u=tused(),fresh=q=>!u.includes(q.q)&&!taken.includes(q.q);
 for(const dd of [d,d+1,d-1,d+2,d-2]){const p=L.filter(q=>q.d===dd&&fresh(q));if(p.length)return p[Math.floor(Math.random()*p.length)]}
 const p=L.filter(q=>!taken.includes(q.q));return p.find(q=>q.d===d)||p[0]}

function startTrivia(){const c=TC(),m=c.mode;S.undo=null;S.score={red:0,blue:0};
 if(isJ(m)){const taken=[];const cats=c.cats.slice(0,6);
  S.tg={m,turn:'red',board:cats.map(cat=>({cat,tiles:Array.from({length:TJ_ROWS},(_,i)=>{const q=tPick(cat,i+1,taken);taken.push(q.q);return{v:(i+1)*100,q:{...q,cat},done:0}})})),cur:null,log:[]};
  S.screen='tboard'}
 else{const pool=shuffle(c.cats.flatMap(cat=>TRIVIA[cat].map(q=>({...q,cat})))),u=tused();
  const list=[...pool.filter(q=>!u.includes(q.q)),...pool.filter(q=>u.includes(q.q))].slice(0,+c.nq||10);
  S.tg={m,list:list.map(q=>{const o=shuffle([q.a,...q.w]);return{q:q.q,cat:q.cat,o,a:o.indexOf(q.a)}}),i:-1,mc:null,log:[]};mcNext();return}
 render()}

/* ---------- Jeopardy ---------- */
function tjOpen(ci,ri){const g=S.tg,tl=g.board[ci].tiles[ri];if(tl.done||g.cur)return;
 g.cur={c:ci,r:ri,v:tl.v,q:tl.q,id:Date.now().toString(36),pk:g.turn,buzz:g.m==='jturn'?g.turn:null,by:'',tried:[],res:null,peek:false};
 tused().push(tl.q.q);cue('turn');go('tq')}
function tjBuzz(t,by){const g=S.tg,q=g&&g.cur;if(!q||q.res||q.buzz||g.m!=='jbuzz'||q.tried.includes(t))return;
 q.buzz=t;q.by=by||'';cue('int');flash(`var(--${t})`,(by?by+' buzzed in!':name(t)+' buzzed in!'));render()}
function tjMark(ok){const g=S.tg,q=g&&g.cur;if(!q||q.res||!q.buzz)return;const t=q.buzz;
 if(ok){S.score[t]+=q.v;glowQ.add('score-'+t);q.res=t;q.peek=true;flash('var(--green)',`${name(t)} +${q.v}`);beep(1)}
 else{if(g.m==='jbuzz')S.score[t]-=q.v;q.tried.push(t);q.buzz=null;q.by='';
  const o=other(t);if(q.tried.includes(o)){q.res='none';q.peek=true}else if(g.m==='jturn')q.buzz=o;
  toast(g.m==='jbuzz'?`Wrong. ${name(t)} loses ${q.v}`:`Wrong. ${name(o)} can steal it`)}
render()}
function tjNobody(){const q=S.tg&&S.tg.cur;if(!q||q.res)return;q.res='none';q.buzz=null;q.peek=true;render()}
function tjDone(){const g=S.tg,q=g.cur;if(!q||!q.res)return;const tl=g.board[q.c].tiles[q.r];tl.done=q.res;
 g.log.push({q:q.q.q,a:q.q.a,cat:q.q.cat,v:q.v,w:q.res});
 g.turn=g.m==='jbuzz'?(q.res==='none'?q.pk:q.res):other(q.pk);g.cur=null;
 go(g.board.every(c=>c.tiles.every(x=>x.done))?'tfinal':'tboard')}

const tjDoneTile=tl=>`<div class="tj-done ${tl.done}">${tl.done==='none'?'<span>No one</span>':`<span>${esc(name(tl.done))}</span><b>+${tl.v}</b>`}</div>`;
function vTboard(){const g=S.tg,t=g.turn,left=g.board.reduce((n,c)=>n+c.tiles.filter(x=>!x.done).length,0);return`<div class="wrap">
 <div class="turn"><h2 style="color:${tcol(t)}">${esc(name(t))}, pick a tile</h2><button data-tact="tend" type="button">End game</button></div>
 <div class="tj-board" style="--n:${g.board.length}">${g.board.map(c=>`<div class="tj-cat">${esc(c.cat)}</div>`).join('')}
 ${Array.from({length:TJ_ROWS},(_,r)=>g.board.map((c,ci)=>{const tl=c.tiles[r];return tl.done?tjDoneTile(tl):`<button class="tj-tile" data-tact="topen" data-c="${ci}" data-r="${r}" type="button">${tl.v}</button>`}).join('')).join('')}</div>
 <p class="muted small" style="padding-bottom:40px">${g.m==='jbuzz'?'Anyone can buzz in. A right answer banks the points and picks next. A wrong answer loses them.':'The team that picks a tile answers it. If they miss, the other team can steal. Teams alternate picks.'} ${left} tile${left===1?'':'s'} left.</p></div>`}
function vTq(){const g=S.tg,q=g.cur,j=judgeId&&party&&party.host?judgeId():null,phoneJudge=j&&j!=='host';
 const can=t=>!q.res&&!q.buzz&&!q.tried.includes(t);
 let act='';
 if(q.res)act=`<div class="tj-ans"><small>Answer</small><b>${esc(q.q.a)}</b></div><p class="tj-res">${q.res==='none'?'No points on this one.':`${esc(name(q.res))} banks <b>${q.v}</b>.`}</p><div class="row" style="justify-content:center"><button class="pri go" data-tact="tback" type="button">Back to the board</button></div>`;
 else if(q.buzz){const steal=q.tried.length>0;act=`<p class="tj-who" style="color:${tcol(q.buzz)}">${esc(q.by?q.by+' ('+name(q.buzz)+')':name(q.buzz))} ${g.m==='jbuzz'?'buzzed in':steal?'can steal':'answers'}</p>
  ${q.peek?`<div class="tj-ans"><small>Answer</small><b>${esc(q.q.a)}</b></div>`:`<button class="ghost small" data-tact="tpeek" type="button">Show the answer on this screen</button>`}
  <div class="tj-mark"><button class="ok" data-tact="tmark" data-v="c" type="button">Correct</button><button class="no" data-tact="tmark" data-v="w" type="button">Wrong</button></div>
  <p class="muted small" style="text-align:center;margin:0">${phoneJudge?'The judge marks this on their phone. You can mark it here too.':'The judge (or host) marks the answer.'}</p>`}
 else act=`<div class="tj-buzz">${['red','blue'].map(t=>`<button class="${t}" data-tact="tbuzz" data-t="${t}" type="button" ${can(t)?'':'disabled'}>${q.tried.includes(t)?esc(name(t))+' missed':'Buzz '+esc(name(t))}</button>`).join('')}</div>
  <p class="muted small" style="text-align:center;margin:0">${q.tried.length?'One team missed. The other team can steal it.':'Buzz from your phone, or tap your team\'s buzzer here.'}</p>`;
 return`<div class="wrap tj-wrap"><div class="tj-q"><div class="tj-meta">${esc(q.q.cat)} · ${q.v}</div><h2>${esc(q.q.q)}</h2></div>${act}
 ${!q.res?`<div class="row" style="justify-content:center;margin-top:8px"><button class="ghost" data-tact="tnobody" type="button">Nobody knows it</button></div>`:''}</div>`}

/* ---------- Multiple Choice (take turns, steal on a miss) ---------- */
function mcNext(){const g=S.tg;g.i++;if(g.i>=g.list.length){g.mc=null;go('tfinal');return}
 const q=g.list[g.i];tused().push(q.q);g.mc={id:g.i+'-'+Date.now().toString(36),t:g.i%2?'blue':'red',st:'main',out:[],pick:null,res:null,left:+TC().secs||20,run:true,endAt:Date.now()+(+TC().secs||20)*1000,warned:false};cue('turn');go('tmc')}
function mcLock(t,v,by){const g=S.tg,m=g&&g.mc;if(!m||m.res||t!==m.t||m.out.includes(v)||v<0||v>3)return;const q=g.list[g.i];
 if(v===q.a){const p=m.st==='main'?MC_PTS:MC_STEAL;S.score[t]+=p;glowQ.add('score-'+t);m.res=t;m.pick=v;m.run=false;flash('var(--green)',`${by?by+' · ':''}${name(t)} +${p}`);beep(1);g.log.push({q:q.q,w:t,p})}
 else{m.out.push(v);if(m.st==='main')mcSteal(`${name(t)} missed it. ${name(other(t))}, steal it!`);else mcFail()}
 render()}
function mcSteal(msg){const m=S.tg.mc,s=+TC().secs||20;m.st='steal';m.t=other(m.t);m.left=s;m.endAt=Date.now()+s*1000;m.run=true;m.warned=false;cue('int');toast(msg)}
function mcFail(){const g=S.tg,m=g.mc;m.res='none';m.run=false;g.log.push({q:g.list[g.i].q,w:'none',p:0})}
function mcTimeout(){const m=S.tg.mc;if(!m||m.res)return;beep(2);if(m.st==='main')mcSteal(`Time's up. ${name(other(m.t))}, steal it!`);else mcFail();render()}
function mcToggle(){const m=S.tg&&S.tg.mc;if(!m||m.res)return;if(m.run){m.left=Math.max(0,(m.endAt-Date.now())/1000);m.run=false}else{m.endAt=Date.now()+m.left*1000;m.run=true}render()}
const mcLeft=m=>m.run?Math.max(0,(m.endAt-Date.now())/1000):m.left;
function vTmc(){const g=S.tg,m=g.mc,q=g.list[g.i],done=!!m.res,t=m.t;
 const opt=i=>{const cls=done?(i===q.a?'right':m.out.includes(i)?'wrong':'dim'):m.out.includes(i)?'wrong':'';
  return`<button class="mc-opt ${cls}" data-tact="tlock" data-v="${i}" type="button" ${done||m.out.includes(i)?'disabled':''}><i>${LETTERS[i]}</i><span>${esc(q.o[i])}</span></button>`};
 return`<div class="wrap tj-wrap"><div class="mc-top"><span class="muted small" style="font-weight:800">Question ${g.i+1} of ${g.list.length} · ${esc(q.cat)}</span>${done?'':`<button class="ghost small" data-tact="ttoggle" type="button">${m.run?'Pause':'Resume'}</button>`}</div>
 <div class="tj-q mc"><h2>${esc(q.q)}</h2></div>
 ${done?`<p class="tj-res">${m.res==='none'?`Nobody got it. The answer was <b>${esc(q.o[q.a])}</b>.`:`${esc(name(m.res))} ${m.st==='steal'?'stole it':'got it'} for <b>+${m.st==='steal'?MC_STEAL:MC_PTS}</b>.`}</p>`
  :`<div class="mc-turn ${t}"><span>${m.st==='steal'?'Steal':'Your turn'}: <b>${esc(name(t))}</b>${m.st==='steal'?` for ${MC_STEAL}`:` for ${MC_PTS}`}</span><b class="mc-clock" data-tclock>${Math.ceil(mcLeft(m))}</b></div>`}
 <div class="mc-grid">${q.o.map((_,i)=>opt(i)).join('')}</div>
 ${done?`<div class="row" style="justify-content:center;margin-top:18px"><button class="pri go" data-tact="tnextq" type="button">${g.i+1>=g.list.length?'See the results':'Next question'}</button></div>`:`<p class="muted small" style="text-align:center">${esc(name(t))}'s ${leadId&&party&&party.host&&leadId(t)?(t==='red'?'Red Chief':'Blue Captain')+' locks in the answer on their phone, or tap it here.':'players lock in on a phone, or tap the answer here.'}</p>`}</div>`}

/* ---------- setup, final ---------- */
function vTmodes(){return`<div class="wrap">${back('home','Home')}<div class="lead"><h2>Choose a trivia game</h2><p>Red vs blue, ${TCATS.length} categories, from anime to history.</p></div>
 <div class="bigmodes">${Object.entries(TMODES).map(([k,[t,p]])=>`<button data-tact="tmode" data-v="${k}" type="button"><b>${t}</b><p>${p}</p></button>`).join('')}</div></div>`}
function vTsetup(){const c=TC(),j=isJ(c.mode),n=c.cats.length,cfg=S.cfg;return`<div class="wrap">${back('tmodes')}
 <div class="lead"><h2>${TMODES[c.mode][0]}</h2></div>
 <section class="teams">
  <div class="tcard red"><label for="tnr">Red team</label><input id="tnr" data-cfg="red" value="${esc(cfg.red)}" maxlength="24"></div>
  <div class="vs">VS</div>
  <div class="tcard blue"><label for="tnb">Blue team</label><input id="tnb" data-cfg="blue" value="${esc(cfg.blue)}" maxlength="24"></div>
 </section>
 <section class="sec"><h2>Categories</h2><p class="muted" style="margin:-6px 0 14px">${j?'Pick 3 to 6. Each one becomes a column on the board.':'Questions are mixed from the ones you pick.'} <b id="tcn">${n} picked</b></p>
  <div class="tcats">${TCATS.map(k=>`<button type="button" data-tact="tcat" data-v="${esc(k)}" aria-pressed="${c.cats.includes(k)}">${esc(k)}<small>${TRIVIA[k].length}</small></button>`).join('')}</div>
  <div class="row" style="margin-top:12px"><button type="button" class="ghost small" data-tact="tcatrand">Random ${j?'5':'mix'}</button><button type="button" class="ghost small" data-tact="tcatnone">Clear</button></div></section>
 ${j?'':`<section class="sec" style="padding-top:0"><h2>Rules</h2><div class="opts">
  <label>Questions<div class="seg">${[10,16,20].map(x=>`<button type="button" data-tact="tnq" data-v="${x}" aria-pressed="${+c.nq===x}">${x}</button>`).join('')}</div></label>
  <label>Seconds to answer<div class="seg">${[15,20,30].map(x=>`<button type="button" data-tact="tsecs" data-v="${x}" aria-pressed="${+c.secs===x}">${x}</button>`).join('')}</div></label></div>
  <p class="note">Teams alternate questions. A right answer is worth ${MC_PTS}. A miss or running out of time hands the question to the other team to steal for ${MC_STEAL}.</p></section>`}
 <section class="sec" style="padding-top:0;padding-bottom:48px"><button class="pri go" data-tact="tstart" type="button" ${tcatOk()?'':'disabled'}>Go to the lobby</button>${tcatOk()?'':`<p class="muted small">${j?(n<3?'Pick at least 3 categories.':'Pick 6 or fewer categories.'):'Pick at least one category.'}</p>`}</section></div>`}
function vTfinal(){const s=S.score,w=s.red===s.blue?null:s.red>s.blue?'red':'blue',g=S.tg||{log:[]};return`<div class="wrap" style="padding-block:10px 48px">
 <div class="crown" style="color:${w?tcol(w):'var(--ink)'}">${w?esc(name(w))+' wins':'It\'s a tie'}</div>
 <div class="big-score"><div class="red">${esc(name('red'))}<b>${fmt(s.red)}</b></div><div class="blue">${esc(name('blue'))}<b>${fmt(s.blue)}</b></div></div>
 <div class="loglist">${(g.log||[]).slice(-30).map(l=>`<div><span>${esc(l.q)}${l.a?` <span class="muted small">${esc(l.a)}</span>`:''}</span><span class="tag ${l.w==='none'?'tie':l.w}">${l.w==='none'?'No one':esc(name(l.w))+' +'+(l.v||l.p)}</span></div>`).join('')}</div>
 <div class="row"><button class="pri go" data-tact="tagain" type="button">Play again</button><button data-act="goto" data-v="tsetup" type="button">Change settings</button><button data-act="goto" data-v="home" type="button">Home</button></div></div>`}
const TVIEWS={tmodes:vTmodes,tsetup:vTsetup,tboard:vTboard,tq:vTq,tmc:vTmc,tfinal:vTfinal};
const TICON=`<svg viewBox="0 0 240 150" aria-hidden="true"><rect x="14" y="20" width="212" height="118" rx="14" fill="#16215c"/>${[0,1,2].map(r=>[0,1,2,3].map(c=>`<rect x="${26+c*50}" y="${32+r*34}" width="42" height="26" rx="5" fill="${r===1&&c===2?'#f5c542':'#2b3a8f'}"/>`).join('')).join('')}<text x="${26+2*50+21}" y="${32+34+19}" text-anchor="middle" font-size="16" font-weight="800" fill="#16215c" font-family="system-ui">?</text></svg>`;
const trivHomePanel=()=>`<button class="panel t" data-act="land" data-v="t" type="button"><div><h1>Trivia</h1><p style="margin-top:12px">Red vs blue quiz battles on sports, anime, movies, history and more.</p></div>${TICON}<ul><li>Jeopardy: Buzz in</li><li>Jeopardy: Take turns</li><li>Multiple Choice</li></ul><span class="cta">Play →</span></button>`;
const tLobbyLead=k=>k==='jury'?'Speaks for the jury':S.lobbyK==='trivia'?(TC().mode==='mc'?'Locks in answers':'Leads the team'):'Gives the opening';
const tLobbyAgent=(k,ct)=>k==='jury'?'Votes with the jury':ct?'Can object':S.lobbyK==='trivia'?(TC().mode==='jbuzz'?'Can buzz in':'Plays for the team'):'Can interrupt';

/* host clicks */
document.addEventListener('click',e=>{const b=e.target.closest('[data-tact]');if(!b||!S)return;const a=b.dataset.tact,v=b.dataset.v,c=TC();
 switch(a){
 case'tmode':c.mode=v;if(isJ(v)&&c.cats.length>6)c.cats=c.cats.slice(0,6);saveTC();go('tsetup');break;
 case'tcat':c.cats=c.cats.includes(v)?c.cats.filter(x=>x!==v):[...c.cats,v].sort((x,y)=>x.localeCompare(y));saveTC();render();break;
 case'tcatrand':c.cats=shuffle(TCATS).slice(0,isJ(c.mode)?5:TCATS.length).sort((x,y)=>x.localeCompare(y));saveTC();render();break;
 case'tcatnone':c.cats=[];saveTC();render();break;
 case'tnq':c.nq=+v;saveTC();render();break;
 case'tsecs':c.secs=+v;saveTC();render();break;
 case'tstart':if(!tcatOk())break;S.cfg.red=String(S.cfg.red).trim()||'Red team';S.cfg.blue=String(S.cfg.blue).trim()||'Blue team';saveCfg();saveTC();S.lobbyK='trivia';go('lobby');break;
 case'tgo':case'tagain':startTrivia();break;
 case'topen':tjOpen(+b.dataset.c,+b.dataset.r);break;
 case'tbuzz':tjBuzz(b.dataset.t);break;
 case'tpeek':if(S.tg.cur){S.tg.cur.peek=true;render()}break;
 case'tmark':tjMark(v==='c');break;
 case'tnobody':tjNobody();break;
 case'tback':tjDone();break;
 case'tend':go('tfinal');break;
 case'tlock':if(S.tg&&S.tg.mc)mcLock(S.tg.mc.t,+v);break;
 case'ttoggle':mcToggle();break;
 case'tnextq':mcNext();break;
 }});
/* host clock for Multiple Choice, and the countdown on phones */
let tEnd=0,tLeft=0,tFS=null;
setInterval(()=>{if(party&&!party.host){const el=document.querySelector('[data-tclock]');if(el){const l=tEnd?Math.max(0,(tEnd-Date.now())/1000):tLeft;el.textContent=Math.ceil(l);el.classList.toggle('urg',l<=5)}return}
 if(!S||S.screen!=='tmc'||!S.tg||!S.tg.mc)return;const m=S.tg.mc;if(!m.run||m.res)return;const l=mcLeft(m),el=document.querySelector('[data-tclock]');
 if(el){el.textContent=Math.ceil(l);el.classList.toggle('urg',l<=5)}if(l<=5&&!m.warned){m.warned=true;cue('warn')}if(l<=0)mcTimeout()},200);

/* ---------- what the host sends to phones ---------- */
function trivPub(st){if(st.k!=='trivia')return;const g=S.tg;st.tm=TC().mode;
 if(S.screen==='tboard'&&g&&g.board)st.tv={t:g.turn,c:g.board.map(c=>[c.cat.slice(0,22),c.tiles.map(x=>x.done?[x.v,x.done]:[x.v])])};
 else if(S.screen==='tq'&&g&&g.cur){const q=g.cur,j=judgeId();st.tv={id:q.id,v:q.v,c:q.q.cat,q:q.q.q,b:q.buzz,by:q.by,tr:q.tried,r:q.res,a:q.res||(j&&j!=='host')?q.q.a:null}}
 else if(S.screen==='tmc'&&g&&g.mc){const m=g.mc,q=g.list[g.i];st.tv={id:m.id,i:g.i,n:g.list.length,c:q.cat,q:q.q,o:q.o,t:m.t,st:m.st,out:m.out,r:m.res,a:m.res?q.a:null,left:Math.round(mcLeft(m)*10)/10,run:m.run}}}
/* taps from phones: buzz, lock in an answer, the judge marks right or wrong */
function trivPhone(){if(!party||!party.host||kindOf(S.screen)!=='trivia'||!S.tg)return;const seen=party.seenEv||(party.seenEv={}),g=S.tg;
 others().forEach(p=>{['tbz','tlk','tjm'].forEach(k=>{const e=p.presence[k];if(!e||typeof e!=='object'||!e.id||seen[p.peer+k]===e.id)return;seen[p.peer+k]=e.id;if(Math.abs(Date.now()-(+e.at||0))>20000)return;
  const r=p.presence.role,n=pstr(p.presence.nick,20)||'Someone';
  if(k==='tbz'&&S.screen==='tq'&&g.cur&&e.q===g.cur.id&&(r==='red'||r==='blue'))tjBuzz(r,n);
  else if(k==='tlk'&&S.screen==='tmc'&&g.mc&&e.q===g.mc.id&&r===g.mc.t&&tCanLock(r,p.peer))mcLock(r,+e.v,n);
  else if(k==='tjm'&&S.screen==='tq'&&g.cur&&e.q===g.cur.id&&r==='judge'&&judgeId()===p.peer)tjMark(e.v==='c')})})}

/* ---------- what phones show ---------- */
function trivFollow(f,me,myTeam,nm){if(f.k!=='trivia'||!['tboard','tq','tmc','tfinal','tmodes','tsetup'].includes(f.s))return null;const x=f.tv;
 if(f.s==='tmodes'||f.s==='tsetup')return`<h2 class="ftitle">The host is setting up a trivia game</h2><p class="muted">You'll pick your spot in the lobby.</p>`;
 if(f.s==='tfinal'){const w=f.sc[0]===f.sc[1]?null:f.sc[0]>f.sc[1]?'red':'blue';return`<div class="crown" style="color:${w?tcol(w):'var(--ink)'}">${w?nm(w)+' wins':'It\'s a tie'}</div>`}
 if(!x)return'';
 if(f.s==='tboard')return`<h2 class="ftitle" style="color:${tcol(x.t)}">${nm(x.t)} is picking a tile</h2><div class="tj-board sm" style="--n:${x.c.length}">${x.c.map(c=>`<div class="tj-cat">${esc(c[0])}</div>`).join('')}${Array.from({length:TJ_ROWS},(_,r)=>x.c.map(c=>{const t=c[1][r];return!t?'<div></div>':t[1]?`<div class="tj-done ${esc(t[1])}"></div>`:`<div class="tj-tile">${+t[0]}</div>`}).join('')).join('')}</div>`;
 if(f.s==='tq'){const tr=x.tr||[],jb=f.tm==='jbuzz';let act='';
  if(x.r)act=`<div class="tj-ans"><small>Answer</small><b>${esc(x.a||'')}</b></div><p class="tj-res">${x.r==='none'?'No points on this one.':nm(x.r)+' banks '+(+x.v)+'.'}</p>`;
  else if(me.role==='judge'&&f.jd===myPeer())act=x.b?`<p class="tj-who" style="color:${tcol(x.b)}">${x.by?esc(x.by)+' ('+nm(x.b)+')':nm(x.b)} is answering</p><div class="tj-ans"><small>Answer</small><b>${esc(x.a||'')}</b></div><div class="tj-mark"><button class="ok" data-tpact="tjm" data-v="c" type="button">Correct</button><button class="no" data-tpact="tjm" data-v="w" type="button">Wrong</button></div>`:`<div class="tj-ans"><small>Answer (only you see this)</small><b>${esc(x.a||'')}</b></div><p class="muted" style="text-align:center">Waiting for a team to ${jb?'buzz in':'answer'}…</p>`;
  else if(x.b)act=`<p class="tj-who" style="color:${tcol(x.b)}">${x.by?esc(x.by)+' · ':''}${nm(x.b)}${x.b===myTeam?' (your team)':''} ${jb?'buzzed in':tr.length?'can steal':'answers'}</p>`;
  else if(jb&&myTeam)act=tr.includes(myTeam)?`<p class="fnote">Your team missed this one.</p>`:`<button type="button" class="fbig tbz ${myTeam}" data-tpact="tbz">Buzz in!</button>`;
  else act=`<p class="muted" style="text-align:center">Waiting for a team to buzz in…</p>`;
  return`<div class="tj-q sm"><div class="tj-meta">${esc(x.c)} · ${+x.v}</div><h2>${esc(x.q)}</h2></div>${act}`}
 if(f.s==='tmc'){const mine=myTeam===x.t,can=mine&&!x.r&&(()=>{const ld=f.ld&&f.ld[x.t];return!ld||ld[0]===myPeer()})(),lk=me.tlk&&me.tlk.q===x.id?me.tlk.v:null;
  if(FS!==tFS){tFS=FS;tEnd=x.run?Date.now()+(+x.left||0)*1000:0;tLeft=+x.left||0}
  const opt=i=>{const out=(x.out||[]).includes(i),cls=x.r?(i===x.a?'right':out?'wrong':'dim'):out?'wrong':lk===i?'mine':'';return`<button class="mc-opt ${cls}" type="button" ${can&&!out&&lk===null?`data-tpact="tlk" data-v="${i}"`:'disabled'}><i>${LETTERS[i]}</i><span>${esc(x.o[i])}</span></button>`};
  return`<p class="muted small" style="margin:0;font-weight:700">Question ${x.i+1} of ${x.n} · ${esc(x.c)}</p><h2 class="ftitle">${esc(x.q)}</h2>
  ${x.r?`<p class="tj-res">${x.r==='none'?'Nobody got it.':nm(x.r)+' got it.'}</p>`:`<div class="mc-turn ${x.t}"><span>${x.st==='steal'?'Steal':'Turn'}: <b>${nm(x.t)}</b>${mine?' (your team)':''}</span><b class="mc-clock" data-tclock>${Math.ceil(+x.left||0)}</b></div>`}
  <div class="mc-grid sm">${x.o.map((_,i)=>opt(i)).join('')}</div>${mine&&!x.r&&!can?`<p class="muted small" style="text-align:center">Your ${x.t==='red'?'Red Chief':'Blue Captain'} locks in the answer. Help them out!</p>`:''}`}
 return null}
/* phone taps */
document.addEventListener('click',e=>{const b=e.target.closest('[data-tpact]');if(!b||!party||party.host||!FS||!FS.tv)return;const a=b.dataset.tpact,x=FS.tv,ev={id:Math.random().toString(36).slice(2,9),at:Date.now(),q:x.id};
 if(a==='tbz'){party.tbz=ev;PR&&PR.presence({tbz:ev}).catch(()=>{});try{navigator.vibrate&&navigator.vibrate(80)}catch(_){}toast('You buzzed in')}
 else if(a==='tlk'){ev.v=+b.dataset.v;party.tlk={q:x.id,v:ev.v};PR&&PR.presence({tlk:ev}).catch(()=>{});toast('Locked in '+LETTERS[ev.v]);render()}
 else if(a==='tjm'){ev.v=b.dataset.v;PR&&PR.presence({tjm:ev}).catch(()=>{});toast(ev.v==='c'?'Marked correct':'Marked wrong')}});
