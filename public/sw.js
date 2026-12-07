/* Bump this name when the cached app shell needs a forced refresh. */
const CACHE_NAME = "focusroom-shell-v1";
const CACHE_PREFIX = "focusroom-shell-";
const ROOT_SHELL_URL = new URL("/", self.location.origin).href;

function isNeverCachePath(pathname) {
  return pathname === "/api" ||
    pathname.startsWith("/api/") ||
    pathname === "/auth" ||
    pathname.startsWith("/auth/") ||
    pathname.startsWith("/auth/v1/") ||
    pathname.startsWith("/rest/v1/") ||
    pathname.startsWith("/storage/v1/") ||
    pathname.startsWith("/functions/v1/");
}

function isSupabaseHost(hostname) {
  return hostname === "supabase.co" || hostname.endsWith(".supabase.co");
}

function isCacheableShellResponse(response) {
  if (!response || !response.ok || response.type !== "basic") return false;
  const cacheControl = (response.headers.get("cache-control") || "").toLowerCase();
  if (cacheControl.includes("no-store") || cacheControl.includes("private")) return false;
  if (response.headers.has("set-cookie")) return false;
  return true;
}

async function cacheShellAssets(cache, html) {
  const assetPaths = new Set();
  const references = html.matchAll(/(?:src|href)=["']([^"']+)["']/g);
  for (const match of references) {
    try {
      const url = new URL(match[1], self.location.origin);
      if (url.origin === self.location.origin && url.pathname.startsWith("/_next/static/")) {
        assetPaths.add(url.href);
      }
    } catch {
      // Ignore malformed or external asset references.
    }
  }
  assetPaths.add(new URL("/focusroom-logo.png", self.location.origin).href);

  await Promise.all([...assetPaths].map(async (assetUrl) => {
    try {
      const response = await fetch(assetUrl, { credentials: "omit", cache: "force-cache" });
      if (response.ok && response.type === "basic") await cache.put(assetUrl, response);
    } catch {
      // One optional asset should not prevent the rest of the shell from caching.
    }
  }));
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      const response = await fetch(ROOT_SHELL_URL, { credentials: "omit", cache: "reload" });
      if (response.ok && response.type === "basic") {
        const html = await response.clone().text();
        await cache.put(ROOT_SHELL_URL, response);
        await cacheShellAssets(cache, html);
      }
    } catch {
      // Install still succeeds if this first visit is temporarily offline.
    }
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  if (request.headers.has("authorization")) return;

  const url = new URL(request.url);
  if (
    url.origin !== self.location.origin ||
    isSupabaseHost(url.hostname) ||
    isNeverCachePath(url.pathname)
  ) {
    return;
  }

  if (request.mode === "navigate" && url.pathname === "/") {
    event.respondWith((async () => {
      try {
        return await fetch(request);
      } catch {
        const cache = await caches.open(CACHE_NAME);
        const cachedShell = await cache.match(ROOT_SHELL_URL);
        return cachedShell ?? new Response("Focusroom is offline. Reconnect and reload to open your study space.", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        });
      }
    })());
    return;
  }

  if (url.pathname === "/focusroom-logo.png") {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (isCacheableShellResponse(response)) {
        await cache.put(request, response.clone());
      }
      return response;
    })());
    return;
  }

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (isCacheableShellResponse(response)) {
        await cache.put(request, response.clone());
      }
      return response;
    })());
  }
});
