const { chromium } = require('playwright');
const fs = require('fs');
const OUT='test-results'; fs.mkdirSync(OUT,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:1440,height:950}});
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 const report=[];
 const check=(name,ok,detail='')=>{report.push({name,status:ok?'PASS':'FAIL',detail});if(!ok)throw new Error(name+': '+detail);};
 try{
  await page.goto(process.env.ATLASPLAY_BASE||'http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});
  await page.waitForTimeout(1500);
  await page.locator('.mode-option[data-mode="knowledge"]').click();
  await page.waitForFunction(()=>typeof countries==='object'&&typeof atlasPilotCountries!=='undefined',{timeout:25000});
  const totalCountries=await page.evaluate(()=>Object.keys(countries).length);
  check('All 195 countries remain playable',totalCountries>=195,String(totalCountries));
  const forbiddenCodeQuestions=await page.evaluate(()=>Object.entries(countries).flatMap(([name,c])=>c.qs.filter(q=>['Country codes','Internet domains'].includes(q[0])).map(q=>({country:name,type:q[0],question:q[1]}))));
  check('No ISO or internet-domain code questions in any country',forbiddenCodeQuestions.length===0,JSON.stringify(forbiddenCodeQuestions.slice(0,5)));
  const pilot=await page.evaluate(()=>({names:[...atlasPilotCountries],counts:Object.fromEntries([...atlasPilotCountries].map(n=>[n,countries[n].qs.length])),types:Object.fromEntries([...atlasPilotCountries].map(n=>[n,[...new Set(countries[n].qs.map(q=>q[0]))]]))}));
  check('Pilot bank contains at least ten countries with eight questions each',pilot.names.length>=10&&['Ghana','Dominica','Nauru','Antigua and Barbuda'].every(n=>pilot.counts[n]===8),JSON.stringify(pilot.counts));
  check('Four distinct question types in Ghana and Dominica', ['Ghana','Dominica'].every(n=>['Map clue','Culture / language','Deduction','Knowledge'].every(t=>pilot.types[n].includes(t))),JSON.stringify({Ghana:pilot.types.Ghana,Dominica:pilot.types.Dominica}));
  const runSolo=async country=>{
   await page.evaluate(n=>{selectedMode='knowledge';window.atlasSelectedMode='knowledge';chosen.add(n);startCountry(n);},country);
   await page.locator('#questionArea').waitFor({state:'visible'});
   const prompts=[];
   for(let q=1;q<=4;q++){
    const opts=page.locator('#answers button.answer');
    check(country+' Q'+q+' exactly four options',await opts.count()===4,String(await opts.count()));
    prompts.push(await page.locator('#question').innerText());
    const next=page.locator('#nextBtn');
    check(country+' requires answer',await next.isDisabled(),'Next must be disabled before answer');
    if(q===1) {await opts.first().focus();await page.keyboard.press('Enter');}
    else await opts.nth(1).click();
    check(country+' feedback shown',!!(await page.locator('#feedback').innerText()),'Feedback empty');
    check(country+' correct answer marked',await page.locator('#answers .answer.correct').count()===1,'Expected one correct marker');
    await next.click();
   }
   await page.locator('#result').waitFor({state:'visible'});
   check(country+' score displayed',(await page.locator('#resultText').innerText()).includes('points'),await page.locator('#resultText').innerText());
   await page.screenshot({path:OUT+'/'+country.toLowerCase().replaceAll(' ','-')+'-result.png',fullPage:true});
   await page.locator('#backBtn').click();await page.waitForTimeout(250);
   return prompts;
  };
  const ghanaFirst=await runSolo('Ghana');
  const ghanaSecond=await runSolo('Ghana');
  check('Ghana second round has no repeats',ghanaFirst.length===4&&ghanaSecond.length===4&&ghanaSecond.every(q=>!ghanaFirst.includes(q)),JSON.stringify({first:ghanaFirst,second:ghanaSecond}));
  const dominicaFirst=await runSolo('Dominica');
  const dominicaSecond=await runSolo('Dominica');
  check('Dominica second round has no repeats',dominicaFirst.length===4&&dominicaSecond.length===4&&dominicaSecond.every(q=>!dominicaFirst.includes(q)),JSON.stringify({first:dominicaFirst,second:dominicaSecond}));
  const mapCountries=await page.evaluate(()=>[...chosen]);
  check('Next map has ten countries',mapCountries.length===10,JSON.stringify(mapCountries));
  check('No uncaught browser errors',errors.length===0,errors.join(' | '));
  // Canada Party deterministic target: force Great Lakes item into round one, then use actual two-player UI.
  await page.evaluate(()=>{selectedMode='party';window.atlasSelectedMode='party';chosen.add('Canada');startCountry('Canada');});
  await page.locator('#partySetup').waitFor({state:'visible'});
  await page.locator('#startPartyBtn').click();await page.locator('#partyArea').waitFor({state:'visible'});
  await page.evaluate(()=>{const q=partyQuestionBank['Canada'].find(x=>x.q==='How many Great Lakes touch Canada?');if(!q||q.answer!==4)throw new Error('Canada Great Lakes source question must have answer 4');partyQuestions=[q,...partyQuestionBank['Canada'].filter(x=>x!==q).slice(0,3)];partyRoundIndex=0;partyPlayerIndex=0;partyScores=[0,0];partyGuesses=[];renderPartyTurn();});
  await page.locator('#partyGuess').fill('4');await page.locator('#submitGuessBtn').click();
  check('First Party guess remains hidden',!(await page.locator('#partyFeedback').innerText()).includes('4'),'Feedback should not reveal guess');
  await page.locator('#partyGuess').fill('5');await page.locator('#submitGuessBtn').click();
  const reveal=await page.locator('#partyFeedback').innerText();
  check('Canada Great Lakes answer and winner',reveal.includes('4')&&(reveal.includes('Player 1')||reveal.includes('wins')||reveal.includes('closest')),reveal);
  check('Canada winner score awards Player 1',await page.evaluate(()=>partyScores[0]===10&&partyScores[1]===0),JSON.stringify(await page.evaluate(()=>partyScores)));
  await page.locator('#nextPartyBtn').click();
  check('Party Next round advances',await page.locator('#partyRound').innerText().then(t=>t.includes('2')),await page.locator('#partyRound').innerText());
  await page.screenshot({path:OUT+'/canada-party-round2.png',fullPage:true});
 }catch(e){report.push({name:'Unexpected test failure',status:'FAIL',detail:String(e)});console.error(e);await page.screenshot({path:OUT+'/failure.png',fullPage:true}).catch(()=>{});}
 finally{
  fs.writeFileSync(OUT+'/branch-report.json',JSON.stringify(report,null,2));
  console.log(JSON.stringify(report,null,2));await browser.close();
  if(report.some(x=>x.status==='FAIL'))process.exitCode=1;
 }
})();