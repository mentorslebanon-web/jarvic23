// Live voice bridge: browser <-> this server <-> Gemini Live.
// The browser never sees the Gemini key. Who the user is, what Jarvis knows and what it may do all come from the
// Next.js app, using the user's own sign-in cookie, so one user can never act for another.
const { WebSocketServer } = require('ws');
const { GoogleGenAI, Modality } = require('@google/genai');

const MODEL = process.env.GEMINI_LIVE_MODEL || 'gemini-4-live';
const VOICE = process.env.GEMINI_LIVE_VOICE || 'Charon';
const IDLE_MS = 3 * 60 * 1000;
const RESUME_MS = 5 * 60 * 1000;
const MAX_UPSTREAM_RETRIES = 4;

const active = new Map(); // userId -> close function, one live conversation per user
const resume = new Map(); // userId -> { handle, lang, at }

const send = (ws, obj) => { if (ws.readyState === 1) { try { ws.send(JSON.stringify(obj)); } catch {} } };

function sameOrigin(req) {
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim().toLowerCase();
  try { return new URL(req.headers.origin).host.toLowerCase() === host; } catch { return false; }
}

function createLiveServer({ port }) {
  const base = `http://127.0.0.1:${port}`;
  const wss = new WebSocketServer({ noServer: true, maxPayload: 256 * 1024 });
  const call = async (cookie, path, init = {}) => {
    const r = await fetch(base + path, { ...init, headers: { 'Content-Type': 'application/json', cookie }, signal: AbortSignal.timeout(15000) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
    return j;
  };

  function handleUpgrade(req, socket, head, query) {
    if (!sameOrigin(req)) { socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n'); return; }
    if (!String(req.headers.cookie || '').includes('jc_session=')) { socket.end('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n'); return; }
    wss.handleUpgrade(req, socket, head, ws => run(ws, req.headers.cookie, query).catch(e => {
      console.error('[live]', e.message);
      send(ws, { type: 'error', message: 'Live voice could not start.' });
      ws.close();
    }));
  }

  async function run(ws, cookie, query) {
    const lang = query.lang === 'ar' ? 'ar' : 'en';
    let closed = false, upstream = null, generation = 0, retries = 0, handle = null, reconnecting = false;
    let last = Date.now(), billedAt = 0, left = 0, uid = null, ticker = null;

    const bill = () => {
      if (!billedAt) return Promise.resolve();
      const seconds = Math.round((Date.now() - billedAt) / 1000);
      billedAt = Date.now();
      return call(cookie, '/api/jarvis/live-context', { method: 'POST', body: JSON.stringify({ seconds }) }).then(s => { left = s.secondsLeft || 0; }).catch(() => {});
    };
    const close = (message, code) => {
      if (closed) return;
      closed = true;
      clearInterval(ticker);
      if (message) send(ws, { type: 'ended', code, message });
      bill(); billedAt = 0;
      if (uid && active.get(uid) === close) active.delete(uid);
      if (uid && handle) resume.set(uid, { handle, lang, at: Date.now() });
      try { upstream?.close(); } catch {}
      try { ws.close(); } catch {}
    };
    ws.on('close', () => close());
    ws.on('error', () => close());
    ws.on('message', raw => {
      if (closed || !upstream || reconnecting) return;
      let m; try { m = JSON.parse(raw.toString()); } catch { return; }
      try {
        if (m.type === 'audio' && typeof m.data === 'string') upstream.sendRealtimeInput({ audio: { data: m.data, mimeType: 'audio/pcm;rate=16000' } });
        else if (m.type === 'text' && m.text) { last = Date.now(); upstream.sendRealtimeInput({ text: String(m.text).slice(0, 800) }); }
        else if (m.type === 'stop') { handle = null; if (uid) resume.delete(uid); close(); }
      } catch (e) { console.error('[live] send', e.message); }
    });

    const ctx = await call(cookie, `/api/jarvis/live-context?start=1&lang=${lang}`);
    if (closed) return;
    if (!ctx.ready || !ctx.instructions) { send(ws, { type: 'error', code: ctx.reason, message: 'Live voice is not available.' }); return close(); }
    uid = ctx.userId; left = ctx.secondsLeft;
    active.get(uid)?.('Jarvis was opened in another window.', 'replaced');
    active.set(uid, close);

    const prev = resume.get(uid); resume.delete(uid);
    if (query.resume === '1' && prev && prev.lang === lang && Date.now() - prev.at < RESUME_MS) handle = prev.handle;
    const resumed = !!handle;

    const ai = new GoogleGenAI({ apiKey: String(process.env.GEMINI_API_KEY).trim(), apiVersion: 'v1beta' });

    const runCalls = async (calls, session) => {
      const functionResponses = await Promise.all(calls.map(async c => {
        let out;
        try { out = await call(cookie, '/api/jarvis/action', { method: 'POST', body: JSON.stringify({ name: c.name, args: c.args || {} }) }); }
        catch (e) { out = { result: { ok: false, error: 'This did not work. Tell the user.' }, ui: { type: 'error', text: 'That action failed.' } }; }
        if (out.ui) send(ws, { type: 'ui', ui: out.ui });
        return { id: c.id, name: c.name, response: out.result };
      }));
      if (closed) return;
      try { (session === upstream ? session : upstream).sendToolResponse({ functionResponses }); } catch (e) { console.error('[live] tool response', e.message); }
    };

    const connect = async () => {
      const mine = ++generation;
      const s = await ai.live.connect({
        model: MODEL,
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE } } },
          inputAudioTranscription: {}, outputAudioTranscription: {},
          contextWindowCompression: { slidingWindow: {} },
          sessionResumption: handle ? { handle } : {},
          tools: [{ functionDeclarations: ctx.tools }],
          systemInstruction: ctx.instructions,
        },
        callbacks: {
          onmessage: m => {
            if (closed || mine !== generation) return;
            const sc = m.serverContent, u = m.sessionResumptionUpdate;
            if (u?.resumable && u.newHandle) handle = u.newHandle;
            if (sc?.inputTranscription?.text) { last = Date.now(); send(ws, { type: 'user', text: sc.inputTranscription.text }); }
            if (sc?.outputTranscription?.text) { last = Date.now(); send(ws, { type: 'jarvis', text: sc.outputTranscription.text }); }
            for (const p of sc?.modelTurn?.parts || []) if (p.inlineData?.data) { last = Date.now(); send(ws, { type: 'audio', data: p.inlineData.data }); }
            if (sc?.interrupted) send(ws, { type: 'interrupted' });
            if (sc?.turnComplete) { retries = 0; send(ws, { type: 'turnComplete' }); }
            if (m.toolCall?.functionCalls?.length) { last = Date.now(); send(ws, { type: 'working' }); runCalls(m.toolCall.functionCalls, s).catch(() => {}); }
            if (m.goAway) reconnect();
          },
          onerror: e => { if (mine === generation) console.error('[live] upstream', e?.message || ''); },
          onclose: e => { if (!closed && mine === generation) { if (e?.reason) console.error('[live] closed', e.code, String(e.reason).slice(0, 200)); reconnect(); } },
        },
      });
      if (closed || mine !== generation) { try { s.close(); } catch {} return; }
      const old = upstream; upstream = s;
      if (old) { try { old.close(); } catch {} }
    };
    // Google ends each connection after about ten minutes. Continue the same conversation on a new one.
    const reconnect = async () => {
      if (closed || reconnecting) return;
      reconnecting = true;
      while (!closed && retries < MAX_UPSTREAM_RETRIES) {
        retries++;
        try { await connect(); reconnecting = false; return; }
        catch (e) { console.error('[live] reconnect', e.message); await new Promise(r => setTimeout(r, 400 * retries)); if (retries === 2) handle = null; }
      }
      reconnecting = false;
      close('The voice connection was lost. Please start again.', 'lost');
    };

    try { await connect(); }
    catch (e) {
      if (!handle) throw e;
      handle = null; await connect();
    }
    if (closed) return;
    billedAt = Date.now();
    ticker = setInterval(async () => {
      if (Date.now() - last > IDLE_MS) return close('I stopped listening because it was quiet for a few minutes.', 'idle');
      if (left - (Date.now() - billedAt) / 1000 <= 0) return close('You have used today\'s live voice minutes. You can still use the turn by turn voice.', 'limit');
      if (Date.now() - billedAt > 60000) await bill();
    }, 5000);
    send(ws, { type: 'ready', resumed: resumed && !!handle });
    if (!(resumed && handle)) upstream.sendRealtimeInput({ text: lang === 'ar' ? 'ابدأ: سلّم عليّ باسمي بجملة قصيرة، ثم اسألني عن فكرتي أو عن الفرصة التي أبحث عنها. إذا كانت عندي فكرة محفوظة، اسألني عنها.' : 'Start: greet me by name in one short sentence, then ask about my idea or the opportunity I am looking for. If I have a saved idea, ask about that.' });
  }
  return { handleUpgrade, shutdown: () => { for (const c of [...active.values()]) c('The server is restarting. Please start again.', 'restart'); } };
}
module.exports = { createLiveServer };
