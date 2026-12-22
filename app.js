const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const ls = (k, d) => { try { return JSON.parse(localStorage[k]) ?? d; } catch (e) { return d; } };

// ==================================================
// 1. CAU HINH NGUONG, TRANG THAI & 4 NODE ESP32
// ==================================================
const TH0 = {
  hrMin: 50, hrMax: 120, spo2: 92, fever: 38.5,
  rTmin: 18, rTmax: 30, co2: 1000,
  pTmin: 15, pTmax: 30, pHmax: 75
};
const THL = {
  hrMin: 'Nhịp tim tối thiểu (bpm)',
  hrMax: 'Nhịp tim tối đa (bpm)',
  spo2: 'SpO₂ tối thiểu (%)',
  fever: 'Sốt trên (°C)',
  rTmin: 'Nhiệt độ phòng min (°C)',
  rTmax: 'Nhiệt độ phòng max (°C)',
  co2: 'CO₂ tối đa (ppm)',
  pTmin: 'Tủ thuốc min (°C)',
  pTmax: 'Tủ thuốc max (°C)',
  pHmax: 'Độ ẩm tủ thuốc tối đa (%)'
};
let TH = Object.assign({}, TH0, ls('hTH', {}));

const MED_ST = ['🟢 Bình thường', '🔴 ĐANG NHẮC UỐNG!', '✅ Đã lấy thuốc', '⚠️ Quá giờ chưa lấy', '🟡 Sắp đến giờ (30’)'];
const LED_ST = ['--', '🔴 LED Đỏ + Còi', '🟡 LED Vàng', '🟢 LED Xanh'];
const TEMP_STATUS_MAP = {
  NORMAL: '🟢 Bình thường',
  HIGH: '🔴 Quá nóng',
  LOW: '🔵 Quá lạnh',
  SENSOR_ERROR: '⚠️ Lỗi cảm biến DHT11'
};
const FALL_TEMP_HIGH = 35;
const FALL_TEMP_LOW = 16;
const FALL_TYPE_MAP = {
  NONE: '🟢 Không có (An toàn)',
  'TE NGUA': '🔴 Té ngửa',
  'TE SAP': '🔴 Té sấp',
  'TE TRAI': '🔴 Té nghiêng trái',
  'TE PHAI': '🔴 Té nghiêng phải',
  'TE CAO': '🔴 Té từ trên cao',
  'TE NGOI': '🔴 Té ngồi',
  'TE NGA': '🔴 Té ngã'
};
const FALL_TYPE_PLAIN = {
  'TE NGUA': 'Té ngửa',
  'TE SAP': 'Té sấp',
  'TE TRAI': 'Té nghiêng trái',
  'TE PHAI': 'Té nghiêng phải',
  'TE CAO': 'Té từ trên cao',
  'TE NGOI': 'Té ngồi',
  'TE NGA': 'Té ngã'
};

const AIR_LV_MAP = ['🟢 Tốt', '🟡 Trung bình', '🔴 Ô nhiễm'];

const NON_CHART_KEYS = new Set([
  'last', 'rtcStr', 'tempStatusStr', 'typeStr', 'envStr',
  'airStr', 'fingerStr', 'gspRangeStr'
]);

const normSev = s => (s === 'p1' || s === 'crit') ? 'p1' : (s === 'p2' ? 'p2' : 'p3');
const SEV_ORDER = { p1: 0, p2: 1, p3: 2 };
const SEV_LABEL = { p1: 'P1 Nguy kịch', p2: 'P2 Cần xử lý', p3: 'P3 Lưu ý' };
const SEV_SHORT = { p1: 'P1', p2: 'P2', p3: 'P3' };

const N = {
  room: {
    n: 'Phòng bệnh', ic: '🛏',
    m: [
      ['temp', 'Nhiệt độ', '°C', 1],
      ['hum', 'Độ ẩm', '%', 0],
      ['co2', 'MQ-135 (ADC)', '', 0],
      ['mq_pct', 'Mức khí MQ-135', '%', 0],
      ['airStr', 'Chất lượng khí'],
      ['buzzer', 'Còi phòng', '', 0, ['Tắt', 'Đang kêu']]
    ],
    k: 'buzzer', c: [['Bật còi', 'ON'], ['Tắt còi', 'OFF']],
    r: d => [
      (d.temp != null && (d.temp > TH.rTmax || d.temp < TH.rTmin)) && ['Nhiệt độ phòng bất thường', 'p3'],
      (d.air_lv === 2) && ['Không khí phòng ô nhiễm nặng (MQ-135)!', 'p2'],
      (d.air_lv !== 2 && d.co2 != null && d.co2 > TH.co2) && ['CO₂ / Khí phòng cao', 'p3']
    ]
  },
  vitals: {
    n: 'Dấu hiệu sinh tồn', ic: '❤️',
    m: [
      ['hr', 'Nhịp tim', 'bpm', 0],
      ['spo2', 'SpO₂', '%', 0],
      ['temp', 'Thân nhiệt', '°C', 1],
      ['fingerStr', 'Cảm biến tay'],
      ['buzzer', 'Còi cảnh báo', '', 0, ['Tắt', 'Đang kêu']]
    ],
    k: 'buzzer', c: [['Bật còi', 'ON'], ['Tắt còi', 'OFF']],
    r: d => [
      (d.hr != null && (d.hr < TH.hrMin || d.hr > TH.hrMax)) && ['Nhịp tim bất thường', 'p1'],
      (d.spo2 != null && d.spo2 < TH.spo2) && ['SpO₂ thấp', 'p1'],
      (d.temp != null && d.temp > TH.fever) && ['Sốt cao', 'p3']
    ]
  },
  fall: {
    n: 'Phát hiện té ngã', ic: '🚑',
    m: [
      ['fall', 'Té ngã', '', 0, ['Không', 'TÉ NGÃ!']],
      ['bed', 'Giường', '', 0, ['Trống', 'Có người']],
      ['tilt', 'Góc nghiêng', '°', 0],
      ['temp', 'Nhiệt độ ngoài trời', '°C', 1],
      ['typeStr', 'Kiểu té'],
      ['envStr', 'Môi trường té'],
      ['buzzer', 'Còi cứu hộ', '', 0, ['Tắt', 'Đang kêu']]
    ],
    k: 'alarm', c: [['Bật còi', 'ON'], ['Tắt còi', 'OFF']],
    r: d => {
      if (!d.fall) return [];
      const parts = [];
      if (d.type && d.type !== 'NONE') parts.push(FALL_TYPE_PLAIN[d.type] || d.type);
      if (d.urgency === 1) parts.push('Ngoài nắng (Nguy cấp)');
      else if (d.urgency === 2) parts.push('Trời lạnh (Nguy cấp)');
      else if (d.urgency === 0) parts.push('Trong nhà');
      return [[parts.length ? `Phát hiện té ngã: ${parts.join(' · ')}` : 'Phát hiện té ngã', 'p1']];
    }
  },
  pharmacy: {
    n: 'Tủ thuốc GSP', ic: '💊',
    m: [
      ['temp', 'Nhiệt độ tủ', '°C', 1],
      ['hum', 'Độ ẩm tủ', '%', 1],
      ['medSt', 'Trạng thái uống', '', 0, MED_ST],
      ['ir', 'Cảm biến IR', '', 0, ['Chờ lấy thuốc', 'Đã đưa tay lấy']],
      ['led', 'Đèn & Còi tủ', '', 0, LED_ST],
      ['taken', 'Đã lấy hôm nay', '', 0],
      ['missed', 'Bỏ lỡ hôm nay', '', 0],
      ['rtcStr', 'Giờ RTC tủ thuốc'],
      ['tempStatusStr', 'Trạng thái DHT11'],
      ['gspRangeStr', 'Ngưỡng GSP trên mạch']
    ],
    k: 'buzzer', c: [['Nhắc uống ngay', 'ON'], ['Tắt còi nhắc', 'OFF']],
    r: d => [
      (d.temp != null && (d.temp > TH.pTmax || d.temp < TH.pTmin)) && ['Nhiệt độ tủ thuốc ngoài ngưỡng GSP', 'p2'],
      (d.medSt === 3) && ['Bệnh nhân quá 10 phút chưa lấy thuốc!', 'p2'],
      (d.hum != null && d.hum > TH.pHmax) && ['Độ ẩm tủ thuốc vượt ngưỡng', 'p3'],
      (d.medSt === 1) && ['Đang nhắc đến giờ uống thuốc', 'p3']
    ]
  }
};

const IDS = Object.keys(N);
const ROLE = {
  doctor: 'Trưởng khoa',
  nurse: 'Y tá',
  guest: 'Khách',
  pending: 'Chờ duyệt',
  blocked: 'Bị khóa'
};

const S = {}, seen = {}, stat = {}, statAt = {}, statRetain = {}, everOn = {}, CFG = {}, ACT = {};
let ALERTS = ls('hAL', []);
let EV = ls('hEV', []);
let Hist = ls('hHist', {});
let PT = ls('hPT', [
  { docId: 'seed0', name: 'Nguyễn Văn A', bed: '101-A', dev: ['vitals', 'fall'] },
  { docId: 'seed1', name: 'Trần Thị B', bed: '102-B', dev: ['vitals'] },
  { docId: 'seed2', name: 'Lê Văn C', bed: '103-A', dev: ['fall', 'room'] }
]);
let MED_SCH = ls('hMedSch', [
  { h: 8, m: 0, drug: 'Cữ sáng (Paracetamol 500mg)' },
  { h: 14, m: 0, drug: 'Cữ trưa (Vitamin C)' },
  { h: 21, m: 35, drug: 'Cữ tối (Thuốc huyết áp)' }
]);

let shiftStart = ls('hSh', Date.now());
let client = null;
let user = { name: '', role: 'guest' };
let page = 'overview';
let ver = 0, shown = -1, sel = 0;
let lastTaken = null, lastMedSt = null, snoozeUntil = 0;
let dispatchDocId = null;
const seenCallouts = new Set();
const TAB_ID = Math.random().toString(36).slice(2, 8);

IDS.forEach(i => { Hist[i] = Hist[i] || {}; CFG[i] = 2; });
$('#pre').value = localStorage.hpre || 'bv-tai-7k3q9x';
$('#muser').value = localStorage.hmuser || '';
$('#sh-note').value = localStorage.hShNote || '';
if (localStorage.hTheme) document.documentElement.dataset.theme = localStorage.hTheme;

function toggleTheme() {
  const isLight = document.documentElement.dataset.theme === 'light' ||
    (!document.documentElement.dataset.theme && window.matchMedia?.('(prefers-color-scheme: light)')?.matches);
  const next = isLight ? 'dark' : 'light';
  document.documentElement.dataset.theme = next;
  localStorage.hTheme = next;
}

// ==================================================
// 2. TIEN ICH CHUNG & AM THANH PHAN BIET CAP DO
// ==================================================
const can = a => a === 'ctl' ? user.role !== 'guest' : user.role === 'doctor';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fT = t => new Date(t).toLocaleString('vi-VN');
const fUp = s => s == null ? '--' : Math.floor(s / 3600) + 'h ' + Math.floor(s % 3600 / 60) + 'm';
const pad2 = n => String(n).padStart(2, '0');
const fDur = ms => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m >= 60 ? `${Math.floor(m / 60)}h${pad2(m % 60)}p` : `${pad2(m)}:${pad2(r)}`;
};
const fRssi = rssi => {
  if (rssi == null) return '--';
  const lbl = rssi >= -65 ? 'Tốt' : (rssi >= -78 ? 'TB' : 'Yếu');
  return `${rssi} dBm (${lbl})`;
};

let toastTimer = 0;
function toast(t, ms, ok) {
  const e = $('#toast');
  e.textContent = t;
  e.style.background = ok ? 'var(--ok)' : 'var(--bad)';
  e.style.display = 'block';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { e.style.display = 'none'; }, ms || 2500);
}

let audioCtx = null;
addEventListener('pointerdown', () => {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
}, { once: true });

function playTone(freq, delay, dur, gainVal) {
  if (!audioCtx) return;
  try {
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.connect(g); g.connect(audioCtx.destination);
    o.frequency.value = freq; g.gain.value = gainVal || 0.25;
    const t = audioCtx.currentTime + (delay || 0);
    o.start(t); o.stop(t + (dur || 0.2));
  } catch (e) {}
}

function beep(sev) {
  const lv = normSev(sev);
  if (lv === 'p3' || !$('#snd').checked || !audioCtx || Date.now() < snoozeUntil) return;
  if (lv === 'p1') {
    playTone(960, 0, 0.18, 0.3);
    playTone(720, 0.22, 0.22, 0.3);
  } else {
    playTone(660, 0, 0.2, 0.22);
  }
}

function beepCallout() {
  if (!$('#snd').checked || !audioCtx) return;
  playTone(880, 0, 0.14, 0.28);
  playTone(1046, 0.18, 0.18, 0.28);
}

function snoozeAlarm() {
  snoozeUntil = Date.now() + 180000;
  toast('Đã tạm tắt còi báo động trong 3 phút', 3000, true);
  rOv();
}

function bedOf(nodeId) {
  const matches = PT.filter(p => (p.dev || []).includes(nodeId));
  if (!matches.length) return '';
  return matches.map(p => `Giường ${p.bed} · ${p.name}`).join(', ');
}

// ==================================================
// 3. FIREBASE AUTH, FIRESTORE & EMAILJS
// ==================================================
const FB = {
  apiKey: 'AIzaSyAxLuq-hECiLjZXzhMzyYNzNMX-Sq3wX_0',
  authDomain: 'add-project-73ada.firebaseapp.com',
  projectId: 'add-project-73ada',
  appId: '1:991522573766:web:2ba0e0ba44b337958036c7'
};
const fbOK = !FB.apiKey.startsWith('DAN_');
let auth, fs, lmode = 'in', synced = false, seeded = false;
const DEPTS = ['Nội trú', 'Cấp cứu', 'Dược', 'Hành chính', 'Khác'];
const OWNER_EMAIL = 'taiphamhuy115@gmail.com';
const EJ = { service: 'service_q77et4z', template: 'template_jrjjpms', key: 'y6kNtqRoxy9DHsei4' };

async function sendEJ(params) {
  try {
    const rs = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ service_id: EJ.service, template_id: EJ.template, user_id: EJ.key, template_params: params })
    });
    const t = await rs.text();
    if (!rs.ok) console.warn('EmailJS lỗi', rs.status, t);
    return { ok: rs.ok, status: rs.status, text: t };
  } catch (e) {
    console.warn('EmailJS lỗi mạng', e);
    return { ok: false, status: 0, text: String(e) };
  }
}

async function notifyOwner(uid, x) {
  if (EJ.key.startsWith('DAN_') || (x.email || '').toLowerCase() === OWNER_EMAIL) return;
  return sendEJ({ name: x.name, email: x.email, phone: x.phone || '—', dept: x.dept || '—', link: location.origin + location.pathname + '?duyet=' + uid });
}

async function testMail() {
  $('#ap').innerHTML = '<div class="card mut">Đang kiểm tra Firestore và EmailJS...</div>';
  let f = 'OK, kết nối được';
  try { await withTimeout(fs.doc('config/bridge').get(), 8000); }
  catch (e) { f = 'LỖI: ' + (e.code || e.message) + ' (thường do tiện ích chặn quảng cáo hoặc Tracking Prevention)'; }
  const r = await sendEJ({ name: 'Người thử', email: 'thu@example.com', phone: '0900000000', dept: 'Nội trú', link: location.origin + location.pathname });
  $('#ap').innerHTML = `<div class="card ${r.ok && f[0] === 'O' ? '' : 'al'}"><b>Kết quả kiểm tra</b><div class="mt">Firestore<b>${esc(f)}</b></div><div class="mt">EmailJS: mã trạng thái<b>${r.status}</b></div><div class="mt">EmailJS: phản hồi<b>${esc(r.text)}</b></div><div class="mut" style="margin-top:6px">${r.ok ? 'EmailJS gửi được: kiểm tra Gmail (cả Spam).' : 'EmailJS gửi thất bại, xem phản hồi ở trên.'}</div></div>`;
}

if (fbOK) { firebase.initializeApp(FB); auth = firebase.auth(); fs = firebase.firestore(); }
else $('#le').textContent = 'Chưa cấu hình Firebase: tạo/đăng nhập tài khoản và lưu dữ liệu chưa hoạt động.';
if (fbOK) $('#try').style.display = 'none';

const withTimeout = (p, ms) => Promise.race([p, new Promise((_, j) => setTimeout(() => j(new Error('timeout')), ms))]);
let fsWarned = false;
function fsWarn(e) {
  if (fsWarned || (e && e.code === 'permission-denied')) return;
  fsWarned = true;
  toast('Không kết nối được Firestore. Hãy tắt tiện ích chặn quảng cáo / Tracking Prevention cho trang này rồi tải lại (Ctrl+F5).', 12000);
}

const hh = t => { let h = 5381; for (const c of t) h = ((h << 5) + h + c.charCodeAt(0)) >>> 0; return h.toString(36); };
const fv = v => v == null ? { nullValue: null } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v }) : typeof v === 'string' ? { stringValue: v } : Array.isArray(v) ? { arrayValue: { values: v.map(fv) } } : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fv(x)])) } };
const fbody = o => JSON.stringify({ fields: Object.fromEntries(Object.entries(o).map(([k, x]) => [k, fv(x)])) });

async function restW(op, path, data) {
  const t = await auth.currentUser.getIdToken();
  let u = `https://firestore.googleapis.com/v1/projects/${FB.projectId}/databases/(default)/documents/${path}`;
  const o = { headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' } };
  if (op === 'del') o.method = 'DELETE';
  else {
    o.method = 'PATCH';
    o.body = fbody(data);
    if (op === 'update') u += '?' + Object.keys(data).map(k => 'updateMask.fieldPaths=' + encodeURIComponent(k)).join('&') + '&currentDocument.exists=true';
  }
  const r = await fetch(u, o);
  if (!r.ok) throw new Error('REST ' + r.status + ' ' + (await r.text()).slice(0, 120));
}

const fvd = v => {
  if (!v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return +v.integerValue;
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return Date.parse(v.timestampValue);
  if ('mapValue' in v) { const o = {}, f = v.mapValue.fields || {}; for (const k in f) o[k] = fvd(f[k]); return o; }
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fvd);
  return null;
};

async function restGet(path) {
  const t = await auth.currentUser.getIdToken();
  const r = await fetch(`https://firestore.googleapis.com/v1/projects/${FB.projectId}/databases/(default)/documents/${path}`, { headers: { Authorization: 'Bearer ' + t } });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('REST ' + r.status);
  const j = await r.json(), o = {}, f = j.fields || {};
  for (const k in f) o[k] = fvd(f[k]);
  return o;
}

async function roleSaved(id, v) {
  try { const o = await withTimeout(restGet('users/' + id), 8000); return !!o && o.role === v; }
  catch (e) { return null; }
}

async function fsW(op, path, data) {
  if (auth && auth.currentUser) {
    try { return await withTimeout(restW(op, path, data), 8000); }
    catch (e) { if (/^REST 4/.test(e.message || '')) throw e; }
  }
  const d = fs.doc(path);
  return withTimeout(op === 'set' ? d.set(data) : op === 'update' ? d.update(data) : d.delete(), 6000);
}

const cloud = () => fbOK && !!user.uid && can('ctl');
function cSet(p, d) { if (cloud() && !p.includes('undefined')) fs.doc(p).set(d, { merge: true }).catch(() => {}); }

function mode(m) {
  lmode = m;
  ['lu', 'lph', 'ldp', 'lp2'].forEach(i => $('#' + i).style.display = m === 'up' ? '' : 'none');
  $('#lb').textContent = m === 'up' ? 'Tạo tài khoản' : 'Đăng nhập';
  if (fbOK) $('#le').textContent = '';
}

const vn = e => ({
  'auth/invalid-credential': 'Sai email hoặc mật khẩu',
  'auth/email-already-in-use': 'Email này đã có tài khoản (mỗi email chỉ 1 tài khoản), hãy đăng nhập hoặc dùng Quên mật khẩu',
  'auth/weak-password': 'Mật khẩu tối thiểu 6 ký tự',
  'auth/invalid-email': 'Email không hợp lệ',
  'auth/user-not-found': 'Không có tài khoản với email này',
  'auth/too-many-requests': 'Thử quá nhiều lần, hãy đợi một lúc',
  'auth/popup-closed-by-user': 'Bạn đã đóng cửa sổ đăng nhập',
  'auth/requires-recent-login': 'Hãy đăng nhập lại rồi thử lại',
  'auth/unauthorized-domain': 'Tên miền này chưa được thêm vào Firebase (Authentication → Settings → Authorized domains)',
  'auth/operation-not-allowed': 'Chưa bật phương thức đăng nhập này trong Firebase (Authentication → Sign-in method)',
  'auth/popup-blocked': 'Trình duyệt đã chặn cửa sổ bật lên',
  'auth/cancelled-popup-request': 'Đã hủy, hãy bấm lại',
  'auth/network-request-failed': 'Lỗi mạng, hãy thử lại',
  'auth/internal-error': 'Lỗi nội bộ của Firebase, hãy tải lại trang'
}[e.code] || e.message);

let registering = false;
const nkey = n => String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/ /g, '_');
const pwU = u => (u.providerData || []).some(p => p.providerId === 'password');

async function claimName(n, uid) {
  const k = nkey(n); if (!k) return 'bad';
  try { await fsW('set', 'names/' + k, { uid, name: n, t: Date.now() }); return 'ok'; }
  catch (e) { return (e.code === 'permission-denied' || /REST 403/.test(e.message || '')) ? 'taken' : 'err'; }
}

async function releaseName(n, uid) {
  try {
    const k = nkey(n); if (!k) return;
    const o = await restGet('names/' + k);
    if (o && o.uid === uid) await fsW('del', 'names/' + k);
  } catch (e) {}
}

async function submitAuth() {
  if (!fbOK) return $('#le').textContent = 'Chưa cấu hình Firebase (xem hướng dẫn).';
  const em = $('#lm').value.trim().toLowerCase(), pw = $('#lp').value;
  try {
    if (lmode === 'up') {
      const n = $('#lu').value.trim().replace(/\s+/g, ' ');
      if (!n) return $('#le').textContent = 'Nhập họ tên';
      if (!nkey(n)) return $('#le').textContent = 'Họ tên không hợp lệ';
      if (pw.length < 6) return $('#le').textContent = 'Mật khẩu tối thiểu 6 ký tự';
      if (pw !== $('#lp2').value) return $('#le').textContent = 'Hai mật khẩu không khớp';
      registering = true; $('#le').textContent = 'Đang tạo tài khoản...';
      const c = await auth.createUserWithEmailAndPassword(em, pw);
      const cl = await claimName(n, c.user.uid);
      if (cl !== 'ok') {
        try { await c.user.delete(); } catch (e) { try { await auth.signOut(); } catch (e2) {} }
        registering = false;
        return $('#le').textContent = cl === 'taken' ? 'Tên "' + n + '" đã có người đăng ký, hãy dùng tên khác. Tài khoản chưa được tạo.' : 'Không kiểm tra được tên (Firestore bị chặn?). Hãy tắt tiện ích chặn quảng cáo rồi thử lại.';
      }
      const prof = { name: n, email: em, phone: $('#lph').value.trim(), dept: $('#ldp').value, role: 'pending', created: Date.now(), lastLogin: Date.now(), verified: false, pw: true, prefs: { snd: true, aol: true } };
      try { localStorage['hreg_' + em] = JSON.stringify({ name: n, phone: prof.phone, dept: prof.dept }); } catch (e) {}
      notifyOwner(c.user.uid, prof);
      try { await c.user.sendEmailVerification(); } catch (e) {}
      try { await fsW('set', 'users/' + c.user.uid, prof); }
      catch (e) { toast('Đã tạo tài khoản nhưng chưa lưu được hồ sơ (' + (e.code || e.message) + '). Hãy tắt tiện ích chặn quảng cáo rồi đăng nhập lại.', 12000); }
      registering = false; route(c.user);
    } else await auth.signInWithEmailAndPassword(em, pw);
  } catch (e) { registering = false; $('#le').textContent = vn(e); }
}

async function resetPw() {
  if (!fbOK) return;
  const em = $('#lm').value.trim();
  if (!em) return $('#le').textContent = 'Nhập email rồi bấm lại "Quên mật khẩu?"';
  try { await auth.sendPasswordResetEmail(em); $('#le').textContent = 'Đã gửi email đặt lại mật khẩu (kiểm tra cả hộp thư rác)'; }
  catch (e) { $('#le').textContent = vn(e); }
}

if (fbOK) auth.onAuthStateChanged(u => { if (!u || registering) return; route(u); });

let gateT = 0, GD = '--';
async function route(u, silent) {
  let x = null; GD = 'đang đọc...';
  try {
    const r = fs.doc('users/' + u.uid);
    let d;
    try { d = await withTimeout(r.get({ source: 'server' }), 5000); }
    catch (e1) { if (e1.code === 'permission-denied') throw e1; const o = await restGet('users/' + u.uid); d = { exists: !!o, data: () => o }; }
    if (d.exists) {
      x = d.data();
      if (!silent) { r.update({ lastLogin: Date.now(), verified: u.emailVerified, pw: pwU(u) }).catch(() => {}); try { localStorage.removeItem('hreg_' + (u.email || '').toLowerCase()); } catch (e) {} }
    } else if (!silent) {
      const sv = ls('hreg_' + (u.email || '').toLowerCase(), null);
      x = { name: (sv && sv.name) || u.displayName || u.email, email: u.email, phone: (sv && sv.phone) || '', dept: (sv && sv.dept) || '', role: 'pending', created: Date.now(), lastLogin: Date.now(), verified: u.emailVerified, pw: pwU(u), prefs: { snd: true, aol: true } };
      if (sv) await claimName(x.name, u.uid);
      notifyOwner(u.uid, x);
      await fsW('set', 'users/' + u.uid, x);
    }
  } catch (e) { GD = 'KHÔNG đọc được hồ sơ (' + (e.code || e.message) + ')'; if (!silent) fsWarn(e); }
  if (!x) x = { name: u.email, role: 'pending' }; else GD = ROLE[x.role] || String(x.role);
  const isOwner = u.emailVerified && (u.email || '').toLowerCase() === OWNER_EMAIL;
  if (isOwner && x.role !== 'doctor') { x.role = 'doctor'; fs.doc('users/' + u.uid).update({ role: 'doctor' }).catch(() => {}); }
  if (x.role === 'blocked') { showGate('blocked', u); return 'blocked'; }
  if (!(isOwner ? ['doctor'] : ['nurse', 'guest']).includes(x.role)) { showGate(u.emailVerified ? 'pending' : 'verify', u); return 'wait'; }
  if (x.prefs) {
    if (x.prefs.snd != null) $('#snd').checked = x.prefs.snd;
    if (x.prefs.aol != null) $('#aol').checked = x.prefs.aol;
    if (x.prefs.url) $('#url').value = x.prefs.url;
    if (x.prefs.pre) $('#pre').value = x.prefs.pre;
  }
  clearInterval(gateT); gateT = 0; $('#gate').style.display = 'none';
  if (user.uid === u.uid && $('#login').style.display === 'none') return 'in';
  enter({ uid: u.uid, name: x.name, role: x.role });
  return 'in';
}

function showGate(kind, u) {
  $('#login').style.display = 'none'; $('#gate').style.display = 'grid';
  if (kind === 'blocked') {
    $('#g-t').textContent = 'Tài khoản bị từ chối / khóa';
    $('#g-m').innerHTML = 'Trưởng khoa đã từ chối hoặc khóa tài khoản này. Vui lòng liên hệ Trưởng khoa.';
    $('#g-b').innerHTML = '<button class="g" onclick="logout()">Đăng xuất</button>';
    return;
  }
  const evOk = !!u.emailVerified;
  $('#g-t').textContent = 'Đang chờ Trưởng khoa duyệt';
  $('#g-m').innerHTML = `<div class="mt">Email<b>${esc(u.email)}</b></div><div class="mt">Xác minh email<b>${evOk ? '✔ Đã xác minh' : '✖ Chưa xác minh'}</b></div><div class="mt">Trưởng khoa duyệt<b>⏳ Đang chờ</b></div><div class="mt">Vai trò máy chủ ghi nhận<b>${esc(GD)}</b></div>
    <div style="margin-top:8px">${evOk ? 'Yêu cầu đã được gửi tới Trưởng khoa.' : 'Đã gửi email xác minh tới ' + esc(u.email) + ' (kiểm tra cả thư rác).'} Khi đã được duyệt, bấm <b>"Tôi đã xác nhận"</b> (hoặc đợi vài giây, trang tự kiểm tra).</div>`;
  $('#g-b').innerHTML = (evOk ? '' : '<button class="g" onclick="resendVerify()">Gửi lại email</button>') + '<button onclick="recheck()">Tôi đã xác nhận</button><button class="g" onclick="logout()">Đăng xuất</button>';
  if (!gateT) gateT = setInterval(gatePoll, 6000);
}

async function gatePoll() {
  const u = auth.currentUser;
  if (!u || $('#gate').style.display === 'none') return;
  try { await u.reload(); } catch (e) {}
  route(auth.currentUser, true);
}

async function recheck() {
  const u = auth.currentUser; if (!u) return;
  try { await u.reload(); await u.getIdToken(true); } catch (e) {}
  const s = await route(auth.currentUser);
  if (s === 'wait') toast('Trưởng khoa chưa duyệt tài khoản này, vui lòng đợi', 4000);
  else if (s === 'blocked') toast('Tài khoản đã bị từ chối', 4000);
}

async function resendVerify() {
  try { await auth.currentUser.sendEmailVerification(); toast('Đã gửi lại email xác minh', 3000, true); }
  catch (e) { toast(vn(e)); }
}

let lastAct = Date.now();
['mousemove', 'keydown', 'click', 'touchstart'].forEach(e => addEventListener(e, () => lastAct = Date.now(), { passive: true }));
setInterval(() => {
  if (!fbOK || !user.uid || !$('#aol').checked) return;
  const i = Date.now() - lastAct;
  if (i > 15 * 60000) logout();
  else if (i > 14 * 60000) toast('Sắp tự đăng xuất do không hoạt động');
}, 20000);

function enter(u) {
  user = u; $('#login').style.display = 'none';
  $('#who').textContent = u.name + ' · ' + ROLE[u.role];
  $('#nv-users').style.display = u.role === 'doctor' ? '' : 'none';
  $$('.btns button').forEach(b => b.classList.toggle('ro', !can('ctl')));
  ['#btn-add-pt', '#btn-new-sh'].forEach(s => { const e = $(s); if (e) e.disabled = !can('ctl'); });
  ['#btn-th-save', '#btn-th-reset', '#btn-preset-gsp', '#btn-preset-vac'].forEach(s => { const e = $(s); if (e) e.disabled = !can('cfg'); });
  uev('Đăng nhập: ' + u.name + ' (' + ROLE[u.role] + ')');
  startSync(); renderPresence(); medSchBuild(); go('overview');
  if (u.role === 'doctor') { usCount(); apCard(); }
  if (!client && $('#url').value.trim() && $('#pre').value.trim() && typeof $('#conn').onclick === 'function') {
    $('#conn').onclick();
  }
}

async function logout() {
  if (fbOK && user.uid) {
    try { await withTimeout(fs.doc('config/presence').update({ [user.uid + '_' + TAB_ID]: firebase.firestore.FieldValue.delete() }), 2500); } catch (e) {}
    if (writerInfo.tab === TAB_ID) try { await withTimeout(fs.doc('config/writer').set({ uid: '', tab: '', name: '', at: 0 }), 2500); } catch (e) {}
  }
  if (fbOK && auth.currentUser) { try { await auth.signOut(); } catch (e) {} }
  location.reload();
}

function savePrefs() {
  if (fbOK && user.uid) fs.doc('users/' + user.uid).update({ prefs: { snd: $('#snd').checked, aol: $('#aol').checked, url: $('#url').value, pre: $('#pre').value } }).catch(() => {});
}

// ==================================================
// 4. MAY GHI CHINH & DANH SACH TRUC TUYEN
// ==================================================
let writerInfo = { uid: '', tab: '', name: '', at: 0 }, presenceMap = {};
let writerLoaded = false, bridgeLoaded = false;
const isWriter = () => cloud() && !bridgeOn() && ((writerInfo.uid === user.uid && writerInfo.tab === TAB_ID) || (writerLoaded && bridgeLoaded && Date.now() - (writerInfo.at || 0) > 120000));

function updateWriterUI() {
  const b = $('#wr-badge'); if (!b) return;
  if (!fbOK || !user.uid) { b.textContent = 'Chế độ cục bộ'; b.className = 'badge'; return; }
  if (bridgeOn()) { b.textContent = 'Cầu nối 24/7 ghi'; b.className = 'badge ok'; return; }
  if (!can('ctl')) { b.textContent = 'Khách (chỉ xem)'; b.className = 'badge'; return; }
  if (writerInfo.uid === user.uid && writerInfo.tab === TAB_ID) { b.textContent = '✍️ Máy ghi chính'; b.className = 'badge ok'; }
  else if (writerInfo.name && Date.now() - (writerInfo.at || 0) <= 120000) { b.textContent = '👁 Đồng bộ qua ' + writerInfo.name; b.className = 'badge warn'; }
  else { b.textContent = 'Đang nhận quyền ghi...'; b.className = 'badge'; }
}

function claimWriter() {
  if (!cloud() || bridgeOn() || !writerLoaded || !bridgeLoaded) return updateWriterUI();
  if (!writerInfo.uid || Date.now() - (writerInfo.at || 0) > 120000 || (writerInfo.uid === user.uid && writerInfo.tab === TAB_ID)) {
    writerInfo = { uid: user.uid, tab: TAB_ID, name: user.name, at: Date.now() };
    fs.doc('config/writer').set(writerInfo).catch(() => {});
  }
  updateWriterUI();
}

function beatPresence() {
  if (!fbOK || !user.uid) return;
  const now = Date.now(), key = user.uid + '_' + TAB_ID;
  const entry = { uid: user.uid, tab: TAB_ID, name: user.name, role: user.role, at: now };
  presenceMap[key] = entry;
  const patch = { [key]: entry };
  for (const k in presenceMap) {
    const p = presenceMap[k];
    if (k !== key && (!p || now - (p.at || 0) > 600000)) {
      patch[k] = firebase.firestore.FieldValue.delete();
      delete presenceMap[k];
    }
  }
  fs.doc('config/presence').set(patch, { merge: true }).catch(() => {});
  renderPresence();
}

function getOnlineStaff() {
  const now = Date.now(), map = {};
  if (fbOK && user.uid) {
    Object.values(presenceMap).forEach(p => {
      if (p && p.uid && now - (p.at || 0) < 150000 && p.role !== 'guest') {
        map[p.uid] = p;
      }
    });
  }
  if (user.role !== 'guest' && user.uid && !map[user.uid]) {
    map[user.uid] = { uid: user.uid, name: user.name, role: user.role };
  }
  return Object.values(map);
}

function renderPresence() {
  const now = Date.now(), active = [];
  if (fbOK && user.uid) {
    Object.values(presenceMap).forEach(p => { if (p && now - (p.at || 0) < 150000) active.push(p); });
  }
  if (!active.length) active.push({ uid: user.uid || 'local', tab: TAB_ID, name: user.name || 'Bạn', role: user.role });
  $('#on-cnt').textContent = active.length;
  $('#on-list').innerHTML = active.map(p => {
    const isW = !bridgeOn() && writerInfo.uid === p.uid && writerInfo.tab === p.tab && now - (writerInfo.at || 0) <= 120000;
    return `<div><span class="dot"></span><b>${esc(p.name)}</b> <span style="font-size:11px">(${ROLE[p.role] || ''})</span>${isW ? ' ✍️' : ''}</div>`;
  }).join('');
  updateWriterUI();
}

setInterval(beatPresence, 60000);
setInterval(claimWriter, 45000);

// ==================================================
// 5. DONG BO FIRESTORE
// ==================================================
function startSync() {
  if (!fbOK || !user.uid || synced) return; synced = true;
  fs.collection('alerts').orderBy('t', 'desc').limit(200).onSnapshot(q => {
    ALERTS = q.docs.map(d => ({ ...d.data(), docId: d.id, sev: normSev(d.data().sev) }));
    for (const k in ACT) delete ACT[k];
    ALERTS.filter(a => !a.end).forEach(a => {
      const k = a.id + '|' + a.msg;
      if (!ACT[k] || a.t > ACT[k].t) ACT[k] = a;
    });
    ver++; renderCallout(); render();
  }, fsWarn);
  fs.collection('events').orderBy('t', 'desc').limit(300).onSnapshot(q => { EV = q.docs.map(d => d.data()); render(); }, fsWarn);
  fs.collection('patients').onSnapshot(q => {
    if (q.empty && can('ctl') && !seeded) { seeded = true; PT.forEach((p, i) => cSet('patients/seed' + i, p)); }
    else if (!q.empty) { PT = q.docs.map(d => ({ ...d.data(), docId: d.id })); if (page === 'patients') ptT(); if (page === 'overview') rOv(); }
  }, fsWarn);
  fs.doc('config/thresholds').onSnapshot(d => { if (d.exists) { TH = Object.assign({}, TH0, d.data()); if (page === 'thresholds') thBuild(); } }, fsWarn);
  fs.doc('config/devices').onSnapshot(d => { if (d.exists) { Object.assign(CFG, d.data()); if (page === 'devices') dvBuild(); } }, fsWarn);
  fs.doc('config/medSchedule').onSnapshot(d => { if (d.exists && Array.isArray(d.data().list)) { MED_SCH = d.data().list; localStorage.hMedSch = JSON.stringify(MED_SCH); medSchBuild(); if (page === 'overview') rOv(); } }, fsWarn);
  fs.doc('config/writer').onSnapshot(d => { writerLoaded = true; if (d.exists) writerInfo = d.data(); claimWriter(); renderPresence(); }, fsWarn);
  fs.doc('config/presence').onSnapshot(d => { if (d.exists) { presenceMap = d.data() || {}; renderPresence(); } }, fsWarn);
  fs.doc('config/bridge').onSnapshot(d => { bridgeLoaded = true; bridgeAt = d.exists ? (d.data().lastSeen || 0) : 0; claimWriter(); renderPresence(); }, fsWarn);
  fs.doc('config/shift').onSnapshot(d => { if (d.exists) { const x = d.data(); if (x.start) shiftStart = x.start; if (x.note != null && document.activeElement !== $('#sh-note')) $('#sh-note').value = x.note; } }, fsWarn);
  beatPresence();
}

const AG = {};
function agg(id, j) {
  const m = Math.floor(Date.now() / 60000);
  let a = AG[id];
  if (a && a.m !== m) { flushAg(id); a = null; }
  if (!a) a = AG[id] = { m, k: {} };
  for (const k in j) {
    const v = j[k];
    if (typeof v !== 'number' || ['up', 'rst', 'rtc_hour', 'rtc_minute', 'rtc_second', 'temp_min', 'temp_max', 'hum_max', 'interval'].includes(k)) continue;
    const x = a.k[k] = a.k[k] || { s: 0, mn: 1e9, mx: -1e9, n: 0 };
    x.s += v; x.n++; x.mn = Math.min(x.mn, v); x.mx = Math.max(x.mx, v);
  }
}

function flushAg(id) {
  const a = AG[id]; if (!a || !isWriter()) return;
  const m = {};
  for (const k in a.k) { const x = a.k[k]; m[k] = { avg: +(x.s / x.n).toFixed(2), min: x.mn, max: x.mx, n: x.n }; }
  if (Object.keys(m).length) fs.doc(`readings/${id}/min/${a.m}`).set({ t: a.m * 60000, m }).catch(() => {});
}

addEventListener('beforeunload', () => {
  IDS.forEach(flushAg);
  if (fbOK && user.uid) {
    fs.doc('config/presence').update({ [user.uid + '_' + TAB_ID]: firebase.firestore.FieldValue.delete() }).catch(() => {});
    if (writerInfo.tab === TAB_ID) fs.doc('config/writer').set({ uid: '', tab: '', name: '', at: 0 }).catch(() => {});
  }
});

let bridgeAt = 0;
const bridgeOn = () => Date.now() - bridgeAt < 120000;
let HC = {};
async function loadHC(n) {
  if (!fbOK || user.uid == null) return;
  try {
    const q = await fs.collection(`readings/${n}/min`).where('t', '>=', Date.now() - 30 * 864e5).orderBy('t').limit(3000).get();
    HC[n] = {};
    q.docs.forEach(d => { const x = d.data(); for (const k in x.m) (HC[n][k] = HC[n][k] || []).push([x.t, x.m[k].avg, x.m[k].min, x.m[k].max, x.m[k].n]); });
    hD();
  } catch (e) {}
}

// ==================================================
// 6. QUAN LY TAI KHOAN & HO SO
// ==================================================
const AP = new URLSearchParams(location.search).get('duyet');
let APX = null, UM = {};

async function apCard() {
  if (!AP || user.role !== 'doctor') return; go('users');
  try {
    const d = await fs.doc('users/' + AP).get();
    if (!d.exists || d.data().role !== 'pending') return $('#ap').innerHTML = '<div class="card mut">Yêu cầu này đã được xử lý hoặc không còn tồn tại.</div>';
    const x = APX = d.data();
    $('#ap').innerHTML = `<div class="card al"><b>Yêu cầu đăng ký mới</b><div class="mt">Họ tên<b>${esc(x.name)}</b></div><div class="mt">Email<b>${esc(x.email)}</b></div><div class="mt">Khoa<b>${esc(x.dept)}</b></div><div class="mt">SĐT<b>${esc(x.phone)}</b></div><div class="mt">Email đã xác minh<b>${x.verified ? 'Có' : 'Chưa'}</b></div>
      <div class="row" style="margin-top:10px"><button onclick="apDo('guest')">Chấp nhận: Khách</button><button onclick="apDo('nurse')">Chấp nhận: Y tá</button><button class="g" onclick="apDo('blocked')">Từ chối (khóa)</button><button class="g" onclick="delUser('${AP}')">Xóa hồ sơ</button></div></div>`;
  } catch (e) {}
}

const stB = r => r === 'pending' ? '<span class="badge warn">⏳ Chờ duyệt</span>' : r === 'blocked' ? '<span class="badge bad">⛔ Đã từ chối</span>' : '<span class="badge ok">✔ Đã duyệt</span>';

async function apDo(r) {
  try {
    await fsW('update', 'users/' + AP, { role: r });
    const x = APX || {}, ok = r === 'guest' || r === 'nurse', c = ok ? 'var(--ok)' : 'var(--bad)', sv = await roleSaved(AP, r);
    uev(user.name + ' xử lý yêu cầu đăng ký ' + AP.slice(0, 6) + ' → ' + ROLE[r]);
    toast(ok ? '✔ Đã duyệt: ' + ROLE[r] : 'Đã từ chối (khóa)', 4000, ok);
    $('#ap').innerHTML = `<div class="card" style="border-color:${c}"><b style="color:${c}">${ok ? '✔ Đã duyệt' : '⛔ Đã từ chối'}</b><div class="mt">Họ tên<b>${esc(x.name)}</b></div><div class="mt">Email<b>${esc(x.email)}</b></div><div class="mt">Vai trò<b>${ROLE[r]}</b></div><div class="mt">Đã ghi lên máy chủ<b>${sv === true ? '✔ Có' : sv === false ? '✖ CHƯA (kiểm tra Rules)' : '? Không kiểm tra được'}</b></div></div>`;
    history.replaceState(null, '', location.pathname); usBuild(); usCount();
  } catch (e) { toast('Không duyệt được: ' + (e.code || e.message), 6000); }
}

async function delUser(id) {
  if (!confirm('Xóa hồ sơ tài khoản này? (Tài khoản đăng nhập vẫn còn trong Firebase Authentication.)')) return;
  const nm0 = (UM[id] || {}).name;
  try {
    await fsW('del', 'users/' + id); releaseName(nm0, id);
    uev(user.name + ' xóa hồ sơ tài khoản ' + id.slice(0, 6));
    toast('Đã xóa hồ sơ', 2500, true);
    if (id === AP) { $('#ap').innerHTML = ''; history.replaceState(null, '', location.pathname); }
    usBuild(); usCount();
  } catch (e) { toast('Không xóa được: ' + (e.code || e.message)); }
}

async function tidyUsers() {
  if (!fbOK || user.role !== 'doctor') return;
  if (!confirm('Gộp các hồ sơ trùng email thành 1 và đăng ký tên duy nhất cho từng người?')) return;
  $('#ap').innerHTML = '<div class="card mut">Đang gộp...</div>';
  const out = [], bad = [];
  try {
    let q = await fs.collection('users').get();
    const G = {};
    q.docs.forEach(d => { const x = { id: d.id, ...d.data() }, k = (x.email || '').trim().toLowerCase(); if (k) (G[k] = G[k] || []).push(x); });
    const PR = { nurse: 3, guest: 2, blocked: 1, pending: 0 };
    for (const em in G) {
      const g = G[em].sort((a, b) => (a.created || 0) - (b.created || 0)); if (g.length < 2) continue;
      const reg = g[0], keep = g.find(x => x.pw) || g.find(x => x.role === 'doctor') || reg;
      const role = em === OWNER_EMAIL ? 'doctor' : g.map(x => x.role).sort((a, b) => (PR[b] ?? -1) - (PR[a] ?? -1))[0];
      await fsW('update', 'users/' + keep.id, { name: reg.name || keep.name, phone: reg.phone || keep.phone || '', dept: reg.dept || keep.dept || '', role });
      for (const x of g) if (x.id !== keep.id) { await fsW('del', 'users/' + x.id); await releaseName(x.name, x.id); }
      out.push(`${em}: gộp ${g.length} hồ sơ thành 1 (tên "${reg.name}", vai trò ${ROLE[role] || role})`);
    }
    q = await fs.collection('users').get();
    const U = q.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (a.created || 0) - (b.created || 0));
    for (const x of U) {
      const k = nkey(x.name); if (!k) continue;
      const o = await restGet('names/' + k).catch(() => null);
      if (!o) await fsW('set', 'names/' + k, { uid: x.id, name: x.name, t: Date.now() });
      else if (o.uid !== x.id) { const o2 = U.find(y => y.id === o.uid); bad.push(`"${x.name}" (${x.email}) trùng tên với ${o2 ? o2.email : 'một người khác'}`); }
    }
  } catch (e) { out.push('Lỗi: ' + (e.code || e.message)); }
  $('#ap').innerHTML = `<div class="card" style="border-color:var(--ok)"><b style="color:var(--ok)">Kết quả gộp tài khoản</b>` + (out.map(t => `<div class="mt">${esc(t)}</div>`).join('') || '<div class="mt">Không có hồ sơ trùng email</div>') + (bad.length ? `<div class="mt" style="color:var(--warn)">Tên bị trùng:</div>` + bad.map(t => `<div class="mt">${esc(t)}</div>`).join('') : '<div class="mt">Mọi tên đều duy nhất</div>') + `</div>`;
  usBuild(); usCount();
}

async function delColl(path, label, prog) {
  let n = 0;
  for (let it = 0; it < 500; it++) {
    const q = await withTimeout(fs.collection(path).limit(400).get(), 15000);
    if (q.empty) break;
    try { const b = fs.batch(); q.docs.forEach(d => b.delete(d.ref)); await withTimeout(b.commit(), 10000); }
    catch (e) { if (e.code === 'permission-denied') throw e; const D = q.docs.map(d => d.ref.path); for (let i = 0; i < D.length; i += 20) await Promise.all(D.slice(i, i + 20).map(x => restW('del', x))); }
    n += q.size; prog('Đang xóa ' + label + ': ' + n + ' tài liệu...');
  }
  return n;
}

async function purgeData() {
  if (!fbOK || user.role !== 'doctor') return;
  if (prompt('XÓA TOÀN BỘ số đo, cảnh báo và sự kiện.\nGõ XOA để xác nhận:') !== 'XOA') return toast('Đã hủy, không xóa gì');
  const box = $('#ap'), prog = t => box.innerHTML = '<div class="card mut">' + esc(t) + '</div>', out = [];
  try {
    for (const id of IDS) out.push('Số đo ' + N[id].n + ': ' + await delColl('readings/' + id + '/min', 'số đo ' + N[id].n, prog));
    out.push('Cảnh báo: ' + await delColl('alerts', 'cảnh báo', prog));
    out.push('Sự kiện: ' + await delColl('events', 'sự kiện', prog));
    IDS.forEach(i => Hist[i] = {}); for (const k in AG) delete AG[k];
    ALERTS = []; EV = []; for (const k in ACT) delete ACT[k]; HC = {};
    ['hHist', 'hAL', 'hEV'].forEach(k => localStorage.removeItem(k)); ver++;
    uev(user.name + ' đã xóa toàn bộ dữ liệu số đo, cảnh báo, sự kiện');
    box.innerHTML = '<div class="card" style="border-color:var(--ok)"><b style="color:var(--ok)">✔ Đã xóa dữ liệu</b>' + out.map(t => '<div class="mt">' + esc(t) + ' tài liệu</div>').join('') + '</div>';
    renderCallout(); render();
  } catch (e) {
    box.innerHTML = '<div class="card al"><b>Xóa chưa xong</b><div class="mt">Lỗi<b>' + esc(e.code || e.message) + '</b></div></div>';
  }
}

async function usCount() {
  try {
    const q = await fs.collection('users').where('role', '==', 'pending').get();
    const b = $('#nb2'); b.textContent = q.size; b.style.display = q.size ? '' : 'none';
  } catch (e) {}
}

async function usBuild() {
  if (!fbOK || user.role !== 'doctor') return $('#us-t').textContent = 'Chỉ Trưởng khoa mới xem được danh sách.';
  const q = await fs.collection('users').get();
  const ord = { pending: 0, doctor: 1, nurse: 2, guest: 3, blocked: 4 };
  const L = q.docs.sort((a, b) => (ord[a.data().role] ?? 9) - (ord[b.data().role] ?? 9));
  const EC = {};
  L.forEach(d => { UM[d.id] = d.data(); const e = (d.data().email || '').toLowerCase(); EC[e] = (EC[e] || 0) + 1; });
  $('#us-t').innerHTML = '<table><thead><tr><th>Tên</th><th>Email</th><th>Xác minh</th><th>SĐT</th><th>Khoa</th><th>Đăng nhập gần nhất</th><th>Vai trò</th><th></th></tr></thead><tbody>' +
    L.map(d => {
      const x = d.data();
      if (d.id === user.uid) return `<tr><td>${esc(x.name)}</td><td>${esc(x.email)}</td><td>✔</td><td></td><td></td><td></td><td><b>Trưởng khoa</b></td><td></td></tr>`;
      return `<tr><td>${esc(x.name)}</td><td>${esc(x.email)}${EC[(x.email || '').toLowerCase()] > 1 ? ' <span class="badge bad">trùng email</span>' : ''}</td><td>${x.verified ? '✔' : '—'}</td><td>${esc(x.phone)}</td><td>${esc(x.dept)}</td><td>${x.lastLogin ? fT(x.lastLogin) : '--'}</td><td>${stB(x.role)}<br><select id="r-${d.id}">${['pending', 'guest', 'nurse', 'blocked'].map(r => `<option value="${r}" ${x.role === r ? 'selected' : ''}>${ROLE[r]}</option>`).join('')}</select></td><td><button onclick="setRole('${d.id}')">Lưu</button> <button class="g" onclick="delUser('${d.id}')">Xóa</button></td></tr>`;
    }).join('') + '</tbody></table>';
}

async function setRole(id) {
  if (id === user.uid) return toast('Không thể đổi vai trò của chính mình');
  const v = $('#r-' + id).value, nm = (UM[id] || {}).name || id.slice(0, 6);
  try {
    await fsW('update', 'users/' + id, { role: v });
    const sv = await roleSaved(id, v);
    uev(user.name + ' đổi vai trò tài khoản ' + id.slice(0, 6) + ' → ' + ROLE[v]);
    if (sv === false) toast('⚠ Lưu chưa lên máy chủ, kiểm tra Rules/kết nối rồi lưu lại', 8000);
    else toast(v === 'guest' || v === 'nurse' ? '✔ Đã duyệt ' + nm + ' → ' + ROLE[v] : v === 'blocked' ? 'Đã từ chối ' + nm : 'Đã chuyển ' + nm + ' về Chờ duyệt', 4000, v === 'guest' || v === 'nurse');
    usBuild(); usCount();
  } catch (e) { toast('Không lưu được: ' + (e.code || e.message), 6000); }
}

async function pfBuild() {
  if (!fbOK || !user.uid) { $('#pf').textContent = 'Cần đăng nhập bằng tài khoản thật để xem hồ sơ.'; return $('#pf-a').innerHTML = ''; }
  const d = await fs.doc('users/' + user.uid).get(), x = d.data() || {};
  $('#pf').innerHTML = `<div class="mt">Email<b>${esc(x.email)}</b></div><div class="mt">Vai trò<b>${ROLE[x.role] || ''}</b></div><div class="mt">Tạo lúc<b>${x.created ? fT(x.created) : '--'}</b></div>
    <div class="row" style="margin-top:10px"><input id="pf-n" value="${esc(x.name)}" placeholder="Họ tên"><input id="pf-p" value="${esc(x.phone)}" placeholder="Số điện thoại">
    <select id="pf-d">${DEPTS.map(o => `<option ${x.dept === o ? 'selected' : ''}>${o}</option>`).join('')}</select><button onclick="pfSave()">Lưu hồ sơ &amp; tuỳ chọn</button></div><div class="mut">Tuỳ chọn (còi, broker, prefix) lưu theo tài khoản.</div>`;
  if (auth.currentUser?.providerData.some(p => p.providerId === 'password')) {
    $('#pf').insertAdjacentHTML('beforeend', '<div class="row" style="margin-top:12px"><input id="pw0" type="password" placeholder="Mật khẩu hiện tại"><input id="pw1" type="password" placeholder="Mật khẩu mới"><input id="pw2" type="password" placeholder="Nhập lại mật khẩu mới"><button onclick="pfPw()">Đổi mật khẩu</button></div>');
  }
  try {
    const q = await fs.collection(`users/${user.uid}/activity`).orderBy('t', 'desc').limit(50).get();
    $('#pf-a').innerHTML = q.docs.map(a => `<div>${fT(a.data().t)} — ${esc(a.data().text)}</div>`).join('') || '<div>Chưa có hoạt động</div>';
  } catch (e) {}
}

async function pfPw() {
  const u = auth.currentUser, n1 = $('#pw1').value;
  if (n1.length < 6) return toast('Mật khẩu mới tối thiểu 6 ký tự');
  if (n1 !== $('#pw2').value) return toast('Hai mật khẩu mới không khớp');
  try {
    await u.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(u.email, $('#pw0').value));
    await u.updatePassword(n1); uev(user.name + ' đổi mật khẩu');
    toast('Đã đổi mật khẩu', 3000, true);
    ['pw0', 'pw1', 'pw2'].forEach(i => $('#' + i).value = '');
  } catch (e) { toast(vn(e)); }
}

async function pfSave() {
  try {
    const n = ($('#pf-n').value.trim() || user.name).replace(/\s+/g, ' ');
    if (n !== user.name) {
      const c = await claimName(n, user.uid);
      if (c === 'taken') return toast('Tên này đã có người dùng, hãy chọn tên khác', 5000);
      if (c !== 'ok') return toast('Không kiểm tra được tên, thử lại sau', 5000);
      releaseName(user.name, user.uid);
    }
    await fs.doc('users/' + user.uid).update({ name: n, phone: $('#pf-p').value.trim(), dept: $('#pf-d').value, prefs: { snd: $('#snd').checked, aol: $('#aol').checked, url: $('#url').value, pre: $('#pre').value } });
    user.name = n; $('#who').textContent = n + ' · ' + ROLE[user.role]; beatPresence();
    toast('Đã lưu hồ sơ', 3000, true);
  } catch (e) { toast('Không lưu được'); }
}

function ev(text, type, manual) {
  const t = Date.now(); EV.unshift({ t, text, type: type || '' }); if (EV.length > 400) EV.pop();
  const isAuto = /^(🔴|🟠|🟡|✔|💊)/.test(text);
  if (manual || (!isAuto && cloud()) || (isAuto && isWriter())) {
    cSet('events/' + Math.floor(t / 1000) + '_' + hh(text), { t, text, type: type || '', by: user.name });
  }
}
function uev(text, type) {
  ev(text, type, true);
  if (cloud()) fs.doc(`users/${user.uid}/activity/${Date.now()}`).set({ t: Date.now(), text }).catch(() => {});
}

// ==================================================
// 7. KHOI TAO SIDEBAR & TRANG NODE IOT
// ==================================================
IDS.forEach(id => {
  const o = N[id];
  $('#nv-nodes').insertAdjacentHTML('beforeend', `<div class="nav" data-p="${id}">${o.ic} ${o.n}</div>`);
  const nm = o.m.filter(x => !NON_CHART_KEYS.has(x[0]) && !x[4]).map(x => `<option value="${x[0]}">${x[1]}</option>`).join('');
  const extraCard = id === 'pharmacy' ? `
    <div class="card">
      <div class="row" style="justify-content:space-between;margin-bottom:8px">
        <b>⏰ Lịch nhắc uống thuốc &amp; Tuân thủ từng cữ (đồng bộ ESP32)</b>
        <div class="row" style="margin:0;gap:6px">
          <span class="compliance-pill" id="med-compliance-badge">Tuân thủ hôm nay: --</span>
          <span class="badge ok" id="next-dose-badge">Đang tính cữ tiếp theo...</span>
        </div>
      </div>
      <div class="row btns">
        <input type="time" id="med-new-time" value="08:00">
        <input type="text" id="med-new-drug" placeholder="Tên thuốc / Ghi chú cữ uống (VD: Paracetamol 500mg)" style="flex:1;min-width:180px">
        <button onclick="addMedDose()">+ Thêm giờ</button>
        <button class="g" onclick="syncMedSch(true)">📡 Lưu &amp; gửi xuống ESP32</button>
      </div>
      <table>
        <thead><tr><th>Khung giờ</th><th>Tên thuốc / Cữ uống</th><th>Trạng thái hôm nay</th><th>Cảnh báo trước</th><th>Nhắc tối đa</th><th></th></tr></thead>
        <tbody id="med-sch-t"></tbody>
      </table>
      <div class="mut" style="margin-top:8px">Đèn vàng sáng trước 30 phút • Đèn đỏ + còi kêu đúng giờ tối đa 10 phút • Đưa tay vào cảm biến IR để xác nhận đã lấy thuốc.</div>
    </div>` : (id === 'fall' ? `<div id="fall-detail-card"></div>` : '');

  $('#node-pages').insertAdjacentHTML('beforeend', `
    <section id="p-${id}">
      <h2>${o.ic} ${o.n} <span class="badge" id="b-${id}">offline</span></h2>
      <div class="grid" id="t-${id}">${o.m.map(x => `<div class="card kpi"><span>${x[1]}</span><b id="v-${id}-${x[0]}">--</b></div>`).join('')}</div>
      ${extraCard}
      <div class="card">
        <div class="row"><select id="ms-${id}" onchange="rNode('${id}')">${nm}</select><span class="mut">Biểu đồ 60 điểm gần nhất (di chuột để xem chi tiết)</span></div>
        <canvas id="cv-${id}"></canvas>
        <div class="row btns" style="margin:10px 0 0">${o.c.map((b, i) => `<button class="${i ? 'g' : ''}" onclick="cmd('${id}','${b[1]}',this)">${b[0]}</button>`).join('')}</div>
      </div>
    </section>`);
});

$('#h-n').innerHTML = IDS.map(i => `<option value="${i}">${N[i].n}</option>`).join('');
$$('.nav[data-p]').forEach(e => e.onclick = () => go(e.dataset.p));

function go(p) {
  page = p;
  $$('section').forEach(s => s.classList.toggle('on', s.id === 'p-' + p));
  $$('.nav[data-p]').forEach(e => e.classList.toggle('on', e.dataset.p === p));
  if (p === 'history') hInit();
  if (p === 'thresholds') thBuild();
  if (p === 'devices') dvBuild();
  if (p === 'patients') ptT();
  if (p === 'alerts') alT();
  if (p === 'users') usBuild();
  if (p === 'profile') pfBuild();
  if (p === 'pharmacy') medSchBuild();
  render();
}

// ==================================================
// 8. TU THUOC GSP: LICH UONG THUOC & TUAN THU
// ==================================================
function getDoseStatusInfo(idx, dose, hwArr) {
  const now = new Date(), cur = now.getHours() * 60 + now.getMinutes();
  const dm = dose.h * 60 + dose.m;
  const hw = Array.isArray(hwArr) && hwArr[idx] != null ? hwArr[idx] : null;
  if (hw === 1) return { code: 1, html: '<span class="badge ok">✅ Đã lấy</span>' };
  if (hw === 2) return { code: 2, html: '<span class="badge bad">⚠️ Bỏ lỡ</span>' };
  if (cur >= dm && cur < dm + 10) return { code: 0, html: '<span class="badge p1">🔴 Đang nhắc</span>' };
  const diff = dm - cur;
  const wrapDiff = diff < 0 ? diff + 1440 : diff;
  if (wrapDiff > 0 && wrapDiff <= 30) return { code: 0, html: '<span class="badge warn">🟡 Sắp đến giờ</span>' };
  if (cur >= dm + 10 && hw == null) return { code: 0, html: '<span class="badge">⏳ Chưa rõ (offline)</span>' };
  return { code: 0, html: '<span class="badge">⏳ Chưa đến giờ</span>' };
}

function getMedCompliance() {
  const hwArr = S.pharmacy?.doseSt;
  let due = 0, taken = 0;
  MED_SCH.forEach((x, i) => {
    const hw = Array.isArray(hwArr) && hwArr[i] != null ? hwArr[i] : null;
    if (hw === 1) { due++; taken++; }
    else if (hw === 2) { due++; }
  });
  return { due, taken, pct: due ? Math.round((taken / due) * 100) : null };
}

function medSchBuild() {
  const tb = $('#med-sch-t'); if (!tb) return;
  MED_SCH.sort((a, b) => (a.h * 60 + a.m) - (b.h * 60 + b.m));
  const dis = can('ctl') ? '' : 'disabled';
  const hwArr = S.pharmacy?.doseSt;
  tb.innerHTML = MED_SCH.map((x, i) => {
    const st = getDoseStatusInfo(i, x, hwArr);
    return `<tr>
      <td><b>${pad2(x.h)}:${pad2(x.m)}</b></td>
      <td>${esc(x.drug || 'Cữ uống thuốc')}</td>
      <td>${st.html}</td>
      <td>30 phút (LED Vàng)</td>
      <td>10 phút (LED Đỏ + Còi)</td>
      <td><button class="g" ${dis} onclick="delMedDose(${i})">Xóa</button></td>
    </tr>`;
  }).join('') || '<tr><td colspan="6">Chưa có lịch uống thuốc nào</td></tr>';
  const cp = $('#med-compliance-badge');
  if (cp) {
    const c = getMedCompliance();
    cp.textContent = c.due ? `Tuân thủ hôm nay: ${c.taken}/${c.due} (${c.pct}%)` : 'Tuân thủ hôm nay: --';
  }
  updateNextDoseBadge();
}

function updateNextDoseBadge() {
  const el = $('#next-dose-badge'); if (!el) return;
  if (!MED_SCH.length) { el.textContent = 'Chưa đặt lịch'; return; }
  const now = new Date(), cur = now.getHours() * 60 + now.getMinutes();
  let next = MED_SCH.find(x => (x.h * 60 + x.m) >= cur);
  let diff = 0;
  if (next) diff = (next.h * 60 + next.m) - cur;
  else { next = MED_SCH[0]; diff = (24 * 60 - cur) + (next.h * 60 + next.m); }
  const h = Math.floor(diff / 60), m = diff % 60;
  el.textContent = `Cữ tiếp theo: ${pad2(next.h)}:${pad2(next.m)} (còn ${h ? h + 'h ' : ''}${m}p)`;
}

function addMedDose() {
  if (!can('ctl')) return toast('Khách không được chỉnh lịch uống thuốc');
  const tv = $('#med-new-time').value; if (!tv) return toast('Chọn giờ uống thuốc');
  const [h, m] = tv.split(':').map(Number);
  if (MED_SCH.some(x => x.h === h && x.m === m)) return toast(`Khung giờ ${pad2(h)}:${pad2(m)} đã tồn tại`);
  if (MED_SCH.length >= 10) return toast('Tối đa 10 cữ uống mỗi ngày');
  const drug = $('#med-new-drug').value.trim() || `Cữ ${pad2(h)}:${pad2(m)}`;
  MED_SCH.push({ h, m, drug });
  $('#med-new-drug').value = '';
  syncMedSch(true);
}

function delMedDose(i) {
  if (!can('ctl')) return toast('Khách không được xóa lịch');
  MED_SCH.splice(i, 1);
  syncMedSch(true);
}

function syncMedSch(notify) {
  MED_SCH.sort((a, b) => (a.h * 60 + a.m) - (b.h * 60 + b.m));
  localStorage.hMedSch = JSON.stringify(MED_SCH);
  cSet('config/medSchedule', { list: MED_SCH });
  sendCfg('pharmacy');
  medSchBuild();
  if (notify) {
    uev(`${user.name} cập nhật lịch uống thuốc (${MED_SCH.length} cữ/ngày)`);
    toast(client?.connected ? '✔ Đã lưu lịch & gửi xuống ESP32 tủ thuốc' : '✔ Đã lưu lịch (chưa kết nối MQTT nên chưa gửi xuống ESP32)', 3500, true);
  }
}

// ==================================================
// 9. DU LIEU, CANH BAO TRIAGE & DIEU PHOI TOI GIAN
// ==================================================
const online = id => {
  if (stat[id] === 'offline' && (!seen[id] || (statAt[id] || 0) >= seen[id])) return false;
  const ttl = Math.max(15000, (CFG[id] || 2) * 3000);
  if (seen[id] && Date.now() - seen[id] < ttl) return true;
  return stat[id] === 'online' && !statRetain[id] && !!statAt[id] && (Date.now() - statAt[id] < ttl);
};

function mkAlert(id, msg, sev) {
  const k = id + '|' + msg; if (ACT[k]) return;
  const lv = normSev(sev);
  const t = Date.now();
  const r = {
    t, id, msg, sev: lv, ack: null, end: null,
    assignedTo: null, assignedBy: null, assignedAt: null, dispatchNote: '', dispatchAck: false,
    docId: id + '_' + hh(msg) + '_' + t
  };
  ALERTS.unshift(r);
  if (isWriter()) cSet('alerts/' + r.docId, { t, id, msg, sev: lv, end: null, ack: null });
  if (ALERTS.length > 300) ALERTS.pop();
  ACT[k] = r; ver++;
  const icon = lv === 'p1' ? '🔴' : (lv === 'p2' ? '🟠' : '🟡');
  const bed = bedOf(id);
  ev(`${icon} [${SEV_SHORT[lv]}] ${N[id].n}${bed ? ' (' + bed + ')' : ''}: ${msg}`, lv === 'p3' ? '' : 'bad');
  beep(lv);
}

function clAlert(k) {
  const r = ACT[k]; if (!r) return;
  const end = Date.now();
  ALERTS.forEach(a => {
    if (!a.end && (a.id + '|' + a.msg) === k) {
      a.end = end;
      if (isWriter()) cSet('alerts/' + a.docId, { end });
    }
  });
  delete ACT[k]; ver++;
  ev(`✔ ${N[r.id].n}: hết "${r.msg}"`, 'ok');
}

function normalizeRoom(j) {
  if (('up' in j || 'co2' in j) && S.room) {
    if (!('temp' in j)) delete S.room.temp;
    if (!('hum' in j)) delete S.room.hum;
  }
  if (j.buzzer == null && j.fan != null) j.buzzer = j.fan;
  if (j.air_lv != null) j.airStr = AIR_LV_MAP[j.air_lv] || '--';
}

function normalizeVitals(j) {
  if (('finger' in j || 'up' in j) && S.vitals) {
    if (!('hr' in j)) delete S.vitals.hr;
    if (!('spo2' in j)) delete S.vitals.spo2;
    if (!('temp' in j)) delete S.vitals.temp;
  }
  if ('finger' in j) j.fingerStr = j.finger ? '🟢 Đã đặt tay' : '⚪ Chưa đặt tay';
  else if ('hr' in j || 'spo2' in j) j.fingerStr = '🟢 Đang đo';
  else if (j.alarm === 1) j.fingerStr = '⚠️ Chưa đặt tay (>10s)';
  else if ('up' in j) j.fingerStr = '⚪ Chờ đặt tay';
}

function normalizePharmacy(j) {
  if (('medSt' in j || 'up' in j) && S.pharmacy) {
    if (!('temp' in j)) delete S.pharmacy.temp;
    if (!('hum' in j)) delete S.pharmacy.hum;
  }
  if (j.medication_status != null && j.medSt == null) j.medSt = j.medication_status;
  if (j.ir_detected != null && j.ir == null) j.ir = j.ir_detected ? 1 : 0;
  if (j.led_status != null && j.led == null) j.led = j.led_status;
  if (j.rtc_hour != null && j.rtc_minute != null) {
    j.rtcStr = `${pad2(j.rtc_hour)}:${pad2(j.rtc_minute)}${j.rtc_second != null ? ':' + pad2(j.rtc_second) : ''}`;
  }
  if (j.temp_status != null) {
    j.tempStatusStr = TEMP_STATUS_MAP[j.temp_status] || String(j.temp_status);
  }
  if (j.temp_min != null && j.temp_max != null) {
    j.gspRangeStr = `${(+j.temp_min).toFixed(1)}–${(+j.temp_max).toFixed(1)}°C · ≤${j.hum_max != null ? (+j.hum_max).toFixed(0) : 75}%`;
  }
  if (j.medSt != null) {
    if (j.medSt === 2 && lastMedSt !== 2) {
      if (j.taken == null) j.taken = (S.pharmacy?.taken || 0) + 1;
      ev('💊 Bệnh nhân đã đưa tay lấy thuốc đúng giờ (IR xác nhận)', 'med');
    }
    lastMedSt = j.medSt;
  }
}

function getFallEnvInfo(d) {
  d = d || {};
  const hasTemp = typeof d.temp === 'number' && !isNaN(d.temp);
  if (d.fall) {
    if (d.urgency === 1 || (d.urgency == null && hasTemp && d.temp >= FALL_TEMP_HIGH)) {
      return {
        label: '☀️ Ngoài nắng (Nguy cấp)',
        detail: `Ngoài trời nắng nóng (≥ ${FALL_TEMP_HIGH}°C) — Mức NGUY CẤP`,
        sev: 'critical-hot',
        badgeClass: 'p1'
      };
    }
    if (d.urgency === 2 || (d.urgency == null && hasTemp && d.temp < FALL_TEMP_LOW)) {
      return {
        label: '❄️ Trời lạnh (Nguy cấp)',
        detail: `Ngoài trời đêm lạnh (< ${FALL_TEMP_LOW}°C) — Mức NGUY CẤP`,
        sev: 'critical-cold',
        badgeClass: 'p1'
      };
    }
    return {
      label: '🏠 Trong nhà (Tiêu chuẩn)',
      detail: `Môi trường tiêu chuẩn (${FALL_TEMP_LOW}°C – ${FALL_TEMP_HIGH}°C)`,
      sev: 'standard',
      badgeClass: 'warn'
    };
  }
  if (hasTemp) {
    if (d.temp >= FALL_TEMP_HIGH) {
      return {
        label: '☀️ Ngoài nắng (Chưa té)',
        detail: `Nhiệt độ ngoài trời ≥ ${FALL_TEMP_HIGH}°C — Chưa ghi nhận té`,
        sev: 'hot',
        badgeClass: 'warn'
      };
    }
    if (d.temp < FALL_TEMP_LOW) {
      return {
        label: '❄️ Trời lạnh (Chưa té)',
        detail: `Nhiệt độ ngoài trời < ${FALL_TEMP_LOW}°C — Chưa ghi nhận té`,
        sev: 'cold',
        badgeClass: 'warn'
      };
    }
    return {
      label: '🏠 Trong nhà / Bình thường',
      detail: 'Môi trường bình thường — Hiện tại an toàn',
      sev: 'ok',
      badgeClass: 'ok'
    };
  }
  return {
    label: '--',
    detail: 'Chưa có dữ liệu nhiệt độ BMP280',
    sev: 'none',
    badgeClass: ''
  };
}

function normalizeFall(j) {
  if (j.fall_type != null && j.type == null) j.type = j.fall_type;
  if (j.alarm != null && j.buzzer == null) j.buzzer = j.alarm;
  if (('fall' in j || 'up' in j) && !('temp' in j) && S.fall) delete S.fall.temp;
  const merged = Object.assign({}, S.fall || {}, j);
  const rawType = merged.type;
  if (merged.fall) {
    j.typeStr = (rawType && rawType !== 'NONE') ? (FALL_TYPE_MAP[rawType] || ('🔴 ' + rawType)) : '🔴 Té ngã';
  } else {
    j.typeStr = (merged.fall != null || rawType != null) ? '🟢 Không có' : '--';
  }
  j.envStr = getFallEnvInfo(merged).label;
}

function apply(id, j) {
  if (id === 'room') normalizeRoom(j);
  if (id === 'vitals') normalizeVitals(j);
  if (id === 'pharmacy') normalizePharmacy(j);
  if (id === 'fall') normalizeFall(j);
  const d = S[id] = Object.assign(S[id] || {}, j);
  seen[id] = Date.now(); everOn[id] = true; agg(id, j);
  for (const k in j) {
    if (typeof j[k] === 'number') {
      (Hist[id][k] = Hist[id][k] || []).push([Date.now(), j[k]]);
      if (Hist[id][k].length > 4000) Hist[id][k].shift();
    }
  }
  if (id === 'pharmacy') {
    if (d.taken != null) {
      if (lastTaken != null && d.taken > lastTaken && d.medSt !== 2) ev('💊 Lấy thuốc (lượt ' + d.taken + ')', 'med');
      lastTaken = d.taken;
    }
    if (page === 'pharmacy') medSchBuild();
  }
  const now = N[id].r(d).filter(Boolean), keys = now.map(a => id + '|' + a[0]);
  now.forEach(a => mkAlert(id, a[0], a[1]));
  Object.keys(ACT).filter(k => k.startsWith(id + '|') && !k.endsWith('|Mất kết nối') && !keys.includes(k)).forEach(clAlert);
  render();
}

function offCheck() {
  IDS.forEach(id => {
    const k = id + '|Mất kết nối';
    if (online(id)) { clAlert(k); return; }
    if (everOn[id]) mkAlert(id, 'Mất kết nối', 'p2');
  });
}

function cmd(id, v, btn) {
  if (!can('ctl')) return toast('Tài khoản Khách chỉ được xem');
  if (!client?.connected) return toast('Chưa kết nối MQTT Broker, không thể gửi lệnh!', 3500);
  const pre = $('#pre').value.trim();
  if (!pre) return toast('Thiếu Topic Prefix!', 3500);
  if (btn) { const old = btn.textContent; btn.disabled = true; btn.textContent = 'Đang gửi...'; setTimeout(() => { btn.disabled = false; btn.textContent = old; }, 1200); }
  uev(`${user.name} gửi lệnh ${v} → ${N[id].n}`);
  client.publish(`${pre}/${id}/cmd`, v);
}

function resetAllEsp32(btn) {
  if (!can('ctl')) return toast('Tài khoản Khách chỉ được xem');
  if (!client?.connected) return toast('Chưa kết nối MQTT Broker!', 3500);
  const pre = $('#pre').value.trim();
  if (!pre) return toast('Thiếu Topic Prefix!', 3500);
  if (!confirm('Gửi lệnh Reset (RESTART) tới cả 4 ESP32?')) return;
  if (btn) { const old = btn.textContent; btn.disabled = true; btn.textContent = 'Đang gửi...'; setTimeout(() => { btn.disabled = false; btn.textContent = old; }, 2000); }
  IDS.forEach(id => client.publish(`${pre}/${id}/cmd`, 'RESTART'));
  uev(`${user.name} gửi lệnh Reset tới cả 4 ESP32`);
  toast('🔄 Đã gửi lệnh Reset tới cả 4 ESP32', 3500, true);
}

function alertSyncPatch(item, extra) {
  return Object.assign({ t: item.t, id: item.id, msg: item.msg, sev: item.sev, end: item.end ?? null }, extra);
}

function claimAlert(docId) {
  if (!can('ctl')) return toast('Khách không được nhận sự cố');
  const item = ALERTS.find(a => a.docId === docId); if (!item) return;
  const now = Date.now();
  item.assignedTo = { uid: user.uid || 'local', name: user.name, role: user.role };
  item.assignedBy = user.name;
  item.assignedAt = item.assignedAt || now;
  item.dispatchAck = true;
  cSet('alerts/' + docId, alertSyncPatch(item, { assignedTo: item.assignedTo, assignedBy: item.assignedBy, assignedAt: item.assignedAt, dispatchAck: true }));
  ver++;
  uev(`🏃 ${user.name} đang tới xử lý: ${N[item.id]?.n || item.id} – ${item.msg}`);
  toast(`✔ Đã nhận sự cố: ${item.msg}`, 3000, true);
  renderCallout(); alT(); render();
}

function openDispatch(docId) {
  if (!can('cfg')) return toast('Chỉ Trưởng khoa được điều phối nhân sự');
  const item = ALERTS.find(a => a.docId === docId); if (!item) return;
  dispatchDocId = docId;
  const bed = bedOf(item.id);
  $('#dp-info').textContent = `[${SEV_SHORT[normSev(item.sev)]}] ${N[item.id]?.n || item.id}${bed ? ' — ' + bed : ''} · ${item.msg}`;
  const staffList = getOnlineStaff();
  const selEl = $('#dp-user');
  if (staffList.length) {
    selEl.innerHTML = staffList.map(p => `<option value="${esc(p.uid)}" data-name="${esc(p.name)}" data-role="${esc(p.role)}">${esc(p.name)} (${ROLE[p.role] || ''})</option>`).join('');
  } else {
    selEl.innerHTML = '<option value="">Chưa có nhân sự trực tuyến</option>';
  }
  $('#dp-note').value = item.dispatchNote || '';
  $('#dispatch-modal').style.display = 'grid';
}

function closeDispatch() {
  $('#dispatch-modal').style.display = 'none';
  dispatchDocId = null;
}

function confirmDispatch() {
  if (!can('cfg') || !dispatchDocId) return;
  const item = ALERTS.find(a => a.docId === dispatchDocId); if (!item) return closeDispatch();
  const selEl = $('#dp-user');
  const opt = selEl.options[selEl.selectedIndex];
  if (!opt || !opt.value) return toast('Chưa chọn nhân sự trực tuyến');
  const assignedTo = { uid: opt.value, name: opt.dataset.name || opt.textContent, role: opt.dataset.role || 'nurse' };
  const note = $('#dp-note').value.trim();
  const now = Date.now();
  item.assignedTo = assignedTo;
  item.assignedBy = user.name;
  item.assignedAt = now;
  item.dispatchNote = note;
  item.dispatchAck = false;
  cSet('alerts/' + item.docId, alertSyncPatch(item, { assignedTo, assignedBy: user.name, assignedAt: now, dispatchNote: note, dispatchAck: false }));
  ver++;
  uev(`📢 ${user.name} điều phối ${assignedTo.name} xử lý: ${N[item.id]?.n || item.id} – ${item.msg}${note ? ' (' + note + ')' : ''}`);
  toast(`✔ Đã điều phối ${assignedTo.name}`, 3000, true);
  closeDispatch(); renderCallout(); alT(); render();
}

function ackDispatch(docId) {
  const item = ALERTS.find(a => a.docId === docId); if (!item) return;
  item.dispatchAck = true;
  cSet('alerts/' + docId, alertSyncPatch(item, { dispatchAck: true }));
  ver++;
  uev(`🏃 ${user.name} xác nhận nhận lệnh điều phối: ${N[item.id]?.n || item.id}`);
  toast('✔ Đã xác nhận đang tới', 2500, true);
  renderCallout(); render();
}

function renderCallout() {
  const box = $('#callout-banner'); if (!box) return;
  if (!user.uid && user.role !== 'doctor') { box.style.display = 'none'; return; }
  const mine = ALERTS.find(a => !a.end && !a.ack && a.assignedTo && a.assignedTo.uid === user.uid && !a.dispatchAck);
  if (!mine) { box.style.display = 'none'; return; }
  if (!seenCallouts.has(mine.docId)) {
    seenCallouts.add(mine.docId);
    beepCallout();
  }
  const bed = bedOf(mine.id);
  box.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
      <b>📢 LỆNH ĐIỀU PHỐI KHẨN</b>
      <span class="badge ${normSev(mine.sev)}">${SEV_SHORT[normSev(mine.sev)]}</span>
    </div>
    <div style="margin:6px 0;font-size:13.5px">
      <b>${esc((N[mine.id] || {}).n || mine.id)}</b>${bed ? ' — ' + esc(bed) : ''}<br>
      ${esc(mine.msg)}
      ${mine.dispatchNote ? `<div class="mut" style="margin-top:3px">Chỉ đạo: <i>"${esc(mine.dispatchNote)}"</i></div>` : ''}
      <div class="mut" style="margin-top:2px">Từ: ${esc(mine.assignedBy || 'Trưởng khoa')}</div>
    </div>
    <div class="row" style="margin:8px 0 0">
      <button class="btn-sm" onclick="ackDispatch('${mine.docId}')">🏃 Đã nhận &amp; đang tới</button>
      <button class="btn-sm btn-ok" onclick="ackA('${mine.docId}')">✔ Xử lý xong</button>
    </div>`;
  box.style.display = 'block';
}

function ackA(docId) {
  if (!can('ctl')) return toast('Khách không được xác nhận');
  const item = ALERTS.find(a => a.docId === docId); if (!item) return;
  const note = prompt('Ghi chú xử lý (bỏ trống nếu không cần):', ''); if (note === null) return;
  item.ack = { by: user.name + ' (' + ROLE[user.role] + ')', at: Date.now(), note: note.trim() };
  cSet('alerts/' + docId, alertSyncPatch(item, { ack: item.ack }));
  ver++;
  uev(`${user.name} xác nhận: ${(N[item.id] || {}).n || item.id} – ${item.msg}${item.ack.note ? ' (' + item.ack.note + ')' : ''}`, 'ok');
  toast('✔ Đã xác nhận xử lý xong', 2500, true);
  renderCallout(); alT(); render();
}

// ==================================================
// 10. RENDER & BIEU DO
// ==================================================
const TH_MAP = {
  'room.temp': ['rTmin', 'rTmax'], 'room.co2': ['co2'],
  'vitals.hr': ['hrMin', 'hrMax'], 'vitals.spo2': ['spo2'], 'vitals.temp': ['fever'],
  'pharmacy.temp': ['pTmin', 'pTmax'], 'pharmacy.hum': ['pHmax']
};

function fmt(x, v) {
  if (v == null) return '--';
  if (x[4]) return x[4][v] ?? '--';
  return typeof v === 'string' ? v : (+v).toFixed(x[3]) + (x[2] ? ' ' + x[2] : '');
}

function drawC(cv, pts, col, thKeys, hoverX) {
  const w = cv.width = cv.clientWidth || 600, h = cv.height = cv.clientHeight || 175, g = cv.getContext('2d');
  g.clearRect(0, 0, w, h); cv._plot = { pts, col, thKeys };
  if (!cv._bind) {
    cv._bind = true;
    cv.addEventListener('mousemove', e => { const r = cv.getBoundingClientRect(); if (cv._plot) drawC(cv, cv._plot.pts, cv._plot.col, cv._plot.thKeys, e.clientX - r.left); });
    cv.addEventListener('mouseleave', () => { if (cv._plot) drawC(cv, cv._plot.pts, cv._plot.col, cv._plot.thKeys, null); });
  }
  if (pts.length < 2) { g.fillStyle = '#888'; g.font = '12px sans-serif'; g.fillText('Chưa đủ dữ liệu', 10, 20); return; }
  if (pts.length > 400) { const s = Math.ceil(pts.length / 400); pts = pts.filter((_, i) => i % s === 0); }
  const thVals = (thKeys || []).map(k => TH[k]).filter(v => typeof v === 'number' && !isNaN(v));
  const ys = pts.map(p => p[1]).concat(thVals), mn = Math.min(...ys), mx = Math.max(...ys), rg = (mx - mn) || 1, t0 = pts[0][0], tr = (pts[pts.length - 1][0] - t0) || 1;
  const xOf = t => 38 + (t - t0) / tr * (w - 48), yOf = v => h - 20 - (v - mn) / rg * (h - 36);

  thVals.forEach(tv => {
    const y = yOf(tv); g.save(); g.strokeStyle = '#f59e0b88'; g.setLineDash([4, 4]); g.lineWidth = 1;
    g.beginPath(); g.moveTo(38, y); g.lineTo(w - 10, y); g.stroke();
    g.fillStyle = '#f59e0b'; g.font = '10px sans-serif'; g.fillText('Ngưỡng ' + tv, w - 65, y - 3); g.restore();
  });

  g.strokeStyle = col; g.lineWidth = 2; g.beginPath();
  pts.forEach((p, i) => { const x = xOf(p[0]), y = yOf(p[1]); i ? g.lineTo(x, y) : g.moveTo(x, y); });
  g.stroke();

  g.fillStyle = '#888'; g.font = '11px sans-serif';
  g.fillText(mx.toFixed(1), 0, 14); g.fillText(mn.toFixed(1), 0, h - 20);
  const fShort = t => new Date(t).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  g.fillText(fShort(t0), 38, h - 4); g.fillText(fShort(pts[pts.length - 1][0]), w - 64, h - 4);

  if (hoverX != null) {
    let best = pts[0], bd = 1e9;
    pts.forEach(p => { const d = Math.abs(xOf(p[0]) - hoverX); if (d < bd) { bd = d; best = p; } });
    const bx = xOf(best[0]), by = yOf(best[1]);
    g.strokeStyle = '#8888'; g.lineWidth = 1; g.beginPath(); g.moveTo(bx, 10); g.lineTo(bx, h - 20); g.stroke();
    g.fillStyle = col; g.beginPath(); g.arc(bx, by, 4, 0, Math.PI * 2); g.fill();
    const txt = `${fShort(best[0])} • ${best[1].toFixed(2)}`, tw = g.measureText(txt).width + 12, tx = Math.min(Math.max(38, bx - tw / 2), w - tw - 6);
    g.fillStyle = '#10262bee'; g.fillRect(tx, 4, tw, 20); g.fillStyle = '#fff'; g.fillText(txt, tx + 6, 17);
  }
}

function render() {
  const unack = ALERTS.filter(a => !a.ack).length;
  $('#nb').textContent = unack; $('#nb').style.display = unack ? '' : 'none';
  renderNodePills();
  if (page === 'overview') rOv();
  else if (N[page]) rNode(page);
  else if (page === 'alerts') { if (ver !== shown) alT(); }
  else if (page === 'patients') ptD();
  else if (page === 'devices') dvU();
  else if (page === 'shift') rSh();
}

function renderNodePills() {
  const box = $('#node-pills'); if (!box) return;
  const shortN = { room: 'Phòng', vitals: 'Sinh hiệu', fall: 'Té ngã', pharmacy: 'Tủ thuốc' };
  box.innerHTML = IDS.map(id => {
    const on = online(id), w = worstSevForNode(id);
    const cls = w ? `al-${w}` : (on ? 'on' : '');
    const title = `${N[id].n}: ${on ? (w ? SEV_LABEL[w] : 'Online') : 'Offline'}`;
    return `<span class="node-pill ${cls}" onclick="go('${id}')" title="${esc(title)}"><span class="p-dot"></span>${N[id].ic} ${shortN[id]}</span>`;
  }).join('');
}

function worstSevForNode(id) {
  let w = null;
  Object.values(ACT).forEach(r => {
    if (r.id === id) {
      const lv = normSev(r.sev);
      if (!w || SEV_ORDER[lv] < SEV_ORDER[w]) w = lv;
    }
  });
  return w;
}

function renderTriage() {
  const box = $('#triage-list'); if (!box) return;
  const active = Object.values(ACT).sort((a, b) => {
    const d = SEV_ORDER[normSev(a.sev)] - SEV_ORDER[normSev(b.sev)];
    return d !== 0 ? d : (a.t - b.t);
  });
  if (!active.length) { box.innerHTML = ''; return; }
  const now = Date.now();
  box.innerHTML = active.map(a => {
    const lv = normSev(a.sev);
    const elapsed = now - a.t;
    const escalated = lv === 'p1' && !a.assignedTo && elapsed >= 60000;
    const bed = bedOf(a.id);
    const assignee = a.assignedTo
      ? `<span>🏃 ${esc(a.assignedTo.name)} ${a.assignedAt ? '(' + fDur(a.assignedAt - a.t) + ')' : ''}</span>`
      : `<span style="color:var(--warn)">⏳ Chưa ai nhận</span>`;
    const btnClaim = !a.ack && can('ctl') && (!a.assignedTo || a.assignedTo.uid !== user.uid)
      ? `<button class="btn-sm" onclick="claimAlert('${a.docId}')">🏃 Tôi đang tới</button>` : '';
    const btnDispatch = !a.ack && can('cfg')
      ? `<button class="btn-sm g" onclick="openDispatch('${a.docId}')">📢 Điều phối</button>` : '';
    const btnAck = can('ctl') && !a.ack
      ? `<button class="btn-sm btn-ok" onclick="ackA('${a.docId}')">✔ Xử lý xong</button>`
      : (a.ack ? `<span class="badge ok">✔ ${esc(a.ack.by)} đã xử lý</span>` : '');
    return `
      <div class="triage-card sev-${lv}${escalated ? ' escalated' : ''}">
        <div class="triage-main">
          <div class="triage-top">
            <span class="badge ${lv}">${SEV_LABEL[lv]}</span>
            <b>${esc((N[a.id] || {}).n || a.id)}${bed ? ' · ' + esc(bed) : ''}</b>
            ${escalated ? '<span class="badge bad">QUÁ 60s CHƯA AI NHẬN</span>' : ''}
          </div>
          <div style="font-size:13.5px">${esc(a.msg)}</div>
          <div class="triage-meta">
            <span>Thời gian chờ: <span class="sla-timer" data-sla-start="${a.t}">${fDur(elapsed)}</span></span>
            ${assignee}
            ${a.dispatchNote ? `<span>Chỉ đạo: <i>"${esc(a.dispatchNote)}"</i></span>` : ''}
          </div>
        </div>
        <div class="triage-actions">${btnClaim}${btnDispatch}${btnAck}</div>
      </div>`;
  }).join('');
}

function renderBeds() {
  const box = $('#ov-beds'); if (!box) return;
  const ptCards = PT.map((p, i) => {
    const devs = (p.dev || []).filter(id => N[id]);
    const anyOn = devs.some(online);
    let worst = null;
    devs.forEach(id => {
      const w = worstSevForNode(id);
      if (w && (!worst || SEV_ORDER[w] < SEV_ORDER[worst])) worst = w;
    });
    const cls = worst ? `al-${worst}` : (anyOn ? '' : 'off');
    const stText = worst ? SEV_SHORT[worst] : (anyOn ? 'ổn định' : 'offline');
    const stCls = worst ? worst : (anyOn ? 'ok' : '');
    const metrics = devs.slice(0, 2).map(id => {
      const d = S[id] || {};
      const pick = id === 'fall'
        ? N[id].m.filter(x => ['fall', 'typeStr', 'envStr', 'temp'].includes(x[0]))
        : N[id].m.slice(0, 2);
      return pick.map(x => `<div class="mt">${x[1]}<b>${fmt(x, d[x[0]])}</b></div>`).join('');
    }).join('') || '<div class="mut">Chưa gắn thiết bị</div>';
    return `
      <div class="bed-card ${cls}">
        <div class="bed-head">
          <div>
            <div class="bed-title">🛏 Giường ${esc(p.bed)}</div>
            <div class="bed-sub">${esc(p.name)}</div>
          </div>
          <span class="badge ${stCls}">${stText}</span>
        </div>
        <div>${metrics}</div>
        <div class="bed-foot">
          <span class="rssi-pill">${devs.map(id => N[id].ic).join(' ')}</span>
          <button class="btn-sm g" onclick="sel=${i};go('patients')">Xem giường</button>
        </div>
      </div>`;
  });

  const areaCards = ['room', 'pharmacy'].map(id => {
    const o = N[id], d = S[id] || {}, on = online(id);
    const worst = worstSevForNode(id);
    const cls = worst ? `al-${worst}` : (on ? '' : 'off');
    const stText = worst ? SEV_SHORT[worst] : (on ? 'ổn định' : 'offline');
    const stCls = worst ? worst : (on ? 'ok' : '');
    const rows = o.m.slice(0, id === 'pharmacy' ? 4 : 3).map(x => `<div class="mt">${x[1]}<b>${fmt(x, d[x[0]])}</b></div>`).join('');
    return `
      <div class="bed-card ${cls}">
        <div class="bed-head">
          <div>
            <div class="bed-title">${o.ic} ${o.n}</div>
            <div class="bed-sub">Khu vực dùng chung</div>
          </div>
          <span class="badge ${stCls}">${stText}</span>
        </div>
        <div>${rows}</div>
        <div class="bed-foot">
          <span class="rssi-pill">📶 ${esc(fRssi(d.rssi))}</span>
          <button class="btn-sm g" onclick="go('${id}')">Chi tiết</button>
        </div>
      </div>`;
  });

  box.innerHTML = ptCards.concat(areaCards).join('');
}

function renderFallBoxHtml(showGoBtn) {
  const d = S.fall || {};
  const on = online('fall');
  const hasData = !!(seen.fall || S.fall);
  const env = getFallEnvInfo(d);
  const hasTemp = typeof d.temp === 'number' && !isNaN(d.temp);

  let boxCls = 'fall-box';
  let stBadge = '<span class="badge">Chưa có dữ liệu</span>';
  if (!on) {
    boxCls += ' off';
    if (hasData) stBadge = '<span class="badge warn">Offline (dữ liệu cũ)</span>';
  } else if (d.fall) {
    boxCls += ' alarm';
    stBadge = '<span class="badge p1">🚨 ĐANG BÁO ĐỘNG TÉ NGÃ</span>';
  } else if (env.sev === 'hot') {
    boxCls += ' hot';
    stBadge = '<span class="badge warn">☀️ An toàn (Ngoài nắng)</span>';
  } else if (env.sev === 'cold') {
    boxCls += ' cold';
    stBadge = '<span class="badge warn">❄️ An toàn (Trời lạnh)</span>';
  } else {
    stBadge = '<span class="badge ok">✔ An toàn</span>';
  }

  const typeVal = !hasData ? '--' : (d.typeStr || (d.fall ? '🔴 Té ngã' : '🟢 Không có'));
  const typeSub = !hasData
    ? 'Chờ dữ liệu từ ESP32 (node fall)'
    : (d.fall
      ? `Góc nghiêng ghi nhận: ${d.tilt != null ? d.tilt + '°' : '--'} · Còi: ${d.buzzer ? 'Đang kêu' : 'Tắt'}`
      : `Góc nghiêng hiện tại: ${d.tilt != null ? d.tilt + '°' : '--'} · Giường: ${d.bed === 1 ? 'Có người' : (d.bed === 0 ? 'Trống' : '--')}`);

  const tempVal = hasTemp ? `${d.temp.toFixed(1)} °C` : '--';
  const tempSub = !hasTemp
    ? 'Chưa đọc được cảm biến BMP280'
    : (d.temp >= FALL_TEMP_HIGH
      ? `Nắng nóng (≥ ${FALL_TEMP_HIGH}°C)`
      : (d.temp < FALL_TEMP_LOW ? `Trời lạnh (< ${FALL_TEMP_LOW}°C)` : `Bình thường (${FALL_TEMP_LOW}–${FALL_TEMP_HIGH}°C)`));

  const offBtn = (d.fall || d.buzzer)
    ? `<button class="btn-sm btn-danger" ${can('ctl') ? '' : 'disabled'} onclick="cmd('fall','OFF',this)">🔇 Tắt còi &amp; Reset</button>`
    : '';
  const goBtn = showGoBtn
    ? `<button class="btn-sm g" onclick="go('fall')">Chi tiết node</button>`
    : '';

  return `
    <div class="${boxCls}">
      <div class="fall-box-head">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <b>🚑 Kiểu té &amp; Môi trường ngoài trời (Node fall)</b>
          ${stBadge}
        </div>
        <div class="row" style="margin:0;gap:6px">${offBtn}${goBtn}</div>
      </div>
      <div class="fall-box-grid">
        <div class="fall-item">
          <span class="lbl">Kiểu té ngã</span>
          <b class="val">${esc(typeVal)}</b>
          <small class="sub">${esc(typeSub)}</small>
        </div>
        <div class="fall-item">
          <span class="lbl">Môi trường té</span>
          <b class="val">${esc(hasData ? env.label : '--')}</b>
          <small class="sub">${esc(hasData ? env.detail : 'Chờ dữ liệu từ ESP32')}</small>
        </div>
        <div class="fall-item">
          <span class="lbl">Nhiệt độ ngoài trời (BMP280)</span>
          <b class="val">${esc(tempVal)}</b>
          <small class="sub">${esc(tempSub)}</small>
        </div>
      </div>
    </div>`;
}

function getNextDoseText() {
  if (!MED_SCH.length) return '--';
  const now = new Date(), cur = now.getHours() * 60 + now.getMinutes();
  let next = MED_SCH.find(x => (x.h * 60 + x.m) >= cur);
  let diff = next ? ((next.h * 60 + next.m) - cur) : ((1440 - cur) + (MED_SCH[0].h * 60 + MED_SCH[0].m));
  if (!next) next = MED_SCH[0];
  const h = Math.floor(diff / 60), m = diff % 60;
  return `${pad2(next.h)}:${pad2(next.m)} (còn ${h ? h + 'h ' : ''}${m}p)`;
}

function renderOverviewNodes() {
  const box = $('#ov-nodes'); if (!box) return;
  const ctlDis = can('ctl') ? '' : 'disabled';
  box.innerHTML = IDS.map(id => {
    const o = N[id], d = S[id] || {}, on = online(id), w = worstSevForNode(id);
    const cls = w ? `al-${w}` : (on ? '' : 'off');
    const stText = !on ? 'offline' : (w ? SEV_SHORT[w] : 'online');
    const stCls = !on ? '' : (w ? w : 'ok');

    let body = '';
    if (id === 'room') {
      const pct = d.mq_pct != null ? Math.min(100, Math.max(0, d.mq_pct)) : 0;
      const lv = d.air_lv ?? 0;
      const mqVal = d.co2 != null ? `${d.co2}${d.mq_pct != null ? ' (' + d.mq_pct + '%)' : ''}` : '--';
      body = `
        <div class="mt">Nhiệt độ / Độ ẩm<b>${d.temp != null ? d.temp.toFixed(1) + '°C' : '--'} · ${d.hum != null ? d.hum.toFixed(0) + '%' : '--'}</b></div>
        <div class="mt">MQ-135<b>${mqVal}</b></div>
        <div class="air-bar"><div class="air-fill lv${lv}" style="width:${d.mq_pct != null ? pct : 0}%"></div></div>
        <div class="mt">Không khí<b>${esc(d.airStr || '--')}</b></div>
        <div class="mt">Còi phòng<b>${d.buzzer ? '🔴 Đang kêu' : (d.buzzer === 0 ? 'Tắt' : '--')}</b></div>`;
    } else if (id === 'vitals') {
      body = `
        <div class="mt">Nhịp tim / SpO₂<b>${d.hr != null ? d.hr + ' bpm' : '--'} · ${d.spo2 != null ? d.spo2 + '%' : '--'}</b></div>
        <div class="mt">Thân nhiệt<b>${d.temp != null ? d.temp.toFixed(1) + ' °C' : '--'}</b></div>
        <div class="mt">Cảm biến tay<b>${esc(d.fingerStr || '--')}</b></div>
        <div class="mt">Còi cảnh báo<b>${d.buzzer ? '🔴 Đang kêu' : (d.buzzer === 0 ? 'Tắt' : '--')}</b></div>`;
    } else if (id === 'fall') {
      const env = getFallEnvInfo(d);
      body = `
        <div class="mt">Trạng thái<b>${d.fall ? '🚨 TÉ NGÃ!' : (d.fall === 0 ? '🟢 An toàn' : '--')}</b></div>
        <div class="mt">Kiểu té / Góc<b>${esc(d.typeStr || '--')} · ${d.tilt != null ? d.tilt + '°' : '--'}</b></div>
        <div class="mt">Môi trường<b>${esc(seen.fall || S.fall ? env.label : '--')}</b></div>
        <div class="mt">Ngoài trời (BMP280)<b>${d.temp != null ? d.temp.toFixed(1) + ' °C' : '--'}</b></div>`;
    } else if (id === 'pharmacy') {
      const ledCls = d.led === 1 ? 'r' : (d.led === 2 ? 'y' : (d.led === 3 ? 'g' : ''));
      const ledTxt = LED_ST[d.led] || '--';
      body = `
        <div class="mt">Tủ thuốc (T / H)<b>${d.temp != null ? d.temp.toFixed(1) + '°C' : '--'} · ${d.hum != null ? d.hum.toFixed(1) + '%' : '--'}</b></div>
        <div class="mt">Giờ RTC / Cữ kế<b>${esc(d.rtcStr || '--')} · ${esc(getNextDoseText())}</b></div>
        <div class="mt">Uống thuốc<b>${MED_ST[d.medSt] || '--'}</b></div>
        <div class="mt">Lấy / Bỏ lỡ / LED<b>${d.taken ?? '--'} / ${d.missed ?? '--'} · ${ledCls ? `<span class="led-dot ${ledCls}"></span>` : ''}${esc(ledTxt.replace(/^[^\s]+\s/, ''))}</b></div>`;
    }

    const cmds = o.c.map((b, i) => `<button class="btn-sm ${i ? 'g' : ''}" ${ctlDis} onclick="cmd('${id}','${b[1]}',this)">${b[0]}</button>`).join('');
    return `
      <div class="node-card ${cls}">
        <div class="node-head">
          <div>
            <div class="node-title">${o.ic} ${o.n}</div>
            <div class="node-sub">📶 ${esc(fRssi(d.rssi))} · ⏱ ${fUp(d.up)}</div>
          </div>
          <span class="badge ${stCls}">${stText}</span>
        </div>
        <div class="node-body">${body}</div>
        <div class="node-foot">
          <div class="node-actions">${cmds}</div>
          <button class="btn-sm g" onclick="go('${id}')">Chi tiết →</button>
        </div>
      </div>`;
  }).join('');
}

function rOv() {
  const active = Object.values(ACT);
  const p1 = active.filter(a => normSev(a.sev) === 'p1').length;
  const p2 = active.filter(a => normSev(a.sev) === 'p2').length;
  const bn = $('#banner');
  bn.className = p1 ? 'bad' : (p2 ? 'p2' : (active.length ? 'p3' : ''));
  bn.innerHTML = active.length
    ? `<span>⚠ ${active.length} cảnh báo đang mở (P1: ${p1} · P2: ${p2} · P3: ${active.length - p1 - p2})</span>` +
      (Date.now() < snoozeUntil ? '<span class="badge warn">Đã tạm tắt còi</span>' : '<button class="g btn-sm" onclick="snoozeAlarm()">🔕 Tạm tắt còi 3’</button>')
    : '<span>✔ Toàn khoa ổn định — chưa ghi nhận bất trắc</span>';

  renderTriage();

  const on = IDS.filter(online).length;
  const comp = getMedCompliance();
  const outTemp = S.fall?.temp != null ? `${S.fall.temp.toFixed(1)}°C` : '--';
  const medKpi = comp.due
    ? `${comp.pct}% (${comp.taken}/${comp.due})`
    : (S.pharmacy?.taken != null ? `${S.pharmacy.taken} lượt` : '--');
  const K = [
    ['Cảnh báo chưa xử lý', ALERTS.filter(a => !a.ack).length],
    ['ESP32 online', on + '/4'],
    ['Tủ thuốc (T / H)', (S.pharmacy?.temp != null ? S.pharmacy.temp.toFixed(1) + '°C' : '--') + ' / ' + (S.pharmacy?.hum != null ? S.pharmacy.hum.toFixed(0) + '%' : '--')],
    ['Tuân thủ thuốc', medKpi],
    ['Nhiệt độ ngoài trời', outTemp],
    ['Cầu nối 24/7', bridgeOn() ? 'Online' : 'Tắt']
  ];
  $('#ov-k').innerHTML = K.map(k => `<div class="card kpi"><span>${k[0]}</span><b>${k[1]}</b></div>`).join('');
  const ovFall = $('#ov-fall');
  if (ovFall) ovFall.innerHTML = S.fall?.fall ? renderFallBoxHtml(true) : '';
  renderOverviewNodes();
  renderBeds();
  $('#ov-e').innerHTML = EV.slice(0, 8).map(e => `<div class="${e.type}">${fT(e.t)} — ${esc(e.text)}</div>`).join('') || '<div>Chưa có sự kiện</div>';
}

function rNode(id) {
  const d = S[id] || {}, o = N[id], worst = worstSevForNode(id);
  o.m.forEach(x => { const el = $(`#v-${id}-${x[0]}`); if (el) el.textContent = fmt(x, d[x[0]]); });
  if (id === 'fall') {
    const fc = $('#fall-detail-card');
    if (fc) fc.innerHTML = renderFallBoxHtml(false);
  }
  const b = $('#b-' + id);
  b.textContent = !online(id) ? 'offline' : (worst ? SEV_LABEL[worst] : 'ổn định');
  b.className = 'badge ' + (!online(id) ? '' : (worst ? worst : 'ok'));
  const mk = $('#ms-' + id).value;
  drawC($('#cv-' + id), (Hist[id][mk] || []).slice(-60), worst === 'p1' ? '#ef4444' : (worst === 'p2' ? '#f97316' : '#14b8a6'), TH_MAP[id + '.' + mk]);
}

// ==================================================
// 11. LICH SU & THONG KE
// ==================================================
function hInit() { hM(); hD(); loadHC($('#h-n').value); }
$('#h-n').onchange = () => { hM(); hD(); loadHC($('#h-n').value); };
['h-m', 'h-r', 'h-g'].forEach(i => $('#' + i).onchange = hD);

function hM() {
  const n = $('#h-n').value;
  $('#h-m').innerHTML = N[n].m.filter(x => !NON_CHART_KEYS.has(x[0]) && !x[4]).map(x => `<option value="${x[0]}">${x[1]}</option>`).join('') + '<option value="rssi">RSSI</option><option value="bat">Pin</option>';
}

function hRows() {
  const n = $('#h-n').value, m = $('#h-m').value, r = +$('#h-r').value, g = +$('#h-g').value, t0 = r ? Date.now() - r : 0;
  let p = (HC[n]?.[m] || []).filter(x => x[0] >= t0);
  const lt = p.length ? p[p.length - 1][0] : 0;
  p = p.concat((Hist[n][m] || []).filter(x => x[0] >= t0 && x[0] > lt + 60000).map(x => [x[0], x[1], x[1], x[1], 1]));
  if (!g) return p;
  const B = {};
  p.forEach(x => { const k = Math.floor(x[0] / g) * g, b = B[k] = B[k] || { s: 0, mn: 1e9, mx: -1e9, c: 0 }; b.s += x[1] * x[4]; b.c += x[4]; b.mn = Math.min(b.mn, x[2]); b.mx = Math.max(b.mx, x[3]); });
  return Object.keys(B).sort((a, b) => a - b).map(k => [+k, B[k].s / B[k].c, B[k].mn, B[k].mx, B[k].c]);
}

function hD() {
  const n = $('#h-n').value, m = $('#h-m').value, R = hRows();
  const all = R.reduce((a, r) => { a.s += r[1] * r[4]; a.c += r[4]; a.mn = Math.min(a.mn, r[2]); a.mx = Math.max(a.mx, r[3]); return a; }, { s: 0, c: 0, mn: 1e9, mx: -1e9 });
  $('#h-s').innerHTML = [['Min', all.c ? all.mn.toFixed(1) : '--'], ['Max', all.c ? all.mx.toFixed(1) : '--'], ['Trung bình', all.c ? (all.s / all.c).toFixed(1) : '--'], ['Số mẫu', all.c]].map(k => `<div class="card kpi"><span>${k[0]}</span><b>${k[1]}</b></div>`).join('');
  drawC($('#h-c'), R.map(r => [r[0], r[1]]), '#14b8a6', TH_MAP[n + '.' + m]);
  $('#h-t').innerHTML = R.slice(-40).reverse().map(r => `<tr><td>${fT(r[0])}</td><td>${r[1].toFixed(1)}</td><td>${r[2].toFixed(1)}</td><td>${r[3].toFixed(1)}</td><td>${r[4]}</td></tr>`).join('');
}

function dl(name, text) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + text], { type: 'text/plain;charset=utf-8' }));
  a.download = name; a.click();
}

function csv() {
  const R = hRows(); if (!R.length) return toast('Chưa có dữ liệu');
  dl(`${$('#h-n').value}_${$('#h-m').value}.csv`, 'thoi_diem,trung_binh,min,max,so_mau\n' + R.map(r => [new Date(r[0]).toISOString(), ...r.slice(1).map(v => +v.toFixed(2))].join(',')).join('\n'));
}

// ==================================================
// 12. BANG CANH BAO, NGUONG & PRESET GSP
// ==================================================
function alT() {
  shown = ver;
  $('#al-t').innerHTML = `<table><thead><tr><th>Thời điểm</th><th>Mức</th><th>Khu vực / Giường</th><th>Nội dung</th><th>Điều phối / Phản ứng</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>` +
    (ALERTS.map(a => {
      const lv = normSev(a.sev);
      const bed = bedOf(a.id);
      const respMs = a.assignedAt ? (a.assignedAt - a.t) : (a.ack?.at ? (a.ack.at - a.t) : null);
      const dpCol = a.assignedTo
        ? `🏃 ${esc(a.assignedTo.name)}${respMs != null ? `<br><span class="mut">Phản ứng: ${fDur(respMs)}</span>` : ''}${a.dispatchNote ? `<br><i class="mut">"${esc(a.dispatchNote)}"</i>` : ''}`
        : '<span class="mut">Chưa nhận</span>';
      const acts = a.ack
        ? esc(a.ack.by) + (a.ack.note ? '<br><i>"' + esc(a.ack.note) + '"</i>' : '') + '<br><span class="mut">' + fT(a.ack.at) + '</span>'
        : `<div class="row" style="margin:0;gap:4px">${can('ctl') && (!a.assignedTo || a.assignedTo.uid !== user.uid) ? `<button class="btn-sm" onclick="claimAlert('${a.docId}')">Tôi đang tới</button>` : ''}${can('cfg') ? `<button class="btn-sm g" onclick="openDispatch('${a.docId}')">Điều phối</button>` : ''}${can('ctl') ? `<button class="btn-sm btn-ok" onclick="ackA('${a.docId}')">Xác nhận</button>` : ''}</div>`;
      return `<tr>
        <td>${fT(a.t)}</td>
        <td><span class="badge ${lv}">${SEV_SHORT[lv]}</span></td>
        <td>${esc((N[a.id] || {}).n || a.id)}${bed ? `<br><span class="mut">${esc(bed)}</span>` : ''}</td>
        <td>${esc(a.msg)}</td>
        <td>${dpCol}</td>
        <td>${a.end ? 'Đã hết (' + fT(a.end) + ')' : '<b style="color:var(--bad)">Đang xảy ra</b>'}</td>
        <td>${acts}</td>
      </tr>`;
    }).join('') || '<tr><td colspan="7">Chưa có cảnh báo</td></tr>') + '</tbody></table>';
}

function thBuild() {
  $('#th-f').innerHTML = Object.keys(THL).map(k => `<label class="mut">${THL[k]}<br><input type="number" step="0.1" id="th-${k}" value="${TH[k]}" ${can('cfg') ? '' : 'disabled'} style="width:100%"></label>`).join('');
}

function applyPharmPreset(mode) {
  if (!can('cfg')) return toast('Chỉ Trưởng khoa được đổi chế độ bảo quản');
  if (mode === 'gsp') {
    TH.pTmin = 15; TH.pTmax = 30; TH.pHmax = 75;
  } else {
    TH.pTmin = 2; TH.pTmax = 8; TH.pHmax = 75;
  }
  localStorage.hTH = JSON.stringify(TH);
  cSet('config/thresholds', TH);
  thBuild();
  sendCfg('pharmacy');
  const label = mode === 'gsp' ? 'Thuốc thường GSP (15–30°C, ẩm ≤75%)' : 'Vắc-xin / Lạnh (2–8°C, ẩm ≤75%)';
  uev(`${user.name} chuyển chế độ tủ thuốc → ${label}`);
  toast(`✔ Đã áp dụng: ${label}`, 3500, true);
}

function saveTH() {
  if (!can('cfg')) return toast('Chỉ Trưởng khoa được chỉnh ngưỡng');
  Object.keys(THL).forEach(k => {
    const el = $('#th-' + k);
    if (el && el.value !== '' && !isNaN(+el.value)) TH[k] = +el.value;
  });
  localStorage.hTH = JSON.stringify(TH);
  cSet('config/thresholds', TH);
  IDS.forEach(sendCfg);
  uev(user.name + ' cập nhật ngưỡng cảnh báo');
  toast('Đã lưu ngưỡng', 3000, true);
}

function resetTH() {
  if (!can('cfg')) return toast('Chỉ Trưởng khoa được chỉnh ngưỡng');
  TH = Object.assign({}, TH0);
  localStorage.hTH = JSON.stringify(TH);
  cSet('config/thresholds', TH);
  thBuild();
  IDS.forEach(sendCfg);
  toast('Đã khôi phục ngưỡng mặc định (tủ thuốc GSP 15–30°C, ≤75%)', 3500, true);
}

function sendCfg(id) {
  if (!id || !N[id] || !client?.connected) return;
  const pre = $('#pre').value.trim();
  if (!pre) return;
  const payload = { interval: CFG[id] };
  if (id === 'room') payload.th = { rTmin: TH.rTmin, rTmax: TH.rTmax, co2: TH.co2 };
  else if (id === 'vitals') payload.th = { hrMin: TH.hrMin, hrMax: TH.hrMax, spo2: TH.spo2, fever: TH.fever };
  else if (id === 'pharmacy') {
    payload.th = { pTmin: TH.pTmin, pTmax: TH.pTmax, pHmax: TH.pHmax };
    payload.schedule = MED_SCH.map(x => ({ h: x.h, m: x.m }));
  }
  client.publish(`${pre}/${id}/config`, JSON.stringify(payload), { retain: true });
}

// ==================================================
// 13. THIET BI ESP32
// ==================================================
function dvBuild() {
  const dis = can('cfg') ? '' : 'disabled';
  $('#dv-t').innerHTML = IDS.map(id => `<tr><td>${N[id].ic} ${N[id].n}</td><td id="d-s-${id}"></td><td id="d-r-${id}"></td><td id="d-u-${id}"></td><td id="d-x-${id}"></td><td id="d-b-${id}"></td><td id="d-t-${id}"></td>
    <td><input type="number" min="1" value="${CFG[id]}" id="d-i-${id}" ${dis} style="width:60px"></td><td><button ${dis} onclick="setCfg('${id}')">Gửi</button></td></tr>`).join('');
  dvU();
}

function dvU() {
  IDS.forEach(id => {
    const d = S[id] || {}, on = online(id), s = (k, v) => { const e = $(`#d-${k}-${id}`); if (e) e.innerHTML = v; };
    s('s', `<span class="badge ${on ? 'ok' : 'bad'}">${on ? 'Online' : 'Offline'}</span>`);
    s('r', fRssi(d.rssi));
    s('u', fUp(d.up)); s('x', d.rst ?? '--');
    s('b', d.bat != null ? d.bat + ' %' : '--');
    s('t', seen[id] ? Math.round((Date.now() - seen[id]) / 1000) + 's trước' : '--');
  });
}

function setCfg(id) {
  if (!can('cfg')) return toast('Chỉ Trưởng khoa được đổi cấu hình');
  if (!client?.connected) return toast('Chưa kết nối MQTT Broker, không thể gửi cấu hình!', 3500);
  CFG[id] = +$('#d-i-' + id).value || 2;
  cSet('config/devices', { [id]: CFG[id] });
  sendCfg(id);
  uev(`${user.name} đặt chu kỳ ${CFG[id]}s cho ${N[id].n}`);
  toast('✔ Đã gửi cấu hình xuống ' + N[id].n, 3000, true);
}

// ==================================================
// 14. BENH NHAN & GIUONG
// ==================================================
function ptT() {
  $('#pt-t').innerHTML = `<table><thead><tr><th>Tên</th><th>Giường</th><th>Thiết bị đang gắn</th></tr></thead><tbody>` +
    PT.map((p, i) => `<tr class="cl" onclick="sel=${i};ptD()"><td>${esc(p.name)}</td><td>${esc(p.bed)}</td><td>${(p.dev || []).map(d => N[d] ? N[d].ic + ' ' + esc(N[d].n) : esc(d)).join(', ')}</td></tr>`).join('') + '</tbody></table>';
  ptD();
}

function ptD() {
  const p = PT[sel]; if (!p) return $('#pt-d').innerHTML = '';
  $('#pt-d').innerHTML = `<div class="row" style="justify-content:space-between;margin:0"><div><b>${esc(p.name)}</b> <span class="mut">— giường ${esc(p.bed)}</span></div>
    <div class="row" style="margin:0"><button class="g" ${can('ctl') ? '' : 'disabled'} onclick="editPt(${sel})">✏️ Sửa</button>${user.role === 'doctor' ? `<button class="g" style="color:var(--bad)" onclick="delPt(${sel})">🗑 Xóa</button>` : ''}</div></div>` +
    (p.dev || []).filter(id => N[id]).map(id => `<div style="margin-top:8px"><b>${N[id].ic} ${N[id].n}</b> <span class="badge ${online(id) ? 'ok' : ''}">${online(id) ? 'online' : 'offline'}</span>` + N[id].m.map(x => `<div class="mt">${x[1]}<b>${fmt(x, (S[id] || {})[x[0]])}</b></div>`).join('') + '</div>').join('');
}

function addPt() {
  if (!can('ctl')) return toast('Khách không được thêm');
  const name = prompt('Tên bệnh nhân:'); if (!name) return;
  const bed = prompt('Giường:', '104-A') || '';
  const dev = (prompt('Thiết bị gắn (room, vitals, fall, pharmacy; cách nhau dấu phẩy):', 'vitals') || '').split(',').map(s => s.trim()).filter(s => N[s]);
  const docId = String(Date.now()), p = { docId, name, bed, dev, by: user.name };
  PT.push(p); sel = PT.length - 1; cSet('patients/' + docId, p);
  uev(user.name + ' thêm bệnh nhân ' + name); ptT();
}

function editPt(i) {
  if (!can('ctl')) return toast('Khách không được sửa');
  const p = PT[i]; if (!p) return;
  const name = prompt('Tên bệnh nhân:', p.name); if (!name) return;
  const bed = prompt('Giường:', p.bed) || '';
  const dev = (prompt('Thiết bị gắn (room, vitals, fall, pharmacy):', (p.dev || []).join(', ')) || '').split(',').map(s => s.trim()).filter(s => N[s]);
  Object.assign(p, { name, bed, dev });
  if (p.docId) cSet('patients/' + p.docId, { name, bed, dev });
  uev(user.name + ' cập nhật bệnh nhân ' + name); ptT();
}

async function delPt(i) {
  if (user.role !== 'doctor') return toast('Chỉ Trưởng khoa được xóa hồ sơ bệnh nhân');
  const p = PT[i]; if (!p) return;
  if (!confirm('Xóa hồ sơ bệnh nhân "' + p.name + '"?')) return;
  if (fbOK && user.uid && p.docId) try { await fsW('del', 'patients/' + p.docId); } catch (e) { return toast('Không xóa được trên máy chủ: ' + (e.code || e.message)); }
  PT.splice(i, 1); sel = Math.max(0, sel - 1);
  uev(user.name + ' xóa hồ sơ bệnh nhân ' + p.name); ptT();
}

// ==================================================
// 15. CA TRUC (KEM THOI GIAN PHAN UNG TB & TUAN THU THUOC)
// ==================================================
const inShift = () => EV.filter(e => e.t >= shiftStart);
const alS = () => ALERTS.filter(a => a.t >= shiftStart);
let shNoteTimer = 0;

function calcAvgResponse(list) {
  const times = list.map(a => a.assignedAt ? (a.assignedAt - a.t) : (a.ack?.at ? (a.ack.at - a.t) : null)).filter(v => v != null && v >= 0);
  if (!times.length) return '--';
  const avg = times.reduce((s, x) => s + x, 0) / times.length;
  return fDur(avg);
}

function saveShNote() {
  const val = $('#sh-note').value;
  localStorage.hShNote = val;
  clearTimeout(shNoteTimer);
  shNoteTimer = setTimeout(() => cSet('config/shift', { start: shiftStart, note: val }), 800);
}

function rSh() {
  const A = alS();
  const comp = getMedCompliance();
  $('#sh-t').textContent = 'Bắt đầu ca: ' + fT(shiftStart);
  $('#sh-k').innerHTML = [
    ['P1 Nguy kịch', A.filter(a => normSev(a.sev) === 'p1').length],
    ['P2 Cần xử lý', A.filter(a => normSev(a.sev) === 'p2').length],
    ['Chưa xử lý', A.filter(a => !a.ack).length],
    ['Thời gian phản ứng TB', calcAvgResponse(A)],
    ['Tuân thủ thuốc hôm nay', comp.due ? `${comp.pct}% (${comp.taken}/${comp.due})` : '--']
  ].map(k => `<div class="card kpi"><span>${k[0]}</span><b>${k[1]}</b></div>`).join('');
  $('#sh-e').innerHTML = inShift().slice(0, 60).map(e => `<div class="${e.type}">${fT(e.t)} — ${esc(e.text)}</div>`).join('');
}

function newShift() {
  if (!can('ctl')) return toast('Khách không được đổi ca');
  shiftStart = Date.now(); localStorage.hSh = shiftStart; localStorage.hShNote = '';
  $('#sh-note').value = ''; cSet('config/shift', { start: shiftStart, note: '' });
  uev(user.name + ' bắt đầu ca mới'); rSh();
}

function exportShift() {
  const A = alS(), comp = getMedCompliance();
  const alertLines = A.map(a => {
    const respMs = a.assignedAt ? (a.assignedAt - a.t) : (a.ack?.at ? (a.ack.at - a.t) : null);
    return `${fT(a.t)} [${SEV_SHORT[normSev(a.sev)]}] ${(N[a.id] || {}).n || a.id} - ${a.msg}` +
      (a.assignedTo ? ` | Xử lý: ${a.assignedTo.name}` : '') +
      (respMs != null ? ` | Phản ứng: ${fDur(respMs)}` : '') +
      (a.ack?.note ? ` | Ghi chú: ${a.ack.note}` : '');
  }).join('\n');

  dl('tom_tat_ca_truc.txt',
    `TÓM TẮT CA TRỰC — SMART HOSPITAL MONITOR\n` +
    `Người lập: ${user.name} (${ROLE[user.role]})\n` +
    `Bắt đầu: ${fT(shiftStart)}\nKết thúc: ${fT(Date.now())}\n\n` +
    `P1 Nguy kịch: ${A.filter(a => normSev(a.sev) === 'p1').length}\n` +
    `P2 Cần xử lý: ${A.filter(a => normSev(a.sev) === 'p2').length}\n` +
    `P3 Lưu ý: ${A.filter(a => normSev(a.sev) === 'p3').length}\n` +
    `Chưa xử lý: ${A.filter(a => !a.ack).length}\n` +
    `Thời gian phản ứng TB: ${calcAvgResponse(A)}\n` +
    `Tuân thủ thuốc hôm nay: ${comp.due ? comp.pct + '% (' + comp.taken + '/' + comp.due + ')' : '--'}\n\n` +
    `Ghi chú bàn giao:\n${$('#sh-note').value}\n\n` +
    `Cảnh báo & Điều phối:\n${alertLines || '(Không có)'}\n\n` +
    `Sự kiện:\n` + inShift().map(e => fT(e.t) + ' - ' + e.text).join('\n'));
}

// ==================================================
// 16. KET NOI MQTT & VONG LAP CAP NHAT
// ==================================================
$('#conn').onclick = () => {
  if (client) client.end(true);
  const p = $('#pre').value.trim(), mu = $('#muser').value.trim(), mp = $('#mpass').value;
  if (!p) return toast('Vui lòng nhập Topic Prefix trước khi kết nối', 3500);
  IDS.forEach(id => { delete stat[id]; delete statAt[id]; delete statRetain[id]; delete everOn[id]; });
  localStorage.hpre = p; localStorage.hmuser = mu; savePrefs();
  $('#st').textContent = 'Đang kết nối...';
  const opts = { clientId: 'web-' + Math.random().toString(16).slice(2, 8), reconnectPeriod: 3000 };
  if (mu) { opts.username = mu; opts.password = mp; }
  client = mqtt.connect($('#url').value, opts);
  client.on('connect', () => { $('#st').textContent = 'Đã kết nối ✔'; client.subscribe([`${p}/+/data`, `${p}/+/status`]); claimWriter(); });
  client.on('close', () => $('#st').textContent = 'Mất kết nối broker');
  client.on('error', e => $('#st').textContent = 'Lỗi: ' + e.message);
  client.on('message', (t, b, pkt) => {
    const parts = t.split('/'), id = parts[parts.length - 2], k = parts[parts.length - 1];
    if (!N[id]) return;
    if (k === 'status') {
      const s = b.toString();
      stat[id] = s; statAt[id] = Date.now(); statRetain[id] = !!pkt?.retain;
      if (s === 'online' && !pkt?.retain) everOn[id] = true;
      offCheck();
      return render();
    }
    try { const j = JSON.parse(b.toString()); if (j.interval) CFG[id] = j.interval; apply(id, j); } catch (e) {}
  });
};

let lastOnMask = '';
setInterval(() => {
  offCheck(); updateNextDoseBadge();
  // Cap nhat dong ho SLA truc tiep tren man hinh truc ban
  if (page === 'overview') {
    const now = Date.now();
    $$('.sla-timer[data-sla-start]').forEach(el => {
      const st = +el.dataset.slaStart;
      el.textContent = fDur(now - st);
    });
    const hasEsc = Object.values(ACT).some(a => normSev(a.sev) === 'p1' && !a.assignedTo && (now - a.t) >= 60000);
    if (hasEsc) renderTriage();
  }
  const mask = IDS.map(online).join(',');
  if (mask !== lastOnMask) { lastOnMask = mask; render(); }
  else if (page === 'devices') dvU();
}, 1000);

setInterval(() => {
  const hasUnackP1 = ALERTS.some(a => !a.ack && !a.end && normSev(a.sev) === 'p1');
  if (hasUnackP1) beep('p1');
}, 6000);

setInterval(() => {
  try {
    const h = {};
    IDS.forEach(i => { h[i] = {}; for (const k in Hist[i]) h[i][k] = Hist[i][k].slice(-1500); });
    localStorage.hHist = JSON.stringify(h);
    localStorage.hAL = JSON.stringify(ALERTS.slice(0, 200));
    localStorage.hEV = JSON.stringify(EV.slice(0, 300));
    localStorage.hPT = JSON.stringify(PT);
  } catch (e) {}
}, 20000);
