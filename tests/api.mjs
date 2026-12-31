// Run only against the local test database and the isolated Worker fixture.
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import worker from '../worker/index.js'

const db=new DatabaseSync(':memory:')
db.exec(readFileSync('drizzle/0000_campus.sql','utf8'))
const objects=new Map()
const env={
  DB:{
    prepare:sql=>({bind:(...values)=>{
      const s=db.prepare(sql)
      return {
        first:()=>s.get(...values),
        run:()=>sql.startsWith('SELECT')?{results:s.all(...values)}:{meta:s.run(...values)}
      }
    }}),
    batch:queries=>Promise.all(queries.map(q=>q.run()))
  },
  BUCKET:{
    put:(k,body)=>objects.set(k,{body}), get:k=>objects.get(k), delete:k=>objects.delete(k)
  }
}
const url='http://127.0.0.1:8000/api'
async function verify(label,send){
  let token=''
  async function call(path,method='GET',body,code=200){
    const binary=body instanceof Uint8Array
    const headers={'Content-Type':binary?'image/jpeg':'application/json'}
    if(token)headers.Authorization='Bearer '+token
    const response=await send(new Request(url+path,{method,headers,body:binary?body:JSON.stringify(body)}))
    assert.equal(response.status,code,path+' expected '+code+' got '+response.status)
    if(response.headers.get('Content-Type')?.startsWith('image/'))return new Uint8Array(await response.arrayBuffer())
    return (await response.json()).data
  }
  const seed=Date.now().toString().slice(-11)
  const a={student_id:seed+'1',name:'测试甲',password:'Test-A18!'}
  const b={...a,student_id:seed+'2',name:'测试乙'}
  await call('/home','GET',undefined,401)
  await call('/auth/register','POST',{...a,student_id:'x'},422)
  await call('/auth/register','POST',a)
  await call('/auth/register','POST',a,409)
  await call('/auth/login','POST',{...a,password:'wrong123'},401)
  token=(await call('/auth/login','POST',a)).access_token
  const first=token
  assert.equal((await call('/checkins','POST')).added,true)
  assert.equal((await call('/checkins','POST')).added,false)
  assert.equal((await call('/home')).days.length,1)
  const score={pairs:6,moves:12,seconds:31}
  await call('/scores','POST',score)
  assert.deepEqual({...await call('/scores','POST',{...score,moves:15})},score)
  await call('/scores','POST',{...score,moves:3},422)
  const jpeg=readFileSync('tests/fixture.jpg')
  const photo=await call('/photos?title=test','POST',jpeg)
  const path='/photos/'+photo.id
  assert.equal(Buffer.compare(await call(path),jpeg),0)
  await call('/auth/register','POST',b)
  token=(await call('/auth/login','POST',b)).access_token
  const profile=await call('/home')
  assert.equal(profile.photos.length+profile.days.length+profile.scores.length,0)
  await call(path,'GET',undefined,404)
  await call(path,'DELETE',undefined,404)
  await call('/auth/logout','POST')
  await call('/home','GET',undefined,401)
  token=first
  await call(path,'DELETE')
  await call(path,'GET',undefined,404)
  await call('/auth/logout','POST')
  console.log(label+' OK: login / duplicate / 401 / check-in / best score / two users / image / revoke')
}
await verify('Worker (SQLite + object fixture)',req=>worker.fetch(req,env))
if(!process.argv.includes('--worker-only')){
  const preflight=await fetch(url+'/home',{method:'OPTIONS',headers:{Origin:'http://localhost:5173',
    'Access-Control-Request-Method':'GET','Access-Control-Request-Headers':'authorization'}})
  assert.equal(preflight.headers.get('Access-Control-Allow-Origin'),'http://localhost:5173')
  await verify('FastAPI + SQLite',req=>fetch(req))
}
db.close()
