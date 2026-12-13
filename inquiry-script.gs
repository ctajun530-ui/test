/**
 * 세무사최주은사무소 홈페이지 상담 접수용 Google Apps Script
 *
 * 설치 방법은 관리자 페이지 > 저장 설정 > '상담 접수 연결'에 있습니다.
 * 관리자 페이지의 '스크립트 복사' 버튼으로 복사하면 ADMIN_KEY가 자동으로 채워집니다.
 */
const ADMIN_KEY = '__ADMIN_KEY__';          // 관리자 페이지에서 접수 목록을 볼 때 쓰는 키 (남에게 알려주지 마세요)
const NOTIFY_EMAIL = 'choitax2018@naver.com'; // 새 상담이 접수되면 알림을 받을 메일 주소
const SHEET_NAME = '상담접수';
const HEAD = ['접수일시', '성함/상호', '연락처', '상담분야', '문의내용', '처리상태', '메모'];
const STATUS = ['접수', '처리중', '완료'];

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(HEAD);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, HEAD.length).setFontWeight('bold').setBackground('#eef4ff');
    sh.setColumnWidths(1, HEAD.length, 140);
    sh.setColumnWidth(5, 360);
  }
  return sh;
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

const clip_ = (v, n) => String(v == null ? '' : v).replace(/^[=+\-@]/, "'$&").slice(0, n);

// 홈페이지 상담 신청 양식이 보내는 내용을 받습니다.
function doPost(e) {
  const p = (e && e.parameter) || {};
  if (p.website) return json_({ ok: true });            // 스팸 방지용 숨은 칸
  if (!p.name || !p.tel) return json_({ ok: false });
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const row = [new Date(), clip_(p.name, 80), clip_(p.tel, 40), clip_(p.type, 40), clip_(p.msg, 3000), '접수', ''];
    sheet_().appendRow(row);
    if (NOTIFY_EMAIL) {
      MailApp.sendEmail(NOTIFY_EMAIL, '[홈페이지 상담 접수] ' + row[1] + ' / ' + row[3],
        '홈페이지로 새 상담 신청이 들어왔습니다.\n\n' +
        '성함/상호: ' + row[1] + '\n연락처: ' + row[2] + '\n상담분야: ' + row[3] + '\n\n문의내용:\n' + row[4] +
        '\n\n관리자 페이지의 상담 접수 메뉴나 구글 시트에서 확인하세요.');
    }
  } finally {
    lock.releaseLock();
  }
  return json_({ ok: true });
}

// 관리자 페이지가 접수 목록을 읽고, 처리상태·메모를 바꿀 때 씁니다.
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (!ADMIN_KEY || ADMIN_KEY === '__ADMIN_KEY__' || p.key !== ADMIN_KEY) return json_({ ok: false, error: 'key' });
  const sh = sheet_();
  if (p.action === 'update') {
    const r = Number(p.row);
    if (r >= 2 && r <= sh.getLastRow()) {
      if (p.status && STATUS.indexOf(p.status) >= 0) sh.getRange(r, 6).setValue(p.status);
      if (p.memo != null) sh.getRange(r, 7).setValue(clip_(p.memo, 1000));
    }
    return json_({ ok: true });
  }
  const n = sh.getLastRow() - 1;
  const rows = n > 0 ? sh.getRange(2, 1, n, HEAD.length).getValues() : [];
  const tz = Session.getScriptTimeZone();
  const list = rows.map((v, i) => ({
    row: i + 2,
    at: v[0] instanceof Date ? Utilities.formatDate(v[0], tz, 'yyyy-MM-dd HH:mm') : String(v[0]),
    name: v[1], tel: v[2], type: v[3], msg: v[4], status: v[5] || '접수', memo: v[6]
  })).reverse();
  return json_({ ok: true, list: list, sheet: SpreadsheetApp.getActiveSpreadsheet().getUrl() });
}
