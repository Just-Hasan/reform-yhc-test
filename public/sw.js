// Service Worker for Re:Track Push Notifications

// Handle push events
self.addEventListener("push", function (event) {
  if (event.data) {
    var data = event.data.json();
    var options = {
      body: data.body,
      icon: data.icon || "/icon.svg",
      badge: "/icon.svg",
      vibrate: [100, 50, 100],
      data: {
        url: data.url || null,
        dateOfArrival: Date.now()
      },
      requireInteraction: data.requireInteraction || false,
      tag: data.tag
    };

    event.waitUntil(
      self.registration.showNotification(data.title, options)
    );
  }
});

// Handle notification click
self.addEventListener("notificationclick", function (event) {
  event.notification.close();

  // Jika payload tidak punya url, cukup tutup notifikasi
  // Jangan paksa pindah halaman
  var url = event.notification.data && event.notification.data.url;

  if (!url) {
    // Tidak ada URL, selesai saja
    return;
  }

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (clientList) {
      // Check if there's already a window open
      for (var i = 0; i < clientList.length; i++) {
        var client = clientList[i];
        if (client.url.includes(self.location.origin) && "focus" in client) {
          client.navigate(url);
          return client.focus();
        }
      }
      // If no window is open, open a new one
      if (self.clients.openWindow) {
        return self.clients.openWindow(url);
      }
    })
  );
});

// Install event - skip waiting
self.addEventListener("install", function () {
  self.skipWaiting();
});

// Activate event - claim clients
self.addEventListener("activate", function (event) {
  event.waitUntil(self.clients.claim());
});
