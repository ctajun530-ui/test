/* 세무사최주은사무소 v2 — 첫 화면과 하위 페이지가 함께 쓰는 블록
   (이렇게 일합니다 · 인사말 · 보수 · 칼럼 · FAQ · 진행 순서 · 오시는 길) */
(() => {
const T = window.TAX, V = window.V2, { E, ic, ARR } = V;
const ICO = {
  pin: '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
  clock: '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  car: '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="7" width="18" height="10" rx="2"/><circle cx="7.5" cy="17" r="1.5"/><circle cx="16.5" cy="17" r="1.5"/></svg>',
};
const pill = (href, t, ext) => `<a class="pill" href="${href}"${ext ? ' target="_blank" rel="noopener"' : ''}>${t} <span class="ar">${ARR}</span></a>`;
const ttl = (t, more) => `<div class="ttl"><h2>${t}</h2>${more || ''}</div>`;
const sec = (cls, id, inner) => `<section class="sec${cls ? ' ' + cls : ''}"${id ? ` id="${id}"` : ''}><div class="w">${inner}</div></section>`;
const MAP = 'https://map.naver.com/p/search/%EB%8C%80%EA%B5%AC%EA%B4%91%EC%97%AD%EC%8B%9C%20%EB%8B%AC%EC%84%9C%EA%B5%AC%20%EB%8B%AC%EA%B5%AC%EB%B2%8C%EB%8C%80%EB%A1%9C344%EA%B8%B8%2068%20%EB%8D%94%EC%98%81%EC%8A%A4%ED%80%98%EC%96%B4';

const B = {
  way: (cls = 'tone') => sec(cls, '', ttl('이렇게 일합니다') + `<div class="way-g">${T.WAY.map(([k, t, d]) => `<div class="wc"><div class="ic">${ic(k, 22)}</div><h3>${E(t)}</h3><p>${E(d)}</p></div>`).join('')}</div>`),
  about: (cls = '', id = 'about') => sec(cls, id, `<div class="about">
    <img src="/images/profile-3.jpg" alt="최주은 대표 세무사">
    <div><h2 data-g="title">사업과 재산을 함께 살피는
세무 파트너가 되겠습니다</h2>
      <div class="body" data-g="body"><p>안녕하세요. 세무사최주은사무소 대표 세무사 최주은입니다.</p></div>
      <p class="sig">대표 세무사<b>최주은</b></p>
      <h3>약력</h3><ul data-g="cv"></ul></div></div>`),
  fees: (cls = 'tone', id = 'fees', more = true) => sec(cls, id, (more !== null ? ttl('보수 안내', more ? pill('/v2/fees/', '전체 보수표') : '') : '') +
    `<div class="fee-g${more ? '' : ' four'}">${T.FEES.slice(0, more ? 3 : 4).map(([g, rows]) => `<div class="fc"><h3>${E(g)}</h3>${rows.map(([n, sub, p]) => `<div class="fr"><b>${E(n)}${sub ? `<small>${E(sub)}</small>` : ''}</b><span${p ? '' : ' class="q"'}>${E(p || '상담 후 안내')}</span></div>`).join('')}</div>`).join('')}</div>
    <p class="fnote">부가가치세 신고대행 보수는 2026년 1기 확정신고 기준입니다.</p>`),
  cols: (cls = '', id = 'column', n = 3, chips = false) => {
    const list = T.COLS.slice(0, n), tags = [...new Set(T.COLS.map(c => c.tg))];
    return sec(cls, id, (chips ? '' : ttl('세무 칼럼', pill('/v2/column/', '칼럼 전체 보기'))) +
      (chips ? `<div class="chips">${['전체', ...tags].map((t, i) => `<button type="button" aria-pressed="${!i}" data-tg="${i ? E(t) : ''}">${E(t)}</button>`).join('')}</div>` : '') +
      `<div class="col-g">${list.map(c => `<a class="cc" data-tg="${E(c.tg)}" href="${E(c.u)}" target="_blank" rel="noopener"><span class="tg">${E(c.tg)}</span><h3>${E(c.t)}</h3><p>${E(c.d)}</p><time>${E(c.dt)}</time></a>`).join('')}</div>`);
  },
  steps: (cls = 'tone') => sec(cls, '', ttl('신고대행은 이렇게 진행됩니다') + `<div class="st-g">${[['의뢰 · 상담', '전화 · 카카오톡 · 상담 신청으로 상황을 알려 주세요.'], ['보수 안내', '필요한 신고 범위와 보수를 먼저 말씀드립니다.'], ['서류 전달', '안내드린 서류를 방문 · 팩스 · 메일 · 카카오톡으로 보내 주세요.'], ['신고 · 납부서 전달', '신고를 마치고 납부서와 결과를 전달해 드립니다.']].map(([t, d], i) => `<div class="stp"><span class="n">${i + 1}</span><div><h3>${t}</h3><p>${d}</p></div></div>`).join('')}</div>`),
  faq: (cls = '', id = 'faq', more = true) => sec(cls, id, (more ? ttl('자주 묻는 질문', pill('/v2/faq/', '전체 보기')) : '') + `<div class="faq" data-faq></div>`),
  loc: (cls = '', quick = true) => sec(cls, '', `<div class="loc"><div><h2>오시는 길</h2><dl>
      <div><span class="ico">${ICO.pin}</span><dt>주소</dt><dd><span data-c="address"></span>
광장코아 투썸플레이스 건물 2층 · 감삼역 3번 출구 도보 5분</dd></div>
      <div><span class="ico">${ICO.clock}</span><dt>상담 시간</dt><dd data-c="hours"></dd></div>
      <div><span class="ico">${V.TEL}</span><dt>전화</dt><dd><a data-tel href="tel:0537162005"><span data-c="phone"></span></a></dd></div>
      <div><span class="ico">${ICO.car}</span><dt>주차</dt><dd>건물 지하주차장 무료 · 장애인 주차구역 있음</dd></div>
    </dl></div>
    <a class="mapcard" href="${MAP}" target="_blank" rel="noopener"><span class="pin" aria-hidden="true"></span><b>네이버 지도에서 보기 ›</b><span>더영스퀘어 2층 202호</span></a></div>
    ${quick ? `<div class="quick"><a href="/v2/services/"><b>업무 안내 ›</b><p>세금별 신고 대상 · 기한 · 준비 서류</p></a><a href="/v2/fees/"><b>보수 안내 ›</b><p>업무별 보수와 견적 받는 방법</p></a><a href="/v2/faq/"><b>자주 묻는 질문 ›</b><p>상담 방법 · 서류 · 주차</p></a></div>` : ''}`),
};

/* 렌더 뒤에 한 번 불러 주세요: 칼럼 필터 · FAQ · 인사말(content.json) 채우기 */
B.wire = (root = document) => {
  root.querySelectorAll('.chips').forEach(ch => ch.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    ch.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
    ch.parentNode.querySelectorAll('.cc').forEach(c => c.hidden = !!b.dataset.tg && c.dataset.tg !== b.dataset.tg);
  }));
  const drawQA = () => root.querySelectorAll('[data-faq]').forEach(el => { el.innerHTML = T.HOME_FAQ(V.C).map(([q, a]) => `<details class="qa"><summary>${E(q)}</summary><div class="a">${E(a)}</div></details>`).join(''); });
  drawQA();
  V.paint();
  V.onContent(c => {
    const g = c.greeting || {}, p = c.profile || {};
    root.querySelectorAll('[data-g=title]').forEach(el => { if (g.title) el.textContent = g.title; });
    root.querySelectorAll('[data-g=body]').forEach(el => { if (g.body) el.innerHTML = String(g.body).split(/\n\s*\n/).map(x => `<p>${E(x.trim())}</p>`).join(''); });
    root.querySelectorAll('[data-g=cv]').forEach(el => { el.innerHTML = [...(p.education || []), ...(p.career || []), ...(p.license || [])].filter(x => !/^\s*#/.test(x)).map(x => `<li>${E(String(x).split('|')[0].trim())}</li>`).join(''); });
    drawQA();
  });
};
B.pill = pill; B.ttl = ttl; B.sec = sec;
window.V2B = B;
})();
