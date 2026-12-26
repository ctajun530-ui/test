/* 세무사최주은사무소 v2 — 모든 페이지 공통: 머리글·바닥글·연락처·상담 신청(문자 인증) */
(() => {
const T = window.TAX;
const E = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ic = (k, s) => (window.iconSvg && iconSvg(k, s || 22)) || '';
const $ = id => document.getElementById(id);
const C = { phone: '053-716-2005', fax: '053-722-2440', email: 'choitax2018@naver.com', address: '대구광역시 달서구 달구벌대로344길 68, 더영스퀘어 2층 202호 (두류동)', hours: '평일 09:00 – 18:00 (점심 12:00 – 13:00)\n토·일·공휴일 휴무', kakao: 'https://pf.kakao.com/_hbZHT' };
const svc = id => `/v2/services/${id}/`;
const ARR = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
const TEL = '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg>';
const KAKAO = '<svg class="i" viewBox="0 0 24 24" fill="currentColor"><path d="M12 3C6.5 3 2 6.6 2 11c0 2.8 1.9 5.3 4.7 6.7l-1 3.7c-.1.3.3.6.6.4l4.4-2.9c.4 0 .9.1 1.3.1 5.5 0 10-3.6 10-8S17.5 3 12 3z"/></svg>';
const here = location.pathname;

/* ---------- 머리글 ---------- */
const navMain = [['/v2/services/', '업무 안내'], ['/v2/fees/', '보수 안내'], ['/v2/calculator/', '세금 계산기'], ['/v2/column/', '세무 칼럼'], ['/v2/about/', '사무소 소개']];
const megaHtml = T.GROUPS.map(g => `<div><h4>${E(g.name)}</h4>${g.items.map(id => `<a href="${svc(id)}">${E(T.S[id].name)}</a>`).join('')}</div>`).join('');
const hd = document.createElement('header');
hd.className = 'hd';
hd.innerHTML = `<div class="w">
  <a href="/v2/" class="logo"><img src="/images/logo.png" alt="" width="30" height="26">세무사최주은사무소</a>
  <ul class="gnb">${navMain.map(([h, t], i) => `<li><a href="${h}"${here.startsWith(h) ? ' class="on"' : ''}>${t}</a>${i === 0 ? `<div class="mega">${megaHtml}</div>` : ''}</li>`).join('')}</ul>
  <div class="hd-r"><a class="hd-tel" data-tel href="tel:0537162005">${TEL}<span data-c="phone"></span></a><a class="btn b-o" href="#consult">상담 신청</a></div>
  <button class="mbtn" type="button" aria-label="메뉴 열기" aria-expanded="false"><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>
</div>
<nav class="mnav">${T.GROUPS.map(g => `<h4>${E(g.name)}</h4>${g.items.map(id => `<a href="${svc(id)}">${E(T.S[id].name)}</a>`).join('')}`).join('')}<h4>안내</h4>${navMain.slice(1).map(([h, t]) => `<a href="${h}">${t}</a>`).join('')}<a href="/v2/faq/">자주 묻는 질문</a><a href="/v2/calendar/">세무 일정</a><a href="#consult">상담 신청</a></nav>`;
document.body.prepend(hd);
const mb = hd.querySelector('.mbtn'), mn = hd.querySelector('.mnav');
mb.addEventListener('click', () => { const o = mn.classList.toggle('open'); mb.setAttribute('aria-expanded', o); });
mn.addEventListener('click', e => { if (e.target.closest('a')) { mn.classList.remove('open'); mb.setAttribute('aria-expanded', 'false'); } });

/* ---------- 상담 신청 영역 ---------- */
const cons = $('consult');
if (cons) {
  const preset = cons.dataset.type || '';
  cons.innerHTML = `<div class="w"><div class="cons">
    <div class="cinfo">
      <h2>${E(cons.dataset.title || '상담 신청')}</h2><p>${E(cons.dataset.desc || '상황을 남겨 주시면 세무사가 직접 연락드립니다.')}</p>
      <dl>
        <div><dt>전화</dt><dd><a data-tel href="tel:0537162005"><span data-c="phone"></span></a></dd></div>
        <div><dt>카카오톡</dt><dd><a data-c="kakao" href="${C.kakao}" target="_blank" rel="noopener">채널로 상담하기 ›</a></dd></div>
        <div><dt>주소</dt><dd data-c="address"></dd></div>
        <div><dt>상담 시간</dt><dd data-c="hours"></dd></div>
      </dl>
      <a class="btn b-k" data-c="kakao" href="${C.kakao}" target="_blank" rel="noopener">${KAKAO}카카오톡 상담</a>
    </div>
    <form class="fm" id="cf">
      <input name="website" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px">
      <div class="row">
        <div class="f"><label for="cName">이름</label><input id="cName" name="name" required placeholder="홍길동" autocomplete="name"></div>
        <div class="f"><label for="cTel">휴대폰 번호</label><div class="tel-row"><input id="cTel" name="tel" type="tel" inputmode="numeric" autocomplete="tel" required placeholder="010-0000-0000"><button type="button" class="sms-btn" id="smsSend" hidden>인증번호</button></div></div>
      </div>
      <div class="f" id="smsBox" hidden><label for="smsCode">인증번호 <span id="smsTimer" class="sms-timer"></span></label><div class="tel-row"><input id="smsCode" inputmode="numeric" autocomplete="one-time-code" placeholder="문자로 받은 6자리"><button type="button" class="sms-btn" id="smsOk">확인</button></div></div>
      <p id="smsMsg" class="sms-msg" hidden role="status"></p>
      <div class="f"><label for="cType">상담 분야</label><select id="cType" name="type">${T.TYPES.map(t => `<option${t === preset ? ' selected' : ''}>${E(t)}</option>`).join('')}</select></div>
      <div class="f"><label for="cMsg">상담 내용</label><textarea id="cMsg" name="msg" placeholder="상황을 간단히 적어 주세요."></textarea></div>
      <div class="attach" id="cAttach"></div>
      <div class="f"><label class="agree"><input type="checkbox" required> 상담 안내를 위해 이름·연락처·상담 내용을 수집·이용하는 데 동의합니다.</label></div>
      <button type="submit" class="btn b-o submit">상담 신청하기</button>
      <p class="done" id="cDone" hidden role="status"></p>
    </form>
  </div></div>`;
}

/* ---------- 바닥글 · 하단 고정 버튼 ---------- */
const ft = document.createElement('footer');
ft.className = 'ft';
ft.innerHTML = `<div class="w"><div class="top">
  <div><span class="logo"><img src="/images/logo.png" alt="" width="30" height="26">세무사최주은사무소</span><p>감삼역 3번 출구 도보 5분.<br>재산 세금부터 사업자 세무까지 세무사가 직접 상담합니다.</p></div>
  <div class="cols">${T.GROUPS.map(g => `<div><h4>${E(g.name)}</h4>${g.items.map(id => `<a href="${svc(id)}">${E(T.S[id].name)}</a>`).join('')}</div>`).join('')}
  <div><h4>안내</h4><a href="/v2/fees/">보수 안내</a><a href="/v2/calculator/">세금 계산기</a><a href="/v2/column/">세무 칼럼</a><a href="/v2/faq/">자주 묻는 질문</a><a href="/v2/calendar/">세무 일정</a><a href="/v2/about/">사무소 소개</a></div></div>
</div><div class="bt" id="ftInfo"></div>
<p style="margin-top:6px">사이트의 세금 정보와 계산 결과는 일반적인 안내이며, 실제 세액과 처리는 사실관계에 따라 달라질 수 있습니다. <a href="/admin" style="opacity:.5;margin-left:6px">관리자</a></p></div>`;
document.body.append(ft);
const bar = document.createElement('div');
bar.className = 'bar';
bar.setAttribute('role', 'navigation');
bar.setAttribute('aria-label', '빠른 상담');
bar.innerHTML = `<a class="t" data-tel href="tel:0537162005">${TEL}전화</a><a class="k" data-c="kakao" href="${C.kakao}" target="_blank" rel="noopener">${KAKAO}카카오톡</a><a class="c" href="#consult">상담 신청</a>`;
document.body.append(bar);

/* ---------- 관리자 내용(content.json) 반영 ---------- */
const subs = [];
function paint() {
  document.querySelectorAll('[data-c]').forEach(el => {
    const k = el.dataset.c;
    if (k === 'kakao') { if (/^https?:\/\//.test(C.kakao)) el.href = C.kakao; }
    else el.textContent = C[k] ?? '';
  });
  const tel = 'tel:' + String(C.phone).replace(/[^0-9+]/g, '');
  document.querySelectorAll('[data-tel]').forEach(a => a.href = tel);
  const fi = $('ftInfo');
  if (fi) fi.innerHTML = `세무사최주은사무소 · 대표 세무사 최주은<br>${E(C.address)}<br>전화 ${E(C.phone)} · 팩스 ${E(C.fax)} · 이메일 ${E(C.email)}`;
}
paint();
let CONTENT = null;
fetch('/v2/content.json', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(c => {
  if (!c) return;
  CONTENT = c;
  Object.entries(c.contact || {}).forEach(([k, v]) => { if (v) C[k] = v; });
  paint();
  subs.forEach(f => f(c));
}).catch(() => {});

/* ---------- 상담 신청 + 문자 인증 ---------- */
const f = $('cf');
let SMS = false, vtoken = '', vtel = '', timer = null;
const digits = t => String(t).replace(/\D/g, '');
const smsMsg = (t, ok) => { const m = $('smsMsg'); if (!m) return; m.textContent = t; m.style.color = ok ? '#059669' : '#dc2626'; m.hidden = !t; };
function resetVerify() { vtoken = ''; vtel = ''; $('cTel').classList.remove('tel-ok'); $('smsSend').textContent = '인증번호'; }
if (f) {
  const done = $('cDone'), btn = f.querySelector('.submit');
  const msg = (t, ok) => { done.textContent = t; done.style.color = ok ? 'var(--tx)' : '#dc2626'; done.hidden = false; };
  fetch('/api/config', { cache: 'no-store' }).then(r => r.json()).then(d => { SMS = !!d.sms; $('smsSend').hidden = !SMS; }).catch(() => {});
  $('cTel').addEventListener('input', () => { if (vtoken && digits($('cTel').value) !== vtel) { resetVerify(); smsMsg('번호가 바뀌어 다시 인증이 필요합니다.', false); } });
  const countdown = sec => {
    clearInterval(timer);
    const end = Date.now() + sec * 1000;
    const tick = () => {
      const l = Math.max(0, Math.round((end - Date.now()) / 1000));
      $('smsTimer').textContent = `${Math.floor(l / 60)}:${String(l % 60).padStart(2, '0')}`;
      if (!l) { clearInterval(timer); if (!vtoken) smsMsg('인증 시간이 지났습니다. 인증번호를 다시 받아주세요.', false); }
    };
    tick(); timer = setInterval(tick, 1000);
  };
  const ERR = { tel: '휴대폰 번호(010으로 시작)를 정확히 입력해 주세요.', too_many: '인증 요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.', daily: '오늘 문자 인증이 많아 잠시 중단되었습니다. 전화로 문의해 주세요.', send: '문자를 보내지 못했습니다. 번호를 확인하시거나 전화로 문의해 주세요.', expired: '인증 시간이 지났습니다. 인증번호를 다시 받아주세요.', tries: '입력 횟수를 넘었습니다. 인증번호를 다시 받아주세요.', none: '먼저 인증번호를 받아주세요.' };
  $('smsSend').addEventListener('click', async () => {
    const b = $('smsSend'), tel = digits($('cTel').value);
    if (!/^01[016789]\d{7,8}$/.test(tel)) return smsMsg(ERR.tel, false);
    b.disabled = true;
    try {
      const d = await (await fetch('/api/sms/send', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tel }) })).json();
      if (d.ok) { resetVerify(); $('smsBox').hidden = false; $('smsCode').value = ''; $('smsCode').focus(); countdown(d.ttl || 180); smsMsg('인증번호를 보냈습니다. 문자를 확인해 주세요.', true); b.textContent = '다시 받기'; }
      else smsMsg(d.error === 'wait' ? `${d.wait}초 후에 다시 받을 수 있습니다.` : (ERR[d.error] || ERR.send), false);
    } catch (e) { smsMsg(ERR.send, false); }
    finally { b.disabled = false; }
  });
  $('smsOk').addEventListener('click', async () => {
    const tel = digits($('cTel').value), code = digits($('smsCode').value);
    if (code.length !== 6) return smsMsg('인증번호 6자리를 입력해 주세요.', false);
    try {
      const d = await (await fetch('/api/sms/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tel, code }) })).json();
      if (d.ok) { vtoken = d.token; vtel = tel; clearInterval(timer); $('smsBox').hidden = true; $('cTel').classList.add('tel-ok'); $('smsSend').textContent = '인증 완료'; smsMsg('✓ 휴대폰 인증이 완료되었습니다.', true); }
      else { if (d.error === 'wrong') $('smsCode').select(); smsMsg(d.error === 'wrong' ? `인증번호가 맞지 않습니다. (남은 횟수 ${d.left}회)` : (ERR[d.error] || '인증하지 못했습니다.'), false); }
    } catch (e) { smsMsg('인증하지 못했습니다. 다시 시도해 주세요.', false); }
  });
  $('smsCode').addEventListener('input', e => { const el = e.target, c = digits(el.value).slice(0, 6); if (el.value !== c) el.value = c; });
  $('smsCode').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('smsOk').click(); } });
  f.addEventListener('submit', async e => {
    e.preventDefault();
    if (!f.reportValidity()) return;
    if (SMS && !vtoken) { smsMsg('상담 신청 전에 휴대폰 인증을 해주세요.', false); $('smsSend').focus(); return; }
    btn.disabled = true; btn.textContent = '보내는 중…';
    try {
      const body = Object.fromEntries(new FormData(f));
      if (vtoken) body.vtoken = vtoken;
      const at = $('cAttach');
      if (at.dataset.text) body.msg = (body.msg ? body.msg + '\n\n' : '') + at.dataset.text;
      const r = await fetch('/api/inquiry', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const d = await r.json().catch(() => ({}));
      if (d.ok) { f.reset(); resetVerify(); smsMsg('', true); at.style.display = 'none'; at.dataset.text = ''; msg('상담 신청을 받았습니다. 영업일 기준 하루 안에 대표 세무사가 직접 연락드리겠습니다.', true); }
      else if (d.error === 'verify') { resetVerify(); smsMsg('인증이 만료되었습니다. 다시 인증해 주세요.', false); }
      else if (d.error === 'too_many') msg(`잠시 후 다시 시도하시거나 전화(${C.phone})로 문의해 주세요.`, false);
      else throw 0;
    } catch (err) { msg(`전송하지 못했습니다. 전화(${C.phone})로 문의해 주세요.`, false); }
    finally { btn.disabled = false; btn.textContent = '상담 신청하기'; }
  });
}
function goConsult(type, attachText) {
  if (!f) return;
  if (type) $('cType').value = type;
  const at = $('cAttach');
  if (attachText) { at.dataset.text = attachText; at.textContent = attachText + ' (상담 신청에 함께 보내집니다)'; at.style.display = 'block'; }
  $('consult').scrollIntoView();
  setTimeout(() => $('cName').focus({ preventScroll: true }), 450);
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-consult]');
  if (b) { e.preventDefault(); goConsult(b.dataset.consult); }
});

window.V2 = { E, ic, C, svc, ARR, TEL, KAKAO, goConsult, paint, onContent: fn => { if (CONTENT) fn(CONTENT); else subs.push(fn); } };
})();
