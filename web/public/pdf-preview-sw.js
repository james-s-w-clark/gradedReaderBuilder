// Lightweight Service Worker that serves the latest compiled in-memory PDF
// under a real filename URL (e.g. ./pdf-preview/院子里的夏天.pdf) with a
// Content-Disposition header so the browser's built-in PDF viewer Download
// button uses the book title instead of a random blob: UUID.

let latestPdf = null;

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("message", (event) => {
  const data = event.data;
  if (data && data.type === "SET_PDF" && data.bytes && data.filename) {
    latestPdf = {
      bytes: data.bytes,
      filename: String(data.filename),
    };
    if (event.ports && event.ports[0]) {
      event.ports[0].postMessage({ ok: true });
    }
  }
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (!url.pathname.includes("/pdf-preview/") || !latestPdf) {
    return;
  }

  const encoded = encodeURIComponent(latestPdf.filename);
  const asciiBase = latestPdf.filename
    .replace(/\.pdf$/i, "")
    .replace(/[^\x20-\x7e]/g, "")
    .replace(/["\\]/g, "")
    .trim();
  const safeAscii = asciiBase ? `${asciiBase}.pdf` : "graded-reader.pdf";

  event.respondWith(
    new Response(latestPdf.bytes, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${safeAscii}"; filename*=UTF-8''${encoded}`,
        "Cache-Control": "no-store",
      },
    })
  );
});
