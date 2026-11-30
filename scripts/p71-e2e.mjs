import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile, access } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { _electron as electron } from 'playwright';
import sharp from 'sharp';
import { openManagement } from './navigation-helpers.mjs';

const artifacts=resolve('artifacts');
await mkdir(artifacts,{recursive:true});
const run=await mkdtemp(join(artifacts,'p7-r1-windows-'));
const profile=join(run,'isolated-profile');
const fallback=join(run,'art.png');
const reference=resolve('artifacts/p70-audit/preview/assets/demo-art-1.png');
const image=await access(reference).then(()=>reference).catch(async()=>{
  await sharp({create:{width:180,height:230,channels:4,background:{r:47,g:97,b:159,alpha:.7}}}).png().toFile(fallback);
  return fallback;
});
const sizes=[[1920,1080],[1440,900],[1366,768],[1280,720],[860,440]];
const binary=process.env.DND_TCG_EXECUTABLE;
const observations=[];
const errors=[];
let app,page;
const button=(area,name)=>area.getByRole('button',{name,exact:true});
const dialog=name=>page.getByRole('dialog',{name,exact:true});
async function launch(){
  app=await electron.launch({...(binary?{executablePath:binary,args:[]}:{args:['.']}),cwd:process.cwd(),env:{
    ...process.env,DND_TCG_TEST_USER_DATA:profile,DND_TCG_TEST_NO_RELAUNCH:'1',
  }});
  assert.equal(await app.evaluate(({app})=>app.getPath('userData')),profile);
  page=await app.firstWindow();
  page.setDefaultTimeout(15000);
  page.on('pageerror',error=>errors.push(error.message));
  await page.locator('.board, .p6-board').waitFor();
  await page.addInitScript(() => {
    window.approvedAudioStarts = [];
    const gains = new WeakMap();
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (...args) {
      if (this instanceof AudioBufferSourceNode && args[0] instanceof GainNode) gains.set(this, args[0]);
      return Reflect.apply(connect, this, args);
    };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      window.approvedAudioStarts.push({gain:gains.get(this)?.gain.value,sampleRate:this.buffer?.sampleRate,length:this.buffer?.length});
      return Reflect.apply(start, this, args);
    };
  });
}
async function bootstrap(){
  return page.evaluate(async()=>{const result=await window.desktop.getBootstrap();if(!result.ok)throw Error(result.error);return result.value;});
}
async function snapshot(id){
  return page.evaluate(async id=>{const result=await window.desktop.getResources(id);if(!result.ok)throw Error(result.error);return result.value;},id);
}
async function theme(label,id){
  await button(page,'테마').click();
  await page.getByRole('menuitemradio',{name:new RegExp(label)}).click();
  await page.locator(id === 'universal' ? '.p6-board' : `[data-theme="${id}"]`).waitFor();
  await button(page,'테마').waitFor({state:'visible'});
  await page.waitForFunction(()=>!document.querySelector('.theme-button').disabled);
}
async function resize(width,height){
  await app.evaluate(({BrowserWindow},dims)=>BrowserWindow.getAllWindows()[0].setContentSize(...dims),[width,height]);
  await page.waitForFunction(([w,h])=>Math.abs(innerWidth-w)<3&&Math.abs(innerHeight-h)<3,[width,height]);
}
async function capture(name){
  await page.screenshot({path:join(run,`${name}.png`),animations:'disabled'});
}
async function measure(mode,width,height){
  await resize(width,height);
  const data=await page.evaluate(()=>{
    const board=document.querySelector('.p6-board');
    const hand=document.querySelector('.hand-zone');
    const title=hand.querySelector('.label').getBoundingClientRect();
    const toolbar=hand.querySelector('.view-switch').getBoundingClientRect();
    const cells=[...document.querySelectorAll('.universal-bulk-cell')].map(cell=>({
      visible:cell.clientHeight,content:cell.scrollHeight,overflow:getComputedStyle(cell).overflowY,
    }));
    return {columns:getComputedStyle(board).gridTemplateColumns.split(' ').map(value=>parseFloat(value)),
      blueHand:getComputedStyle(hand).backgroundImage.includes('v113-blue'),
      toolbarOverlapsTitle:toolbar.left<title.right&&toolbar.right>title.left&&toolbar.top<title.bottom&&toolbar.bottom>title.top,
      viewportOverflow:document.documentElement.scrollWidth>innerWidth+1,dpr:devicePixelRatio,cells};
  });
  const [left,,right]=data.columns;
  const asymmetric=mode==='bulk'&&width>1200&&height>560;
  assert.equal(data.viewportOverflow,false);
  assert(data.blueHand&&!data.toolbarOverlapsTitle,JSON.stringify(data));
  assert(asymmetric ? right-left>7 : Math.abs(right-left)<1,JSON.stringify(data));
  observations.push({mode,width,height,...data});
  if([1920,1280,860].includes(width))await capture(`universal-${mode}-${width}`);
  if(width===860){
    const deck=page.getByRole('button',{name:/눌러서 손패 순서 섞기/});
    await deck.scrollIntoViewIfNeeded();
    await deck.focus();
    await deck.press('Shift+F10');
    await page.getByRole('group',{name:'DECK 더미 메뉴'}).waitFor();
    await page.keyboard.press('Escape');
    assert(await deck.evaluate(el=>el===document.activeElement));
    await capture(`universal-${mode}-860-piles`);
    await page.locator('.p6-board').evaluate(el=>{el.scrollTop=0;});
  }
}

try{
  await launch();
  const initial=await bootstrap();
  assert.equal(initial.schemaVersion,12);
  assert.equal(initial.settings.boardStyle,undefined);
  await openManagement(page,'캐릭터·덱');
  const profiles=dialog('캐릭터와 덱');
  await profiles.getByLabel('새 캐릭터 이름').fill('P7 기준선 · 엘라라');
  await button(profiles,'캐릭터 만들기').click();
  await profiles.getByRole('heading',{name:'P7 기준선 · 엘라라의 덱'}).waitFor();
  await button(profiles,'캐릭터와 덱 닫기').click();
  const source=(await bootstrap()).profiles[0];
  await button(page,'카드 등록').click();
  const form=dialog('카드 등록');
  await form.getByLabel('카드 이미지 파일').setInputFiles(image);
  await form.getByLabel('이미지 표시 방식').selectOption('illustration');
  await form.getByLabel('카드 이름',{exact:true}).fill('라이트닝 디스크');
  await form.getByRole('radio',{name:'무소모',exact:true}).check();
  await form.getByLabel('등록 규칙 적용 범위').selectOption('shared');
  await form.getByText('카드 고유 자원',{exact:true}).click();
  await button(form,'+ 고유 자원 추가').click();
  await form.getByLabel('고유 자원 1 이름').fill('디스크 충전');
  await form.getByLabel('최대량',{exact:true}).fill('5');
  await form.getByLabel('사용할 때 차감',{exact:true}).fill('2');
  await form.getByLabel('짧은 휴식 회복 방식').selectOption('full');
  await button(form,'카드 저장').click();
  await form.waitFor({state:'hidden'});
  await page.evaluate(async()=>{
    const ok=r=>{if(!r.ok)throw Error(r.error);return r.value;};
    const state=ok(await window.desktop.getBootstrap());
    const [card]=state.cards;
    ok(await window.desktop.saveCards({cards:Array.from({length:19},(_,i)=>({
      name:['마음 연결','강철 의식','유령강타','치유의 파동'][i]??`검증 카드 ${i+1}`,
      kind:'feature',roles:[['utility','protect','damage','heal'][i%4]],actions:['action'],range:{kind:'self'},tags:[],
      description:'현재 라이브러리의 카드 설명과 사용 조건을 확인합니다.',...(i<3?{imageAssetId:card.imageAssetId,imageMode:'illustration'}:{imageMode:'none'}),
    }))}));
  });
  await page.reload();
  const original=await bootstrap();
  await resize(1920,1080);
  await button(page,'라이트닝 디스크 카드 선택').click();
  await capture('classic-normal-1920');
  await openManagement(page,'선택 관리');
  await page.getByText('선택 카드 일괄 작업',{exact:true}).click();
  await capture('classic-bulk-1920');
  await button(page,'선택 관리 종료').click();

  const deckState=await snapshot(source.id);
  await theme('Universal Board','universal');
  assert((await bootstrap()).settings.boardStyle==='universal');
  assert.deepEqual((await bootstrap()).cards,original.cards);
  assert.deepEqual((await bootstrap()).decks,original.decks);
  assert.deepEqual(await snapshot(source.id),deckState);
  assert.match(await page.locator('.deck-pile .deck-front').evaluate(el=>getComputedStyle(el).backgroundImage),/p56-deck-back-r5/);
  assert.equal(await page.locator('.deck-pile .deck-front, .deck-pile .deck-layer').count(),4);
  await page.reload();
  await button(page,'라이트닝 디스크 카드 선택').click();
  await button(page,'라이트닝 디스크 미리보기 확대').click();
  await page.getByRole('dialog').waitFor();
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({state:'hidden'});
  for(const [width,height] of sizes)await measure('normal',width,height);
  await resize(1920,1080);
  const quill = page.locator('.prop.quill');
  const motionBefore = await quill.evaluate(node => getComputedStyle(node).translate);
  const prop = await quill.boundingBox();
  for (const [x,y] of [[.55,.30],[.45,.45],[.65,.22],[.35,.58],[.75,.14]]) {
    await page.mouse.move(Math.min(1919,prop.x+prop.width*x),prop.y+prop.height*y);
    if (await quill.getAttribute('data-hovered') === 'true') break;
  }
  await page.waitForFunction(() => {
    const quill=document.querySelector('.prop.quill');
    return quill.dataset.hovered==='true' && getComputedStyle(quill).translate!=='none';
  });
  const motionOn = await quill.evaluate(node => ({
    duration:getComputedStyle(node).transitionDuration,
    filter:getComputedStyle(node).filter,
  }));
  assert(motionOn.filter.includes('p55-r2-quill'));
  await page.waitForFunction(()=>window.approvedAudioStarts.some(item=>item.gain===1));
  await page.mouse.move(970,180);
  await page.waitForFunction(value=>getComputedStyle(document.querySelector('.prop.quill')).translate===value,motionBefore);
  const deckButton = page.getByRole('button',{name:/눌러서 손패 순서 섞기/});
  const motion = await deckButton.evaluate(button => {
    const pile=button.parentElement;
    button.click();
    const animations=[...pile.querySelectorAll('.card, .p54-card-glow')].flatMap(node=>node.getAnimations()).map(animation=>({
      duration:animation.effect.getTiming().duration,
      keys:[...new Set(animation.effect.getKeyframes().flatMap(frame=>Object.keys(frame)))],
    }));
    button.click(); // Reentrant activation must not start a second shuffle.
    return animations;
  });
  const transforms=motion.filter(animation=>animation.duration===280&&animation.keys.includes('transform'));
  assert.equal(transforms.length,5,JSON.stringify(motion));
  assert(transforms.every(animation=>!animation.keys.some(key=>['opacity','filter','boxShadow'].includes(key))));
  // Resize while the stack is in flight. The halo must realign to the rest pose after cancellation.
  await resize(1440,900);
  await page.waitForFunction(() => {
    const pile=document.querySelector('.deck-pile');
    const card=pile.querySelector('.deck-front').getBoundingClientRect(), halo=pile.querySelector('.p54-card-glow').getBoundingClientRect();
    return pile.dataset.shuffling !== 'true' && Math.abs(card.x+card.width/2-halo.x-halo.width/2)<1 &&
      Math.abs(card.y+card.height/2-halo.y-halo.height/2)<1;
  });
  const haloError=await page.locator('.deck-pile').evaluate(pile=>{
    const card=pile.querySelector('.deck-front').getBoundingClientRect(), halo=pile.querySelector('.p54-card-glow').getBoundingClientRect();
    return Math.max(Math.abs(card.x+card.width/2-halo.x-halo.width/2),Math.abs(card.y+card.height/2-halo.y-halo.height/2));
  });
  assert(haloError<1, String(haloError));
  await page.waitForFunction(()=>window.approvedAudioStarts.some(item=>Math.abs(item.gain-.17666805645445413)<1e-6));
  await button(page,'사용 확정').scrollIntoViewIfNeeded();
  await button(page,'사용 확정').click();
  await page.waitForFunction(async id=>(await window.desktop.getResources(id)).value.resources.find(item=>item.ownedDefinitionId)?.remaining===3,source.id);
  await button(page,'짧은 휴식').click();
  await button(dialog('짧은 휴식 확인'),'회복 확정').click();
  await page.waitForFunction(async id=>(await window.desktop.getResources(id)).value.resources.find(item=>item.ownedDefinitionId)?.remaining===5,source.id);
  await button(page,'직전 자원 변경 실행 취소').click();
  await page.waitForFunction(async id=>(await window.desktop.getResources(id)).value.resources.find(item=>item.ownedDefinitionId)?.remaining===3,source.id);
  const spent=await snapshot(source.id);
  assert.equal(spent.events.filter(event=>event.type==='card_used').length,1);
  await page.getByRole('button',{name:/사용한 카드 더미/}).click();
  const history=page.getByRole('dialog',{name:/사용 기록/});
  await history.waitFor();
  await page.keyboard.press('Escape');
  await history.waitFor({state:'hidden'});
  await page.waitForFunction(()=>[.28,.1345096990329862,.14058533129758727,.17666805645445413,1].every(
    gain=>window.approvedAudioStarts.some(item=>Math.abs(item.gain-gain)<1e-6)));
  const audio=await page.evaluate(()=>window.approvedAudioStarts);
  assert(audio.every(item=>item.sampleRate===48000&&item.length>0));

  await openManagement(page,'선택 관리');
  const list=page.getByRole('region',{name:'일괄 선택 카드 목록'});
  const listCheck=list.getByRole('checkbox',{name:'라이트닝 디스크 목록에서 선택'});
  const handCheck=page.getByRole('checkbox',{name:'라이트닝 디스크 일괄 선택'});
  await listCheck.check();
  assert(await handCheck.isChecked());
  await handCheck.uncheck();
  assert(!(await listCheck.isChecked()));
  for(const [width,height] of sizes)await measure('bulk',width,height);
  await list.scrollIntoViewIfNeeded();
  await list.hover();
  await page.mouse.wheel(0,1800);
  await page.waitForFunction(()=>{
    const cell=document.querySelector('[aria-label="일괄 선택 카드 목록"]');
    return cell.scrollTop>=cell.scrollHeight-cell.clientHeight-1;
  });
  const end=await list.evaluate(el=>({top:el.scrollTop,maximum:el.scrollHeight-el.clientHeight}));
  assert(end.maximum>0&&Math.abs(end.top-end.maximum)<2,JSON.stringify(end));
  await button(page,'선택 관리 종료').click();
  await app.close();app=undefined;

  await launch();
  assert.equal((await bootstrap()).settings.boardStyle,'universal');
  assert.equal(await page.locator('[data-theme="universal"]').count(),1);
  assert.deepEqual(await snapshot(source.id),spent);
  await resize(1440,900);
  for(const [label,id] of [['흑단과 은','ebony'],['숲의 펠트','verdant'],['아케인 블루','abyss'],['적갈 가죽','oxblood']]){
    await theme(label,id);
    assert.equal((await bootstrap()).settings.appearance.theme,id);
    assert.equal((await bootstrap()).settings.boardStyle,'classic');
    await capture(`classic-${id}-1440`);
  }
  assert.deepEqual((await bootstrap()).decks,original.decks);
  assert.deepEqual(await snapshot(source.id),spent);
  await openManagement(page,'캐릭터·덱');
  await page.getByRole('button',{name:/카드 뒷면 바꾸기/}).click();
  const backs=dialog('카드 뒷면 · 슬리브');
  await backs.getByText('별자리',{exact:true}).click();
  assert(await backs.getByRole('radio',{name:'별자리'}).isChecked());
  await button(backs,'적용').click();
  await backs.waitFor({state:'hidden'});
  await page.waitForFunction(()=>!document.querySelector('.theme-button').disabled);
  await theme('Universal Board','universal');
  assert.match(await page.locator('.deck-pile .deck-front').evaluate(el=>getComputedStyle(el).backgroundImage),/back-stars/);
  assert.deepEqual(await snapshot(source.id),spent);
  assert.deepEqual(errors,[]);
  await writeFile(join(run,'report.json'),JSON.stringify({outcome:'PASS',observations,scrollEnd:end,motion,motionOn,haloError,audio,errors},null,2));
  console.log(run);
}catch(error){
  if(page)await capture('failure').catch(()=>undefined);
  await writeFile(join(run,'report.json'),JSON.stringify({outcome:'FAIL',observations,errors,message:String(error)},null,2));
  console.error(run);
  throw error;
}finally{if(app)await app.close();}
