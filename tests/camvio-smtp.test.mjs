import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { rawMessage, smtpSend, smtpVerify } from '../lib/camvio-smtp.ts';

// A tiny SMTP server: enough of the protocol to prove our client speaks it, with no
// network and no mail. Each test starts one on a random port.
function fakeServer({ failAuth = false } = {}) {
  const received = [];
  const server = net.createServer((socket) => {
    let stage = 'greeting';
    let buffer = '';
    let data = '';
    socket.write('220 fake ESMTP\r\n');
    socket.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      for (;;) {
        if (stage === 'data') {
          const end = buffer.indexOf('\r\n.\r\n');
          if (end === -1) return;
          data += buffer.slice(0, end);
          buffer = buffer.slice(end + 5);
          received.push(data);
          socket.write('250 queued\r\n');
          stage = 'ready';
          continue;
        }
        const index = buffer.indexOf('\r\n');
        if (index === -1) return;
        const line = buffer.slice(0, index);
        buffer = buffer.slice(index + 2);
        if (stage === 'greeting' || line.startsWith('EHLO')) { socket.write('250-fake\r\n250 AUTH LOGIN\r\n'); stage = 'ready'; continue; }
        if (line === 'AUTH LOGIN') { socket.write('334 VXNlcm5hbWU6\r\n'); stage = 'user'; continue; }
        if (stage === 'user') { socket.write('334 UGFzc3dvcmQ6\r\n'); stage = 'pass'; continue; }
        if (stage === 'pass') {
          if (failAuth) { socket.write('535 nope\r\n'); stage = 'ready'; continue; }
          socket.write('235 ok\r\n'); stage = 'ready'; continue;
        }
        if (line.startsWith('MAIL FROM')) { socket.write('250 ok\r\n'); continue; }
        if (line.startsWith('RCPT TO')) { socket.write('250 ok\r\n'); continue; }
        if (line === 'DATA') { socket.write('354 go\r\n'); stage = 'data'; data = ''; continue; }
        if (line === 'QUIT') { socket.write('221 bye\r\n'); socket.end(); continue; }
        socket.write('250 ok\r\n');
      }
    });
  });
  return { server, received };
}

const listen = (server) => new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server.address().port)));

test('the client authenticates, sends and stuffs leading dots', async () => {
  const { server, received } = fakeServer();
  const port = await listen(server);
  const result = await smtpSend({ host: '127.0.0.1', port, user: 'user@example.com', pass: 'secret', starttls: false, timeoutMs: 3000 }, {
    from: { address: 'noreply@carviojobs.com', name: 'CAMVIO' },
    to: 'student@example.com', subject: 'New roles', text: 'line one\n.leading dot\nline three',
  });
  assert.match(result.id, /^camvio\..+@carviojobs\.com$/);
  assert.equal(received.length, 1);
  const body = Buffer.from(received[0].split('Content-Transfer-Encoding: base64\r\n\r\n')[1].trim(), 'base64').toString('utf8');
  assert.match(body, /line one\n\.leading dot/);
  server.close();
});

test('a refused login is reported, never retried', async () => {
  const { server } = fakeServer({ failAuth: true });
  const port = await listen(server);
  const verify = await smtpVerify({ host: '127.0.0.1', port, user: 'user@example.com', pass: 'wrong', starttls: false, timeoutMs: 3000 });
  assert.equal(verify.ok, false);
  assert.match(verify.error, /auth failed/);
  await assert.rejects(smtpSend({ host: '127.0.0.1', port, user: 'u@example.com', pass: 'wrong', starttls: false, timeoutMs: 3000 }, { from: { address: 'noreply@carviojobs.com', name: 'CAMVIO' }, to: 'student@example.com', subject: 's', text: 't' }), /auth failed/);
  server.close();
});

test('verify proves the credentials without sending a message', async () => {
  const { server, received } = fakeServer();
  const port = await listen(server);
  const verify = await smtpVerify({ host: '127.0.0.1', port, user: 'user@example.com', pass: 'secret', starttls: false, timeoutMs: 3000 });
  assert.deepEqual([verify.ok, verify.stage], [true, 'authenticated']);
  assert.equal(received.length, 0);
  server.close();
});

test('headers carry the product name, the message id and the unsubscribe pair', () => {
  const raw = rawMessage({ from: { address: 'noreply@carviojobs.com', name: 'CAMVIO' }, to: 'student@example.com', subject: 'שלום', text: 'body', headers: { 'List-Unsubscribe': '<https://camvio.example/u?u=1>' } }, 'camvio.123@carviojobs.com');
  // An ASCII display name stays readable; a non-ASCII subject is encoded, never raw.
  assert.match(raw, /From: CAMVIO <noreply@carviojobs\.com>/);
  assert.match(raw, /Message-ID: <camvio\.123@carviojobs\.com>/);
  assert.match(raw, /List-Unsubscribe: <https:\/\/camvio\.example\/u\?u=1>/);
  assert.match(raw, /^Subject: =\?UTF-8\?B\?/m);
});
