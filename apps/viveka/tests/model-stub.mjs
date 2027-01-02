// Stands in for the Anthropic Messages API in the end-to-end test. It checks the request and returns fixed text.
import { createServer } from 'node:http';
createServer((q, r) => {
  let body = ''; q.on('data', d => { body += d; }).on('end', () => {
    const m = JSON.parse(body), ok = q.url === '/v1/messages' && q.headers['x-api-key'] && m.model && m.max_tokens > 1000 && m.messages[0].role === 'user';
    const text = m.system.includes('review a written answer') ? '{"summary":"STUB summary","strengths":["One"],"gaps":["Two"],"question":"Three?"}' : 'STUB: what supports that?';
    r.writeHead(ok ? 200 : 400, { 'Content-Type': 'application/json' }).end(JSON.stringify({ content: [{ type: 'thinking', thinking: '…' }, { type: 'text', text }] }));
  });
}).listen(9099);
