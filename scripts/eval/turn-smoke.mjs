// Runs one turn against a running app server and prints its stage-event
// timeline (POST /api/turn, then the SSE stream).
// Usage: node scripts/eval/turn-smoke.mjs "강남역 근처 카페" [--base=http://localhost:8788]
//        [--session=ID] [--loc=37.4979,127.0276] [--reply-to=TURN_ID] [--option=geolocation|input] [--out=events.json]
// Prints `session=… turnId=…` last so a follow-up turn can reuse them.
import { writeFileSync } from 'fs';

const args = process.argv.slice(2);
const flag = (name) => args.find((a) => a.startsWith(`--${name}=`))?.split('=').slice(1).join('=');
const message = args.find((a) => !a.startsWith('--'));
const base = flag('base') || 'http://localhost:8788';
const loc = flag('loc')?.split(',').map(Number);

const body = { message, session: flag('session') || undefined, replyTo: flag('reply-to') || undefined, clarifyOption: flag('option') || undefined, clientLocation: loc ? { lat: loc[0], lng: loc[1] } : undefined };
const created = await (await fetch(`${base}/api/turn`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
if (!created.turnId) {
  console.error(created);
  process.exit(1);
}

const events = [];
const res = await fetch(`${base}${created.events}`);
const decoder = new TextDecoder();
let buffer = '';
for await (const chunk of res.body) {
  buffer += decoder.decode(chunk, { stream: true });
  let cut;
  while ((cut = buffer.indexOf('\n\n')) !== -1) {
    const block = buffer.slice(0, cut);
    buffer = buffer.slice(cut + 2);
    const data = block.split('\n').filter((l) => l.startsWith('data: ')).map((l) => l.slice(6)).join('\n');
    if (!data) continue;
    const ev = JSON.parse(data);
    events.push(ev);
    let summary = JSON.stringify(ev.data);
    if (ev.type === 'places') summary = `${ev.data.response.places.length} places, origin=${JSON.stringify(ev.data.response.searchParams?.location)}${ev.data.response.route ? ', route' : ''}`;
    if (ev.type === 'answer') summary = ev.data.summary;
    console.log(`${(ev.t / 1000).toFixed(2).padStart(6)}s  ${ev.type.padEnd(15)} ${summary.length > 240 ? summary.slice(0, 240) + '…' : summary}`);
  }
}
if (flag('out')) writeFileSync(flag('out'), JSON.stringify({ message, request: body, turnId: created.turnId, events }, null, 2));
console.log(`session=${created.session} turnId=${created.turnId}`);
