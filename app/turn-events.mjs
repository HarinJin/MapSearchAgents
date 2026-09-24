/**
 * Turn registry + SSE plumbing for the stage-event contract
 * (docs/frontend-brief/README.md §4-2).
 *
 * A turn runs server-side independent of any connection: every event is
 * buffered on the turn, so a client that opens GET /api/turn/{id}/events late
 * (or reconnects with Last-Event-ID) gets the missed events replayed first.
 *
 * Wire format: one SSE message per event, `id: <seq>` + `data: <envelope>`
 * where envelope = {seq, t, type, data}; t is ms since the turn started.
 * EventSource clients read everything through `onmessage`.
 */

import { randomUUID } from 'crypto';

const TURN_MAX_AGE_MS = 15 * 60 * 1000;
const HEARTBEAT_MS = 15000;

export class TurnRegistry {
  constructor() {
    this.turns = new Map();
  }

  /** `prefix` tells stream kinds apart in ids: t_ for turns, g_ for guide jobs. */
  create({ sessionId, message, prefix = 't' }) {
    this.cleanup();
    const turn = {
      id: `${prefix}_${randomUUID()}`,
      sessionId,
      message,
      startedAt: Date.now(),
      seq: 0,
      events: [],
      listeners: new Map(), // res → heartbeat interval
      done: false,
      controller: new AbortController()
    };
    this.turns.set(turn.id, turn);
    return turn;
  }

  get(id) {
    return this.turns.get(id) || null;
  }

  emit(turn, type, data = {}) {
    if (turn.done) return null;
    const event = { seq: ++turn.seq, t: Date.now() - turn.startedAt, type, data };
    turn.events.push(event);
    for (const res of turn.listeners.keys()) writeEvent(res, event);
    if (type === 'turn.done') this.close(turn);
    return event;
  }

  close(turn) {
    turn.done = true;
    turn.finishedAt = Date.now();
    for (const [res, heartbeat] of turn.listeners) {
      clearInterval(heartbeat);
      res.end();
    }
    turn.listeners.clear();
  }

  /** Streams the turn to `res`: replays events after `afterSeq`, then live events until turn.done. */
  subscribe(turn, req, res, afterSeq = 0) {
    // EventSource reconnects after every normal close; a finished turn the
    // client has fully seen answers 204, which stops the reconnect loop.
    if (turn.done && afterSeq >= turn.seq) {
      res.writeHead(204);
      res.end();
      return;
    }
    res.on('error', () => {}); // a dropped client must not crash the process
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no'
    });
    res.write('retry: 2000\n\n');
    for (const event of turn.events) {
      if (event.seq > afterSeq) writeEvent(res, event);
    }
    if (turn.done) {
      res.end();
      return;
    }
    const heartbeat = setInterval(() => {
      if (!res.writableEnded) res.write(': ping\n\n');
    }, HEARTBEAT_MS);
    turn.listeners.set(res, heartbeat);
    req.on('close', () => {
      clearInterval(heartbeat);
      turn.listeners.delete(res);
    });
  }

  cleanup() {
    const cutoff = Date.now() - TURN_MAX_AGE_MS;
    for (const [id, turn] of this.turns) {
      if (turn.done && (turn.finishedAt || turn.startedAt) < cutoff) this.turns.delete(id);
    }
  }
}

function writeEvent(res, event) {
  if (res.writableEnded) return;
  res.write(`id: ${event.seq}\ndata: ${JSON.stringify(event)}\n\n`);
}
