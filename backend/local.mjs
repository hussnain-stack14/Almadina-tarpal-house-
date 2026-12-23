import { existsSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { randomBytes } from 'node:crypto'
import { spawn } from 'node:child_process'
import mongoose from 'mongoose'
import { MongoMemoryReplSet } from 'mongodb-memory-server-core'

if (process.env.NODE_ENV === 'production') throw Error('Development only')
const dir = fileURLToPath(new URL('./.local-db/', import.meta.url))
const executable = fileURLToPath(new URL('./mongod7.exe', import.meta.url))
const origin = 'http://localhost:3000'
async function running(url) {
  try { return (await fetch(url,{signal:AbortSignal.timeout(5000)})).ok }
  catch { return false }
}
const api = 'http://127.0.0.1:4000/api/v1/public/products'
const backendOnly = process.argv.includes('--backend-only')
if (await running(api)) {
  console.log('API already running at', api)
} else {
  mkdirSync(dir,{recursive:true})
  const db = await MongoMemoryReplSet.create({
    binary: existsSync(executable) ? {systemBinary:executable,version:'7.0.14'} : {},
    instanceOpts:[{dbPath:dir,port:27477}],
    replSet:{name:'athLocal',count:1,ip:'127.0.0.1',storageEngine:'wiredTiger'}
  })
  Object.assign(process.env,{ORIGIN:origin,JWT_SECRET:randomBytes(48).toString('hex'),MONGODB_URI:db.getUri('ath_demo')})
  const {default:app}=await import('./src/app.js')
  const {Product,Category}=await import('./src/catalog.js')
  await mongoose.connect(process.env.MONGODB_URI)
  await Promise.all(Object.values(mongoose.models).map(model=>model.init()))
  if(!await Product.exists({})){
    for(const [material,color,variant,price] of [['PE','Blue','10 × 12 ft',185000],['PVC','Green','12 × 16 ft',480000],['Canvas','Khaki','8 × 10 ft',265000]]){
      const name=material+' Tarpaulin'
      const category=await Category.findOneAndUpdate({name},{$setOnInsert:{name}},{upsert:true,returnDocument:'after'})
      await Product.create({name:name+' (demo)',category:category.id,sku:'DEMO-'+material,material,color,variant,price,unit:'piece',published:true,threshold:0})
    }
  }
  const server=app.listen(4000,'127.0.0.1',()=>console.log('Development API ready'))
  async function stop(){
    server.close()
    await mongoose.disconnect()
    await db.stop({doCleanup:false})
  }
  process.once('SIGINT',stop)
  process.once('SIGTERM',stop)
}
if(!backendOnly && !await running(origin)){
  const next=fileURLToPath(new URL('../frontend/node_modules/next/dist/bin/next',import.meta.url))
  spawn(process.execPath,[next,'dev','--hostname','localhost','--port','3000'],{cwd:new URL('../frontend/',import.meta.url),stdio:'inherit'})
}
if (!backendOnly) console.log(origin)
