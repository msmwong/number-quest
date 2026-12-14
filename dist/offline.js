(async function () {
  "use strict";
  const status = document.getElementById("offline-status");
  if (!status || !("serviceWorker" in navigator)) return;
  status.hidden = false;
  status.textContent = "Preparing offline play…";
  const slow = setTimeout(() => {
    status.textContent = "Offline setup is taking longer. Leave this page open while connected.";
  }, 12000);
  try {
    await navigator.serviceWorker.register("./sw.js", {updateViaCache:"none"});
    await navigator.serviceWorker.ready;
    status.textContent = "Ready to play offline on this device.";
  } catch {
    status.textContent = "Offline setup didn’t finish. Reload while connected to try again.";
  } finally {
    clearTimeout(slow);
  }
})();
