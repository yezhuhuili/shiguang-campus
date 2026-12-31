// Sites edition. PAGE is injected by scripts/package-worker.mjs at build time.
const bytes = new TextEncoder()
const hex = a => Array.from(new Uint8Array(a), n => n.toString(16).padStart(2, '0')).join('')
const random = n => hex(crypto.getRandomValues(new Uint8Array(n)))
const digest = async value => hex(await crypto.subtle.digest('SHA-256', bytes.encode(value)))
const today = () => new Date(Date.now() + 28800000).toISOString().slice(0, 10)
const json = (obj, status = 200) => Response.json(obj, {status, headers:{'Cache-Control':'no-store'}})
const ok = (data = null) => json({data})
const fail = (status, detail) => json({detail}, status)
const missing = () => fail(404, '没有找到这条记录')

async function derive(password, salt) {
  const key = await crypto.subtle.importKey('raw', bytes.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({
    name:'PBKDF2', salt:bytes.encode(salt), iterations:100000, hash:'SHA-256'
  }, key, 256)
  return hex(bits)
}

async function readImage(req) {
  const reader = req.body?.getReader()
  if (!reader) return null
  const pieces = []
  let length = 0
  while (true) {
    const {done, value} = await reader.read()
    if (done) break
    length += value.length
    if (length > 1500000) {
      await reader.cancel()
      return null
    }
    pieces.push(value)
  }
  return new Uint8Array(await new Blob(pieces).arrayBuffer())
}

async function handle(req, env) {
  const url = new URL(req.url)
  const path = url.pathname
  const route = req.method + ' ' + path
  if (route === 'GET /') return new Response(PAGE, { headers: {
    'Content-Type':'text/html; charset=utf-8', 'Cache-Control':'no-cache',
    'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'
  }})
  if (route === 'GET /api/health') return ok({ok:true})
  const db = env.DB
  const stmt = (sql, ...args) => db.prepare(sql).bind(...args)
  const scope = req.headers.get('oai-authenticated-user-id') || 'campus'
  const now = Math.floor(Date.now()/1000)
  if (route === 'POST /api/auth/register' || route === 'POST /api/auth/login') {
    const body = await req.json().catch(()=>null)
    const {student_id:student, password, name} = body || {}
    if (typeof student !== 'string' || !/^[0-9]{6,16}$/.test(student) ||
        typeof password !== 'string' || !password.trim() || password.length < 8 || password.length > 72)
      return fail(422, '请输入 6 至 16 位数字学号和 8 至 72 位密码')
    if (path.endsWith('register')) {
      if (typeof name !== 'string' || !name.trim() || name.length > 20)
        return fail(422, '姓名应为 1 至 20 个字')
      const salt = random(16)
      const result = await stmt('INSERT OR IGNORE INTO users VALUES (?,?,?,?,?,?)',
        random(16), scope, student, name.trim(), salt, await derive(password, salt)).run()
      return result.meta.changes ? ok({student_id:student}) : fail(409, '该学号已注册，请直接登录')
    }
    const row = await stmt('SELECT * FROM users WHERE scope=? AND student_id=?',scope,student).first()
    const test = await derive(password, row?.salt || '0'.repeat(32))
    if (!row || await digest(test) !== await digest(row.verifier)) return fail(401, '学号或密码错误')
    const token = random(32)
    await db.batch([
      stmt('DELETE FROM sessions WHERE expires<=?',now),
      stmt('INSERT INTO sessions VALUES (?,?,?)', await digest(token), row.id, now+86400)
    ])
    return ok({access_token:token, expires_in:86400})
  }

  const token = /^Bearer ([a-f0-9]{64})$/.exec(req.headers.get('authorization')||'')?.[1]
  const hash = token && await digest(token)
  const user = hash && await stmt('SELECT u.id,u.student_id,u.name FROM users u JOIN sessions s ON u.id=s.uid WHERE s.token_hash=? AND s.expires>? AND u.scope=?',hash,now,scope).first()
  if (!user) return fail(401, '登录已过期，请重新登录')
  const {id:uid, name, student_id} = user
  if (route === 'POST /api/auth/logout') {
    await stmt('DELETE FROM sessions WHERE token_hash=?',hash).run()
    return ok()
  }
  if (route === 'GET /api/home') {
    const [days,scores,photos] = await db.batch([
      stmt('SELECT day FROM checkins WHERE uid=? ORDER BY day',uid),
      stmt('SELECT pairs,moves,seconds FROM scores WHERE uid=?',uid),
      stmt('SELECT id,title,created FROM photos WHERE uid=? ORDER BY created DESC',uid)
    ])
    return ok({user:{name, student_id}, today:today(), days:days.results.map(d=>d.day),
      scores:scores.results, photos:photos.results})
  }
  if (route === 'POST /api/checkins') {
    const day = today()
    const result = await stmt('INSERT OR IGNORE INTO checkins VALUES (?,?)',uid,day).run()
    return ok({day, added:!!result.meta.changes})
  }
  if (route === 'POST /api/scores') {
    const {pairs,moves,seconds} = await req.json().catch(()=>null) || {}
    if (![6,8].includes(pairs) || !Number.isInteger(moves) || moves < pairs || moves>100000 ||
        !Number.isInteger(seconds) || seconds<1 || seconds>86400) return fail(422,'游戏成绩无效')
    const [,best] = await db.batch([
      stmt('INSERT INTO scores VALUES (?,?,?,?) ON CONFLICT(uid,pairs) DO UPDATE SET moves=excluded.moves, seconds=excluded.seconds WHERE excluded.moves<scores.moves OR (excluded.moves=scores.moves AND excluded.seconds<scores.seconds)',uid,pairs,moves,seconds),
      stmt('SELECT pairs,moves,seconds FROM scores WHERE uid=? AND pairs=?',uid,pairs)
    ])
    return ok(best.results[0])
  }
  if (route === 'POST /api/photos') {
    const title = url.searchParams.get('title')?.trim()
    if (!title || title.length>40) return fail(422,'照片标题应为 1 至 40 个字')
    const raw = await readImage(req)
    if (!raw) return fail(413,'图片过大')
    if (raw[0]!==255 || raw[1]!==216 || raw[2]!==255 || raw.at(-2)!==255 || raw.at(-1)!==217)
      return fail(415,'请上传 JPEG 图片')
    const id = random(16), created = Date.now()
    await env.BUCKET.put(id,raw, {httpMetadata:{contentType:'image/jpeg'}})
    try {
      const result = await stmt('INSERT INTO photos SELECT ?,?,?,? WHERE (SELECT count(*) FROM photos WHERE uid=?)<30',id,uid,title,created,uid).run()
      if (result.meta.changes) return ok({id,title,created})
    } catch (err) {
      await env.BUCKET.delete(id)
      throw err
    }
    await env.BUCKET.delete(id)
    return fail(409,'最多保留 30 张个人照片')
  }
  const id = /^\/api\/photos\/([a-f0-9]{32})$/.exec(path)?.[1]
  if (id && await stmt('SELECT id FROM photos WHERE id=? AND uid=?',id,uid).first()) {
    if (req.method==='DELETE') {
      await stmt('DELETE FROM photos WHERE id=? AND uid=?',id,uid).run()
      await env.BUCKET.delete(id)
      return ok()
    }
    if (req.method==='GET') {
      const obj = await env.BUCKET.get(id)
      if (obj) return new Response(obj.body, {headers:{
        'Content-Type':'image/jpeg','X-Content-Type-Options':'nosniff','Cache-Control':'private, no-store'
      }})
    }
  }
  return missing()
}

export default {
  async fetch(req, env) {
    try { return await handle(req, env) }
    catch (err) {
      console.error('Campus API', err.name, new URL(req.url).pathname)
      return fail(500,'服务暂时无法处理请求，请稍后重试')
    }
  }
}
