// Usage: node render.js <outDir> [fps] [workers] [workerIndex] | node render.js --stills <outDir> t1 t2 ...
const path=require('path');
const {chromium}=require(process.env.PW_PATH||'playwright');
const src='file://'+path.resolve(__dirname,'../src/index.html');
(async()=>{
  const args=process.argv.slice(2);const stills=args[0]==='--stills';if(stills)args.shift();
  const out=args[0];require('fs').mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--disable-web-security','--allow-file-access-from-files']});
  const page=await browser.newPage({viewport:{width:1080,height:1920},deviceScaleFactor:1});
  page.on('console',m=>console.log('[page]',m.text()));page.on('pageerror',e=>console.log('[err]',e.message));
  await page.goto(src);await page.evaluate(()=>window.ready);
  const stage=await page.$('#stage');
  if(stills){for(const t of args.slice(1)){await page.evaluate(t=>render(t),+t);await stage.screenshot({path:`${out}/still_${(+t).toFixed(2)}.jpg`,type:'jpeg',quality:85})}}
  else{const fps=+(args[1]||30),W=+(args[2]||1),I=+(args[3]||0);const D=await page.evaluate(()=>window.DURATION);const N=Math.ceil(D*fps);
    const F0=+(process.env.FROM||0),F1=Math.min(N,+(process.env.TO||N));for(let f=F0+((I-F0)%W+W)%W;f<F1;f+=W){await page.evaluate(t=>render(t),f/fps);await stage.screenshot({path:`${out}/f${String(f).padStart(5,'0')}.jpg`,type:'jpeg',quality:93});
      if(f%300<W)console.log(`worker ${I}: ${f}/${N}`)}}
  await browser.close();
})();
