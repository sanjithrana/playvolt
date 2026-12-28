import {chromium} from "playwright";
import {readFileSync} from "node:fs";
import {stripTypeScriptTypes} from "node:module";
import assert from "node:assert/strict";
const source=readFileSync("src/GameMonetize.tsx","utf8").split("export function gmBreak")[1];
const b=await chromium.launch({executablePath:process.env.CHROME});
try{
 const p=await b.newPage();
 await p.addScriptTag({content:stripTypeScriptTypes("function gmBreak"+source)});
 for(const mode of ["banner","earned","skip","empty"]){
   await p.route("https://api.gamemonetize.com/sdk.js",r=>r.fulfill({contentType:"application/javascript",body:`
     const send=name=>window.SDK_OPTIONS.onEvent({name});
     window.sdk={rewardedReady:()=>${mode!=="empty"},showBanner(){send("SDK_GAME_PAUSE");send("SDK_GAME_START")},async showRewarded(){send("SDK_GAME_PAUSE");return {rewarded:${mode==="earned"}}}};
     send("SDK_READY");
   `}),{times:1});
   await p.evaluate(mode=>{window.testAd=gmBreak("sandboxID",mode!=="banner",new AbortController().signal)},mode);
   if(mode==="earned"||mode==="skip")await p.frameLocator("iframe").locator("#watch").click({timeout:4000});
   assert.deepEqual(await p.evaluate(()=>window.testAd),{shown:mode!=="empty",completed:mode==="earned"});
   console.log(mode,"passed");
 }
}finally{await b.close()}
