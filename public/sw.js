// Service Worker untuk Re:Form Push Notifications
// - Mencegah notifikasi OS ganda saat tab Re:Form sedang terbuka & aktif (Realtime in-app sudah menangani)
// - Mendukung dedupe `tag`, payload minimal non-PII, dan navigasi klik yang aman

self.addEventListener("push", function (event) {
  if (!event.data) return;

  var data;
  try {
    data = event.data.json();
  } catch {
    return;
  }

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then(function (clientList) {
        var adaTabAktifTerlihat = false;

        for (var i = 0; i < clientList.length; i++) {
          var client = clientList[i];
          if (
            client.url &&
            client.url.indexOf(self.location.origin) === 0 &&
            client.visibilityState === "visible"
          ) {
            adaTabAktifTerlihat = true;
            break;
          }
        }

        // Jika tab aplikasi sedang terbuka dan terlihat, jangan munculkan popup OS ganda
        // (Lonceng Realtime in-app sudah menjadi sumber kebenaran badge & toast).
        if (adaTabAktifTerlihat && data.dedupeKey) {
          return;
        }

        var options = {
          body: data.body || "Ada pembaruan baru di Re:Form.",
          icon: data.icon || "/reform-192.png",
          badge: "/reform-192.png",
          vibrate: [100, 50, 100],
          data: {
            url: data.url || null,
            dateOfArrival: Date.now(),
          },
          requireInteraction: Boolean(data.requireInteraction),
          tag: data.tag || data.dedupeKey || undefined,
          renotify: false,
        };

        return self.registration.showNotification(
          data.title || "Re:Form",
          options
        );
      })
  );
});

self.addEventListener("notificationclick", function (event) {
  event.notification.close();

  var url = event.notification.data && event.notification.data.url;
  if (!url) return;

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then(function (clientList) {
        for (var i = 0; i < clientList.length; i++) {
          var client = clientList[i];
          if (client.url.includes(self.location.origin) && "focus" in client) {
            if ("navigate" in client) {
              client.navigate(url);
            }
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(url);
        }
      })
  );
});

self.addEventListener("install", function () {
  self.skipWaiting();
});

self.addEventListener("activate", function (event) {
  event.waitUntil(self.clients.claim());
});
