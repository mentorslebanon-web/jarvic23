// Runs the jobs listed in vercel.json when the app is not hosted on Vercel. Times are UTC, as on Vercel.
// Turn on with ENABLE_SCHEDULER=1 on ONE instance only.
const { crons } = require('./vercel.json');
const REMINDERS = { path: '/api/cron/reminders', schedule: '* * * * *' };
const part = (f, v) => f.split(',').some(x => { const m = /^(\*|\d+)(?:-(\d+))?(?:\/(\d+))?$/.exec(x); if (!m) return false; const step = +(m[3] || 1); if (m[1] === '*') return v % step === 0; const a = +m[1], b = m[2] ? +m[2] : m[3] ? 59 : a; return v >= a && v <= b && (v - a) % step === 0; });
const matches = (expr, d) => { const [mi, h, dom, mo, dow] = expr.trim().split(/\s+/); return part(mi, d.getUTCMinutes()) && part(h, d.getUTCHours()) && part(dom, d.getUTCDate()) && part(mo, d.getUTCMonth() + 1) && part(dow, d.getUTCDay()); };
function startScheduler({ port }) {
  const secret = process.env.CRON_SECRET || '';
  if (secret.length < 16) { console.error('> Scheduler is off: CRON_SECRET must have 16+ characters.'); return; }
  const running = new Set(); let lastMinute = '';
  const tick = () => {
    const now = new Date(), key = now.toISOString().slice(0, 16);
    if (key === lastMinute) return; lastMinute = key;
    for (const job of [REMINDERS, ...crons.filter(c => c.path !== REMINDERS.path)]) {
      if (!matches(job.schedule, now) || running.has(job.path)) continue;
      running.add(job.path);
      fetch(`http://127.0.0.1:${port}${job.path}`, { headers: { authorization: 'Bearer ' + secret }, signal: AbortSignal.timeout(300000) })
        .then(r => { if (!r.ok) console.error('[scheduler]', job.path, r.status); }).catch(e => console.error('[scheduler]', job.path, e.message)).finally(() => running.delete(job.path));
    }
  };
  setInterval(tick, 5000); tick();
  console.log('> Scheduler is on');
}
module.exports = { startScheduler, matches };
