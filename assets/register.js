import { AppData } from './storage-repository.js';
import { TripTickets } from './tickets.js';

/* Updates never replace an open editor or a partially downloaded shell. */
function installUpdates(){
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  let hadController = !!navigator.serviceWorker.controller;
  let requestedUpdate = false;
  let reloading = false;
  let registration;

  const isEditing = () => (typeof AppData!=='undefined' && AppData.pendingWrites>0) || (typeof TripTickets!=='undefined' && TripTickets.busy()) || !!document.querySelector('.sheet:not(.closing), .pdf-overlay, [data-unsaved="true"]') ||
    !!(document.activeElement && (document.activeElement.matches('input, textarea, select') || document.activeElement.isContentEditable));
  window.__isEditingForUpdate = isEditing;

  function notice(message) {
    const text = document.querySelector('#updateBanner [data-update-message]');
    if (text) text.textContent = message;
  }
  function reloadSafely() {
    if (isEditing()) { notice('Finish or close your editor, then reload.'); return; }
    if (reloading) return;
    reloading = true;
    location.reload();
  }
  function showUpdateBanner(reg, activated = false) {
    let banner = document.getElementById('updateBanner');
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'updateBanner';
      banner.className = 'update-banner';
      banner.setAttribute('role', 'status');
      banner.setAttribute('aria-live', 'polite');
      const message = document.createElement('span');
      message.dataset.updateMessage = '';
      message.style.flex = '1';
      const button = document.createElement('button');
      button.type = 'button';
      banner.append(message, button);
      document.body.appendChild(banner);
    }
    notice(activated ? 'An update is ready to use.' : 'A new version is ready.');
    const button = banner.querySelector('button');
    button.textContent = activated ? 'Reload' : 'Update';
    button.onclick = () => {
      if (isEditing()) { notice('Finish or close your editor, then update.'); return; }
      if (!activated && reg && reg.waiting) {
        requestedUpdate = true;
        notice('Checking your open app windows…');
        reg.waiting.postMessage({ type: 'ACTIVATE_UPDATE', protocol: 1 });
      } else reloadSafely();
    };
  }
  window.__showUpdateBanner = showUpdateBanner;

  navigator.serviceWorker.addEventListener('message', event => {
    if (event.data && event.data.type === 'CHECK_UPDATE_READINESS' && event.ports[0]) {
      event.ports[0].postMessage({ ready: !isEditing() });
    } else if (event.data && event.data.type === 'UPDATE_DEFERRED') {
      requestedUpdate = false;
      notice('Close other app windows, then update again.');
    }
  });
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) { hadController = true; return; }
    if (requestedUpdate && !isEditing()) reloadSafely();
    else showUpdateBanner(registration, true);
  });

  async function register() {
    try {
      registration = await navigator.serviceWorker.register('service-worker.js', { updateViaCache: 'none' });
      if (registration.waiting) showUpdateBanner(registration);
      registration.addEventListener('updatefound', () => {
        const worker = registration.installing;
        if (!worker) return;
        worker.addEventListener('statechange', () => {
          if (worker.state === 'installed' && navigator.serviceWorker.controller) showUpdateBanner(registration);
        });
      });
    } catch (_) {
      // Reading and editing remain available online if the browser disallows SWs.
    }
  }
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}

export { installUpdates };
