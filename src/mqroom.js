/* Live sync for the standalone site: a stand-in for claude.ai's room, over free public MQTT brokers. */
function makeMqRoom(){
 const BROKERS=['wss://broker.hivemq.com:8884/mqtt','wss://broker.emqx.io:8084/mqtt'];
 let me='';try{me=sessionStorage.getItem('dt-peer')||''}catch(e){}if(!/^[a-z0-9]{6,20}$/.test(me)){me=Math.random().toString(36).slice(2,10)+Date.now().toString(36).slice(-4);try{sessionStorage.setItem('dt-peer',me)}catch(e){}}
 const err=(code,msg)=>Object.assign(new Error(msg),{code});
 function connectAny(opts){return new Promise((res,rej)=>{let i=0;const next=()=>{if(i>=BROKERS.length)return rej(err('upstream_error','Could not reach the sync server.'));
  let done=false,c;try{c=window.mqtt.connect(BROKERS[i++],{...opts,clientId:opts.clientId+'_'+Math.random().toString(36).slice(2,6),reconnectPeriod:2000,connectTimeout:6000})}catch(e){return next()}
  const fail=()=>{if(done)return;done=true;try{c.end(true)}catch(e){}next()};
  c.once('connect',()=>{if(done)return;done=true;res(c)});c.once('error',fail);setTimeout(()=>{if(!done)fail()},7000)};next()})}
 return{join:async(name)=>{
  if(!window.mqtt)throw err('upstream_error','Sync library missing.');
  const base='debatetable/v1/'+name+'/',ptopic=base+'p/'+me;
  const client=await connectAny({clientId:'dt_'+me,clean:true,keepalive:10,will:{topic:ptopic,payload:'',retain:true,qos:0}});
  const subs={},peerSubs=[],pres={},map=new Map();let left=false,sentState=false;
  const snapshot=()=>{const now=Date.now();return[...map.values()].filter(p=>p.peer===me||now-p.ts<45000).map(p=>({peer:p.peer,by:null,isMe:p.peer===me,sameTab:p.peer===me,kind:'viewer',guest:false,presence:p.presence,updatedAt:p.ts}))};
  const notify=(joined=[])=>{const ch={peers:snapshot(),joined,left:[],updated:[]};peerSubs.forEach(f=>{try{f(ch)}catch(e){}})};
  client.on('message',(topic,buf)=>{const s=buf.toString();
   if(topic===base+'state'){if(!s)return;let d;try{d=JSON.parse(s)}catch(e){return}(subs.state||[]).forEach(f=>{try{f({topic:'state',data:d,peer:'host',by:null,isMe:false,sameTab:false,kind:'viewer',guest:false})}catch(e){}});return}
   if(topic.startsWith(base+'p/')){const id=topic.slice(base.length+2);if(!s){if(map.delete(id))notify();return}
    let o;try{o=JSON.parse(s)}catch(e){return}if(!o||typeof o!=='object')return;const isNew=!map.has(id);
    map.set(id,{peer:id,presence:Object.freeze(o.p&&typeof o.p==='object'?o.p:{}),ts:Math.min(Date.now(),Number(o.t)||Date.now())});notify(isNew?[{peer:id}]:[])}});
  await new Promise((res,rej)=>client.subscribe([base+'state',base+'p/+'],{qos:0},e=>e?rej(err('upstream_error','Subscribe failed')):res()));
  const pubP=()=>{if(!left)client.publish(ptopic,JSON.stringify({p:pres,t:Date.now()}),{retain:true})};
  pubP();const hb=setInterval(pubP,20000),sweep=setInterval(()=>notify(),15000);
  // after a refresh the old connection's will can blank our seat ~30s later; re-announce past that point
  [3000,33000,42000].forEach(t=>setTimeout(pubP,t));
  client.on('connect',()=>pubP());   // re-announce after any reconnect (phone unlocked, wifi blip)
  const wake=()=>{if(!left&&document.visibilityState==='visible'&&!client.connected){try{client.reconnect()}catch(e){}}};
  document.addEventListener('visibilitychange',wake);window.addEventListener('online',wake);
  // a real page close (not a back/forward cache) disconnects cleanly so no will fires
  // and clears our seat right away, so the host stops showing us in a role. A refresh rejoins within a
  // second or two with the same peer id, nickname and role (saved per tab), so nothing is lost.
  window.addEventListener('pagehide',e=>{if(!e.persisted&&!left){try{client.publish(ptopic,'',{retain:true});client.end(false)}catch(x){}}});
  window.addEventListener('pageshow',e=>{if(e.persisted&&!left)pubP()});
  return{name,
   emit:async(topic,data)=>{if(topic==='state')sentState=true;client.publish(base+topic,JSON.stringify(data),{retain:topic==='state'})},
   on:(topic,fn)=>{(subs[topic]=subs[topic]||[]).push(fn);return()=>{subs[topic]=(subs[topic]||[]).filter(f=>f!==fn)}},
   presence:async(patch)=>{for(const k in patch){if(patch[k]===null)delete pres[k];else pres[k]=patch[k]}pubP()},
   peers:snapshot,
   onPeers:(fn)=>{peerSubs.push(fn);setTimeout(()=>{try{fn({peers:snapshot(),joined:snapshot(),left:[],updated:[]})}catch(e){}},0);return()=>{}},
   connected:()=>client.connected,
   leave:async()=>{left=true;clearInterval(hb);clearInterval(sweep);try{client.publish(ptopic,'',{retain:true});if(sentState)client.publish(base+'state','',{retain:true})}catch(e){}setTimeout(()=>{try{client.end()}catch(e){}},400)}}}}}
