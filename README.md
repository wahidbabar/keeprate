# keeprate

**How much of your AI agent's code actually survives?**

Not "lines generated." Not a vibe. The percentage of agent-written code that's
still in your repo days later — measured against your real git history.

```
  83%  Keep Rate
  599 of 719 lines survived · 1 session

  Session                                      Keep Rate  Kept / Total    Age
  ───────────────────────────────────────────────────────────────────────────
  6a64b9b1-4a50-48f3-af6f-396414fa9afe.jsonl         83%     599 / 719    18m
```

> The number above is keeprate run on its own source code — the agent sessions that
> built this tool, scored against this repo. 83% of what the agent wrote is still
> here. The other 17% was throwaway scaffolding and rewritten drafts that died.
> That's the metric working as intended.

---

## Why this exists

AI coding agents write a lot of code. The open question is how much of it you
*keep*. "Lines written" tells you nothing — half of it might get reverted the next
morning. Existing tools measure churn at the repo level. None of them measure it
per agent session, against what actually survived.

keeprate reads the session logs your agent already writes locally, finds every line
it wrote, and checks whether that line is still in your codebase now. The result is
one honest number: your keep rate.

## Is this number real, or is it counting boilerplate?

This is the first question a skeptic asks, so keeprate answers it. Run with
`--details`:

```
npx keeprate sessions --details
```

You get a sample of the lines that survived, a sample of the lines that died, and —
the important part — a uniqueness breakdown:

```
── Uniqueness ──────────────────────────────────────────────
  425 of 498 kept lines appear exactly once in the repo  (strong signal)
  73 of 498 kept lines match something that appears 2+ times  (weaker signal)
```

A line that survives by matching boilerplate that appears 50 times in your repo is
weak evidence. A line that's unique and survived is real evidence the agent's actual
work stuck. On keeprate's own code, 425 of 498 kept lines are unique — so the 83%
isn't import statements and closing braces inflating the score. It's substantive
code.

This is the whole point. Anyone can print a percentage. keeprate shows you what's
behind it.

## The one limitation, stated plainly

keeprate uses **exact matching** (after whitespace normalization). If you took an
agent's line and rewrote it heavily by hand, keeprate scores it as "not kept" — even
though the idea survived.

This is deliberate. It means keeprate **under-credits** the agent rather than
over-credits it. The number is conservative: real survival is at least what keeprate
reports, possibly a little more. A tool whose pitch is honesty should err toward
under-claiming, not flattering the AI. Fuzzy matching is a possible future addition,
not a current feature.

It also scores added lines only, and counts a line as kept if it appears *anywhere*
in the repo — so moving code between files correctly counts as survival, not
deletion. Trivial lines (lone brackets, `return;`, anything below a significance
threshold) are filtered out before scoring so they inflate neither side.

## Install & run

Requires Node 18+. No install needed:

```
npx keeprate <path-to-sessions>
```

`<path-to-sessions>` is a folder of `.jsonl` session logs, or a single log file.

**Important:** keeprate scores survival against the *current directory* by default, so
run it from the root of the repo you want to measure. To score a different repo:

```
npx keeprate <path-to-sessions> --repo /path/to/your/project
```

### Where are my session logs?

Claude Code writes them under `~/.claude/projects/`, in a folder named after your
project path. Point keeprate at that folder, or copy the `.jsonl` files somewhere and
point at that.

```bash
# macOS / Linux
npx keeprate ~/.claude/projects/your-project-folder --repo .
```

```powershell
# Windows
npx keeprate "$HOME\.claude\projects\your-project-folder" --repo .
```

## How it works

1. **Parse** — reads the session log, extracts every file edit the agent made (file
   creates and in-place edits), and pulls the lines it added. Threads each edit back
   to the prompt that caused it.
2. **Read the repo** — lists every git-tracked file (`git ls-files`, so no
   `node_modules`), and builds the set of lines currently in your codebase.
3. **Score** — normalizes both sides identically, filters trivial lines, and checks
   each agent line against the current repo. Kept ÷ scored = keep rate, per session
   and overall.

All scoring logic is pure and unit-tested with synthetic inputs; only one thin layer
touches the filesystem.

## Flags

| Flag | Default | Description |
|------|---------|-------------|
| `<sessions-path>` | `./fixtures` | Folder of `.jsonl` logs, or a single file |
| `--repo <path>` | `.` | Repo to score survival against |
| `--details` / `--verbose` | off | Show kept/not-kept samples + uniqueness breakdown |

## What it doesn't do (yet)

- Fuzzy / semantic matching — exact normalized match only (see limitation above)
- Cost-per-line or token attribution
- Failure-pattern detection (doom loops, oversized diffs)
- A web UI — this is a terminal tool

## License

MIT

---

*Built by Abdul Wahid — [github.com/wahidbabar](https://github.com/wahidbabar). If
you run it on your own sessions, I'd be curious what keep rate you get.*
