import test from 'node:test'; import assert from 'node:assert/strict';
import {cartaoDoProjeto, cartoesAvulsos} from '../src/acompanhar.js';

test('cartão do projeto avulso: cor, quanto está pronto e a próxima tarefa', () => {
  const r = cartaoDoProjeto(JSON.stringify({cor: 'rosa', tarefas: [
    {texto: 'Sem data', status: 'andamento'}, {texto: ' Depois ', status: 'afazer', prazo: '2027-02-10'}, {texto: 'Antes', status: 'afazer', prazo: '2027-02-01'},
    {texto: 'Pronta', status: 'realizado', prazo: '2026-01-01'}, {texto: 'Verificada', status: 'validado'}, null]}));
  assert.deepEqual(r, {total: 5, feitas: 2, estado: 'ativo', cor: 'rosa', proxima: {texto: 'Antes', prazo: '2027-02-01'}});
  assert.deepEqual(cartaoDoProjeto('{"tarefas":[{"texto":"x","status":"afazer"}],"ciclo":{"estado":"pausado"},"cor":"url(x)"}'), {total: 1, feitas: 0, estado: 'pausado', proxima: {texto: 'x', prazo: null}});
  assert.deepEqual(cartaoDoProjeto('{}'), {total: 0, feitas: 0, estado: 'ativo'});
  assert.equal(cartaoDoProjeto('isto não é json'), null);
});

test('só o projeto avulso ganha resumo e uma falha no banco não derruba a lista', async () => {
  const pedidos = [], db = {prepare: sql => ({bind: (...v) => ({all: async () => { pedidos.push([sql, v]); return {results: [{espaco_id: 'a', conteudo: '{"tarefas":[],"cor":"azul"}'}]}; }})})};
  const l = [{id: 'a', tipo: 'projeto'}, {id: 'b', tipo: 'espaco'}, {id: 'c', tipo: 'projeto'}];
  await cartoesAvulsos(db, l);
  assert.deepEqual(l[0].cartao, {total: 0, feitas: 0, estado: 'ativo', cor: 'azul'}); assert.equal(l[1].cartao, undefined); assert.equal(l[2].cartao, undefined);
  assert.deepEqual(pedidos[0][1], ['a', 'c']);
  const semBanco = [{id: 'a', tipo: 'projeto'}]; await cartoesAvulsos({prepare() { throw new Error('fora'); }}, semBanco); assert.equal(semBanco[0].cartao, undefined);
  const nenhum = [{id: 'b', tipo: 'espaco'}]; await cartoesAvulsos({prepare() { throw new Error('não deveria consultar'); }}, nenhum); assert.equal(nenhum[0].cartao, undefined);
});
