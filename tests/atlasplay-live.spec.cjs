const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const BASE = process.env.PLAYWRIGHT_BASE_URL || 'https://atlasplay-game.nick0moons1.workers.dev/';
const OUT = 'test-results';
fs.mkdirSync(OUT, {recursive:true});
const report = [];
function log(name,status,detail=''){ report.push({name,status,detail}); console.log(status.toUpperCase()+': '+name+(detail?' — '+detail:'')); }
async function openPage(browser, mobile=false, routes=null){
 const context=await browser.newContext(mobile?{...devices['iPhone 13'], viewport:{width:390,height:844}}:{viewport:{width:1440,height:1000}});
 if(routes) await routes(context);
 const page=await context.newPage();
 const errors=[];
 const consoleErrors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text());});
 // Browser console network errors from deliberately blocked resources are expected in fallback tests; pageerror captures uncaught JS failures.
 await page.goto(BASE,{waitUntil:'domcontentloaded',timeout:60000});
 await page.waitForTimeout(2500);
 return {context,page,errors,consoleErrors};
}
async function waitMap(page){
 await page.waitForFunction(()=>window.atlasLeafletMap && document.querySelectorAll('#map .leaflet-interactive').length>0,{timeout:30000});
}
async function clickCountryMap(page,name){
 await waitMap(page);
 const clicked=await page.evaluate((name)=>{
  const map=window.atlasLeafletMap;let found=null;
  map.eachLayer(group=>{
   if(group && typeof group.eachLayer==='function') group.eachLayer(layer=>{
    const p=layer.feature&&layer.feature.properties||{};
    if((p.ADMIN||p.name)===name) found=layer;
   });
  });
  if(!found||!found.getElement())return false;
  // Dispatch a genuine DOM click on the country's rendered SVG path.
  found.getElement().dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,view:window}));
  return true;
 },name);
 if(!clicked)throw new Error('Country polygon not found on live map: '+name);
 await page.waitForFunction(n=>document.getElementById('countryName').textContent===n,name,{timeout:10000});
}
async function chooseMode(page,mode){
 await page.locator('.mode-option[data-mode="'+mode+'"]').click();
}
async function knowledgeRound(page){
 await page.locator('#questionArea').waitFor({state:'visible'});
 for(let q=1;q<=4;q++){
  const answers=page.locator('#answers .answer');
  const count=await answers.count();
  if(count!==4)throw new Error('Question '+q+' has '+count+' options');
  const next=page.locator('#nextBtn');
  if(!(await next.isDisabled()))throw new Error('Next enabled before answer');
  if(q===1){ await answers.nth(0).focus(); await page.keyboard.press('Enter'); }
  else await answers.nth(0).click();
  await page.locator('#feedback').waitFor();
  if(!(await next.isEnabled()))throw new Error('Next did not enable after answer');
  const correctCount=await page.locator('#answers .answer.correct').count();
  if(correctCount!==1)throw new Error('Correct answer marker missing after shuffled options');
  if(q<4){await next.click();await page.waitForTimeout(120);}
  else await next.click();
 }
 await page.locator('#result').waitFor({state:'visible'});
 if(!(await page.locator('#resultText').innerText()).includes('points'))throw new Error('Result score missing');
}
function contrastRatio(a,b){
 const rgb=v=>v.match(/\d+/g).slice(0,3).map(n=>{let c=Number(n)/255;return c<=0.04045?c/12.92:Math.pow((c+0.055)/1.055,2.4);});
 const x=rgb(a),y=rgb(b),lum=z=>0.2126*z[0]+0.7152*z[1]+0.0722*z[2];
 const l1=lum(x),l2=lum(y);return (Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05);
}
async function assertPartyContrast(page){
 const v=await page.evaluate(()=>{
  const style=id=>getComputedStyle(document.getElementById(id)).color;
  const score=document.querySelector('#partyFeedback .party-scoreline');
  const reveal=document.querySelector('#partyFeedback .party-reveal');
  const input=document.getElementById('partyGuess');
  const label=document.querySelector('#partyArea label');
  return {
   scoreColor:score&&getComputedStyle(score).color,
   revealBg:reveal&&getComputedStyle(reveal).backgroundColor,
   questionColor:style('partyQuestion'),
   unitColor:style('partyUnit'),
   turnColor:style('partyTurn'),
   labelColor:label&&getComputedStyle(label).color,
   inputColor:getComputedStyle(input).color,
   inputBg:getComputedStyle(input).backgroundColor,
   placeholderColor:getComputedStyle(input,'::placeholder').color
  };
 });
 const checks=[
  ['score',v.scoreColor,v.revealBg],
  ['question',v.questionColor,'rgb(16, 45, 69)'],
  ['unit',v.unitColor,'rgb(16, 45, 69)'],
  ['turn',v.turnColor,'rgb(16, 45, 69)'],
  ['label',v.labelColor,'rgb(16, 45, 69)'],
  ['typed input',v.inputColor,v.inputBg],
  ['placeholder',v.placeholderColor,v.inputBg]
 ];
 for(const [name,fg,bg] of checks){
  if(!fg||!bg||contrastRatio(fg,bg)<4.5)throw new Error('Party '+name+' contrast below 4.5:1: '+JSON.stringify(v));
 }
}
async function enterGuess(page,value,viaEnter){
 const input=page.locator('#partyGuess');
 await input.fill(String(value));
 if(viaEnter)await input.press('Enter');
 else await page.locator('#submitGuessBtn').click();
}
async function partyRound(page,round,firstEnter,secondEnter){
 await page.locator('#partyRound').waitFor();
 if(!(await page.locator('#partyRound').innerText()).includes(String(round)))throw new Error('Round counter incorrect: '+await page.locator('#partyRound').innerText());
 const input=page.locator('#partyGuess');
 await input.fill('4');
 if(firstEnter)await input.press('Enter');else await page.locator('#submitGuessBtn').click();
 const interim=await page.locator('#partyFeedback').innerText();
 if(!interim.includes('Keep it secret'))throw new Error('First guess was not held privately');
 if(interim.includes('4'))throw new Error('First guess leaked before second lock');
 await input.fill('42');
 if(secondEnter)await input.press('Enter');else await page.locator('#submitGuessBtn').click();
 const reveal=await page.locator('#partyFeedback').innerText();
 if(!reveal.includes('4')||!reveal.includes('42'))throw new Error('Both guesses not revealed');
 if(!reveal.includes('TOTAL SCORE'))throw new Error('Running score missing');
 const scoreValues=await page.evaluate(()=>[...partyScores]);
 const scoreLine=await page.locator('#partyFeedback .party-scoreline').first().innerText();
 if(!scoreLine.includes(scoreValues[0]+' points')||!scoreLine.includes(scoreValues[1]+' points'))throw new Error('Displayed running score does not match stored score: '+scoreLine+' / '+scoreValues.join('-'));
 await assertPartyContrast(page);
 if(round<4){
  const next=page.locator('#nextPartyBtn');
  await next.waitFor({state:'visible'});
  await next.click();
  await page.waitForTimeout(100);
  if((await page.locator('#partyRound').innerText()).includes(String(round)))throw new Error('Next round did not advance');
 }else{
  if(!reveal.includes('FINAL SCORE'))throw new Error('Final score missing');
  if(!reveal.includes('WINS THE MATCH')&&!reveal.includes('MATCH DRAW'))throw new Error('Winner or tie missing');
 }
}
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
  // Desktop Knowledge Quiz: map-first, map click, keyboard answer, four complete questions.
  {
   const {context,page,errors,consoleErrors}=await openPage(browser,false);
   try{
    if(await page.locator('.stats').count())throw new Error('Stats cards still present');
    await chooseMode(page,'knowledge');
    await waitMap(page);
    const firstDestinations=await page.evaluate(()=>[...chosen]);
    if(await page.locator('#countryChoices .country-choice:visible').count())throw new Error('Country button strip visible while map works');
    await page.screenshot({path:path.join(OUT,'desktop-clean-map.png'),fullPage:true});
    await clickCountryMap(page,'Belgium');
    await knowledgeRound(page);
    await page.screenshot({path:path.join(OUT,'desktop-knowledge-result.png'),fullPage:true});
    await page.locator('#backBtn').click();
    await page.waitForTimeout(500);
    if(await page.locator('#quiz').evaluate(e=>e.classList.contains('show')))throw new Error('Map did not return after result');
    const refreshed=await page.evaluate(()=>[...chosen]);
    if(refreshed.length!==10||refreshed.some(n=>firstDestinations.includes(n)))throw new Error('Fresh map did not rotate to ten different countries: '+refreshed.join(', '));
    if(errors.some(e=>/addLayer is not a function|Could not initialise map/i.test(e))||consoleErrors.some(e=>/addLayer is not a function|Could not initialise map/i.test(e)))throw new Error('Map initialisation runtime error: '+[...errors,...consoleErrors].join(' | '));
    log('Desktop Knowledge Quiz Belgium complete and map refresh',errors.length?'FAIL':'PASS',errors.join(' | '));
   }catch(e){log('Desktop Knowledge Quiz Belgium complete','FAIL',String(e));await page.screenshot({path:path.join(OUT,'desktop-knowledge-failure.png'),fullPage:true}).catch(()=>{});}
   await context.close();
  }
  // Desktop Party Canada: four rounds, Enter and click paths, replay another country at 0-0.
  {
   const {context,page,errors}=await openPage(browser,false);
   try{
    await chooseMode(page,'party');await waitMap(page);await clickCountryMap(page,'Canada');
    await page.locator('#partySetup').waitFor({state:'visible'});
    await page.locator('#player1Name').fill('Alex');await page.locator('#player2Name').fill('Sam');
    await page.locator('#startPartyBtn').click();await page.locator('#partyArea').waitFor({state:'visible'});
    await page.locator('#submitGuessBtn').click();
    if(!(await page.locator('#partyFeedback').innerText()).includes('Enter a number first'))throw new Error('Empty guess was not rejected');
    if(await page.evaluate(()=>partyPlayerIndex)!==0)throw new Error('Empty guess advanced the player turn');
    for(let r=1;r<=4;r++)await partyRound(page,r,r===1,r===1?true:r===2?false:true);
    await page.screenshot({path:path.join(OUT,'desktop-party-final.png'),fullPage:true});
    await page.locator('#nextPartyBtn').click();
    await page.waitForTimeout(500);
    if(!(await page.locator('#map').isVisible()))throw new Error('Play another country did not return to map');
    const nextCountry=await page.evaluate(()=>[...chosen].find(n=>n!=='Canada'));
    if(!nextCountry)throw new Error('No different country available');
    await clickCountryMap(page,nextCountry);
    await page.locator('#partySetup').waitFor({state:'visible'});
    await page.locator('#startPartyBtn').click();
    await page.locator('#partyArea').waitFor({state:'visible'});
    if(!(await page.locator('#partyRound').innerText()).includes('1'))throw new Error('Second match did not start at round 1');
    const secondScores=await page.evaluate(()=>[...partyScores]);
    if(secondScores[0]!==0||secondScores[1]!==0)throw new Error('Second match did not reset to 0-0: '+secondScores.join('-'));
    await enterGuess(page,10,true);await enterGuess(page,20,false);
    const secondRoundScores=await page.evaluate(()=>[...partyScores]);
    await page.locator('#nextPartyBtn').click();
    if(!(await page.locator('#partyRound').innerText()).includes('2'))throw new Error('Next round failed in second country match');
    const retainedScores=await page.evaluate(()=>[...partyScores]);
    if(retainedScores[0]!==secondRoundScores[0]||retainedScores[1]!==secondRoundScores[1])throw new Error('Scores did not carry into second match round 2');
    await page.screenshot({path:path.join(OUT,'desktop-party-new-country-round1.png'),fullPage:true});
    log('Desktop Party Mode Canada and rematch',errors.length?'FAIL':'PASS',errors.join(' | '));
   }catch(e){log('Desktop Party Mode Canada and rematch','FAIL',String(e));await page.screenshot({path:path.join(OUT,'desktop-party-failure.png'),fullPage:true}).catch(()=>{});}
   await context.close();
  }
  // Mobile Party setup, question, result readability and viewport overflow.
  {
   const {context,page,errors}=await openPage(browser,true);
   try{
    await chooseMode(page,'party');await waitMap(page);await clickCountryMap(page,'Canada');
    await page.locator('#partySetup').waitFor({state:'visible'});
    await page.locator('#startPartyBtn').click();await page.locator('#partyArea').waitFor({state:'visible'});
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth);
    if(overflow)throw new Error('Horizontal overflow on mobile');
    await page.screenshot({path:path.join(OUT,'mobile-party-question.png'),fullPage:true});
    await enterGuess(page,4,true);await enterGuess(page,42,false);
    await assertPartyContrast(page);
    await page.screenshot({path:path.join(OUT,'mobile-party-reveal.png'),fullPage:true});
    log('Mobile Party setup, question and reveal',errors.length?'FAIL':'PASS',errors.join(' | '));
   }catch(e){log('Mobile Party setup, question and reveal','FAIL',String(e));await page.screenshot({path:path.join(OUT,'mobile-failure.png'),fullPage:true}).catch(()=>{});}
   await context.close();
  }
  // Simulated map data outage: fallback country buttons should become visible and open a real quiz.
  {
   const {context,page,errors}=await openPage(browser,false,async c=>{
    await c.route('https://cdn.jsdelivr.net/gh/datasets/geo-countries@master/data/countries.geojson',r=>r.abort());
   });
   try{
    await chooseMode(page,'knowledge');
    await page.locator('#mapFallback').waitFor({state:'visible',timeout:20000});
    const buttons=page.locator('#countryChoices .country-choice');
    if(await buttons.count()!==10)throw new Error('Fallback does not show ten countries');
    await buttons.first().click();
    await page.locator('#questionArea').waitFor({state:'visible'});
    if(await page.locator('#answers .answer').count()!==4)throw new Error('Fallback button did not open a real four-option quiz');
    if(errors.length)throw new Error('JavaScript errors during fallback: '+errors.join(' | '));
    log('Map failure fallback opens quiz','PASS','fallback buttons open a four-option quiz; blocked GeoJSON request expected');
   }catch(e){log('Map failure fallback opens quiz','FAIL',String(e));await page.screenshot({path:path.join(OUT,'fallback-failure.png'),fullPage:true}).catch(()=>{});}
   await context.close();
  }
 }finally{await browser.close();}
 fs.writeFileSync(path.join(OUT,'report.json'),JSON.stringify(report,null,2));
 const failed=report.filter(x=>x.status==='FAIL');
 console.log('FINAL REPORT',JSON.stringify(report,null,2));
 if(failed.length)process.exitCode=1;
})();