// Kjør: node --test tests/
const test = require('node:test');
const assert = require('node:assert');
const Stillinger = require('../js/stillinger.js');
const { skjelett } = require('../js/figur.js');

const v = Stillinger.forSide('venstre');
const h = Stillinger.forSide('høyre');
const nese = (s) => skjelett(s.positur).nese; // [personens høyre, opp, fotende]

test('seks stillinger A til F', () => {
  assert.deepStrictEqual(v.map((s) => s.id).join(''), 'ABCDEF');
});

test('teksten speiles ord for ord', () => {
  const bytt = (t) => t.replace(/venstre|høyre/g, (o) => (o === 'venstre' ? 'høyre' : 'venstre'));
  v.forEach((s, i) => {
    assert.strictEqual(bytt(s.tekst), h[i].tekst);
    assert.strictEqual(bytt(s.tittel), h[i].tittel);
    assert.ok(!/[{}]/.test(s.tekst + s.tittel + s.merknad));
  });
});

test('figuren speiles nøyaktig', () => {
  v.forEach((s, i) => {
    const a = skjelett(s.positur), b = skjelett(h[i].positur);
    for (const n of ['hode', 'nese']) {
      assert.ok(Math.abs(a[n][0] + b[n][0]) < 1e-9, `${s.id} ${n}`);
      assert.ok(Math.abs(a[n][1] - b[n][1]) < 1e-9 && Math.abs(a[n][2] - b[n][2]) < 1e-9);
    }
  });
});

test('venstre øre: nesen peker riktig vei i hver stilling', () => {
  const [A, B, C, D, E, F] = v.map(nese);
  assert.ok(A[0] < -0.7 && Math.abs(A[1]) < 0.01, 'A: 45 grader mot venstre, vannrett');
  assert.ok(B[0] < -0.7 && B[1] > 0.5, 'B: mot venstre og opp');
  assert.ok(C[0] > 0.7 && C[1] > 0.5, 'C: mot høyre og opp');
  assert.ok(D[0] > 0.7 && Math.abs(D[1] + Math.SQRT1_2) < 0.05, 'D: 45 grader ned mot gulvet');
  assert.ok(E[0] > 0.7 && Math.abs(E[1]) < 0.01, 'E: hodet rett, vendt mot høyre');
  assert.ok(F[0] > 0.6 && F[1] < -0.3, 'F: haken litt ned mot høyre');
});

test('hodet er lavere enn nakken i B og C', () => {
  for (const s of [v[1], v[2]]) {
    const k = skjelett(s.positur);
    assert.ok(k.hode[1] < k.nakke[1], s.id);
  }
});
