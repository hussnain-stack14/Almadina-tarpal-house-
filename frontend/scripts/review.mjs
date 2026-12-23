import { chromium } from 'playwright'
import {readFileSync,readdirSync} from 'node:fs'
const dir=process.argv.includes('--audit')?'../docs/screenshots/audit/':'../docs/screenshots/verified/'
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
const page=await browser.newPage({deviceScaleFactor:0.65,viewport:{width:1320,height:900}})
const files=readdirSync(dir).filter(n=>n.endsWith('.png')&&!n.startsWith('review-')).sort((a,b)=>Number(a.includes('375'))-Number(b.includes('375')))
for(let i=0;i<files.length;i+=12){
const grid=files.slice(i,i+12).map(n=>'<section>'+n+'<img src="data:image/png;base64,'+readFileSync(dir+n).toString('base64')+'"></section>').join('')
await page.setContent('<style>body{display:grid;grid-template-columns:repeat(4,1fr);font:14px Arial;gap:6px;background:#ddd}img{display:block;background:white;object-fit:contain;object-position:top;width:100%;height:265px}</style>'+grid)
await page.screenshot({path:dir+'review-'+i/12+'.png',fullPage:true})
}
}finally{await browser.close()}