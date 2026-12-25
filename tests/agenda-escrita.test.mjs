import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

/* A mesma leitura vale para a agenda ("Escreva um evento") e para a abertura da página de entrada. */
const fonte = fs.readFileSync(new URL('../src/js/070-ajustes-48-calendario-principal-projetos-e-e.js', import.meta.url), 'utf8');
const inicio = fonte.indexOf('  /* "20/12", "20 de dezembro"');
const fim = fonte.indexOf('  window.__nfCalInterpretar = interpretarRapido;');
assert.ok(inicio > 0 && fim > inicio, 'trecho da leitura de datas não encontrado');

function lerEm(agora) {
  const Real = Date;
  class Data extends Real {
    constructor(...a) { if (a.length) super(...a); else super(agora); }
    static now() { return new Real(agora).getTime(); }
  }
  const c = vm.createContext({Date: Data});
  vm.runInContext('function iniDia(d){var x=new Date(d);x.setHours(0,0,0,0);return x}function somaDias(d,n){var x=new Date(d);x.setDate(x.getDate()+n);return x}function diaSemana(d){return (d.getDay()+6)%7}function hoje(){return iniDia(new Date())}' + fonte.slice(inicio, fim) + ';this.ler=interpretarRapido;', c);
  return t => {
    const r = c.ler(t);
    return r && [r.titulo, r.dia.getFullYear() + '-' + (r.dia.getMonth() + 1) + '-' + r.dia.getDate(), r.minutos, r.temDia].join('|');
  };
}

test('dias falados, datas escritas e horários viram compromisso no dia certo', () => {
  const ler = lerEm('2026-12-25T11:00:00');
  const casos = {
    'Dentista sexta 9:30': 'Dentista|2027-1-1|570|true',
    'Reunião amanhã 14h': 'Reunião|2026-12-26|840|true',
    'Pagar boleto hoje': 'Pagar boleto|2026-12-25||true',
    'prova de física dia 20': 'Prova de física|2027-1-20||true',
    'prova dia 28': 'Prova|2026-12-28||true',
    'consulta 20/12': 'Consulta|2027-12-20||true',
    'consulta 5/1 às 10h': 'Consulta|2027-1-5|600|true',
    'aniversário da Bia 3 de março': 'Aniversário da Bia|2027-3-3||true',
    'entrega 10/02/2028': 'Entrega|2028-2-10||true',
    'jantar no dia 27 às 20h': 'Jantar|2026-12-27|1200|true'
  };
  for (const [texto, esperado] of Object.entries(casos)) assert.equal(ler(texto), esperado, texto);
});

test('o que não é data continua no título', () => {
  const ler = lerEm('2026-12-25T11:00:00');
  assert.equal(ler('festa em 31/02'), 'Festa em 31/02|2026-12-25||false');
  assert.equal(ler('comprar 1/2 kg de carne'), 'Comprar 1/2 kg de carne|2026-12-25||false');
  assert.equal(ler('comprar 2 pães'), 'Comprar 2 pães|2026-12-25||false');
  assert.equal(ler('amanhã'), null);
});
