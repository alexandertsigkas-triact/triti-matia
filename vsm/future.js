/*
 * Future-state value stream: the prompt that asks Claude for a proposal, the cleaning of its
 * answer, and the figures, which the page computes itself (never the model). Plain JavaScript
 * with no imports, so the same text runs in the browser (embedded into index.html by
 * vsm/embed.mjs) and in Node (the subscription server).
 * P·L·T framework created by Alexander Tsigkas.
 */
const VSMF = (() => {
  const LINKS = ['flow', 'fifo', 'supermarket', 'push'];
  const str = (v, max = 400) => String(v ?? '').trim().slice(0, max);
  const arr = (v) => (Array.isArray(v) ? v : []);
  const num = (x) => { const n = Number(x); return x === null || x === '' || x === undefined || !Number.isFinite(n) || n < 0 ? null : n; };

  /** Current-state figures, computed from the corrected table. */
  function current(v) {
    const days = (pcs, d) => d ?? (pcs != null && v.demand ? pcs / v.demand : null);
    const stock = [...v.processes.map((p) => days(p.invPcs, p.invDays)), days(v.fgPcs, v.fgDays)];
    const known = stock.filter((x) => x != null);
    const avail = v.available || 28800;
    const lead = known.length ? known.reduce((a, b) => a + b, 0) : null;
    const va = v.processes.reduce((a, p) => a + (p.ct || 0), 0) || null;
    return {
      lead, va, ratio: lead && va ? va / (lead * avail + va) * 100 : null,
      takt: v.demand ? avail / v.demand : null,
      points: v.processes.filter((p) => p.invPcs || p.invDays).length + (v.fgPcs || v.fgDays ? 1 : 0),
      steps: v.processes.length,
      pcs: v.processes.reduce((a, p) => a + (p.invPcs || 0), 0) + (v.fgPcs || 0) || null,
    };
  }

  function futurePrompt({ analysis, vsm, lang, note }) {
    const language = { el: 'Greek (Modern Greek, plain everyday register)', en: 'English (plain everyday register, British spelling)', de: 'German (plain everyday register, standard German)' }[lang] || 'English';
    const F = current(vsm);
    const table = vsm.processes.map((p, i) => `${i}. ${p.name || 'step ' + (i + 1)} | stock before: ${p.invPcs ?? '?'} pcs / ${p.invDays ?? '?'} days | C/T ${p.ct ?? '?'} s | C/O ${p.co ?? '?'} min | uptime ${p.uptime ?? '?'} % | operators ${p.operators ?? '?'}`).join('\n');
    const reading = {
      logics: arr(analysis.logics).map((l, i) => `${i}. ${str(l.name, 80)}: ${str(l.wants, 160)}`),
      meetingPoints: arr(analysis.thresholds).map((t) => `${str(t.title, 80)}: ${str(t.happens, 200)}`),
      moves: arr(analysis.moves).map((m) => `${str(m.title, 80)}: ${str(m.how, 200)}`),
    };
    return `You are an experienced lean practitioner. Design the FUTURE-STATE value stream for the current state below. It is a proposal for a team to discuss in a workshop, not a final solution.

CURRENT STATE (corrected by the user; "?" = unknown)
${table}
Finished goods: ${vsm.fgPcs ?? '?'} pcs / ${vsm.fgDays ?? '?'} days
Customer demand: ${vsm.demand ?? '?'} pcs per day · available time: ${vsm.available ?? '? (assume 28,800 s)'} s per day · takt: ${F.takt ? Math.round(F.takt) + ' s' : 'unknown'}
${note ? `\nCONSTRAINTS AND GOALS GIVEN BY THE USER (respect them strictly):\n${str(note, 1500)}\n` : ''}
THE READING OF THIS VALUE STREAM (which logics meet, where they meet, the moves already proposed):
${JSON.stringify(reading)}

Design it the way a lean practitioner would, answering the eight future-state questions: takt; build to a finished-goods supermarket or ship directly; where continuous flow is possible; where supermarket pull is needed; the single pacemaker that receives the schedule; how the mix is levelled at the pacemaker; what increment of work is released; which improvements (kaizen) the design needs.
Rules:
- Use the step names of the current state. You may merge consecutive steps into one flow cell; list the merged current indices in "from".
- Never invent figures. Keep each step's C/T, C/O and uptime from the current state unless a kaizen on that step says how it changes; for a flow cell, C/T = total work content of the merged steps divided by the number of operators. If a figure is unknown, use null.
- "before" is the link INTO the step from the previous step (for the first step, from raw material): "flow" (one-piece flow, no stock), "fifo" (FIFO lane with a maximum), "supermarket" (pull from a supermarket with kanban), "push" (unchanged push stock; only where a change is not justified). Give "maxPcs" for fifo and supermarket, sized from demand and changeover or reliability, and explain the size in "why".
- Exactly one pacemaker. Upstream of it material is pulled; downstream of it it flows (flow or fifo).
- A step whose C/T would exceed takt needs a kaizen, or a second operator, or the proposal must say so in "assumptions".
- Each improvement loop lists the steps it covers, a goal, at most four actions and one measurable KPI; number the loops in the order to implement (pacemaker loop first).
- For each link and for the pacemaker, say in "why" in one sentence which two concerns from the reading it lets act together (for example the customer's rhythm and the economics of changeovers). Use lean terms; do not use P·L·T terms (contexture, transjunction, liminal, K/L/T).
- Say who sets the rules for whom in the information flow today (typically the schedule pushes every process and the processes take it as given) and how the future state exchanges those places (for example the customer's pull and the pacemaker set the rhythm, and production control takes it as given), in "roles".
- Write all text in ${language}.

Return ONLY JSON with exactly this shape:
{"summary": string (2–3 sentences: the idea of the future state),
 "shipping": "supermarket" | "ship", "fgMaxPcs": number or null, "fgWhy": string,
 "steps": [{"name": string, "from": [current indices], "ct": number|null, "co": number|null, "uptime": number|null, "operators": number|null, "before": "flow"|"fifo"|"supermarket"|"push", "maxPcs": number|null, "why": string, "kaizen": string|null}],
 "pacemaker": index into steps, "pacemakerWhy": string,
 "schedule": string (how production control sends the schedule, to the pacemaker only),
 "roles": string (1–2 sentences: who sets the rules for whom today, and how the future state exchanges it),
 "levelling": string|null (mix and volume levelling at the pacemaker; pitch if it can be set),
 "supplier": string|null (delivery to the first supermarket), "customer": string|null (how the customer is served),
 "loops": [{"name": string, "steps": [step indices], "goal": string, "actions": [string], "kpi": string}],
 "assumptions": [string] (what the proposal takes for granted or could not know; at most 5)}`;
  }

  function clean(raw, vsm) {
    const d = raw && typeof raw === 'object' ? raw : {};
    const n = vsm.processes.length;
    const steps = arr(d.steps).slice(0, 10).map((s, i) => ({
      name: str(s.name, 80) || `#${i + 1}`,
      from: arr(s.from).map(Number).filter((j) => Number.isInteger(j) && j >= 0 && j < n),
      ct: num(s.ct), co: num(s.co), uptime: num(s.uptime) != null ? Math.min(100, num(s.uptime)) : null, operators: num(s.operators),
      before: LINKS.includes(s.before) ? s.before : 'push',
      maxPcs: num(s.maxPcs), why: str(s.why, 300), kaizen: s.kaizen ? str(s.kaizen, 240) : null,
    }));
    if (!steps.length) throw new Error('empty future state');
    const pm = Number(d.pacemaker);
    const loops = arr(d.loops).slice(0, 6).map((l, i) => ({
      name: str(l.name, 80) || `Loop ${i + 1}`,
      steps: arr(l.steps).map(Number).filter((j) => Number.isInteger(j) && j >= 0 && j < steps.length),
      goal: str(l.goal, 240), actions: arr(l.actions).slice(0, 4).map((a) => str(a, 200)).filter(Boolean), kpi: str(l.kpi, 160),
    }));
    return {
      summary: str(d.summary, 700),
      shipping: d.shipping === 'ship' ? 'ship' : 'supermarket', fgMaxPcs: num(d.fgMaxPcs), fgWhy: str(d.fgWhy, 300),
      steps, pacemaker: Number.isInteger(pm) && pm >= 0 && pm < steps.length ? pm : steps.length - 1, pacemakerWhy: str(d.pacemakerWhy, 300),
      schedule: str(d.schedule, 300), roles: str(d.roles, 400), levelling: d.levelling ? str(d.levelling, 300) : null,
      supplier: d.supplier ? str(d.supplier, 240) : null, customer: d.customer ? str(d.customer, 240) : null,
      loops, assumptions: arr(d.assumptions).slice(0, 5).map((a) => str(a, 240)).filter(Boolean),
    };
  }

  /** Future-state figures from the (possibly edited) proposal. Stock before a push link keeps its current size. */
  function figures(f, v) {
    const avail = v.available || 28800, dem = v.demand || null;
    const curDays = (j) => { const p = v.processes[j]; if (!p) return null; return p.invDays ?? (p.invPcs != null && dem ? p.invPcs / dem : null); };
    const links = f.steps.map((s) => {
      if (s.before === 'flow') return { days: 0, pcs: 0 };
      if (s.before === 'push') { const j = s.from.length ? Math.min(...s.from) : null; const d = j == null ? null : curDays(j); const p = j == null ? null : v.processes[j].invPcs; return { days: d, pcs: p ?? (d != null && dem ? d * dem : null) }; }
      return { days: s.maxPcs != null && dem ? s.maxPcs / dem : null, pcs: s.maxPcs };
    });
    const fgPcs = f.shipping === 'ship' ? 0 : f.fgMaxPcs;
    const fg = { days: fgPcs != null && dem ? fgPcs / dem : (f.shipping === 'ship' ? 0 : null), pcs: fgPcs };
    const all = [...links, fg];
    const known = all.filter((x) => x.days != null);
    const lead = known.length === all.length ? known.reduce((a, b) => a + b.days, 0) : null;
    const va = f.steps.reduce((a, s) => a + (s.ct || 0), 0) || null;
    const takt = dem ? avail / dem : null;
    return {
      links, fg, lead, va, takt, ratio: lead != null && va ? va / (lead * avail + va) * 100 : null,
      points: all.filter((x) => x.pcs).length, steps: f.steps.length,
      pcs: all.every((x) => x.pcs != null) ? all.reduce((a, b) => a + b.pcs, 0) : null,
      over: f.steps.map((s) => !!(takt && s.ct && s.ct > takt)),
      missing: all.length - known.length,
    };
  }

  return { LINKS, current, futurePrompt, clean, figures };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = VSMF;
