import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Pool } from 'pg'
import { Redis } from 'ioredis'
import { buildServer } from '../apps/api/dist/server.js'
import { loadEnv } from '../apps/api/dist/env.js'
import { DEFAULT_BYOK_MODELS } from '@promptguard/shared'

// Only disposable test instances. Never load production credentials.
const { TEST_DATABASE_URL: DATABASE_URL, TEST_REDIS_URL: REDIS_URL } = process.env
for (const uri of [DATABASE_URL,REDIS_URL]) assert.equal(new URL(uri).hostname,'127.0.0.1')
const db = new Pool({connectionString:DATABASE_URL})
const redis = new Redis(REDIS_URL)
const key='fake-byok-only-001', secret='sk-test-fake-value-12345'
const calls=[]
const fetchImpl=async (url,opts)=>{
  assert.equal(opts.redirect,'manual')
  const body=JSON.parse(opts.body)
  calls.push({url,body})
  const text='{"findings":[]}'
  return Response.json(body.system ? {content:[{text}]} : {choices:[{message:{content:text}}]})
}
const input={inputType:'code',content:'API_KEY='+secret,useAi:true,consentExternalAi:true}
let app
async function boot(serverKey=''){
  app=await buildServer(loadEnv({DATABASE_URL,REDIS_URL,GROQ_API_KEY:serverKey,AI_DAILY_QUOTA_PER_IP:'1'}),{fetchImpl})
  app.log.info({req:{headers:{'X-Byok-Key':key,Authorization:key}},headers:{'X-BYOK-KEY':key},other:{AuTHoriZATION:key}},'redaction check')
}
async function post(extra={},expected=201){
  const res=await app.inject({method:'POST',url:'/api/analyses',headers:extra.byokProvider?{'X-Byok-Key':key}:{},payload:{...input,...extra}})
  assert.equal(res.statusCode,expected,res.body.slice(0,70))
  assert(!res.body.includes(key)&&!res.body.includes(secret))
  return res.json()
}
try {
  assert.equal(await redis.dbsize(),0,'Use an empty test Redis')
  for(const name of ['001_init','002_ai_lote3'])await db.query(await readFile('infra/migrations/'+name+'.sql','utf8'))
  await boot()
  for(const url of ['/health','/ready'])assert.equal((await app.inject({url})).statusCode,200)
  const first=await post()
  assert.equal(first.fallbackReason,'ai_disabled_no_key')
  assert(first.findings.length && !calls.length)
  await app.close()
  await boot('fake-server-only')
  const a=await post()
  assert.equal(a.aiStatus,'completed')
  assert.equal(a.cacheHit,false)
  const hit=await post({},200)
  assert(hit.cacheHit && hit.id===a.id)
  const masked=await post({content:'API_KEY=sk-test-other-fake-12345'},200)
  assert.equal(masked.id,a.id)
  const [q]=await redis.keys('pg:aiq:*')
  assert.equal(await redis.get(q),'1')
  assert.equal(calls.length,1)
  assert.equal((await post({content:'const n = 1'})).fallbackReason,'quota_exceeded')
  const before=await redis.get(q)
  for(const [byokProvider,model] of Object.entries(DEFAULT_BYOK_MODELS)){
    const result=await post({byokProvider})
    assert.equal(result.aiStatus,'completed')
    assert.equal(calls.at(-1).body.model,model)
    assert.equal(result.aiModel,model)
  }
  await post({byokProvider:'openai',byokModel:'  '},400)
  await post({byokProvider:'groq',byokEndpoint:'https://example.invalid'},400)
  await post({consentExternalAi:false},400)
  assert.equal(calls.length,6)
  assert.equal(await redis.get(q),before)
  assert(!JSON.stringify(calls).includes(secret))
  assert(!JSON.stringify(calls).includes(key))
  for(const table of ['analyses','findings','analysis_cache']){
    const rows=(await db.query('SELECT * FROM '+table)).rows
    for(const sensitive of [secret,key,'fake-server-only'])assert(!JSON.stringify(rows).includes(sensitive))
    if(table==='analysis_cache')assert.equal(rows.length,1)
  }
  for(const url of ['/api/analyses','/api/analyses/'+a.id]){
    const res=await app.inject({url})
    assert.equal(res.statusCode,200)
    assert(!res.body.includes(secret)&&!res.body.includes(key))
  }
  console.log('PASS health, ready, no key, 201/200, masked cache, quota, five BYOK defaults, consent, DB, history, fixed URLs')
} finally {
  await app?.close()
  await db.end()
  await redis.quit()
}
