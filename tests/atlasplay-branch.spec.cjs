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
  await page.locator('#knowledgeModeBtn').click();
  await page.waitForFunction(()=>typeof countries==='object'&&typeof atlasPilotCountries!=='undefined',{timeout:25000});
  const pilot=await page.evaluate(()=>({names:[...atlasPilotCountries],counts:Object.fromEntries([...window.atlasPilotCountries].map(n=>[n,countries[n].qs.length])),types:Object.fromEntries([...window.atlasPilotCountries].map(n=>[n,[...new Set(countries[n].qs.map(q=>q[0]))]]))}));
  check('80 pilot questions / ten countries',pilot.names.length===10&&Object.values(pilot.counts).every(n=>n===8),JSON.stringify(pilot));
  check('Four types per pilot country',Object.values(pilot.types).every(a=>a.length===4),JSON.stringify(pilot.types));
  const runSolo=async country=>{
   await page.evaluate(n=>{selectedMode='knowledge';window.atlasSelectedMode='knowledge';chosen.add(n);startCountry(n);},country);
   await page.locator('#questionArea').waitFor({state:'visible'});
   const prompts=[];
   for(let q=1;q<=4;q++){
    const opts=page.locator('#answers button.answer');
    check(country+' Q'+q+' exactly four options',await opts.count()===4,String(await opts.count()));
    prompts.push(await page.locator('#qmeta').innerText());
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
  const first=await page.evaluate(()=>[...chosen]);
  await runSolo('Nauru');
  const second=await page.evaluate(()=>[...chosen]);
  check('Ten fresh countries without overlap',second.length===10&&second.every(n=>!first.includes(n)),JSON.stringify({first,second}));
  await runSolo('Antigua and Barbuda');
  check('No uncaught browser errors',errors.length===0,errors.join(' | '));
  // Canada Party deterministic target: force Great Lakes item into round one, then use actual two-player UI.
  await page.evaluate(()=>{selectedMode='party';destinationMode='party';chosen.add('Canada');startCountry('Canada');});
  await page.locator('#partySetup').waitFor({state:'visible'});
  await page.evaluate(()=>{partyQuestions[0]={q:'How many Great Lakes touch Canada?',unit:'lakes',answer:4,explain:'Four Great Lakes border Canada: Superior, Huron, Erie and Ontario. Lake Michigan lies entirely within the United States.'};});
  await page.locator('#startPartyBtn').click();await page.locator('#partyArea').waitFor({state:'visible'});
  await page.locator('#partyGuess').fill('4');await page.locator('#submitGuessBtn').click();
  check('First Party guess remains hidden',(await page.locator('#partyFeedback').innerText()).includes('Keep it secret'),await page.locator('#partyFeedback').innerText());
  await page.locator('#partyGuess').fill('5');await page.locator('#submitGuessBtn').click();
  const reveal=await page.locator('#partyFeedback').innerText();
  check('Canada Great Lakes answer and winner',reveal.includes('4 lakes')&&reveal.includes('Alex')||reveal.includes('Player 1')||reveal.includes('WINS THIS ROUND'),reveal);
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