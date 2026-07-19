// Widget Camion Net × VigiEau — petit serveur Node sans dépendance.
// Sert public/index.html et proxifie /api/vigieau vers l'API officielle
// (contourne le CORS). Aucun cache : les restrictions changent chaque jour,
// on veut toujours la donnée live au moment de la consultation.

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');
const VIGIEAU = 'https://api.vigieau.gouv.fr/api/zones';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  // --- Proxy VigiEau (évite le CORS, force le direct/live) ---
  if (url.pathname === '/api/vigieau') {
    try {
      const target = `${VIGIEAU}?${url.searchParams.toString()}`;
      const upstream = await fetch(target, { headers: { Accept: 'application/json' } });
      const body = await upstream.text();
      res.writeHead(upstream.status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store, max-age=0',
      });
      res.end(body);
    } catch (e) {
      res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ error: 'proxy_indisponible', message: String((e && e.message) || e) }));
    }
    return;
  }

  // --- Téléchargement d'un arrêté préfectoral (PDF officiel) ---
  // On proxifie le PDF pour forcer le téléchargement local (Content-Disposition),
  // en n'autorisant QUE les URLs officielles VigiEau / RegleAu (anti open-proxy).
  if (url.pathname === '/api/arrete') {
    const target = url.searchParams.get('url') || '';
    const name = (url.searchParams.get('name') || 'arrete-prefectoral.pdf').replace(/[^\w.\-]+/g, '_');
    let host = '';
    try { host = new URL(target).host; } catch (_) { /* invalide */ }
    const allowed = /regleau[a-z0-9.\-]*\.ovh\.net$/i.test(host) || /(^|\.)vigieau\.gouv\.fr$/i.test(host) || /(^|\.)gouv\.fr$/i.test(host);
    if (!target.startsWith('https://') || !allowed) {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('URL de document non autorisée');
      return;
    }
    try {
      const upstream = await fetch(target);
      if (!upstream.ok) { res.writeHead(upstream.status); res.end('Document indisponible'); return; }
      const buf = Buffer.from(await upstream.arrayBuffer());
      res.writeHead(200, {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${name}"`,
        'Cache-Control': 'no-store',
      });
      res.end(buf);
    } catch (e) {
      res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Téléchargement impossible');
    }
    return;
  }

  // --- Fichiers statiques (public/) ---
  let rel = decodeURIComponent(url.pathname);
  if (rel === '/') rel = '/index.html';
  const filePath = path.join(PUBLIC, path.normalize(rel).replace(/^(\.\.[\\/])+/, ''));
  if (!filePath.startsWith(PUBLIC)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Interdit');
    return;
  }
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Introuvable');
      return;
    }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(filePath)] || 'application/octet-stream' });
    res.end(data);
  });
});

server.listen(PORT, () => console.log(`Widget VigiEau → http://localhost:${PORT}`));
