// Somente leitura. Use uma chave exclusiva de homologação no ambiente do processo.
import {sandboxDiagnostic,STAGING_WEBHOOK} from '../src/staging-payment.js';

const key=process.env.STAGING_ASAAS_API_KEY;
const reports={
  KEY:'Chave dedicada de homologação ausente ou sem prefixo de Sandbox reconhecido.',
  ACCESS:'Consulta recusada pelo Asaas. Confira a chave de teste e a permissão de leitura de webhooks.',
  LIST:'Listagem incompleta ou divergente. Isolamento não confirmado.',
  EMPTY:'Nenhum webhook cadastrado. Confirme que a conta é exclusiva antes de configurar.',
  MULTIPLE:'Há mais de um webhook. Use uma conta exclusiva e preserve as integrações existentes.',
  DESTINATION:'O destino não corresponde ao Worker de testes. Não use esta conta.',
  QUEUE:'Webhook desativado, fila interrompida ou estado desconhecido.',
  VERSION:'O webhook precisa usar a versão 3.',
  EVENTS:'Faltam eventos obrigatórios.',
  UNAVAILABLE:'Não foi possível consultar o Sandbox.',
  OK:'Destino, versão, fila e eventos conferidos. Entrega e pagamentos ainda não testados.'
};
const result=key?.startsWith('$aact_hmlg_') && key===key.trim()
  ? await sandboxDiagnostic({ASAAS_API_KEY:key}) : {code:'KEY'};
console.log(result.code,reports[result.code]);
if (result.missing) console.log(result.missing.join(', '));
if (result.code==='EMPTY') console.log(STAGING_WEBHOOK);
if (result.code!=='OK') process.exitCode=1;
