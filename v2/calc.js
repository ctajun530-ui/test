/* 세무사최주은사무소 v2 — 세금 계산기 (상속세 · 증여세 · 양도소득세)
   mountCalc(요소, { tabs: ['inherit','gift','transfer'] })  — 탭 1개면 탭 줄 없이 그 계산기만 보입니다. */
(() => {
const E = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => Number(String(v || '').replace(/[^0-9]/g, '')) || 0;
const man = n => { n = Math.round(n); const neg = n < 0; n = Math.abs(n); let s; if (n >= 1e8) { const e = Math.floor(n / 1e8), m = Math.round((n % 1e8) / 1e4); s = `${e}억${m ? ' ' + m.toLocaleString('ko-KR') + '만' : ''} 원`; } else s = n >= 1e4 ? `${Math.round(n / 1e4).toLocaleString('ko-KR')}만 원` : `${n.toLocaleString('ko-KR')}원`; return (neg ? '- ' : '') + s; };
const pct = r => `${Math.round(r * 1000) / 10}%`;
/* 상속세·증여세 세율 (상증법 제26조) */
const SG = [[1e8, .1, 0], [5e8, .2, 1e7], [1e9, .3, 6e7], [3e9, .4, 1.6e8], [Infinity, .5, 4.6e8]];
const sgTax = b => { for (const [l, r, d] of SG) if (b <= l) return [b * r - d, r]; };
/* 양도소득세 기본세율 (소득세법 제55조) */
const PR = [[1.4e7, .06, 0], [5e7, .15, 1.26e6], [8.8e7, .24, 5.76e6], [1.5e8, .35, 1.544e7], [3e8, .38, 1.994e7], [5e8, .4, 2.594e7], [1e9, .42, 3.594e7], [Infinity, .45, 6.594e7]];
const prTax = b => { for (const [l, r, d] of PR) if (b <= l) return [Math.max(0, b * r - d), r]; };
const endPlus = (d, m) => { const x = new Date(d + 'T00:00:00'); if (isNaN(x)) return ''; const t = new Date(x.getFullYear(), x.getMonth() + m + 1, 0); return `${t.getFullYear()}년 ${t.getMonth() + 1}월 ${t.getDate()}일까지`; };
const years = (a, b) => { const x = new Date(a + 'T00:00:00'), y = new Date(b + 'T00:00:00'); if (isNaN(x) || isNaN(y) || y < x) return null; let n = y.getFullYear() - x.getFullYear(); if (y.getMonth() < x.getMonth() || (y.getMonth() === x.getMonth() && y.getDate() < x.getDate())) n--; return n; };

const won = (id, label, hint) => `<div class="fld"><label for="${id}">${label}${hint ? ` <small>${hint}</small>` : ''}</label><div class="won"><input id="${id}" inputmode="numeric" placeholder="0" autocomplete="off"><span>만원</span></div></div>`;
const seg = (name, a, b, label) => `<div class="fld"><span class="lb">${label}</span><div class="seg"><label><input type="radio" name="${name}" value="1" checked><span>${a}</span></label><label><input type="radio" name="${name}" value="0"><span>${b}</span></label></div></div>`;
const stepper = (id, label, v) => `<div class="fld"><span class="lb">${label}</span><div class="step"><button type="button" data-step="${id}" data-d="-1" aria-label="${label} 줄이기">−</button><output id="${id}">${v}</output><button type="button" data-step="${id}" data-d="1" aria-label="${label} 늘리기">+</button></div></div>`;
const date = (id, label) => `<div class="fld"><label for="${id}">${label}</label><input type="date" id="${id}"></div>`;

const FORMS = {
  inherit: { name: '상속세', type: '상속세', html: p => `
    <fieldset><legend>가족</legend><div class="cgrid">
      ${seg(p + 'sp', '있음', '없음', '배우자')}${stepper(p + 'kids', '자녀 수', 2)}${stepper(p + 'par', '부모 <small>자녀가 없을 때 상속인</small>', 0)}
    </div></fieldset>
    <fieldset><legend>재산 · 빼는 금액</legend><div class="cgrid">
      ${won(p + 're', '부동산')}${won(p + 'fin', '금융재산')}${won(p + 'etc', '그 밖의 재산')}
      ${won(p + 'debt', '채무 · 공과금')}${won(p + 'fun', '장례비')}${date(p + 'date', '사망일')}
    </div></fieldset>
    <details class="more"><summary>더 정확하게 계산하기 · 사전증여 · 미성년 자녀 · 배우자 실제 상속액</summary>
      <fieldset><legend>가족 더 보기</legend><div class="cgrid">
        ${stepper(p + 'old', '65세 이상 동거가족', 0)}
        <div class="fld" style="grid-column:span 2"><label for="${p}minor">미성년 자녀 나이 <small>쉼표로 구분 (예: 10, 15)</small></label><input id="${p}minor" placeholder="예: 10, 15"></div>
      </div></fieldset>
      <fieldset><legend>사전증여 · 배우자</legend><div class="cgrid">
        ${won(p + 'pre', '10년 내 상속인에게 증여한 재산')}${won(p + 'preDed', '그때 받은 증여재산공제')}${won(p + 'preTax', '그때 낸 증여세')}
        ${won(p + 'spGet', '배우자가 실제 받을 금액', '비우면 법정상속분')}
      </div></fieldset>
    </details>` },
  gift: { name: '증여세', type: '증여세', html: p => `
    <fieldset><legend>받는 사람</legend><div class="cgrid">
      <div class="fld" style="grid-column:span 3"><label for="${p}rel">주는 사람과의 관계</label><select id="${p}rel">
        <option value="adult">부모 · 조부모 → 성년 자녀 · 손자녀</option><option value="minor">부모 · 조부모 → 미성년 자녀 · 손자녀</option>
        <option value="spouse">배우자</option><option value="parent">자녀 → 부모</option>
        <option value="kin">그 밖의 친족 (형제 · 며느리 · 사위 등)</option><option value="other">친족이 아닌 사람</option></select></div>
      <div class="fld" data-only="child"><span class="lb">조부모 → 손자녀 (세대생략)</span><div class="seg"><label><input type="radio" name="${p}gen" value="1"><span>해당</span></label><label><input type="radio" name="${p}gen" value="0" checked><span>아님</span></label></div></div>
      <div class="fld" data-only="child"><span class="lb">혼인 · 출산 공제 <small>최대 1억</small></span><div class="seg"><label><input type="radio" name="${p}mar" value="1"><span>받음</span></label><label><input type="radio" name="${p}mar" value="0" checked><span>안 받음</span></label></div></div>
    </div></fieldset>
    <fieldset><legend>증여재산</legend><div class="cgrid">
      ${won(p + 'amt', '이번에 증여하는 재산')}${won(p + 'debt', '받는 사람이 떠안는 채무')}<div></div>
      ${won(p + 'prev', '10년 내 같은 사람에게 받은 재산')}${won(p + 'prevTax', '그때 낸 증여세')}
    </div></fieldset>
    <fieldset><legend>신고기한</legend><div class="cgrid">${date(p + 'date', '증여일')}</div></fieldset>` },
  transfer: { name: '양도세', type: '양도소득세', html: p => `
    <fieldset><legend>자산</legend><div class="cgrid">
      <div class="fld" style="grid-column:span 2"><span class="lb">자산 종류</span><div class="seg"><label><input type="radio" name="${p}kind" value="1" checked><span>주택</span></label><label><input type="radio" name="${p}kind" value="0"><span>토지 · 상가 · 그 밖의 건물</span></label></div></div>
      <div class="fld" data-only="house"><span class="lb">1세대 1주택</span><div class="seg"><label><input type="radio" name="${p}one" value="1"><span>해당</span></label><label><input type="radio" name="${p}one" value="0" checked><span>아님</span></label></div></div>
    </div></fieldset>
    <fieldset><legend>금액</legend><div class="cgrid">${won(p + 'sell', '양도가액')}${won(p + 'buy', '취득가액')}${won(p + 'cost', '필요경비')}</div></fieldset>
    <fieldset><legend>기간</legend><div class="cgrid">${date(p + 'bd', '취득일')}${date(p + 'sd', '양도일 (잔금일)')}
      <div class="fld" data-only="house"><label for="${p}live">거주 기간 <small>1세대 1주택일 때</small></label><div class="won"><input id="${p}live" inputmode="numeric" placeholder="0"><span>년</span></div></div></div></fieldset>` },
};

const CALC = {
  inherit(q) {
    const sp = q.r('sp'), kids = q.o('kids'), par = q.o('par'), old = q.o('old');
    const re = q.m('re'), fin = q.m('fin'), etc = q.m('etc'), debt = q.m('debt'), funIn = q.m('fun');
    const pre = q.m('pre'), preDed = q.m('preDed'), preTax = q.m('preTax'), spGet = q.m('spGet');
    const assets = re + fin + etc;
    if (!assets) return { err: '재산 금액을 넣어 주세요.' };
    const fun = Math.min(Math.max(funIn, 5e6), 1e7);
    const gross = Math.max(0, assets - debt - fun) + pre;               // 상속세 과세가액
    const minors = q.v('minor').split(/[,\s]+/).map(Number).filter(a => a >= 0 && a < 19);
    const minorD = minors.reduce((s, a) => s + 1e7 * Math.max(1, 19 - a), 0);
    const personal = 2e8 + kids * 5e7 + minorD + old * 5e7;             // 기초공제 + 그 밖의 인적공제
    const spouseAlone = sp && !kids && !par;
    const lumpUsed = !spouseAlone && personal < 5e8;
    const basic = spouseAlone ? personal : Math.max(5e8, personal);
    let spD = 0;
    if (sp) {
      const share = spouseAlone ? 1 : 1.5 / (1.5 + (kids || par));
      const limit = Math.min(Math.max(0, assets - debt + pre) * share, 3e9);
      spD = Math.max(5e8, Math.min(spGet || limit, limit));
    }
    const finD = fin <= 2e7 ? fin : Math.min(Math.max(fin * .2, 2e7), 2e8);
    const cap = Math.max(0, gross - Math.max(0, pre - preDed));
    const dedSum = basic + spD + finD, ded = Math.min(dedSum, cap);
    const base = Math.max(0, gross - ded);
    const [tax0, r] = base >= 5e5 ? sgTax(base) : [0, 0];
    const giftCr = Math.min(preTax, tax0), after = tax0 - giftCr, cr = after * .03, due = after - cr;
    const rows = [['상속재산', man(assets)], ['빼는 금액 (채무 · 장례비)', '- ' + man(Math.min(assets, debt + fun))]];
    if (pre) rows.push(['사전증여재산 더함', man(pre)]);
    rows.push(['상속세 과세가액', man(gross)], ['상속공제 합계', '- ' + man(ded)],
      [spouseAlone ? '기초 · 인적공제' : lumpUsed ? '일괄공제' : '기초 · 인적공제', man(basic)]);
    if (sp) rows.push(['배우자상속공제', man(spD)]);
    if (finD) rows.push(['금융재산 상속공제', man(finD)]);
    if (ded < dedSum) rows.push(['공제 한도 적용', '사전증여분만큼 줄어듦']);
    rows.push(['과세표준', man(base)], [`산출세액${r ? ` (세율 ${pct(r)})` : ''}`, man(tax0)]);
    if (giftCr) rows.push(['증여세액공제', '- ' + man(giftCr)]);
    rows.push(['신고세액공제 3%', '- ' + man(cr)]);
    const dl = q.v('date') ? endPlus(q.v('date'), 6) : '';
    return { label: '예상 상속세', due, rows, deadline: dl && `신고 · 납부 기한 ${dl}`,
      note: '배우자상속공제는 신고기한 다음 날부터 9개월 안에 재산을 나눠 등기 등을 마쳐야 인정됩니다. 납부할 세금이 1천만 원을 넘으면 분납 · 연부연납도 검토할 수 있습니다.',
      summary: `[상속세 계산] 배우자 ${sp ? '있음' : '없음'} · 자녀 ${kids}명 · 재산 ${man(assets)} · 채무 ${man(debt)} → 예상 약 ${man(due)}` };
  },
  gift(q) {
    const rel = q.v('rel'), child = rel === 'adult' || rel === 'minor';
    const gen = child && q.r('gen'), mar = child && q.r('mar');
    const amt = q.m('amt'), debt = Math.min(q.m('debt'), q.m('amt')), prev = q.m('prev'), prevTax = q.m('prevTax');
    if (!amt) return { err: '증여하는 재산 금액을 넣어 주세요.' };
    const D = { adult: 5e7, minor: 2e7, spouse: 6e8, parent: 5e7, kin: 1e7, other: 0 };
    const gross = amt - debt + prev;
    const ded = Math.min(gross, D[rel] + (mar ? 1e8 : 0));
    const base = Math.max(0, gross - ded);
    const [t0, r] = base >= 5e5 ? sgTax(base) : [0, 0];
    const sur = gen ? t0 * ((rel === 'minor' && amt > 2e9) ? .4 : .3) : 0;
    const tax = t0 + sur, pc = Math.min(prevTax, tax), after = tax - pc, cr = after * .03, due = after - cr;
    const rows = [['이번 증여재산', man(amt)]];
    if (debt) rows.push(['떠안는 채무', '- ' + man(debt)]);
    if (prev) rows.push(['10년 내 받은 재산 더함', man(prev)]);
    rows.push(['증여세 과세가액', man(gross)], ['증여재산공제' + (mar ? ' (혼인·출산 포함)' : ''), '- ' + man(ded)], ['과세표준', man(base)], [`산출세액${r ? ` (세율 ${pct(r)})` : ''}`, man(t0)]);
    if (sur) rows.push(['세대생략 할증', man(sur)]);
    if (pc) rows.push(['이전에 낸 증여세', '- ' + man(pc)]);
    rows.push(['신고세액공제 3%', '- ' + man(cr)]);
    const dl = q.v('date') ? endPlus(q.v('date'), 3) : '';
    return { label: '예상 증여세', due, rows, deadline: dl && `신고 · 납부 기한 ${dl}`,
      note: debt ? '떠안는 채무만큼은 증여한 사람에게 양도소득세가 나올 수 있습니다.' : '증여재산공제는 10년 동안 같은 관계(부모는 두 분 합쳐서) 기준으로 한 번만 받습니다.',
      summary: `[증여세 계산] ${q.t('rel')} · 이번 증여 ${man(amt)}${prev ? ` · 10년 내 ${man(prev)}` : ''} → 예상 약 ${man(due)}` };
  },
  transfer(q) {
    const house = q.r('kind'), one = house && q.r('one');
    const sell = q.m('sell'), buy = q.m('buy'), cost = q.m('cost'), live = num(q.v('live'));
    if (!sell || !buy) return { err: '양도가액과 취득가액을 넣어 주세요.' };
    const held = years(q.v('bd'), q.v('sd'));
    if (held === null) return { err: '취득일과 양도일을 넣어 주세요.' };
    const gain = sell - buy - cost;
    const dl = endPlus(q.v('sd'), 2);
    const base0 = { label: '예상 양도소득세 (지방세 포함)', deadline: `예정신고 · 납부 기한 ${dl}`, note: '같은 해에 다른 부동산을 팔았다면 합산돼 세액이 달라집니다. 다주택 중과 · 조정대상지역 · 감면은 상담에서 확인합니다.' };
    if (gain <= 0) return { ...base0, due: 0, rows: [['양도차익', man(gain)]], note: '양도차익이 없어 낼 세금이 없습니다.', summary: '[양도세 계산] 양도차익 없음' };
    const rows = [['양도차익', man(gain)]];
    let tg = gain;
    if (one && held >= 2) {
      if (sell <= 1.2e9) return { ...base0, due: 0, rows: [...rows, ['1세대 1주택 비과세', '양도가액 12억 원 이하']], note: '2년 이상 보유(취득 당시 조정대상지역이면 2년 거주 포함)하면 비과세입니다. 요건은 상담에서 꼭 확인하세요.', summary: '[양도세 계산] 1세대 1주택 비과세 예상' };
      tg = gain * (sell - 1.2e9) / sell;
      rows.push(['12억 원 초과분만 과세', man(tg)]);
    }
    rows.push(['보유 기간', `${held}년`]);
    let lr = 0, lName = '장기보유특별공제';
    if (held >= 3) {
      if (one && held >= 2 && live >= 2) { lr = Math.min(held, 10) * .04 + Math.min(live, 10) * .04; lName += ' (1주택 보유 · 거주)'; }
      else lr = Math.min(.06 + .02 * (held - 3), .3);
    }
    const lt = tg * lr;
    if (lr) rows.push([`${lName} ${pct(lr)}`, '- ' + man(lt)]);
    const base = Math.max(0, tg - lt - 2.5e6);
    rows.push(['양도소득 기본공제', '- ' + man(Math.min(2.5e6, tg - lt))], ['과세표준', man(base)]);
    const [pt, pr] = prTax(base);
    let tax = pt, rate = `${pct(pr)} (누진)`;
    if (held < 2) { const fr = house ? (held < 1 ? .7 : .6) : (held < 1 ? .5 : .4); if (base * fr > pt) { tax = base * fr; rate = `${pct(fr)} (단기 보유)`; } }
    const local = tax * .1, due = tax + local;
    rows.push(['세율', rate], ['양도소득세', man(tax)], ['지방소득세 10%', man(local)]);
    return { ...base0, due, rows, summary: `[양도세 계산] ${house ? '주택' : '토지·상가 등'}${one ? ' · 1세대1주택' : ''} · 양도 ${man(sell)} · 취득 ${man(buy)} · 보유 ${held}년 → 예상 약 ${man(due)}` };
  },
};

let seq = 0;
window.mountCalc = (root, opt = {}) => {
  const tabs = opt.tabs || ['inherit', 'gift', 'transfer'];
  const uid = 'k' + (++seq);
  root.innerHTML = `${tabs.length > 1 ? `<div class="ctabs" role="tablist">${tabs.map((t, i) => `<button type="button" role="tab" aria-selected="${!i}" data-tab="${t}">${FORMS[t].name}</button>`).join('')}</div>` : ''}
  ${tabs.map((t, i) => { const p = `${uid}${t}-`; return `<form class="cbox calc" data-calc="${t}" data-p="${p}" novalidate${i ? ' hidden' : ''}>${FORMS[t].html(p)}
    <button type="submit" class="btn b-t calc-go">계산하기</button>
    <div class="res" hidden aria-live="polite"></div>
    <p class="cnote">2026년 세법 기준으로 계산한 대략적인 금액입니다.</p></form>`; }).join('')}`;
  root.querySelectorAll('.won input').forEach(el => el.addEventListener('input', () => { const n = num(el.value); el.value = n ? n.toLocaleString('ko-KR') : ''; }));
  root.querySelectorAll('[data-step]').forEach(b => b.addEventListener('click', () => { const o = root.querySelector('#' + b.dataset.step); o.textContent = Math.min(10, Math.max(0, +o.textContent + +b.dataset.d)); }));
  root.querySelectorAll('[role=tab]').forEach(b => b.addEventListener('click', () => {
    root.querySelectorAll('[role=tab]').forEach(x => x.setAttribute('aria-selected', x === b));
    root.querySelectorAll('form.calc').forEach(f => f.hidden = f.dataset.calc !== b.dataset.tab);
  }));
  root.querySelectorAll('form.calc').forEach(f => {
    const p = f.dataset.p, t = f.dataset.calc;
    const el = id => f.querySelector('#' + p + id);
    const q = { v: id => (el(id) || {}).value || '', m: id => num((el(id) || {}).value) * 1e4, o: id => +el(id).textContent,
      r: n => (f.querySelector(`[name="${p}${n}"]:checked`) || {}).value === '1', t: id => el(id).selectedOptions[0].textContent };
    const sync = () => {
      const rel = el('rel'), kind = f.querySelector(`[name="${p}kind"]:checked`);
      f.querySelectorAll('[data-only=child]').forEach(x => x.hidden = rel && !['adult', 'minor'].includes(rel.value));
      f.querySelectorAll('[data-only=house]').forEach(x => x.hidden = kind && kind.value !== '1');
    };
    f.addEventListener('change', sync); sync();
    f.addEventListener('submit', e => {
      e.preventDefault();
      const r = CALC[t](q), box = f.querySelector('.res');
      box.hidden = false;
      if (r.err) { box.innerHTML = `<p class="cerr">${E(r.err)}</p>`; return; }
      box.innerHTML = `<div class="sum"><span>${E(r.label)}</span><b>${r.due ? '약 ' + man(r.due) : '0원'}</b></div>
        <dl>${r.rows.map(([a, b]) => `<div><dt>${E(a)}</dt><dd>${E(b)}</dd></div>`).join('')}</dl>
        ${r.deadline ? `<p class="dl">${E(r.deadline)}</p>` : ''}<p class="cn">${E(r.note)}</p>
        <button type="button" class="btn b-o calc-send">이 결과로 상담 신청</button>`;
      box.querySelector('.calc-send').addEventListener('click', () => window.V2 && window.V2.goConsult(FORMS[t].type, r.summary));
    });
  });
  if (opt.pick && tabs.includes(opt.pick)) root.querySelector(`[data-tab="${opt.pick}"]`).click();
};
})();
