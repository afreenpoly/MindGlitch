if ('serviceWorker' in navigator && window.isSecureContext && location.protocol.startsWith('http')) {
  window.addEventListener('load',()=>navigator.serviceWorker.register('./worker.js').catch(()=>{}));
}
