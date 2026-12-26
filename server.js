// 세무사최주은사무소 홈페이지 서버
// - 홈페이지 파일을 내보내고
// - 관리자 로그인을 환경변수 ADMIN_PASSWORD 로 확인합니다.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const PASSWORD = process.env.ADMIN_PASSWORD || '';
const SESSION_HOURS = 12;
// 세션 서명용 비밀값: 서버가 켜질 때마다 새로 만듭니다 (재시작하면 다시 로그인).
const SECRET = crypto.randomBytes(32);

// ===== 상담 접수 저장소 =====
// Railway 볼륨을 연결하면 RAILWAY_VOLUME_MOUNT_PATH 가 자동으로 생기고, 그곳에 저장되어 재배포해도 남습니다.
const VOLUME = process.env.RAILWAY_VOLUME_MOUNT_PATH || process.env.DATA_DIR || '';
const DATA_DIR = VOLUME || path.join(ROOT, 'data');
const INQ_FILE = path.join(DATA_DIR, 'inquiries.json');
const STATUS = ['접수', '처리중', '완료'];
let inquiries = [];
try { fs.mkdirSync(DATA_DIR, { recursive: true }); } catch {}
try { inquiries = JSON.parse(fs.readFileSync(INQ_FILE, 'utf8')); if (!Array.isArray(inquiries)) inquiries = []; } catch { inquiries = []; }
let saving = Promise.resolve();
function saveInquiries() {
  const data = JSON.stringify(inquiries, null, 1);
  saving = saving.then(() => new Promise((resolve) => {
    const tmp = INQ_FILE + '.tmp';
    fs.writeFile(tmp, data, (e) => {
      if (e) { console.error('접수 저장 실패', e.message); return resolve(); }
      fs.rename(tmp, INQ_FILE, (e2) => { if (e2) console.error('접수 저장 실패', e2.message); resolve(); });
    });
  }));
  return saving;
}
const clip = (v, n) => String(v == null ? '' : v).trim().slice(0, n);

// ===== 문자 인증 (솔라피) =====
// Railway 환경변수 SOLAPI_API_KEY, SOLAPI_API_SECRET, SOLAPI_SENDER(솔라피에 등록한 발신번호)를 넣으면
// 상담 신청 전에 휴대폰 문자 인증을 받습니다. 셋 중 하나라도 없으면 인증 없이 접수됩니다.
const SMS_KEY = process.env.SOLAPI_API_KEY || '';
const SMS_SECRET = process.env.SOLAPI_API_SECRET || '';
const SMS_FROM = String(process.env.SOLAPI_SENDER || '').replace(/\D/g, '');
const SMS_API = process.env.SOLAPI_API_BASE || 'https://api.solapi.com';
const SMS_ON = !!(SMS_KEY && SMS_SECRET && SMS_FROM);
const SMS_DAILY_MAX = Number(process.env.SMS_DAILY_MAX || 100);   // 하루 최대 발송 건수 (요금 보호)
const CODE_TTL = 3 * 60e3, VERIFIED_TTL = 20 * 60e3;
const normTel = (t) => String(t || '').replace(/\D/g, '');
const isMobile = (t) => /^01[016789]\d{7,8}$/.test(t);
const fmtTel = (t) => t.length === 11 ? `${t.slice(0, 3)}-${t.slice(3, 7)}-${t.slice(7)}` : `${t.slice(0, 3)}-${t.slice(3, 6)}-${t.slice(6)}`;
const codes = new Map();      // 전화번호 -> { hash, exp, tries, sentAt[] }
const verified = new Map();   // 인증표 -> { tel, exp }
let smsDay = '', smsCount = 0;
const hashCode = (tel, code) => crypto.createHmac('sha256', SECRET).update(tel + ':' + code).digest('hex');
function recent(list, ms) { const now = Date.now(); return (list || []).filter((t) => now - t < ms); }
function solapiAuth() {
  const date = new Date().toISOString();
  const salt = crypto.randomBytes(16).toString('hex');
  const signature = crypto.createHmac('sha256', SMS_SECRET).update(date + salt).digest('hex');
  return `HMAC-SHA256 apiKey=${SMS_KEY}, date=${date}, salt=${salt}, signature=${signature}`;
}
async function solapi(method, path, body) {
  const r = await fetch(SMS_API + path, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: solapiAuth() },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10000),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.errorCode) {
    const e = new Error(d.errorMessage || d.errorCode || `HTTP ${r.status}`);
    e.code = d.errorCode || `HTTP ${r.status}`;
    throw e;
  }
  return d;
}
const sendSms = (to, text) => solapi('POST', '/messages/v4/send', { message: { to, from: SMS_FROM, text } });
// 오래된 인증 기록 정리
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of codes) if (now - Math.max(v.exp, ...(v.sentAt.length ? v.sentAt : [0])) > 3600e3) codes.delete(k);
  for (const [k, v] of verified) if (v.exp < now) verified.delete(k);
}, 10 * 60e3).unref();
const smsIps = new Map();

// ===== 텔레그램 알림 =====
// Railway 환경변수 TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID 를 넣으면 상담 접수 시 텔레그램으로 알려줍니다.
// TELEGRAM_CHAT_ID 는 쉼표로 여러 개 넣을 수 있습니다 (예: 대표님, 직원).
const TG_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const TG_CHATS = String(process.env.TELEGRAM_CHAT_ID || '').split(',').map((x) => x.trim()).filter(Boolean);
const TG_API = process.env.TELEGRAM_API_BASE || 'https://api.telegram.org';
async function tg(method, body) {
  const r = await fetch(`${TG_API}/bot${TG_TOKEN}/${method}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}),
    signal: AbortSignal.timeout(10000),
  });
  const d = await r.json().catch(() => ({}));
  if (!d.ok) throw new Error(d.description || `HTTP ${r.status}`);
  return d.result;
}
async function notify(text) {
  if (!TG_TOKEN || !TG_CHATS.length) return { sent: 0, errors: ['not_configured'] };
  const out = { sent: 0, errors: [] };
  await Promise.all(TG_CHATS.map((chat_id) => tg('sendMessage', { chat_id, text, disable_web_page_preview: true })
    .then(() => { out.sent++; })
    .catch((e) => { out.errors.push(e.message); console.error('텔레그램 알림 실패', chat_id, e.message); })));
  return out;
}
function inquiryText(x, host) {
  const when = new Date(x.at).toLocaleString('sv-SE', { timeZone: 'Asia/Seoul' }).slice(0, 16);
  return `📩 새 상담 접수\n\n` +
    `성함/상호: ${x.name}\n연락처: ${x.tel}${x.verified ? ' (문자 인증됨)' : ''}\n상담분야: ${x.type || '-'}\n접수: ${when}\n\n` +
    `${x.msg ? x.msg.slice(0, 1500) : '(문의 내용 없음)'}` +
    (host ? `\n\n관리자: https://${host}/admin` : '');
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.gs': 'text/plain; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
};
// 밖으로 내보내지 않는 파일
const HIDDEN = new Set(['server.js', 'package.json', 'package-lock.json']);
const HIDDEN_DIRS = new Set(['data', 'node_modules']);

const sign = (exp) => crypto.createHmac('sha256', SECRET).update(String(exp)).digest('hex');
const newToken = () => { const exp = Date.now() + SESSION_HOURS * 3600e3; return `${exp}.${sign(exp)}`; };
function validToken(t) {
  const [exp, sig] = String(t || '').split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  const a = Buffer.from(sig), b = Buffer.from(sign(exp));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
function samePassword(input) {
  const a = crypto.createHash('sha256').update(String(input)).digest();
  const b = crypto.createHash('sha256').update(PASSWORD).digest();
  return crypto.timingSafeEqual(a, b);
}
function cookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
const isHttps = (req) => req.headers['x-forwarded-proto'] === 'https';
const publicHost = (req) => { const h = String(req.headers['x-forwarded-host'] || req.headers.host || ''); return /^[a-z0-9.-]+(:\d+)?$/i.test(h) && !/^(localhost|127\.)/.test(h) ? h : ''; };
function setSession(req, res, value, maxAge) {
  res.setHeader('Set-Cookie',
    `admin_session=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${isHttps(req) ? '; Secure' : ''}`);
}
function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}

// ---------- 네이버 블로그 칼럼 ----------
// RSS에는 최근 글만 있으므로, 한 번 읽은 글은 data/blog.json에 남겨 둡니다.
const BLOG_RSS = process.env.BLOG_RSS || 'https://rss.blog.naver.com/choitax2018.xml';
const BLOG_FILE = path.join(DATA_DIR, 'blog.json');
const BLOG_SEED = [];
let blogSaved = null, blogAt = 0, blogBusy = null;
function blogLoad() {
  if (blogSaved) return blogSaved;
  try { blogSaved = JSON.parse(fs.readFileSync(BLOG_FILE, 'utf8')); } catch { blogSaved = []; }
  if (!Array.isArray(blogSaved)) blogSaved = [];
  return blogSaved;
}
const xmlText = (x) => String(x || '').replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, '$1')
  .replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ').trim();
const tag = (item, name) => { const m = item.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`)); return m ? m[1] : ''; };
function blogMerge(list) {
  const seen = new Map();
  for (const x of [...list, ...BLOG_SEED]) {
    const key = String(x.u).replace(/^https?:\/\/(m\.)?/, '').replace(/\?.*$/, '').replace(/\/$/, '');
    if (!seen.has(key)) seen.set(key, x);
  }
  return [...seen.values()].sort((a, b) => String(b.dt).localeCompare(String(a.dt))).slice(0, 12);
}
async function blogRefresh() {
  const r = await fetch(BLOG_RSS, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error('rss ' + r.status);
  const xml = await r.text();
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => m[1]);
  const fresh = [];
  for (const it of items) {
    const u = xmlText(tag(it, 'link'));
    if (!/^https:\/\/(m\.)?blog\.naver\.com\/choitax2018\//.test(u)) continue;
    const d = new Date(xmlText(tag(it, 'pubDate')));
    const desc = xmlText(tag(it, 'description'));
    fresh.push({ t: xmlText(tag(it, 'title')).slice(0, 120), d: desc.length > 90 ? desc.slice(0, 90) + '…' : desc,
      dt: isNaN(d) ? '' : new Date(d.getTime() + 9 * 3600e3).toISOString().slice(0, 10), c: xmlText(tag(it, 'category')).slice(0, 20), u: u.replace(/\?.*$/, '') });
  }
  blogSaved = blogMerge([...fresh, ...blogLoad()]);
  try { fs.writeFileSync(BLOG_FILE, JSON.stringify(blogSaved)); } catch {}
}
async function blogPosts() {
  if (Date.now() - blogAt > 3600e3 && !blogBusy) {
    blogBusy = blogRefresh().catch(() => {}).finally(() => { blogAt = Date.now(); blogBusy = null; });
    if (!blogAt) await blogBusy;   // 서버를 켠 뒤 처음 한 번만 기다림
  }
  return blogMerge(blogLoad());
}

// 로그인 시도 제한: 같은 IP에서 15분에 10번까지
const tries = new Map();
function tooMany(ip) {
  const now = Date.now();
  const t = (tries.get(ip) || []).filter((x) => now - x < 15 * 60e3);
  tries.set(ip, t);
  return t.length >= 10;
}
// 상담 신청: 같은 IP에서 10분에 5건까지
const posts = new Map();
function tooManyPosts(ip) {
  const now = Date.now();
  const t = (posts.get(ip) || []).filter((x) => now - x < 10 * 60e3);
  t.push(now);
  posts.set(ip, t);
  return t.length > 5;
}
const clientIp = (req) => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();

function readBody(req) {
  return new Promise((resolve) => {
    let b = '';
    req.on('data', (d) => { b += d; if (b.length > 10000) req.destroy(); });
    req.on('end', () => {
      if (String(req.headers['content-type'] || '').includes('application/x-www-form-urlencoded')) {
        return resolve(Object.fromEntries(new URLSearchParams(b)));
      }
      try { resolve(JSON.parse(b || '{}')); } catch { resolve({}); }
    });
  });
}

async function api(req, res, p) {
  if (p === '/api/me') {
    return json(res, 200, { ok: validToken(cookies(req).admin_session), configured: !!PASSWORD });
  }
  if (p === '/api/login' && req.method === 'POST') {
    if (!PASSWORD) return json(res, 503, { ok: false, error: 'not_configured' });
    const ip = clientIp(req);
    if (tooMany(ip)) return json(res, 429, { ok: false, error: 'too_many' });
    const { password } = await readBody(req);
    if (!samePassword(password || '')) {
      tries.get(ip).push(Date.now());
      return json(res, 401, { ok: false, error: 'wrong' });
    }
    tries.delete(ip);
    setSession(req, res, newToken(), SESSION_HOURS * 3600);
    return json(res, 200, { ok: true });
  }
  // 세무 칼럼 (누구나): 네이버 블로그 최신 글
  if (p === '/api/blog' && req.method === 'GET') {
    return json(res, 200, { ok: true, posts: await blogPosts() });
  }
  // 홈페이지 설정 (누구나): 문자 인증 사용 여부
  if (p === '/api/config' && req.method === 'GET') {
    return json(res, 200, { ok: true, sms: SMS_ON });
  }
  // 인증번호 보내기
  if (p === '/api/sms/send' && req.method === 'POST') {
    if (!SMS_ON) return json(res, 400, { ok: false, error: 'off' });
    const tel = normTel((await readBody(req)).tel);
    if (!isMobile(tel)) return json(res, 400, { ok: false, error: 'tel' });
    const ip = clientIp(req);
    const ipList = recent(smsIps.get(ip), 3600e3);
    if (ipList.length >= 5) return json(res, 429, { ok: false, error: 'too_many' });
    const c = codes.get(tel) || { sentAt: [] };
    c.sentAt = recent(c.sentAt, 3600e3);
    const last = c.sentAt[c.sentAt.length - 1];
    if (last && Date.now() - last < 60e3) return json(res, 429, { ok: false, error: 'wait', wait: Math.ceil((60e3 - (Date.now() - last)) / 1000) });
    if (c.sentAt.length >= 5) return json(res, 429, { ok: false, error: 'too_many' });
    const day = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
    if (day !== smsDay) { smsDay = day; smsCount = 0; }
    if (smsCount >= SMS_DAILY_MAX) return json(res, 503, { ok: false, error: 'daily' });
    const code = String(crypto.randomInt(0, 1e6)).padStart(6, '0');
    try {
      await sendSms(tel, `[세무사최주은사무소] 인증번호 [${code}]를 입력해 주세요. (3분 이내)`);
    } catch (e) {
      console.error('인증문자 발송 실패', e.message);
      return json(res, 502, { ok: false, error: 'send' });
    }
    smsCount++;
    ipList.push(Date.now()); smsIps.set(ip, ipList);
    c.sentAt.push(Date.now());
    Object.assign(c, { hash: hashCode(tel, code), exp: Date.now() + CODE_TTL, tries: 0 });
    codes.set(tel, c);
    return json(res, 200, { ok: true, ttl: CODE_TTL / 1000 });
  }
  // 인증번호 확인
  if (p === '/api/sms/verify' && req.method === 'POST') {
    if (!SMS_ON) return json(res, 400, { ok: false, error: 'off' });
    const d = await readBody(req);
    const tel = normTel(d.tel), code = String(d.code || '').replace(/\D/g, '');
    const c = codes.get(tel);
    if (!c || !c.hash) return json(res, 400, { ok: false, error: 'none' });
    if (c.exp < Date.now()) { c.hash = null; return json(res, 400, { ok: false, error: 'expired' }); }
    if (c.tries >= 5) { c.hash = null; return json(res, 400, { ok: false, error: 'tries' }); }
    c.tries++;
    const a = Buffer.from(hashCode(tel, code)), b = Buffer.from(c.hash);
    if (code.length !== 6 || !crypto.timingSafeEqual(a, b)) return json(res, 400, { ok: false, error: 'wrong', left: 5 - c.tries });
    c.hash = null;
    const vt = crypto.randomBytes(24).toString('hex');
    verified.set(vt, { tel, exp: Date.now() + VERIFIED_TTL });
    return json(res, 200, { ok: true, token: vt });
  }

  // 홈페이지 상담 신청 (누구나)
  if (p === '/api/inquiry' && req.method === 'POST') {
    const d = await readBody(req);
    if (d.website) return json(res, 200, { ok: true });            // 스팸 방지용 숨은 칸
    const name = clip(d.name, 80), tel = clip(d.tel, 40);
    if (!name || !tel) return json(res, 400, { ok: false, error: 'required' });
    let telOut = tel, phoneVerified = false;
    if (SMS_ON) {
      const v = verified.get(String(d.vtoken || ''));
      if (!v || v.exp < Date.now() || v.tel !== normTel(tel)) return json(res, 400, { ok: false, error: 'verify' });
      verified.delete(String(d.vtoken));
      telOut = fmtTel(v.tel); phoneVerified = true;
    }
    if (tooManyPosts(clientIp(req))) return json(res, 429, { ok: false, error: 'too_many' });
    const item = {
      id: crypto.randomUUID(), at: new Date().toISOString(),
      name, tel: telOut, type: clip(d.type, 40), msg: clip(d.msg, 3000), status: '접수', memo: '', verified: phoneVerified,
    };
    inquiries.push(item);
    await saveInquiries();
    notify(inquiryText(item, publicHost(req))).catch(() => {});   // 기다리지 않음: 알림이 늦어도 접수는 바로 완료
    return json(res, 200, { ok: true });
  }

  // 아래는 관리자만
  if (p.startsWith('/api/inquiries')) {
    if (!validToken(cookies(req).admin_session)) return json(res, 401, { ok: false, error: 'login' });
    if (p === '/api/inquiries' && req.method === 'GET') {
      return json(res, 200, { ok: true, persistent: !!VOLUME, sms: SMS_ON, smsToday: smsDay === new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' }) ? smsCount : 0, smsMax: SMS_DAILY_MAX, list: inquiries.slice().reverse() });
    }
    if (p === '/api/inquiries.csv' && req.method === 'GET') {
      const q = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
      const fmt = (iso) => new Date(iso).toLocaleString('sv-SE', { timeZone: 'Asia/Seoul' }).slice(0, 16);
      const rows = [['접수일시', '성함/상호', '연락처', '상담분야', '문의내용', '처리상태', '메모']]
        .concat(inquiries.slice().reverse().map((x) => [fmt(x.at), x.name, x.tel, x.type, x.msg, x.status, x.memo]));
      const csv = '﻿' + rows.map((r) => r.map(q).join(',')).join('\r\n');
      const day = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
      res.writeHead(200, {
        'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store',
        'Content-Disposition': `attachment; filename="inquiries-${day}.csv"; filename*=UTF-8''${encodeURIComponent('상담접수-' + day + '.csv')}`,
      });
      return res.end(csv);
    }
    const m = p.match(/^\/api\/inquiries\/([0-9a-f-]{36})$/);
    const item = m && inquiries.find((x) => x.id === m[1]);
    if (!item) return json(res, 404, { ok: false });
    if (req.method === 'PATCH') {
      const d = await readBody(req);
      if (d.status != null && STATUS.includes(d.status)) item.status = d.status;
      if (d.memo != null) item.memo = clip(d.memo, 1000);
      await saveInquiries();
      return json(res, 200, { ok: true });
    }
    if (req.method === 'DELETE') {
      inquiries = inquiries.filter((x) => x !== item);
      await saveInquiries();
      return json(res, 200, { ok: true });
    }
    return json(res, 405, { ok: false });
  }
  // 문자(솔라피) 상태·테스트 발송 (관리자만)
  if (p.startsWith('/api/sms/admin/')) {
    if (!validToken(cookies(req).admin_session)) return json(res, 401, { ok: false, error: 'login' });
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
    const missing = [!SMS_KEY && 'SOLAPI_API_KEY', !SMS_SECRET && 'SOLAPI_API_SECRET', !SMS_FROM && 'SOLAPI_SENDER'].filter(Boolean);
    if (p === '/api/sms/admin/status' && req.method === 'GET') {
      const out = { ok: true, on: SMS_ON, missing, sender: SMS_FROM ? fmtTel(SMS_FROM) : '', today: smsDay === today ? smsCount : 0, max: SMS_DAILY_MAX };
      if (SMS_KEY && SMS_SECRET) {
        try { const b = await solapi('GET', '/cash/v1/balance'); out.balance = b.balance; out.point = b.point; }
        catch (e) { out.balanceError = e.message; }
      }
      return json(res, 200, out);
    }
    if (p === '/api/sms/admin/test' && req.method === 'POST') {
      if (!SMS_ON) return json(res, 200, { ok: false, error: '설정이 비어 있습니다: ' + missing.join(', ') });
      const to = normTel((await readBody(req)).to);
      if (!isMobile(to)) return json(res, 200, { ok: false, error: '받을 휴대폰 번호(010으로 시작)를 확인해 주세요.' });
      if (Date.now() - (api.lastTest || 0) < 10e3) return json(res, 200, { ok: false, error: '10초 후에 다시 보내주세요.' });
      if (smsDay !== today) { smsDay = today; smsCount = 0; }
      if (smsCount >= SMS_DAILY_MAX) return json(res, 200, { ok: false, error: `오늘 발송 한도(${SMS_DAILY_MAX}건)를 넘었습니다.` });
      api.lastTest = Date.now();
      try {
        const d = await sendSms(to, '[세무사최주은사무소] 홈페이지 문자 발송 테스트입니다. 이 문자가 오면 문자 인증이 정상입니다.');
        smsCount++;
        return json(res, 200, { ok: true, to: fmtTel(to), statusCode: d.statusCode, statusMessage: d.statusMessage });
      } catch (e) {
        console.error('테스트 문자 발송 실패', e.code, e.message);
        return json(res, 200, { ok: false, error: e.message, code: e.code });
      }
    }
    return json(res, 404, { ok: false });
  }

  // 텔레그램 설정 확인·테스트 (관리자만)
  if (p.startsWith('/api/telegram/')) {
    if (!validToken(cookies(req).admin_session)) return json(res, 401, { ok: false, error: 'login' });
    if (p === '/api/telegram/status' && req.method === 'GET') {
      let bot = null;
      if (TG_TOKEN) { try { bot = (await tg('getMe')).username; } catch (e) { return json(res, 200, { ok: true, token: true, tokenValid: false, chats: TG_CHATS.length, error: e.message }); } }
      return json(res, 200, { ok: true, token: !!TG_TOKEN, tokenValid: !!bot, bot, chats: TG_CHATS.length });
    }
    if (p === '/api/telegram/find-chat' && req.method === 'POST') {
      if (!TG_TOKEN) return json(res, 200, { ok: false, error: 'no_token' });
      try {
        const ups = await tg('getUpdates', { limit: 50 });
        const seen = new Map();
        for (const u of ups) {
          const c = (u.message || u.edited_message || u.channel_post || {}).chat;
          if (c) seen.set(String(c.id), { id: String(c.id), name: [c.first_name, c.last_name].filter(Boolean).join(' ') || c.title || c.username || '' });
        }
        return json(res, 200, { ok: true, chats: [...seen.values()] });
      } catch (e) { return json(res, 200, { ok: false, error: e.message }); }
    }
    if (p === '/api/telegram/test' && req.method === 'POST') {
      const r = await notify('✅ 세무사최주은사무소 홈페이지 텔레그램 알림 테스트입니다.\n상담이 접수되면 이렇게 알려드립니다.');
      return json(res, 200, { ok: r.sent > 0, sent: r.sent, errors: r.errors });
    }
    return json(res, 404, { ok: false });
  }
  if (p === '/api/logout' && req.method === 'POST') {
    setSession(req, res, '', 0);
    return json(res, 200, { ok: true });
  }
  return json(res, 404, { ok: false });
}

function serveFile(req, res, p) {
  if (/^\/v2(\/[a-z-]+)*$/.test(p)) { res.writeHead(301, { Location: p + '/' }); return res.end(); }
  if (/^\/v2\/services\/[a-z-]+\/$/.test(p)) p = '/v2/service.html';
  if (/^\/v2\/(fees|faq|column|about|calculator)\/$/.test(p)) p = '/v2/page.html';
  if (p === '/' || p === '') p = '/index.html';
  else if (p.endsWith('/')) p += 'index.html';
  if (p === '/admin') p = '/admin.html';
  let decoded;
  try { decoded = decodeURIComponent(p); } catch { return notFound(res); }
  if (decoded.includes('\0')) return notFound(res);
  const rel = path.normalize(decoded).replace(/^([/\\])+/, '');
  const file = path.join(ROOT, rel);
  const base = rel.split(/[/\\]/)[0];
  const ext = path.extname(file).toLowerCase();
  if (!file.startsWith(ROOT + path.sep) || base.startsWith('.') || HIDDEN.has(rel) || HIDDEN_DIRS.has(base) || !TYPES[ext]) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Not found');
  }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Not found'); }
    const headers = { 'Content-Type': TYPES[ext], 'X-Content-Type-Options': 'nosniff' };
    headers['Cache-Control'] = ['.html', '.json', '.gs', '.css', '.js'].includes(ext) ? 'no-cache' : 'public, max-age=86400';
    if (rel === 'admin.html') { headers['X-Robots-Tag'] = 'noindex'; headers['X-Frame-Options'] = 'DENY'; }
    res.writeHead(200, headers);
    res.end(data);
  });
}

function notFound(res) {
  if (res.headersSent) return res.end();
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not found');
}

http.createServer((req, res) => {
  try {
    const p = String(req.url || '/').split(/[?#]/)[0];
    if (p.startsWith('/api/')) return api(req, res, p).catch(() => json(res, 500, { ok: false }));
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
    serveFile(req, res, p);
  } catch (e) {
    notFound(res);
  }
}).listen(PORT, () => {
  console.log(`홈페이지 서버 실행: 포트 ${PORT}`);
  if (!PASSWORD) console.warn('경고: ADMIN_PASSWORD 환경변수가 없어 관리자 로그인이 잠겨 있습니다.');
  console.log(SMS_ON ? `문자 인증: 켜짐 (발신번호 ${SMS_FROM})` : '문자 인증: 꺼짐 (SOLAPI_API_KEY, SOLAPI_API_SECRET, SOLAPI_SENDER 필요)');
  console.log(TG_TOKEN && TG_CHATS.length ? `텔레그램 알림: 켜짐 (${TG_CHATS.length}명)` : '텔레그램 알림: 꺼짐 (TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID 필요)');
  console.log(VOLUME ? `상담 접수 저장 위치: ${INQ_FILE}` : '경고: Railway 볼륨이 없어 재배포하면 상담 접수 내역이 사라집니다.');
});
