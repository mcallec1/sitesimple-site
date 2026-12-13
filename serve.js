const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const PORT = Number(process.env.PORT || 3463);
const DIR = __dirname;
const submissions = fs.mkdtempSync(path.join(os.tmpdir(), 'sitesimple-requests-'));
const MIME = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2'
};

async function saveLocalRequest(req, res) {
  function reply(status, body) {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(body));
  }
  if (req.method !== 'POST' || req.headers['content-type'] !== 'application/json') {
    return reply(400, { ok: false });
  }
  if (req.headers.origin && ![`http://127.0.0.1:${PORT}`, `http://localhost:${PORT}`].includes(req.headers.origin)) {
    return reply(403, { ok: false });
  }
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 16384) return reply(413, { ok: false });
    chunks.push(chunk);
  }
  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString());
  } catch {
    return reply(400, { ok: false });
  }
  const fields = body?.fields;
  if (body?.siteSlug !== 'sitesimple' || body.website ||
      !['Name', 'Website address', 'Email address', 'Message'].every(key =>
        typeof fields?.[key] === 'string' && fields[key].trim())) {
    return reply(400, { ok: false });
  }
  await fs.promises.appendFile(path.join(submissions, 'requests.jsonl'),
    JSON.stringify({ receivedAt: new Date().toISOString(), fields }) + '\n', { mode: 0o600 });
  reply(201, { ok: true, saved: true });
}

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/submit') {
    saveLocalRequest(req, res).catch(() => {
      if (!res.headersSent) res.writeHead(500);
      res.end();
    });
    return;
  }
  let file = path.resolve(DIR, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
  if (!file.startsWith(DIR + path.sep)) { res.writeHead(403); return res.end(); }
  if (!fs.existsSync(file) && !path.extname(file) && fs.existsSync(file + '.html')) {
    file += '.html';
  }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'text/plain' });
    res.end(data);
  });
}).listen(PORT, '127.0.0.1', () => {
  console.log(`Local preview: http://127.0.0.1:${PORT}/\nLocal test requests: ${submissions}`);
});
