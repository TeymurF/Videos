const {chromium}=require('playwright');(async()=>{
const b=await chromium.launch({args:['--allow-file-access-from-files']});const p=await b.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:2});
await p.goto('file://'+process.argv[2]+'/cover.html');await p.waitForFunction(()=>document.title==='done');
await p.locator('#c').screenshot({path:process.argv[2]+'/cover2x.png'});await b.close();
})();
