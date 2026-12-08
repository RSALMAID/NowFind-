/* ===== SERVICE WORKER ===== */
  if ('serviceWorker' in navigator){
    navigator.serviceWorker.register('/sw.js').catch(function(){});
  }
  /* ===== SERVICE WORKER - FIM ===== */
      