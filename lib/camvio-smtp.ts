// A small SMTP client, written here because the project has no mail library and a
// dependency added without a lockfile update breaks the build. It speaks the one
// flow Maileroo needs: EHLO, STARTTLS, AUTH LOGIN, MAIL FROM, RCPT TO, DATA, QUIT.
// No retries, no DSN: a failure is reported, never guessed at.
import net from 'node:net';
import tls from 'node:tls';
import { randomUUID } from 'node:crypto';

export type SmtpConfig = {
  host: string;
  port: number;
  user: string;
  pass: string;
  // Tests use a plain connection; production uses STARTTLS on 587.
  starttls?: boolean;
  timeoutMs?: number;
};

export type SmtpMessage = {
  from: { address: string; name: string };
  to: string;
  subject: string;
  text: string;
  html?: string;
  headers?: Record<string, string>;
};

type Reply = { code: number; lines: string[] };

class Session {
  private socket: net.Socket | tls.TLSSocket;
  private pending: string[] = [];
  private queue: Reply[] = [];
  private waiters: ((reply: Reply) => void)[] = [];
  private failure: Error | null = null;

  constructor(socket: net.Socket | tls.TLSSocket) {
    this.socket = socket;
    this.attach(socket);
  }

  private attach(socket: net.Socket | tls.TLSSocket) {
    socket.setEncoding('utf8');
    socket.on('data', (chunk: string) => {
      for (const line of chunk.split('\r\n')) {
        if (!line) continue;
        this.pending.push(line);
        // A reply ends on a line whose fourth character is a space: "250 done".
        if (/^\d{3} /.test(line)) {
          const reply = { code: Number(line.slice(0, 3)), lines: this.pending.splice(0) };
          const waiter = this.waiters.shift();
          if (waiter) waiter(reply);
          else this.queue.push(reply);
        }
      }
    });
    socket.on('error', (error) => {
      this.failure = error instanceof Error ? error : new Error('socket error');
      for (const waiter of this.waiters.splice(0)) waiter({ code: 0, lines: [this.failure.message] });
    });
  }

  read(timeoutMs: number): Promise<Reply> {
    const queued = this.queue.shift();
    if (queued) return Promise.resolve(queued);
    if (this.failure) return Promise.resolve({ code: 0, lines: [this.failure.message] });
    return new Promise((resolve) => {
      const timer = setTimeout(() => resolve({ code: 0, lines: ['timeout'] }), timeoutMs);
      this.waiters.push((reply) => { clearTimeout(timer); resolve(reply); });
    });
  }

  async command(line: string, timeoutMs: number): Promise<Reply> {
    this.socket.write(line + '\r\n');
    return this.read(timeoutMs);
  }

  async upgrade(host: string, timeoutMs: number): Promise<void> {
    const secure = tls.connect({ socket: this.socket as net.Socket, servername: host });
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('tls timeout')), timeoutMs);
      secure.once('secureConnect', () => { clearTimeout(timer); resolve(); });
      secure.once('error', (error) => { clearTimeout(timer); reject(error); });
    });
    this.socket = secure;
    this.attach(secure);
  }

  write(raw: string) { this.socket.write(raw); }
  end() { this.socket.end(); }
}

const b64 = (value: string) => Buffer.from(value, 'utf8').toString('base64');

async function connect(config: SmtpConfig): Promise<Session> {
  const timeout = config.timeoutMs ?? 15_000;
  const socket = await new Promise<net.Socket>((resolve, reject) => {
    const connection = net.connect({ host: config.host, port: config.port });
    const timer = setTimeout(() => { connection.destroy(); reject(new Error('connect timeout')); }, timeout);
    connection.once('connect', () => { clearTimeout(timer); resolve(connection); });
    connection.once('error', (error) => { clearTimeout(timer); reject(error); });
  });
  return new Session(socket);
}

async function authenticate(session: Session, config: SmtpConfig, timeout: number) {
  const ehlo = await session.command('EHLO camvio.local', timeout);
  if (ehlo.code !== 250) throw new Error(`ehlo failed: ${ehlo.code}`);
  if (config.starttls !== false) {
    const starttls = await session.command('STARTTLS', timeout);
    if (starttls.code !== 220) throw new Error(`starttls refused: ${starttls.code}`);
    await session.upgrade(config.host, timeout);
    const again = await session.command('EHLO camvio.local', timeout);
    if (again.code !== 250) throw new Error(`ehlo after starttls failed: ${again.code}`);
  }
  const auth = await session.command('AUTH LOGIN', timeout);
  if (auth.code !== 334) throw new Error(`auth refused: ${auth.code}`);
  const user = await session.command(b64(config.user), timeout);
  if (user.code !== 334) throw new Error(`auth user refused: ${user.code}`);
  const pass = await session.command(b64(config.pass), timeout);
  if (pass.code !== 235) throw new Error(`auth failed: ${pass.code}`);
}

// Proves the credentials work without sending a message: connect, upgrade, log in,
// say goodbye. This is the check that runs before any real alert goes out.
export async function smtpVerify(config: SmtpConfig): Promise<{ ok: boolean; stage: string; error?: string }> {
  const timeout = config.timeoutMs ?? 15_000;
  let session: Session | null = null;
  try {
    session = await connect(config);
    const greeting = await session.read(timeout);
    if (greeting.code !== 220) return { ok: false, stage: 'greeting', error: String(greeting.code) };
    await authenticate(session, config, timeout);
    await session.command('QUIT', timeout);
    return { ok: true, stage: 'authenticated' };
  } catch (error) {
    return { ok: false, stage: 'auth', error: error instanceof Error ? error.message : 'unknown' };
  } finally {
    session?.end();
  }
}

const encodeHeader = (value: string) => (/^[\x20-\x7e]*$/.test(value) ? value : `=?UTF-8?B?${b64(value)}?=`);

export function rawMessage(message: SmtpMessage, messageId: string): string {
  const headers: Record<string, string> = {
    Date: new Date().toUTCString(),
    From: `${encodeHeader(message.from.name)} <${message.from.address}>`,
    To: message.to,
    Subject: encodeHeader(message.subject),
    'Message-ID': `<${messageId}>`,
    'MIME-Version': '1.0',
    ...(message.headers || {}),
  };
  const body = message.html
    ? [
        'Content-Type: multipart/alternative; boundary="camvio-boundary"',
        '',
        '--camvio-boundary',
        'Content-Type: text/plain; charset=UTF-8',
        'Content-Transfer-Encoding: base64',
        '',
        b64(message.text),
        '--camvio-boundary',
        'Content-Type: text/html; charset=UTF-8',
        'Content-Transfer-Encoding: base64',
        '',
        b64(message.html),
        '--camvio-boundary--',
      ]
    : ['Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', b64(message.text)];
  const head = Object.entries(headers).map(([key, value]) => `${key}: ${value}`).join('\r\n');
  return [head, '', ...body].join('\r\n');
}

export async function smtpSend(config: SmtpConfig, message: SmtpMessage): Promise<{ id: string }> {
  const timeout = config.timeoutMs ?? 15_000;
  const session = await connect(config);
  const messageId = `camvio.${randomUUID()}@carviojobs.com`;
  try {
    const greeting = await session.read(timeout);
    if (greeting.code !== 220) throw new Error(`greeting failed: ${greeting.code}`);
    await authenticate(session, config, timeout);
    const from = await session.command(`MAIL FROM:<${message.from.address}>`, timeout);
    if (from.code !== 250) throw new Error(`sender refused: ${from.code}`);
    const to = await session.command(`RCPT TO:<${message.to}>`, timeout);
    if (to.code !== 250 && to.code !== 251) throw new Error(`recipient refused: ${to.code}`);
    const data = await session.command('DATA', timeout);
    if (data.code !== 354) throw new Error(`data refused: ${data.code}`);
    // Dot stuffing: a line that starts with a dot would end the message early.
    const body = rawMessage(message, messageId).replace(/\r\n\./g, '\r\n..');
    session.write(body + '\r\n.\r\n');
    const accepted = await session.read(timeout);
    if (accepted.code !== 250) throw new Error(`message refused: ${accepted.code}`);
    await session.command('QUIT', timeout);
    return { id: messageId };
  } finally {
    session.end();
  }
}
