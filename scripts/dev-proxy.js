// Zero-dependency CORS proxy for LOCAL WEB DEVELOPMENT only.
//
// Why: CORS is a browser restriction. When the Expo *web* build calls the
// Aarthik Labs preprod API directly from http://localhost:8081, the browser
// blocks reading the response because the API doesn't send
// `Access-Control-Allow-Origin` for that origin. Native (Android/iOS) has no
// CORS, so this proxy is NOT needed there.
//
// What it does: forwards http://localhost:<PORT>/<path> -> <TARGET>/<path>,
// adds permissive CORS headers, answers preflight (OPTIONS) requests, and
// LOGS every request (method, url, headers, payload) + the matching response
// so you have full visibility into what the app is sending and receiving.
//
// Usage:
//   npm run proxy
// then open the app on web, go to Settings, and set
//   Base URL = http://localhost:8010
// (That override persists in the web build's storage only and does not affect
//  your Android/iOS builds.)
//
// Env overrides:
//   PROXY_TARGET=https://other.host   change the upstream API
//   PROXY_PORT=9000                   change the listen port
//   PROXY_LOG_AUTH=1                  print the full Authorization header
//                                     (default: the bearer token is masked)

const http = require('http');
const https = require('https');
const { URL } = require('url');

const TARGET =
  process.env.PROXY_TARGET ||
  'https://preprod.credit.ondc.aarthikbandhu.aarthiklabs.com';
const PORT = Number(process.env.PROXY_PORT || 8010);
const LOG_AUTH_FULL = process.env.PROXY_LOG_AUTH === '1';

const target = new URL(TARGET);
const upstream = target.protocol === 'https:' ? https : http;

let seq = 0;

function applyCors(res, req) {
  res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  // Echo the headers the browser says it wants to send (covers Authorization,
  // Idempotency-Key, x-correlation-id, Content-Type, etc.); fall back to `*`.
  res.setHeader(
    'Access-Control-Allow-Headers',
    req.headers['access-control-request-headers'] || '*',
  );
  res.setHeader('Access-Control-Expose-Headers', '*');
  res.setHeader('Access-Control-Max-Age', '600');
}

// Return a copy of headers with the bearer token masked unless PROXY_LOG_AUTH=1.
function headersForLog(headers) {
  const out = {};
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === 'authorization' && typeof v === 'string' && !LOG_AUTH_FULL) {
      out[k] =
        v.length > 16
          ? `${v.slice(0, 13)}...${v.slice(-4)}  (masked; PROXY_LOG_AUTH=1 to reveal)`
          : '***masked***';
    } else {
      out[k] = v;
    }
  }
  return out;
}

// Pretty-print a body buffer: JSON gets indented, everything else printed raw.
function formatBody(buf, headers) {
  if (!buf || buf.length === 0) return '(empty)';
  const contentType = String(headers['content-type'] || '').toLowerCase();
  const str = buf.toString('utf8');
  if (contentType.includes('json')) {
    try {
      return JSON.stringify(JSON.parse(str), null, 2);
    } catch {
      return str;
    }
  }
  return str;
}

const RULE = '='.repeat(78);

const server = http.createServer((req, res) => {
  applyCors(res, req);

  // Preflight — answered locally, never forwarded upstream.
  if (req.method === 'OPTIONS') {
    console.log(`\n[${new Date().toISOString()}] OPTIONS ${req.url}  → 204 (CORS preflight)`);
    res.writeHead(204);
    res.end();
    return;
  }

  const id = ++seq;

  // Buffer the request body so we can log it AND forward it.
  const reqChunks = [];
  req.on('data', (chunk) => reqChunks.push(chunk));
  req.on('error', (err) => console.error(`#${id} request stream error: ${err.message}`));
  req.on('end', () => {
    const reqBody = Buffer.concat(reqChunks);

    console.log(`\n${RULE}`);
    console.log(`[${new Date().toISOString()}] #${id} REQUEST`);
    console.log(`  --> ${req.method} ${TARGET}${req.url}`);
    console.log('  headers:');
    console.log(JSON.stringify(headersForLog(req.headers), null, 2));
    console.log('  payload:');
    console.log(formatBody(reqBody, req.headers));

    forward(req, res, reqBody, id);
  });
});

function forward(req, res, reqBody, id) {
  const headers = { ...req.headers, host: target.host };
  delete headers.origin;
  delete headers.referer;
  // Ask upstream for an uncompressed response so we can log it readably and
  // pass it straight through (no gzip/br decoding needed).
  delete headers['accept-encoding'];

  const proxyReq = upstream.request(
    {
      protocol: target.protocol,
      hostname: target.hostname,
      port: target.port || (target.protocol === 'https:' ? 443 : 80),
      method: req.method,
      path: req.url,
      headers,
    },
    (proxyRes) => {
      // Buffer the response so we can log it AND relay it.
      const resChunks = [];
      proxyRes.on('data', (chunk) => resChunks.push(chunk));
      proxyRes.on('end', () => {
        const resBody = Buffer.concat(resChunks);

        console.log(`[${new Date().toISOString()}] #${id} RESPONSE`);
        console.log(`  <-- ${proxyRes.statusCode} ${proxyRes.statusMessage || ''}  (${req.method} ${req.url})`);
        console.log('  body:');
        console.log(formatBody(resBody, proxyRes.headers));
        console.log(RULE);

        // Strip upstream CORS headers (ours, set via setHeader, survive
        // writeHead) and length/encoding headers we recompute ourselves.
        const passthrough = { ...proxyRes.headers };
        delete passthrough['access-control-allow-origin'];
        delete passthrough['access-control-allow-methods'];
        delete passthrough['access-control-allow-headers'];
        delete passthrough['access-control-allow-credentials'];
        delete passthrough['access-control-expose-headers'];
        delete passthrough['content-encoding'];
        delete passthrough['content-length'];
        delete passthrough['transfer-encoding'];

        res.writeHead(proxyRes.statusCode || 502, passthrough);
        res.end(resBody); // Node sets Content-Length from the buffer
      });
    },
  );

  proxyReq.on('error', (err) => {
    console.error(`\n[${new Date().toISOString()}] #${id} PROXY ERROR for ${req.method} ${req.url}: ${err.message}`);
    if (!res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'application/json' });
    }
    res.end(JSON.stringify({ proxyError: err.message }));
  });

  if (reqBody.length) proxyReq.write(reqBody);
  proxyReq.end();
}

server.listen(PORT, () => {
  console.log(`[proxy] CORS proxy listening on http://localhost:${PORT}`);
  console.log(`[proxy] forwarding   ->  ${TARGET}`);
  console.log(`[proxy] logging full request + response (auth ${LOG_AUTH_FULL ? 'VISIBLE' : 'masked'})`);
  console.log(`[proxy] In the app (web) Settings, set Base URL = http://localhost:${PORT}`);
});
