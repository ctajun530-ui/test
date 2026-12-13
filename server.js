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

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.gs': 'text/plain; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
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
function setSession(req, res, value, maxAge) {
  res.setHeader('Set-Cookie',
    `admin_session=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${isHttps(req) ? '; Secure' : ''}`);
}
function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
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
  // 홈페이지 상담 신청 (누구나)
  if (p === '/api/inquiry' && req.method === 'POST') {
    const d = await readBody(req);
    if (d.website) return json(res, 200, { ok: true });            // 스팸 방지용 숨은 칸
    const name = clip(d.name, 80), tel = clip(d.tel, 40);
    if (!name || !tel) return json(res, 400, { ok: false, error: 'required' });
    if (tooManyPosts(clientIp(req))) return json(res, 429, { ok: false, error: 'too_many' });
    inquiries.push({
      id: crypto.randomUUID(), at: new Date().toISOString(),
      name, tel, type: clip(d.type, 40), msg: clip(d.msg, 3000), status: '접수', memo: '',
    });
    await saveInquiries();
    return json(res, 200, { ok: true });
  }

  // 아래는 관리자만
  if (p.startsWith('/api/inquiries')) {
    if (!validToken(cookies(req).admin_session)) return json(res, 401, { ok: false, error: 'login' });
    if (p === '/api/inquiries' && req.method === 'GET') {
      return json(res, 200, { ok: true, persistent: !!VOLUME, list: inquiries.slice().reverse() });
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
  if (p === '/api/logout' && req.method === 'POST') {
    setSession(req, res, '', 0);
    return json(res, 200, { ok: true });
  }
  return json(res, 404, { ok: false });
}

function serveFile(req, res, p) {
  if (p === '/' || p === '') p = '/index.html';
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
    headers['Cache-Control'] = ['.html', '.json', '.gs'].includes(ext) ? 'no-cache' : 'public, max-age=86400';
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
  console.log(VOLUME ? `상담 접수 저장 위치: ${INQ_FILE}` : '경고: Railway 볼륨이 없어 재배포하면 상담 접수 내역이 사라집니다.');
});
