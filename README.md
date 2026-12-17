# Nalama

**Asha calls patients after surgery.** Nalama is an AI voice agent that phones patients once they are home, in Tamil or English, asks how recovery is going, and passes what it hears to the care team. This repository holds the voice agent and the public page where you can hear a sample call or talk to Asha live.

> Nalama (நலமா?) means "Are you well?" in Tamil.

## What's here

| Folder | What it is |
|---|---|
| `agent/` | The voice agent, Python 3.12 on [LiveKit Agents](https://docs.livekit.io/agents/). Speech-to-text and text-to-speech by [Sarvam](https://sarvam.ai), replies by Claude Haiku, voice activity detection by Silero. |
| `dashboard/` | The page, Next.js 16. A scripted sample call in Asha's real voice, and a live call over LiveKit with the transcript, Asha's state and per-reply latency. |

## How a call works

1. The visitor picks a language and presses **Call Asha live**. The page asks for the microphone and requests a token from `/api/token`.
2. The token names a fresh LiveKit room and asks LiveKit to dispatch Asha into it.
3. Asha joins, greets the patient, and the conversation runs: Silero hears speech, Sarvam transcribes it, Claude writes the reply, Sarvam speaks it.
4. Both sides' words stream to the page as a transcript. Each reply carries three timings: how long Asha took to hear, think and speak.
5. Calls end on goodbye, after a silence, or at the 5-minute cap. Nothing is stored.

## Run it locally

You need [uv](https://docs.astral.sh/uv/), Node 20 or newer, and keys for LiveKit Cloud, Sarvam and Anthropic.

```powershell
# agent
cd agent
copy .env.example .env        # fill in the keys
uv sync
uv run python agent.py download-files
uv run python agent.py dev    # or: console, to talk through your laptop mic
```

```powershell
# page
cd dashboard
copy .env.local.example .env.local   # the same LiveKit keys
npm install
npm run dev
```

Open http://localhost:3000. Live calls only work while the agent is running, and both sides must use the same LiveKit project. On Mac or Linux use `cp` in place of `copy`.

The language switch on the page decides the language of a web call. `DEFAULT_LANGUAGE` in `agent/.env` applies to console mode only. `DAILY_CALL_LIMIT` caps web calls per day while the agent runs on a laptop, counted in `agent/call_log.txt`.

## Checks

```powershell
cd agent; uv run ruff check --no-fix .; uv run ruff format --check .
cd dashboard; npx eslint app components lib; npx tsc --noEmit; npm run build
```

## Status

A working prototype. Asha greets, listens and asks follow-up questions, but the rules engine that turns answers into nurse alerts is not built yet. Live calls are capped at 5 minutes and a daily limit, since the agent runs on a laptop.

## License

MIT, see [LICENSE](LICENSE).
