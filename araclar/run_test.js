const fs = require('fs'), path = require('path');
const OMR = require(path.resolve(__dirname, '../app/omr.js'));
const dir = process.argv[2], truth = JSON.parse(fs.readFileSync(process.argv[3]));
function readPGM(f) {
  const b = fs.readFileSync(f); let p = 0, tok = [];
  while (tok.length < 4) { while (/\s/.test(String.fromCharCode(b[p]))) p++; let s = ''; while (!/\s/.test(String.fromCharCode(b[p]))) s += String.fromCharCode(b[p++]); tok.push(s); }
  p++; const w = +tok[1], h = +tok[2]; return { w, h, g: new Uint8Array(b.buffer, b.byteOffset + p, w * h) };
}
let sheets = 0, okSheets = 0, qTot = 0, qOk = 0, idOk = 0, bkOk = 0, fails = 0, flagged = 0, silentWrong = 0, t0 = Date.now();
const errs = [];
for (const t of truth) {
  sheets++;
  const { w, h, g } = readPGM(path.join(dir, t.file.replace('.jpg', '.pgm')));
  const r = OMR.read(g, w, h);
  if (!r.ok) { fails++; errs.push(`${t.file} OKUNAMADI: ${r.error} [${JSON.stringify({rot:t.rot,angle:t.angle,blur:t.blur,hard:t.hard})}]`); continue; }
  let allOk = true, wrongUnflagged = 0;
  t.answers.forEach((a, i) => { qTot++; if (r.answers[i] === a) qOk++; else { allOk = false; const fl = r.flags.some(f => f.kind === 'soru' && f.i === i); if (!fl) wrongUnflagged++; errs.push(`${t.file} soru ${i + 1}: beklenen '${a}' okunan '${r.answers[i]}' ${fl ? '(işaretli)' : '(SESSİZ)'} vals=${(r.values.q[i]||[]).map(v => v.toFixed(2)).join(',')} thr=${r.thr.hi.toFixed(2)}/${r.thr.lo.toFixed(2)} al=${r.align.toFixed(2)} style=${t.style}`); } });
  if (r.studentNo === t.studentNo) idOk++; else { allOk = false; errs.push(`${t.file} no: beklenen ${t.studentNo} okunan ${r.studentNo}`); }
  if (r.booklet === t.booklet) bkOk++; else { errs.push(`${t.file} kitapçık: beklenen '${t.booklet}' okunan '${r.booklet}'`); }
  if (r.flags.length) flagged++;
  if (wrongUnflagged) silentWrong++;
  if (allOk) okSheets++;
}
console.log(errs.join('\n'));
console.log(JSON.stringify({ sheets, readable: sheets - fails, fullyCorrect: okSheets, questionAcc: (qOk / qTot).toFixed(4), qOk, qTot, idOk, bookletOk: bkOk, flaggedSheets: flagged, sheetsWithSilentErrors: silentWrong, msPerSheet: Math.round((Date.now() - t0) / sheets) }));
