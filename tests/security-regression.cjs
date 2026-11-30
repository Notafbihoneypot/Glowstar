// Exercises the shipped client functions with real Schnorr/NIP-44 crypto and a
// local in-memory NIP-46 relay. Never contacts a relay or uses an account key.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const {webcrypto} = require('node:crypto');
const path = require('node:path');
const source = fs.readFileSync(process.argv[2] || path.join(__dirname,'../glowstr-v5.5-relay-frostr-media.html'),'utf8');
function section(from,to) {
  const start=source.indexOf(from), end=source.indexOf(to,start+from.length);
  assert(start>=0 && end>=0, `Missing source section: ${from}`);
  return source.slice(start,end);
}
function storage() {
  const map=new Map();
  return {
    getItem:k=>map.get(k)||null,
    setItem(k,v){if(this.failWrites) throw new Error('WebView storage unavailable'); map.set(k,String(v));},
    removeItem:k=>map.delete(k),clear:()=>map.clear(),map
  };
}
const elements=new Map();
const element=id=>{
  if(!elements.has(id)) elements.set(id,{value:'',checked:true,style:{},dataset:{},classList:{add(){},remove(){},toggle(){}},remove(){},textContent:''});
  return elements.get(id);
};
const localStorage=storage(), sessionStorage=storage();
const documentEvents=new Map(), windowEvents=new Map(), toasts=[];
const nativeRecords=new Map();
const native={
  loadRememberedPublicState:()=>nativeRecords.get('public')||'',
  saveRememberedPublicState:raw=>{if(native.failPublicWrite)return false; nativeRecords.set('public',raw);return true;},
  clearRememberedPublicState:()=>{nativeRecords.delete('public');return true;},
  loadRememberedRemoteSigner:pub=>{
    const raw=nativeRecords.get('remote');
    return !native.locked && raw && JSON.parse(raw).publicKey===pub?raw:'';
  },
  saveRememberedRemoteSigner:raw=>{if(native.failRemoteWrite)return false; nativeRecords.set('remote',raw);return true;},
  clearRememberedRemoteSigner:()=>{nativeRecords.delete('remote');return true;},
  clearRememberedLocalSigner:()=>{nativeRecords.delete('local');return true;},
};
const c=vm.createContext({crypto:webcrypto,TextEncoder,TextDecoder,Uint8Array,console,setTimeout,clearTimeout,AbortController,URL,URLSearchParams,btoa,atob,
  localStorage,sessionStorage,navigator:{onLine:true},window:{GlowstrAndroid:native,addEventListener:(type,fn)=>windowEvents.set(type,fn)},
  document:{getElementById:element,addEventListener:(type,fn)=>documentEvents.set(type,fn),visibilityState:'visible'},
  location:{protocol:'https:',origin:'https://test.invalid',pathname:'/'},
  showToast:message=>toasts.push(message),showLoggedIn:()=>{},glowstrMaskPrivateKeyDisplay:()=>{},glowstrSyncPersistUi:()=>{},
  updateProfilesInFeed:()=>{},glowstrTrackEventRelay:()=>{},detectGlowstrClientContext:()=>({deviceClass:'desktop'}),
  generateQrSvg:()=>'',requestProfile:()=>{},switchView:()=>{}
});
vm.runInContext(`let state={profiles:{},publicKey:null,privateKey:null,signerMethod:null,nip46:null,persistKey:true,following:new Set(),relays:{}};`,c);
vm.runInContext(section('function hexToBytes(', '// Bech32 decoder'),c);
vm.runInContext(section('function generatePrivateKey(', 'function sleep('),c);
vm.runInContext(section('async function computeSharedSecret(', '// DM UI'),c);
vm.runInContext(section('function safeMeta(', 'function linkifyContent('),c);
vm.runInContext(section('function handleEvent(', 'function updateFollowingCount('),c);
vm.runInContext(section('const GLOWSTR_NIP05_CACHE', 'function buildProfileCard('),c);
vm.runInContext(section('const GLOWSTR_PUBLIC_STATE_KEY', 'function glowstrSyncPersistUi('),c);
vm.runInContext(section('function glowstrIsLocalSignerMethod(', 'function glowstrNativeSignerVaultAvailable('),c);
vm.runInContext(section('function glowstrClearNativeLocalSigner(', 'const NIP46_REQUESTED_PERMS'),c);
vm.runInContext(section('const NIP46_REQUESTED_PERMS', '// === CLIENT CONTEXT'),c);
vm.runInContext(section('async function connectBunker(', '// Manual paste fallback:'),c);
vm.runInContext(section('async function nip44EncryptUniversal(', 'function randomPastTimestamp('),c);
vm.runInContext(section('async function nip46Sign(', '// SW:'),c);
vm.runInContext(section('function randomPastTimestamp(', '// ═══ REPLY THREAD VIEW'),c);
vm.runInContext(section('// ═══ NIP-46 QR CODE LOGIN', '// NIP-46 signing request'),c);
vm.runInContext(section('function logout()', 'function glowstrMaskPrivateKeyDisplay('),c);
vm.runInContext(section('function glowstrReplaceSubscription(', 'function glowstrChunkPubkeys('),c);
vm.runInContext(section('const GLOWSTR_CORE_RELAY_TARGET', 'function glowstrClaimCoreRelay('),c);
vm.runInContext(section('function glowstrRefreshActivitySubscriptions(', 'function logout('),c);
vm.runInContext(section('function glowstrReconnectPublicRelays(', 'function checkAllConnectionsFailed('),c);
vm.runInContext(section('function broadcastEvent(', '// ═══ NIP-65 OUTBOX MODEL'),c);
vm.runInContext(section('async function publishNote(', '// SEARCH'),c);
vm.runInContext(section('function glowstrHasWritableConnection(', 'async function glowstrUpdateOfflineBadge('),c);
vm.runInContext(section('const GLOWSTR_RELAY_V42', 'function glowstrAttachFirstPartyV42('),c);
vm.runInContext(section('const GLOWSTR_FEED_FILTER_KEY', 'function glowstrUpdateFeedFilterUi('),c);
vm.runInContext(section('const GLOWSTR_PROFILE_NOTE_LIMIT', 'async function glowstrFetchOpenProfile('),c);
c.glowstrFetchOpenProfile=c.glowstrRefreshProfileIdentity=c.glowstrRefreshProfileFollowing=()=>{};
c._walletCapabilityState=null;
const run=code=>vm.runInContext(code.includes('await ') ? '(async()=>{return '+code+';})()' : code,c);
let passed=0;
function pass(name) {++passed;console.log(`PASS ${name}`);}

// Server implements NIP-46 using an independent transport key, as Igloo does.
vm.runInContext(`const testAccountSecret='0'.repeat(63)+'3', testSignerSecret='0'.repeat(63)+'4', testRecipientSecret='0'.repeat(63)+'5';
let testMode='normal', testPeak=0; const testRequests=[];
async function testRespond(ws, request) {
  if (!(await verifyEvent(request))) throw new Error('Client request signature invalid');
  const payload=JSON.parse(await nip44Decrypt(request.content,testSignerSecret,request.pubkey));
  testRequests.push(payload); testPeak=Math.max(testPeak,_glowstrNip46Pending.size);
  if(testMode==='timeout' || testMode==='pending') return;
  if(testMode==='disconnect') {ws.close();return;}
  let result, error;
  if(testMode==='deny' && payload.method==='sign_event') error='User denied request';
  else if(payload.method==='connect') result='ack';
  else if(payload.method==='get_public_key') result=await derivePublicKey(testAccountSecret);
  else if(payload.method==='switch_relays') result=[];
  else if(payload.method==='logout') result='ack';
  else if(payload.method==='ping') result='pong';
  else if(payload.method==='sign_event') {
    const tpl=JSON.parse(payload.params[0]);
    if(testMode==='changed-template') tpl.content='Unexpected signer content';
    const signed = await signNostrEvent(tpl,testAccountSecret);
    if(testMode==='invalid-signature') signed.sig='0'.repeat(128);
    result=JSON.stringify(signed);
  } else if(payload.method==='nip44_encrypt') result=await nip44Encrypt(payload.params[1],testAccountSecret,payload.params[0]);
  else if(payload.method==='nip44_decrypt') result=await nip44Decrypt(payload.params[1],testAccountSecret,payload.params[0]);
  else error='Unsupported method';
  const reply=async (id,secret=testSignerSecret,sid=ws.sid,tamper=false) => {
    const content=await nip44Encrypt(JSON.stringify({id,result,error}),secret,request.pubkey);
    const event=await signNostrEvent({kind:24133,created_at:Math.floor(Date.now()/1000),tags:[['p',request.pubkey]],content},secret);
    if(tamper) event.content+='x';
    if(ws.readyState===WebSocket.OPEN) await ws.onmessage?.({data:JSON.stringify(['EVENT',sid,event])});
  };
  if(testMode==='noise') {
    await reply('wrong-request-id');
    await reply(payload.id,testAccountSecret);
    await reply(payload.id,testSignerSecret,'wrong-subscription');
    await reply(payload.id,testSignerSecret,ws.sid,true);
  }
  await reply(payload.id);
}`,c);
class FakeSocket {
  static OPEN=1;
  static unavailable = new Set();
  constructor(url) {
    this.url=url;
    this.readyState=0;
    setTimeout(()=>{
      if(this.readyState===3) return;
      if(FakeSocket.unavailable.has(url)) { this.onerror?.(); this.close(); return; }
      this.readyState=1; this.onopen?.();
    },0);
  }
  send(data) {
    const parsed=JSON.parse(data);
    if(parsed[0]==='REQ') this.sid=parsed[1];
    if(parsed[0]==='EVENT') {
      if(parsed[1].kind!==24133) { this.published=parsed[1]; return; }
      c.testSocket=this;c.testRequest=parsed[1];run('testRespond(testSocket,testRequest)').catch(e=>{console.error(e);this.onerror?.();});
    }
  }
  close() {if(this.readyState===3)return;this.readyState=3;this.onclose?.();}
}
c.WebSocket=FakeSocket;
(async()=>{
  await run(`(async()=>{
    const original=await signNostrEvent({kind:0,created_at:1700000000,tags:[],content:JSON.stringify({name:'Honest',xmr:'honest-test-address'})},testAccountSecret);
    await acceptVerifiedRelayEvent(original,'local-original');
    for(const changed of [{content:'Forged'},{created_at:original.created_at+1},{kind:1},{tags:[['p','a'.repeat(64)]]},{pubkey:await derivePublicKey(testSignerSecret)},{sig:'0'.repeat(128)}]) {
      if(await glowstrVerifyAndCache({...original,...changed})) throw new Error('Forged cached event accepted');
    }
    const forged={...original,content:JSON.stringify({name:'Forged',xmr:'attacker-test-address'})};
    if(await acceptVerifiedRelayEvent(forged,'local-forged')) throw new Error('Profile forgery accepted');
    if(state.profiles[original.pubkey].xmr!=='honest-test-address') throw new Error('Tip address overwritten');
    const genuine=await signNostrEvent({kind:1,created_at:1700000001,tags:[],content:'Genuine'},testAccountSecret);
    if(await glowstrVerifyAndCache({...genuine,content:'Poison'})) throw new Error('Poison accepted');
    if(!(await glowstrVerifyAndCache(genuine))) throw new Error('Valid event poisoned');
  })()`);
  pass('all event bodies and signatures verified; rejected IDs cannot poison valid events');
  run(`(()=>{
    const first={id:'first',pubkey:'a'.repeat(64),tags:[],content:'Long ordinary note with link https://a.test'};
    const duplicate={...first,id:'second',content:'Long ordinary note with link https://b.test'};
    state.events=[first,duplicate];
    state.feedMode='following';state.following.add(first.pubkey);
  })()`);
  c.glowstrFeedMatches=()=>true;
  assert.deepEqual(Array.from(run('glowstrSelectVisibleFeedEvents().map(e=>e.id)')),['first']);
  run(`state.feedNoiseLevel='all'`);
  assert.deepEqual(Array.from(run('glowstrSelectVisibleFeedEvents().map(e=>e.id)')),['first','second']);
  run(`state.networkMutedWords.add('ordinary'); glowstrInvalidateFeedSelection()`);
  assert.equal(run('glowstrSelectVisibleFeedEvents().length'),0);
  run(`state.events=[]; state.following.clear(); state.networkMutedWords.clear(); state.feedNoiseLevel='balanced'; glowstrInvalidateFeedSelection()`);
  pass('feed keeps duplicate suppression and honors mutes even on All');

  await run(`(async()=>{
    state.privateKey=testAccountSecret;state.publicKey=await derivePublicKey(testAccountSecret);state.signerMethod='frostr';state.nip46=null;
    if(canSignInline()) throw new Error('FROSTR silently enables local signing');
  })()`);
  await assert.rejects(run(`signEventUniversal({kind:1,created_at:1700000002,tags:[],content:'No quorum'})`),/unavailable/);
  await assert.rejects(run(`nip44EncryptUniversal('No fallback', 'a'.repeat(64))`),/does not provide/);
  pass('no local-key fallback for remote signing or encryption');
  const account=await run('derivePublicKey(testAccountSecret)'),signer=await run('derivePublicKey(testSignerSecret)');
  c.url=`bunker://${signer}?relay=wss%3A%2F%2Frelay.test.invalid&secret=one-time-test`;
  c.account=account;
  localStorage.failWrites=sessionStorage.failWrites=true;
  assert.equal(await run(`connectBunker(url,{method:'frostr',expectedPublicKey:account})`),true);
  localStorage.failWrites=sessionStorage.failWrites=false;
  assert.equal(run('state.privateKey'),null);
  assert.equal(run('state.signerMethod'),'frostr');
  assert.equal(JSON.parse(nativeRecords.get('public')).publicKey,account);
  assert(!nativeRecords.get('public').includes('clientPrivKey'));
  assert.equal(localStorage.getItem('glowstr_state'),null);
  assert.equal(sessionStorage.getItem('glowstr_session_secrets_v2'),null);
  assert.equal(element('remembered-login-status').hidden,true);
  const record=JSON.parse(nativeRecords.get('remote'));
  assert.equal(record.publicKey,account);assert.equal(record.nip46.secret,undefined);
  assert(!JSON.stringify(record).includes('one-time-test'));
  const requestedPerms=run('NIP46_REQUESTED_PERMS').split(',');
  assert(requestedPerms.includes('sign_event'));
  assert(!requestedPerms.some(p=>p.startsWith('sign_event:')));
  pass('FROSTR handshake and encrypted-vault save work when both WebView stores reject writes');

  const relayUrls = ['wss://fast.test/', 'wss://second.test/', 'wss://activity.test/'];
  const activityFrames = relayUrls.map(() => []);
  c.testActivityRelays = Object.fromEntries(relayUrls.map((url,i) => [
    url, {latency:10+i, ws:{readyState:FakeSocket.OPEN, send(raw){activityFrames[i].push(JSON.parse(raw));}}},
  ]));
  run('state.relays=testActivityRelays; glowstrRefreshActivitySubscriptions()');
  assert.deepEqual(activityFrames.map(f => f.map(m => m[0])), [['REQ'], ['REQ'], []]);
  run(`_glowstrNotificationRelay=${JSON.stringify(relayUrls[2])}; glowstrRefreshActivitySubscriptions()`);
  assert.deepEqual(activityFrames[0][1], ['CLOSE', activityFrames[0][0][1]]);
  assert.deepEqual(activityFrames[1][1], ['CLOSE', activityFrames[1][0][1]]);
  assert.deepEqual(activityFrames[2][0]?.[2], {kinds:[1,6,7,9735], '#p':[account], limit:80});
  run('testActivityRelays[_glowstrNotificationRelay].ws.readyState=3; glowstrRefreshActivitySubscriptions()');
  assert.deepEqual(activityFrames.map(f => f.length), [2,2,1], 'A disconnected explicit relay must not fall back');
  run("state.relays={}; _glowstrNotificationRelay=''");
  pass('FROSTR activity can use a third relay without leaking the subscription to fallback relays');
  const signed=await run(`signEventUniversal({kind:1,created_at:1700000003,tags:[],content:'Threshold-backed note'})`);
  assert.equal(signed.pubkey,account);c.signed=signed;assert(await run('verifyEvent(signed)'));
  const encrypted=await run(`nip44EncryptUniversal('Private message', await derivePublicKey(testRecipientSecret))`);c.encrypted=encrypted;
  assert.equal(await run(`nip44DecryptUniversal(encrypted,await derivePublicKey(testRecipientSecret))`),'Private message');
  c.renderRelayList=c.setLoading=c.updateRelayIndicator=c.glowstrClaimCoreRelay=c.glowstrReleaseCoreRelay=
    c.glowstrRefreshCoreSubscriptions=c.subscribeUserSpecificEvents=c.glowstrSubscribeSocketToActiveChat=()=>{};
  const rendered=[];
  c.renderNote=ev=>rendered.push(ev.id);
  c.bufferOrRenderNote=()=>{};
  c.updateFeedCount=()=>{};
  run(`state.nip46=null; state.relays={[GLOWSTR_RELAY_V42.relay]:{status:'disconnected',attempts:3}}`);
  windowEvents.get('online')();
  for(let i=0;i<100 && run("Object.values(state.relays)[0].status")!=='connected';i++) await new Promise(r=>setTimeout(r,2));
  assert.equal(run("Object.values(state.relays)[0].status"),'connected');
  assert.deepEqual(JSON.parse(nativeRecords.get('remote')),record,'Feed relay connection must not erase a pairing that was not loaded');
  run(`glowstrResumeRemoteSigner();state.eventsById={};state.eventIds=new Set();state.hashtags={};state.eventCount=0;`);
  c.glowstrClearComposerAfterLocalSave=()=>{element('compose-input').value='';};
  c.closeMobileComposer=()=>{};
  element('compose-input').value='Accepted without relay echo';
  await run('publishNote()');
  const note=run('state.relays[GLOWSTR_RELAY_V42.relay].ws.published');
  assert.equal(note?.content,'Accepted without relay echo');
  assert.equal(note.pubkey,account);
  c.testNote=note;
  await run(`Object.values(state.relays)[0].ws.onmessage({data:JSON.stringify(['OK',testNote.id,true,''])})`);
  assert.deepEqual(rendered,[note.id]);
  assert.equal(run('_glowstrPendingPublishesV42.has(testNote.id)'),false);
  run('state.relays={}');
  pass('posting resumes when the network returns, and relay acknowledgment renders the note without an echo');

  await assert.rejects(run(`encryptDmUniversal('Legacy',await derivePublicKey(testRecipientSecret))`),/NIP-17/);
  pass('remote event signing and NIP-44 messaging; FROSTR legacy NIP-04 disabled');
  // Gift wraps arrive once per inbox relay; each unwrap costs two signer round trips.
  const unwrap=await run(`(async()=>{
    const me=state.publicKey, sender=await derivePublicKey(testRecipientSecret), wraps=[];
    for(let i=0;i<12;i++){
      const rumor={kind:14,pubkey:sender,created_at:1700000100+i,tags:[['p',me]],content:'hi '+i};
      rumor.id=await computeRumorId(rumor);
      const seal=await signNostrEvent({kind:13,created_at:1700000100,tags:[],content:await nip44Encrypt(JSON.stringify(rumor),testRecipientSecret,me)},testRecipientSecret);
      const wk=generatePrivateKey();
      wraps.push(await signNostrEvent({kind:1059,created_at:1700000100,tags:[['p',me]],content:await nip44Encrypt(JSON.stringify(seal),wk,me)},wk));
    }
    state.dms=[];state.eventIds=new Set();testRequests.length=0;testPeak=0;
    for(const w of wraps) for(let r=0;r<3;r++) handleEvent(w,'relay'+r);
    for(let i=0;i<1000 && state.dms.length<12;i++) await new Promise(r=>setTimeout(r,5));
    return [state.dms.length,testRequests.filter(r=>r.method==='nip44_decrypt').length,testPeak];
  })()`);
  assert.equal(unwrap[0],12);assert.equal(unwrap[1],24);assert(unwrap[2]<=4,`peak ${unwrap[2]}`);
  pass('NIP-17 inbox unwraps are deduped across relays and bounded for remote signers');
  run(`testMode='noise'`);assert.equal(await run(`nip46Request('ping',[],5000)`),'pong');
  pass('forged body, wrong author, request ID and subscription responses ignored');
  run(`testMode='changed-template'`);
  await assert.rejects(run(`signEventUniversal({kind:1,created_at:1700000004,tags:[],content:'Expected content'})`),/mismatch|changed|requested/i);
  run(`testMode='invalid-signature'`);
  await assert.rejects(run(`signEventUniversal({kind:1,created_at:1700000004,tags:[],content:'Expected content'})`),/invalid event signature/);
  run(`testMode='deny'`);
  await assert.rejects(run(`signEventUniversal({kind:1,created_at:1700000004,tags:[],content:'Denied'})`),/denied/);
  run(`testMode='disconnect'`);await assert.rejects(run(`nip46Request('ping',[],1000)`),/disconnected/);
  run(`testMode='timeout'`);
  await assert.rejects(run(`nip46Request('ping',[],40)`),/timeout.*switched accounts.*pair again with the new bunker link/);
  assert.deepEqual(JSON.parse(nativeRecords.get('remote')),record,'A timeout must not delete the saved pairing');
  assert.equal(run('_glowstrNip46Pending.size'),0);
  pass('signer changes, denial, disconnect and timeout fail closed and clean up');
  // Closing loses the WebView, not the Android records. An unreadable vault is not logout.
  localStorage.clear();sessionStorage.clear();
  native.locked=true;
  run(`state.privateKey=null;state.publicKey=null;state.nip46=null;state.signerMethod=null;loadSavedState()`);
  assert.equal(run('state.publicKey'),account);
  assert.equal(run('state.signerMethod'),'frostr');
  assert.equal(run('state.nip46'),null);
  assert.match(element('remembered-login-status').textContent,/account is remembered/);
  run('glowstrReconnectSigner(); savePublicState()');
  c.document.visibilityState='hidden';documentEvents.get('visibilitychange')();
  assert.equal(run('state.publicKey'),account);
  assert.deepEqual(JSON.parse(nativeRecords.get('remote')),record);
  assert.equal(JSON.parse(nativeRecords.get('public')).signerMethod,'frostr');
  native.locked=false;
  c.document.visibilityState='visible';documentEvents.get('visibilitychange')();
  assert.equal(run('state.nip46.clientPubKey'),record.nip46.clientPubKey);
  assert.equal(element('remembered-login-status').hidden,true);
  run(`testMode='disconnect'`);await assert.rejects(run(`nip46Request('ping',[],1000)`),/disconnected/);
  assert.equal(run('state.publicKey'),account);
  assert.deepEqual(JSON.parse(nativeRecords.get('remote')),record);
  run(`testMode='normal'`);assert.equal(await run(`nip46Request('ping',[],1000)`),'pong');
  pass('cold restore keeps the account; unlock and signer return reuse the same pairing');
  const backup='wss://backup.test.invalid/';
  const failoverRecord=structuredClone(record);
  failoverRecord.nip46.relays.push(backup);
  nativeRecords.set('remote',JSON.stringify(failoverRecord));
  sessionStorage.clear();
  FakeSocket.unavailable.add(record.nip46.relay);
  run(`state.nip46=null; loadSavedState(); testRequests.length=0`);
  const recovered=await run(`signEventUniversal({kind:1,created_at:1700000004,tags:[],content:'Post after a cold restart'})`);
  assert.equal(recovered.pubkey,account);
  assert.deepEqual(Array.from(run('testRequests.map(r=>r.method)')),['sign_event']);
  assert.equal(run('state.nip46.relay'),backup);
  assert.deepEqual(JSON.parse(nativeRecords.get('remote')),failoverRecord);
  FakeSocket.unavailable.clear();
  run(`testMode='disconnect'; testRequests.length=0`);
  await assert.rejects(run(`signEventUniversal({kind:1,created_at:1700000004,tags:[],content:'Do not ask twice'})`),/disconnected/);
  assert.deepEqual(Array.from(run('testRequests.map(r=>r.method)')),['sign_event']);
  run(`testMode='normal'`);
  pass('a restored pairing uses its backup before sending, but never replays a submitted signature request');
  const publicRecord=JSON.parse(nativeRecords.get('public')); publicRecord.publicKey=signer;
  nativeRecords.set('public',JSON.stringify(publicRecord));
  run(`state.publicKey=null;state.nip46=null;state.signerMethod=null;`);sessionStorage.clear();run('loadSavedState()');
  assert.equal(run('state.nip46'),null);
  pass('mismatched account cannot restore an Android pairing');
  assert.equal(await run(`connectBunker(url,{method:'frostr',expectedPublicKey:'a'.repeat(64)})`),false);
  assert.equal(run('state.nip46'),null);assert.equal(run('state.privateKey'),null);assert.equal(nativeRecords.has('remote'),false);
  pass('wrong FROSTR npub rejects connection and erases failed session');
  for (const field of ['failPublicWrite','failRemoteWrite']) {
    native[field]=true;
    assert.equal(await run(`connectBunker(url,{method:'frostr',expectedPublicKey:account})`),true);
    assert.match(toasts.at(-1),/couldn’t save your login/);
    assert.equal(element('remembered-login-status').hidden,false);
    assert.equal(await run(`nip46Request('ping',[],1000)`),'pong');
    native[field]=false;
  }
  pass('failed Android identity or pairing save warns without blocking the current session');
  assert.equal(await run(`connectBunker(url,{method:'frostr',expectedPublicKey:account})`),true);
  run(`testMode='pending'`);
  const pending=run(`nip46Request('ping',[],1000)`);const rejected=assert.rejects(pending,/session changed/);
  for(let i=0;i<100 && !run('_glowstrNip46Pending.size');i++) await new Promise(r=>setTimeout(r,2));
  run('glowstrResetSigner()');await rejected;
  assert.equal(run('_glowstrNip46Pending.size'),0);assert.equal(nativeRecords.has('remote'),false);assert.equal(sessionStorage.getItem('glowstr_session_secrets_v2'),null);
  pass('account change cancels in-flight requests and deletes native and tab sessions');

  // Account-scoped data must not leak when selecting a different FROSTR identity.
  run(`(()=>{
    const dmId='d'.repeat(64);
    state.following=new Set(['1'.repeat(64)]);
    state.followEvent={id:'old-follow'};
    state.followSets={old:{id:'old',members:new Set(['2'.repeat(64)])}};
    state.selectedFollowSet='old';
    state.networkMutedPubkeys=new Set(['3'.repeat(64)]);
    state.networkMutedWords=new Set(['spam']);
    state.networkMutedTags=new Set(['old-account']);
    state.networkMutedEvents=new Set(['4'.repeat(64)]);
    state.muteEvent={id:'old-mute'};
    state.dms=[{id:dmId,pubkey:'5'.repeat(64),content:'old account dm'}];
    state.eventIds=state.eventIds||new Set();
    state.eventIds.add(dmId);
    state.activeDmPubkey='5'.repeat(64);
    state._dmEventIds=new Set([dmId]);
    state.notifications=[{dupeKey:'old-account-notification',created_at:1700000000}];
    state.notifReadTs=1700000000;
    state.reactedIds=new Set(['6'.repeat(64)]);
    state.replyTo={id:'old-reply'};
    state.activeTip={pubkey:'7'.repeat(64)};
    state.pendingUsername={name:'old-account'};
    state.feedBuffer=[{id:'old-feed'}];
    state._feedSelectionCache={old:true};
    state._cachedAuthors=['8'.repeat(64)];
    state._cachedAuthorsAt=Date.now();
  })()`);
  run('glowstrResetSigner()');
  assert.equal(run('state.following.size'),0);
  assert.equal(run('state.followEvent'),null);
  assert.equal(run('Object.keys(state.followSets).length'),0);
  assert.equal(run('state.selectedFollowSet'),null);
  assert.equal(run('state.networkMutedPubkeys.size+state.networkMutedWords.size+state.networkMutedTags.size+state.networkMutedEvents.size'),0);
  assert.equal(run('state.muteEvent'),null);
  assert.equal(run('state.dms.length'),0);
  assert.equal(run('state.activeDmPubkey'),null);
  assert.equal(run('state._dmEventIds.size'),0);
  assert.equal(run("state.eventIds.has('d'.repeat(64))"),false);
  assert.equal(run('state.notifications.length'),0);
  assert.equal(run('state.notifReadTs'),0);
  assert.equal(run('state.reactedIds.size'),0);
  assert.equal(run('state.replyTo'),null);
  assert.equal(run('state.activeTip'),null);
  assert.equal(run('state.pendingUsername'),null);
  assert.equal(run('state.feedBuffer.length'),0);
  assert.equal(run('state._feedSelectionCache'),null);
  assert.equal(run('state._cachedAuthors'),null);
  pass('account switch clears follows, DMs, mutes, notifications, reactions, tip and username state, and feed selection');

  assert.equal(await run(`connectBunker('bunker://'+await derivePublicKey(testSignerSecret)+'?relay=ws://unsafe.invalid',{method:'frostr',expectedPublicKey:account})`),false);
  pass('insecure signer relay URLs rejected');
  run(`testMode='normal'`);
  assert.equal(await run(`connectBunker(url,{method:'frostr',expectedPublicKey:account})`),true);
  run('logout()');
  assert.equal(run('state.privateKey'),null);assert.equal(run('state.publicKey'),null);assert.equal(run('state.nip46'),null);
  assert.equal(nativeRecords.has('remote'),false);assert.equal(nativeRecords.has('public'),false);
  assert.equal(sessionStorage.getItem('glowstr_session_secrets_v2'),null);
  for(let i=0;i<200 && !run("testRequests.some(r=>r.method==='logout')");i++) await new Promise(r=>setTimeout(r,5));
  assert.equal(run("testRequests.some(r=>r.method==='logout')"),true);
  pass('logout erases local identity and sends authenticated signer revocation');
  // Igloo Server only accepts client-made nostrconnect:// links and echoes the link secret.
  const iglooConnect=async expected=>{
    run(`testMode='normal';testRequests.length=0`);
    await run(`startQrLogin({method:'frostr',expectedPublicKey:'${expected}',ui:'frostr-nc'})`);
    const link=new URL(element('frostr-nc-uri').textContent.replace('nostrconnect://','https://'));
    assert.equal(link.searchParams.get('relay'),'wss://relay.primal.net/');
    assert.equal(link.searchParams.get('perms'),run('NIP46_REQUESTED_PERMS'));
    c.linkSecret=link.searchParams.get('secret');c.linkClient=link.hostname;
    await run(`(async()=>{
      const content=await nip44Encrypt(JSON.stringify({id:linkSecret,result:linkSecret}),testSignerSecret,linkClient);
      const ev=await signNostrEvent({kind:24133,created_at:Math.floor(Date.now()/1000),tags:[['p',linkClient]],content},testSignerSecret);
      await _qrLoginState.ws.onmessage({data:JSON.stringify(['EVENT',_qrLoginState.subId,ev])});
    })()`);
  };
  await iglooConnect('a'.repeat(64));
  assert.equal(run('state.nip46'),null);assert.equal(run('state.publicKey'),null);assert.equal(run('state.signerMethod'),null);
  await iglooConnect(account);
  assert.equal(run('state.signerMethod'),'frostr');assert.equal(run('state.publicKey'),account);assert.equal(run('state.privateKey'),null);
  assert.equal(run("testRequests.some(r=>r.method==='switch_relays')"),false);
  assert.equal(JSON.parse(nativeRecords.get('remote')).signerMethod,'frostr');
  assert.equal((await run(`signEventUniversal({kind:1,created_at:1700000005,tags:[],content:'Igloo note'})`)).pubkey,account);
  run('logout()');
  pass('FROSTR connects to Igloo through nostrconnect://, checks the npub, and skips Igloo-unsupported switch_relays');
  assert.equal(await run(`connectBunker(url,{method:'frostr',expectedPublicKey:account})`),true);
  run('setPersistKey(false)');
  assert(!nativeRecords.has('public') && !nativeRecords.has('remote'));
  assert.equal(await run(`nip46Request('ping',[],1000)`),'pong');
  sessionStorage.clear();
  run('state.publicKey=null;state.nip46=null;state.signerMethod=null;loadSavedState()');
  assert.equal(run('state.publicKey'),null);
  pass('turning off Stay logged in preserves the live connection but not the next launch');
  const nip05Pubkey='a'.repeat(64);
  c.fetch=async()=>({ok:true,text:async()=>JSON.stringify({names:{alice:nip05Pubkey}})});
  assert.equal(await run(`glowstrVerifyProfileNip05('${nip05Pubkey}','alice@example.com')`),true);
  c.fetch=async()=>({ok:true,text:async()=>JSON.stringify({names:{bob:'b'.repeat(64)}})});
  assert.equal(await run(`glowstrVerifyProfileNip05('${nip05Pubkey}','bob@example.com')`),false);
  assert.equal(await run(`glowstrVerifyProfileNip05('${nip05Pubkey}','alice@localhost')`),false);
  c.nip05Status=element('profile-nip05-status');
  await run(`state.viewingPubkey='${nip05Pubkey}'; glowstrShowVerifiedNip05('${nip05Pubkey}','bob@example.com',nip05Status)`);
  assert.equal(c.nip05Status.textContent.includes('bob@example.com'),false);
  pass('NIP-05 is displayed only after an HTTPS mapping matches the profile pubkey');
  await run(`(async()=>{
    state.publicKey=account;state.persistKey=true;state.events=[];
    state.profiles[account]={name:'Remembered profile',about:'Remembered bio',_ts:1700000000};
    const newest=await signNostrEvent({kind:1,created_at:1700000100,tags:[],content:'Newest note'},testAccountSecret);
    const oldest=await signNostrEvent({kind:1,created_at:1700000050,tags:[],content:'Older note'},testAccountSecret);
    const other=await signNostrEvent({kind:1,created_at:1700000200,tags:[],content:'Another account'},testSignerSecret);
    state.events=[oldest,newest,newest,other];
    glowstrSaveOwnProfileCache();
    const saved=JSON.parse(localStorage.getItem(GLOWSTR_OWN_PROFILE_CACHE));
    if(saved.notes.length!==2||saved.notes[0].id!==newest.id) throw new Error('Recent notes were not deduplicated and sorted for this account');
    saved.notes.push({...newest,content:'Tampered note'},other);
    localStorage.setItem(GLOWSTR_OWN_PROFILE_CACHE,JSON.stringify(saved));
    state.events=[];state.profiles={};_glowstrOwnNotes=[];
    await glowstrLoadOwnProfileCache();
    const notes=glowstrRecentProfileNotes(account);
    if(notes[0]?.content!=='Newest note'||notes[1]?.content!=='Older note'||notes.length!==2) throw new Error('Wrong notes restored');
    if(state.profiles[account]?.about!=='Remembered bio') throw new Error('Profile details lost on reopen');
    setPersistKey(false);
    if(localStorage.getItem(GLOWSTR_OWN_PROFILE_CACHE)!==null) throw new Error('Profile cache survives opt-out');
  })()`);
  pass('remembered profile restores only verified recent notes and is removed on opt-out');
  console.log(`${passed} security regression groups passed`);
})().catch(error=>{console.error(error);process.exitCode=1;});
