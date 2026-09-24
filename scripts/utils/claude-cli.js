/**
 * Headless `claude -p` wrapper for one JSON-producing call.
 *
 * Tools are switched off (`--tools ''`): every caller here only needs a JSON
 * answer, and leaving Claude Code's tool set on made each call heavier and
 * let the model wander into tool turns (the app's translator took 44-60s+).
 * `--safe-mode` skips CLAUDE.md/plugins/hooks; `--no-session-persistence`
 * keeps these throwaway calls out of ~/.claude/projects.
 *
 * Pass `signal` (AbortSignal) to kill the child process when a turn is
 * cancelled or superseded.
 */

import { execFile } from 'child_process';

export function stripCodeFence(text) {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/);
  return fenced ? fenced[1].trim() : trimmed;
}

// Direct parse first; if the model wrapped the object in prose anyway, fall
// back to the outermost {...} span.
export function parseJsonLoose(text) {
  const body = stripCodeFence(text);
  try {
    return JSON.parse(body);
  } catch (err) {
    const start = body.indexOf('{');
    const end = body.lastIndexOf('}');
    if (start !== -1 && end > start) return JSON.parse(body.slice(start, end + 1));
    throw err;
  }
}

export function claudeJson({ prompt, system, model = 'sonnet', effort, timeoutMs = 60000, signal }) {
  const args = ['-p', prompt, '--model', model, '--tools', '', '--output-format', 'json', '--safe-mode', '--no-session-persistence', '--system-prompt', system];
  if (effort) args.push('--effort', effort);
  return new Promise((resolve, reject) => {
    execFile('claude', args, { timeout: timeoutMs, maxBuffer: 10 * 1024 * 1024, signal }, (err, stdout, stderr) => {
      if (err) {
        if (stderr) err.stderr = String(stderr).slice(0, 2000);
        reject(err);
        return;
      }
      let cli;
      try {
        cli = JSON.parse(stdout);
      } catch {
        reject(new Error(`claude -p output was not JSON: ${String(stdout).slice(0, 200)}`));
        return;
      }
      if (cli.is_error || typeof cli.result !== 'string') {
        reject(new Error(`claude -p returned an error: ${cli.result || cli.subtype || 'unknown'}`));
        return;
      }
      try {
        resolve({ json: parseJsonLoose(cli.result), usage: cli.usage || null, durationMs: cli.duration_ms ?? null });
      } catch {
        reject(new Error(`claude -p result was not JSON: ${cli.result.slice(0, 200)}`));
      }
    });
  });
}
