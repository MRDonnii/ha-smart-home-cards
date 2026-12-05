// Run after npm run build. Install Playwright separately or set PLAYWRIGHT_MODULE to its module URL.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const { chromium, webkit } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root=path.resolve(import.meta.dirname,'..');
const server=createServer(async(req,res)=>{
 try { const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);assert.ok(file.startsWith(root+path.sep));res.setHeader('Content-Type',file.endsWith('.html')?'text/html':file.endsWith('.json')?'application/json':'text/javascript');res.end(await readFile(file)); }
 catch {res.writeHead(404);res.end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
try {
 for(const [name,engine] of [['chromium',chromium],['webkit',webkit]]){
  const browser=await engine.launch({headless:true});
  try {for(const test of ['waste-editor-lifecycle.html?standalone','waste-editor-lifecycle.html?bundle','all-editors-lifecycle.html']){
   const page=await browser.newPage();const errors=[];page.on('pageerror',error=>errors.push(error.stack));
   await page.goto(`http://127.0.0.1:${server.address().port}/tests/${test}`);
   await page.waitForFunction(()=>window.result,undefined,{timeout:15000}).catch(error=>{throw new Error(errors.join('\n')||error.message);});
   assert.deepEqual(errors,[]);const result=await page.evaluate(()=>window.result);assert.equal(result.passed,true);console.log(name,test,JSON.stringify(result));await page.close();
  }} finally {await browser.close();}
 }
} finally {await new Promise(resolve=>server.close(resolve));}
