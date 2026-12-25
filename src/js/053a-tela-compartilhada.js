/* ===== TELA COMPARTILHADA =====
   A imagem vai direto do computador de quem mostra para quem assiste (WebRTC). O servidor só apresenta um ao outro. */
var NFTela = (function () {
  var MAX = 10, minha = null, vendo = null;
  function esperar(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  async function api(caminho, corpo, manter) {
    var r = await fetch(URL_ESP + '/chat/tela/' + caminho, { method: corpo ? 'POST' : 'GET', keepalive: !!manter, headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tokenAtual() }, body: corpo ? JSON.stringify(corpo) : undefined });
    var j = {}; try { j = await r.json(); } catch (e) {}
    j.status = r.status; return j;
  }
  /* junta os caminhos de rede antes de mandar: um recado de ida e um de volta bastam */
  function caminhos(pc) {
    return new Promise(function (ok) {
      if (pc.iceGatheringState === 'complete') return ok();
      var t = setTimeout(ok, 2500);
      pc.addEventListener('icegatheringstatechange', function () { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } });
    });
  }
  function podeMostrar() { return !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia && window.RTCPeerConnection); }

  /* ---------- quem mostra ---------- */
  async function mostrar(espacoId, canal, nome, aoMudar) {
    if (minha) return { erro: 'Você já está compartilhando a tela.' };
    var midia;
    try { midia = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 15, max: 30 } }, audio: true }); }
    catch (e) { return { erro: e && e.name === 'NotAllowedError' ? '' : 'O navegador não liberou a tela.' }; }
    var r; try { r = await api('iniciar', { espaco_id: espacoId, canal: canal }); } catch (e) { r = { erro: 'Sem conexão. Tente de novo.' }; }
    if (!r.ok) { midia.getTracks().forEach(function (t) { t.stop(); }); return { erro: r.erro || 'Não foi possível compartilhar agora.' }; }
    var m = minha = { id: r.id, espaco: espacoId, canal: canal, nome: nome, midia: midia, rede: r.lista, pares: {}, cursor: 0, mudou: aoMudar || function () {} };
    midia.getVideoTracks().forEach(function (t) { try { t.contentHint = 'detail'; } catch (e) {} t.addEventListener('ended', parar); });
    faixa(); m.mudou(); escutar(m);
    return { ok: true };
  }
  async function escutar(m) {
    var erros = 0;
    while (minha === m) {
      try {
        var r = await api('sinais?tela=' + m.id + '&depois=' + m.cursor);
        if (minha !== m) return;
        if (r.status === 403 || (r.ok && !r.ativa)) { parar(); toast('O compartilhamento da tela foi encerrado.', true); return; }
        if (r.ok) { erros = 0; for (var i = 0; i < r.sinais.length; i++) { m.cursor = r.sinais[i].id; receber(m, r.sinais[i]); } } else erros++;
      } catch (e) { erros++; }
      if (erros > 30) { parar(); toast('A conexão caiu e a tela parou de ser compartilhada.', true); return; }
      await esperar(1500);
    }
  }
  async function receber(m, s) {
    var tipo = s.dados && s.dados.tipo, p = m.pares[s.de];
    if (tipo === 'sair') { soltar(m, s.de); return; }
    if (tipo === 'resposta' && p && p.signalingState === 'have-local-offer') { try { await p.setRemoteDescription({ type: 'answer', sdp: String(s.dados.sdp) }); } catch (e) { soltar(m, s.de); } return; }
    if (tipo !== 'entrar' || p) return;
    if (Object.keys(m.pares).length >= MAX) { api('sinal', { tela: m.id, para: s.de, par: '', dados: { tipo: 'cheio' } }).catch(function () {}); return; }
    p = m.pares[s.de] = new RTCPeerConnection({ iceServers: m.rede });
    p.onconnectionstatechange = function () { if (p.connectionState === 'failed' || p.connectionState === 'closed') soltar(m, s.de); else if (minha === m) { faixa(); m.mudou(); } };
    try {
      m.midia.getTracks().forEach(function (t) {
        var e = p.addTrack(t, m.midia); if (t.kind !== 'video') return;
        var c = e.getParameters(); c.degradationPreference = 'maintain-resolution'; if (c.encodings && c.encodings[0]) c.encodings[0].maxBitrate = 2500000; e.setParameters(c).catch(function () {});
      });
      await p.setLocalDescription(await p.createOffer()); await caminhos(p);
      if (minha === m) await api('sinal', { tela: m.id, para: s.de, par: '', dados: { tipo: 'oferta', sdp: p.localDescription.sdp } });
    } catch (e) { soltar(m, s.de); }
  }
  function soltar(m, de) { var p = m.pares[de]; if (!p) return; delete m.pares[de]; p.onconnectionstatechange = null; try { p.close(); } catch (e) {} if (minha === m) { faixa(); m.mudou(); } }
  function assistindo() { return minha ? Object.keys(minha.pares).filter(function (k) { return minha.pares[k].connectionState === 'connected'; }).length : 0; }
  function parar() {
    var m = minha; if (!m) return; minha = null;
    m.midia.getTracks().forEach(function (t) { t.stop(); });
    Object.keys(m.pares).forEach(function (k) { soltar(m, k); });
    api('parar', { tela: m.id }, true).catch(function () {});
    faixa(); m.mudou();
  }
  /* aviso que fica na tela enquanto durar, mesmo com o chat fechado */
  function faixa() {
    var f = document.getElementById('nfTelaFaixa');
    if (!minha) { if (f) f.remove(); return; }
    if (!f) {
      f = el('div'); f.id = 'nfTelaFaixa'; f.setAttribute('role', 'status');
      f.appendChild(el('span')); var b = el('button', null, 'Parar'); b.type = 'button'; b.onclick = parar; f.appendChild(b); document.body.appendChild(f);
    }
    var n = assistindo();
    f.firstChild.textContent = 'Mostrando a sua tela em ' + minha.nome + '. ' + (n ? (n === 1 ? '1 pessoa assistindo' : n + ' pessoas assistindo') : 'Ninguém assistindo ainda');
  }
  addEventListener('pagehide', function () { if (minha) parar(); if (vendo) sair(); });

  /* ---------- quem assiste ---------- */
  async function assistir(tela, video, avisar) {
    sair();
    var v = vendo = { id: tela.id, dono: tela.usuario_id, par: novoId('x').replace(/[^a-zA-Z0-9-]/g, '').slice(0, 40), cursor: 0, pc: null, ligado: false, video: video, avisar: avisar };
    avisar('ligando');
    try {
      var r = await api('entrar', { tela: v.id }); if (vendo !== v) return;
      if (!r.ok) { fim(v, r.erro || 'A transmissão terminou.'); return; }
      v.rede = r.lista;
      r = await api('sinal', { tela: v.id, para: v.dono + ':', par: v.par, dados: { tipo: 'entrar' } });
      if (!r.ok) { fim(v, r.erro); return; }
    } catch (e) { fim(v, 'Sem conexão. Tente de novo.'); return; }
    var ate = Date.now() + 25000, erros = 0;
    while (vendo === v) {
      try {
        var x = await api('sinais?tela=' + v.id + '&par=' + v.par + '&depois=' + v.cursor); if (vendo !== v) return;
        if (x.status === 403 || (x.ok && !x.ativa)) { fim(v, 'A transmissão terminou.'); return; }
        if (x.ok) { erros = 0; for (var i = 0; i < x.sinais.length; i++) { v.cursor = x.sinais[i].id; await oferta(v, x.sinais[i]); } } else erros++;
      } catch (e) { erros++; }
      if (!v.ligado && Date.now() > ate) { fim(v, 'Não deu para ligar as duas redes direto. Isso acontece em redes de empresa e em alguns 4G. Tente por outra rede ou Wi-Fi.'); return; }
      if (erros > 15) { fim(v, 'A conexão caiu.'); return; }
      await esperar(v.ligado ? 6000 : 1000);
    }
  }
  async function oferta(v, s) {
    if (s.dados && s.dados.tipo === 'cheio') { fim(v, 'Já há ' + MAX + ' pessoas assistindo, que é o limite.'); return; }
    if (!s.dados || s.dados.tipo !== 'oferta' || v.pc) return;
    var pc = v.pc = new RTCPeerConnection({ iceServers: v.rede });
    pc.ontrack = function (e) { if (vendo === v && v.video.srcObject !== e.streams[0]) { v.video.srcObject = e.streams[0]; v.video.play().catch(function () {}); } };
    pc.onconnectionstatechange = function () {
      if (vendo !== v) return;
      if (pc.connectionState === 'connected') { v.ligado = true; v.avisar('ao vivo', !!(v.video.srcObject && v.video.srcObject.getAudioTracks().length)); }
      if (pc.connectionState === 'failed') fim(v, v.ligado ? 'A conexão caiu. Toque em Assistir para voltar.' : 'Não deu para ligar as duas redes direto. Tente por outra rede ou Wi-Fi.');
    };
    try {
      await pc.setRemoteDescription({ type: 'offer', sdp: String(s.dados.sdp) });
      await pc.setLocalDescription(await pc.createAnswer()); await caminhos(pc);
      if (vendo === v) await api('sinal', { tela: v.id, para: v.dono + ':', par: v.par, dados: { tipo: 'resposta', sdp: pc.localDescription.sdp } });
    } catch (e) { fim(v, 'O navegador não conseguiu abrir a transmissão.'); }
  }
  function sair() { var v = vendo; if (!v) return; vendo = null; if (v.pc) { v.pc.onconnectionstatechange = null; v.pc.close(); } v.video.srcObject = null; api('sinal', { tela: v.id, para: v.dono + ':', par: v.par, dados: { tipo: 'sair' } }, true).catch(function () {}); }
  function fim(v, texto) { if (vendo !== v) return; sair(); v.avisar('fim', texto); }

  return { podeMostrar: podeMostrar, mostrar: mostrar, parar: parar, assistir: assistir, sair: sair, minha: function () { return minha; }, vendo: function () { return vendo && vendo.id; }, assistindo: assistindo };
})();
/* ===== TELA COMPARTILHADA - FIM ===== */
