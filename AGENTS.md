# AGENTS.md

Instructions for AI agents working in this repository.

## What this repo is

A self-paced, long-term plan to systematize computer science knowledge, built from current (2026/27) undergraduate curricula of leading universities. The owner is an experienced IT professional (15+ years) who studies at his own pace, with an AI study assistant.

The repo holds data, not an application:

| Path | Purpose |
|---|---|
| `curriculum.json` | Layer 1: the topic tree (area → module → topic), roughly 400–600 topics with prerequisites. Changes rarely. |
| `tracks/<track-id>.json` | Curated learning paths (stages of topic ids in study order) towards a specialisation. No progress inside. |
| `progress.json` | Study status per topic and a log of study sessions. Changes often. |
| `graph/<topic-id>.json` | Layer 2: a knowledge graph (entities and relations) for one topic. Created only when the owner starts studying that topic. |
| `docs/SCHEMA.md` | The exact data schema. **Read it before touching any JSON.** |
| `docs/CURRICULUM_BRIEF.md` | The task description for generating `curriculum.json`. |
| `scripts/validate.py` | Validator. **Run it before every commit that touches JSON.** |
| `scripts/status.py` | Read-only study status: in progress, unlocked topics, Anki coverage of graphs; `--track <id>` adds progress and next topics of a track. |
| `.claude/skills/study-cs/` | Skill for study sessions: what to learn next, recording progress, growing graphs, Anki workflow. |
| `index.html` (later) | Read-only GitHub Pages visualization that `fetch`es the JSON files. |

`README.md` lists the source curricula with links. Do not invent sources.

## Project id

The project id is exactly the repository name: `computer-science-studying-2026`. All flashcards from this project go into the Anki deck `Computer Science Studying 2026` (not into a project tag).

## Rules

1. **Read `docs/SCHEMA.md` first.** Keep the schema stable. If a change is needed, change `docs/SCHEMA.md`, `scripts/validate.py` and the data together, and tell the owner.
2. **Run `python3 scripts/validate.py` before committing** JSON changes. Do not commit if it reports errors.
3. **Facts come from sources.** When creating or changing curriculum content, check the official pages linked in `README.md` (fetch them) instead of relying on memory. Record where each topic comes from in its `sources` field.
4. **Ids are permanent.** Never rename or reuse an id after it has been committed; progress and graphs refer to it. To retire a topic, set `"deprecated": true`.
5. **`progress.json` records what the owner tells you**, not what you assume. Add a session only when he reports one (date, minutes, topics). Never mark a topic `done` on your own.
6. **Small commits, clear messages**, e.g. `progress: 40 min, algo.sorting.quicksort -> done`.
7. **Data language is English** (names, summaries, notes). Talk to the owner in the language he uses (usually Polish).
8. No secrets, no personal data beyond what is already here.

## Current focus (read this first in a new session)

- The owner follows the track `ai-ml-llm` (`tracks/ai-ml-llm.json`): a path from first principles to machine learning, LLMs and building LLM applications. Goal: specialise in AI/ML and LLM integration (he is a full-stack developer, Java and React).
- He studies **from zero, no `skip` or `survey`**: every topic on the track is `standard` depth, in track order. Do not suggest skipping topics he may know.
- Where he is: `progress.json` (status, sessions) is the source of truth, not this file. Run `python3 scripts/status.py --track ai-ml-llm` to see stage progress and the next topics. Continue with the first topic that is not `done`; if one is `learning`, resume it.
- Rigor: the owner wants to learn what universities actually teach. Basic topics may be taught from general knowledge, but as topics get harder (and always for details such as definitions, exact theorem statements, notation, algorithms and course scope), fetch and follow the official course pages of the topic's `sources` (links in `README.md`) before teaching, and say which source you used. If a source cannot be fetched, say so instead of filling the gap from memory.
- Teaching style: small bursts, discuss first, short answers; knowledge graph in `graph/<topic-id>.json` as concepts are discussed; Anki cards only when he asks (see Anki rules). Full procedure: `.claude/skills/study-cs/SKILL.md`.
- Open work: issue #23 (show tracks in the web app's Goal path tab).

## Adaptive depth

Every topic has a study depth the owner sets and may change at any time: `skip`, `survey`, `standard` or `deep` (see `docs/SCHEMA.md`). A `skip`ped topic still unlocks the topics that depend on it, and does not count towards forecasts.

## Anki rules (the owner's standing preferences)

- **Never create or publish Anki cards on your own.** Cards are proposed only when the owner explicitly asks. He reviews every card, and only then asks to publish.
- Teach in small bursts and discuss first. Graph building and card creation are separate steps.
- Card style: follow SuperMemo's 20 rules of formulating knowledge. One card checks one fact (5–10 small cards beat one big card; conceptual cards are the only exception).
- Show proposals as a full table with all columns: note type, front, back, tags.
- Note types: `basic-with-context` (default), `basic-reversed-with-context` (term ↔ definition), `cloze-with-context` (when the back would be only a year or a single number). If a note has the wrong type, delete and recreate it; do not convert it.
- Plain text only on simple cards (no bold, italics or HTML).
- Tags are the card's context: every card goes into the deck `Computer Science Studying 2026` and gets (1) a topic tag: the curriculum topic name (not the module) as a lowercase hyphenated slug, e.g. `propositional-logic`, plus (2) coarse, English, general tags that actually fit that card (e.g. `logic`, `algorithms`, `programming`, `networking`). No granular tags, and not the same tag set on every card. An ambiguous front term is disambiguated by a tag, not by parentheses on the front. Cards about an acronym also get the tag `acronym`.
- After publishing, store the Anki note ids in the matching `anki` field of the graph node or edge (see `docs/SCHEMA.md`).

## Visualization (when `index.html` exists)

Static, no build step, read-only (no editing UI). It reads `curriculum.json`, `progress.json` and `graph/*.json` with relative `fetch` paths. Show: knowledge graph (clustered by area, colored by status), unlocked topics, per-area progress, study-time statistics and a completion forecast shown as a range.
