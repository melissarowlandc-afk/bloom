const UPDATE_INTERVAL_MS = 60 * 60 * 1000;

export function enableOffline({ banner, refresh, canReload, lock, notify }) {
  const workers = navigator.serviceWorker;
  if (!workers) {
    notify('Offline access isn’t available in this browser.');
    return;
  }

  let registration;
  let lastUpdateCheck = -Infinity;
  let reloadRequested = false;
  let retryTimer;
  const showWaiting = () => { banner.hidden = !(workers.controller && registration?.waiting); };

  function checkForUpdate() {
    if (!registration || document.visibilityState !== 'visible') return;
    const now = Date.now();
    if (now - lastUpdateCheck < UPDATE_INTERVAL_MS) return;
    lastUpdateCheck = now;
    registration.update().then(showWaiting).catch(() => {});
  }

  document.addEventListener('visibilitychange', checkForUpdate);
  window.addEventListener('pageshow', event => {
    if (event.persisted) checkForUpdate();
  });

  workers.addEventListener('controllerchange', () => {
    if (reloadRequested) {
      clearTimeout(retryTimer);
      location.reload();
    } else {
      showWaiting();
    }
  });

  refresh.addEventListener('click', () => {
    const waiting = registration?.waiting;
    if (!waiting) return;
    if (!canReload()) {
      notify('Finish your changes before refreshing Bloom.');
      return;
    }
    reloadRequested = true;
    refresh.disabled = true;
    lock(true);
    waiting.postMessage('activate-update');
    retryTimer = setTimeout(() => {
      reloadRequested = false;
      refresh.disabled = false;
      lock(false);
      showWaiting();
      notify('Bloom couldn’t refresh yet. Please try again.');
    }, 8000);
  });

  workers.register('./sw.js', { updateViaCache: 'none' }).then(result => {
    registration = result;
    const watch = () => {
      const installing = registration.installing;
      if (!installing) return;
      installing.addEventListener('statechange', () => {
        showWaiting();
        if (installing.state === 'redundant' && !workers.controller) notify('Bloom couldn’t turn on offline access.');
      });
    };
    registration.addEventListener('updatefound', watch);
    watch();
    showWaiting();
  }).catch(() => notify('Bloom couldn’t turn on offline access.'));
}
