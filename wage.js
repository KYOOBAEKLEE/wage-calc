// 통상임금 계산 — 확인일 2026-12-08. 근거: 근로기준법 시행령 제6조(통상임금), 근로기준법 제56조(연장·야간·휴일 가산),
// 고용노동부 「통상임금 노사지도 지침」(2025-02-06, 2024-12-19 대법원 2020다247190 전합 반영).
// 법정 산식이라 최저임금처럼 해마다 바뀌지 않는다. 바뀌면 이 파일과 페이지 '기준' 상자를 함께 고친다.
var PER_YEAR = { year: 1, half: 2, quarter: 4, month: 12 }; // 일·주·월 외 기간은 월로 환산(시행령 6조②5호)

// 주휴 등 유급시간: 주 15시간 이상이면 소정시간에 비례(주 40시간 → 8시간)
function paidHours(w) { return w >= 15 ? Math.min(w, 40) / 5 : 0; }
// 월 통상임금 산정 기준시간(6조②4호): (주 소정 + 유급) × 1년 평균 주 수 ÷ 12
// 'round' = 정수 반올림(주 40시간 → 209시간, 최저임금 월 환산과 같은 관행), 'guide' = 지침 Q8의 ×52.14÷12(→ 208.56시간)
function monthHours(w, p, mode) {
  var wk = w + p;
  return mode === 'guide' ? Math.round(wk * 52.14 / 12 * 100) / 100 : Math.round(wk * 365 / 7 / 12);
}
// items: [{amount, period:'hour'|'day'|'week'|'month'|'quarter'|'half'|'year', on}] → 시간급 통상임금(6조②7호: 항목별 환산 합)
function hourly(items, o) {
  var H = o.H, wk = o.w + o.p, total = 0;
  items.forEach(function (it) {
    var a = +it.amount || 0; if (!a || it.on === false) return;
    var h;
    if (it.period === 'hour') h = a;
    else if (it.period === 'day') h = a / o.d;
    else if (it.period === 'week') h = a / wk;
    else h = a * PER_YEAR[it.period] / 12 / H;
    total += h;
  });
  return total;
}
// 법정수당(56조): 연장 1.5, 야간 가산 0.5(근로 자체 임금은 연장·휴일·소정근로 쪽에서 셈), 휴일 8시간 이내 1.5·초과 2.0.
// 상시 5명 미만 사업장은 가산 미적용(근로기준법 11조, 시행령 별표1) → 연장·휴일은 1.0배, 야간 가산 0.
function allowance(hw, hrs, five) {
  var r = five ? { ot: 1.5, night: 0.5, hol: 1.5, hol8: 2.0 } : { ot: 1, night: 0, hol: 1, hol8: 1 };
  var part = {
    ot: hw * r.ot * (hrs.ot || 0), night: hw * r.night * (hrs.night || 0),
    hol: hw * r.hol * (hrs.hol || 0), hol8: hw * r.hol8 * (hrs.hol8 || 0)
  };
  for (var k in part) part[k] = Math.round(part[k]);
  part.sum = part.ot + part.night + part.hol + part.hol8;
  return part;
}

if (typeof module !== 'undefined') {
  module.exports = { paidHours: paidHours, monthHours: monthHours, hourly: hourly, allowance: allowance };
  if (require.main === module) {
    var assert = require('assert');
    var o209 = { w: 40, p: 8, d: 8, H: 209 }, o20856 = { w: 40, p: 8, d: 8, H: 208.56 };
    assert.strictEqual(paidHours(40), 8); assert.strictEqual(paidHours(20), 4); assert.strictEqual(paidHours(14), 0); assert.strictEqual(paidHours(52), 8);
    assert.strictEqual(monthHours(40, 8, 'round'), 209);           // 최저임금 월 환산 기준시간
    assert.strictEqual(monthHours(40, 8, 'guide'), 208.56);        // 지침 Q8
    assert.strictEqual(monthHours(20, 4, 'round'), 104);
    // 지침 Q8: 상여 연 600만 ÷ 12 ÷ 208.56 = 2,397원 39전
    assert.strictEqual(Math.floor(hourly([{ amount: 6000000, period: 'year' }], o20856) * 100), 239739);
    // 같은 상여를 분기 150만 4회로 줘도 같다(지침 Q4 사례 형태)
    assert(Math.abs(hourly([{ amount: 1500000, period: 'quarter' }], o20856) - 2397.39) < 0.01);
    // 페이지 본문 예시: 기본급 200만 → 9,589원 56전, 합계 약 11,987원(208.56시간)
    assert.strictEqual(Math.floor(hourly([{ amount: 2000000, period: 'month' }], o20856) * 100), 958956);
    assert.strictEqual(Math.round(hourly([{ amount: 2000000, period: 'month' }, { amount: 1500000, period: 'quarter' }], o20856)), 11987);
    // 2027 최저임금: 월 2,236,300 ÷ 209 = 10,700
    assert.strictEqual(hourly([{ amount: 2236300, period: 'month' }], o209), 10700);
    // 월 250만 ÷ 209 = 11,961.72
    assert.strictEqual(Math.floor(hourly([{ amount: 2500000, period: 'month' }], o209)), 11961);
    // 일급 8만, 1일 8시간 → 1만 / 주급은 유급 포함 48시간으로 나눔
    assert.strictEqual(hourly([{ amount: 80000, period: 'day' }], o209), 10000);
    assert.strictEqual(hourly([{ amount: 480000, period: 'week' }], o209), 10000);
    // 6조②7호 합산 + 제외 항목(성과급 등)
    var mix = hourly([{ amount: 2000000, period: 'month' }, { amount: 6000000, period: 'year' }, { amount: 200000, period: 'month' }, { amount: 3000000, period: 'year', on: false }], o209);
    assert(Math.abs(mix - 2700000 / 209) < 1e-9);
    // 가산: 연장+야간 2배, 휴일 8시간 초과+야간 2.5배
    var a = allowance(10000, { ot: 2, night: 2 }, true); assert.strictEqual(a.sum, 40000);
    a = allowance(10000, { hol8: 1, night: 1 }, true); assert.strictEqual(a.sum, 25000);
    a = allowance(10000, { ot: 10, night: 4, hol: 8, hol8: 2 }, true); assert.strictEqual(a.sum, 150000 + 20000 + 120000 + 40000);
    a = allowance(10000, { ot: 10, night: 4, hol: 8, hol8: 2 }, false); assert.strictEqual(a.sum, 100000 + 0 + 80000 + 20000);
    console.log('통상임금 자체검사 통과');
  }
}
