const provedores = new Set([
  'calendar.google.com', 'www.google.com',
  'outlook.live.com', 'outlook.office.com', 'outlook.office365.com',
  'caldav.icloud.com', 'calendarws.icloud.com'
]);
const limiteBytes = 4_000_000;
const redirecionamentos = new Set([301, 302, 303, 307, 308]);

function urlDaAgenda(valor, adicionais, base) {
  if (!valor || valor.length > 1500 || /\s/.test(valor)) throw new Error('Link de agenda inválido.');
  let url;
  try { url = new URL(valor, base); }
  catch { throw new Error('Link de agenda inválido.'); }
  if (url.protocol !== 'https:' || url.port || url.username || url.password) {
    throw new Error('Use um link HTTPS de agenda sem credenciais no endereço.');
  }
  const host = url.hostname;
  const icloud = /^p\d{1,4}-(?:caldav|calendarws)\.icloud\.com$/.test(host);
  if (!provedores.has(host) && !icloud && !adicionais.has(host)) {
    throw new Error('O provedor desta agenda não está habilitado.');
  }
  url.hash = '';
  return url;
}

async function lerAgenda(resposta) {
  if (!resposta.body) throw new Error('A agenda veio sem conteúdo.');
  const reader = resposta.body.getReader();
  const decoder = new TextDecoder();
  const partes = [];
  let bytes = 0;
  try {
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > limiteBytes) {
        await reader.cancel();
        throw new Error('A agenda é grande demais.');
      }
      partes.push(decoder.decode(value, {stream: true}));
    }
    partes.push(decoder.decode());
  } finally {
    reader.releaseLock();
  }
  const texto = partes.join('');
  if (!/^\uFEFF?BEGIN:VCALENDAR\s*$/m.test(texto)) {
    throw new Error('Esse link não é uma agenda (.ics).');
  }
  return texto;
}

export async function buscarAgendaExterna(link, hostsConfiaveis = '') {
  const adicionais = new Set(hostsConfiaveis.split(',').map(host => host.trim().toLowerCase())
    .filter(host => /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(host) && /[a-z]/.test(host.split('.').pop())));
  let url = urlDaAgenda(String(link || '').trim().replace(/^webcal:\/\//i, 'https://'), adicionais);
  const signal = AbortSignal.timeout(6000);
  try {
    for (let salto = 0; salto <= 3; salto++) {
      const r = await fetch(url, {
        headers: {'User-Agent': 'NowFind/1.0', Accept: 'text/calendar'},
        redirect: 'manual', cache: 'no-store', signal
      });
      if (redirecionamentos.has(r.status)) {
        const destino = r.headers.get('location');
        await r.body?.cancel();
        if (salto === 3) throw new Error('A agenda retornou redirecionamentos demais.');
        url = urlDaAgenda(destino, adicionais, url);
        continue;
      }
      if (!r.ok) {
        await r.body?.cancel();
        throw new Error('A agenda respondeu com erro HTTP ' + r.status + '.');
      }
      return await lerAgenda(r);
    }
  } catch (e) {
    if (signal.aborted) throw new Error('A agenda demorou demais para responder.');
    if (e instanceof TypeError) throw new Error('Não foi possível conectar à agenda.');
    throw e;
  }
}
