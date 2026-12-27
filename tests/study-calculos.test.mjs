import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../study/calculos.js';
const C = globalThis.EstudoCalc, HOJE = '2027-03-10';

test('revisão: cada acerto espaça mais, erro volta amanhã e a prova puxa para a véspera', () => {
  let p = null; const dias = [];
  for (let i = 0; i < 7; i++) { p = C.proximaRevisao(p, true, HOJE); dias.push(C.entre(HOJE, p.em)); }
  assert.deepEqual(dias, [1, 3, 7, 14, 30, 60, 60]);
  assert.deepEqual(C.proximaRevisao({n: 4}, false, HOJE), {n: 0, em: '2027-03-11'});
  assert.equal(C.proximaRevisao({n: 3}, true, HOJE, '2027-03-15').em, '2027-03-14');
  assert.equal(C.proximaRevisao({n: 0}, true, HOJE, '2027-03-11').em, '2027-03-11', 'prova amanhã não puxa para hoje');
  assert.equal(C.proximaRevisao({n: 1}, true, HOJE, '2027-06-01').em, '2027-03-13');
  assert.deepEqual(C.paraHoje([{id: 'a'}, {id: 'b'}, {id: 'c'}], {b: {em: '2027-03-11'}, c: {em: HOJE}}, HOJE).map(c => c.id), ['a', 'c']);
});
test('assuntos: separa listas sem quebrar capítulos', () => {
  assert.deepEqual(C.separarAssuntos('- Leis de Newton\n2) Atrito.\n\n• Plano inclinado;'), ['Leis de Newton', 'Atrito', 'Plano inclinado']);
  assert.deepEqual(C.separarAssuntos('Funções, logaritmos e trigonometria'), ['Funções', 'logaritmos', 'trigonometria']);
  assert.deepEqual(C.separarAssuntos('Capítulos 1, 2 e 3'), ['Capítulos 1, 2 e 3']);
  assert.deepEqual(C.separarAssuntos('Compra e venda'), ['Compra e venda']);
  assert.deepEqual(C.separarAssuntos('Mitose; mitose; 3,5% de juros'), ['Mitose', '3,5% de juros']);
  assert.deepEqual(C.separarAssuntos(''), []);
});
test('plano: na ordem, sem passar da prova e com a véspera livre', () => {
  assert.deepEqual(C.dividirPelosDias(4, HOJE, '2027-03-15'), ['2027-03-10', '2027-03-11', '2027-03-12', '2027-03-13']);
  assert.deepEqual(C.dividirPelosDias(3, HOJE, '2027-03-11'), [HOJE, HOJE, HOJE]);
  assert.deepEqual(C.dividirPelosDias(2, HOJE, HOJE), [HOJE, HOJE]);
  for (const [n, prova] of [[1, '2027-04-10'], [40, '2027-03-20'], [7, '2027-03-13']]) { const d = C.dividirPelosDias(n, HOJE, prova); assert.equal(d.length, n); assert.ok(d.every((x, i) => x >= HOJE && x < prova && (!i || x >= d[i - 1]))); }
});
test('notas: média com peso, o que falta tirar e conceitos fora da conta', () => {
  assert.equal(C.lerNota('8,5'), 8.5); assert.equal(C.lerNota('17/20'), 8.5); assert.equal(C.lerNota('30', '40'), 7.5);
  for (const x of ['A', '', '11', '-1', '1/2/3', null]) assert.equal(C.lerNota(x), null, String(x));
  const m = C.media([{nota: '5', peso: '1'}, {nota: '', peso: '2'}, {nota: 'Aprovado'}], 7);
  assert.deepEqual([m.media, m.feito, m.falta, m.precisa], [5, 1, 2, 8]);
  assert.equal(C.media([{nota: '10'}, {nota: ''}], 5).precisa, 0);
  assert.equal(C.media([{nota: '2'}, {nota: ''}], 7).precisa, 12, 'acima de 10: a tela avisa que não dá só com o que falta');
  assert.deepEqual([C.media([], 6).media, C.media([], 6).precisa], [null, null]);
});
test('faltas: 25% de 60 aulas são 15', () => {
  assert.deepEqual(C.faltas(60, 25, 4), {pode: 15, restam: 11}); assert.equal(C.faltas(30, 25, 9).restam, -2); assert.equal(C.faltas(0, 25, 1), null);
});
test('simulado: usa as alternativas do cartão ou empresta da mesma matéria', () => {
  const c = [1, 2, 3, 4].map(n => ({id: 'c' + n, mat: 'm', p: 'P' + n, r: 'R' + n})).concat({id: 'ia', mat: 'z', p: 'P', r: 'certa', erradas: ['x', 'y', 'w']}, {id: 'so', mat: 'q', p: 'P', r: 'sozinho'});
  const s = C.montarSimulado(c, 10);
  assert.equal(s.length, 5, 'cartão sem de onde tirar alternativas fica fora');
  s.forEach(q => { assert.equal(new Set(q.opcoes).size, 4); assert.ok(q.opcoes.includes(q.c.r)); });
  assert.equal(C.montarSimulado(c, 2).length, 2);
});
test('partes: nada do material se perde', () => {
  const t = Array.from({length: 900}, (_, i) => 'linha ' + i + ' do livro').join('\n');
  for (const x of [t, 'curto', '', 'a'.repeat(30001)]) { const p = C.partes(x, 11000); assert.equal(p.join(''), x); assert.ok(p.every(y => y.length <= 17000)); }
});
