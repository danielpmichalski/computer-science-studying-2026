# Data schema (version 1)

All files are UTF-8 JSON, 2-space indented, with stable key order. Dates are ISO `YYYY-MM-DD`. Text is English.

## Ids

- Lowercase ASCII, digits, `-`; segments separated by `.`.
- The id is the path: area `algo`, module `algo.sorting`, topic `algo.sorting.quicksort`.
- Ids are permanent (see `AGENTS.md`).
- Project id and Anki project tag: `computer-science-studying-2026`.

## `curriculum.json` (layer 1)

```json
{
  "version": 1,
  "project_id": "computer-science-studying-2026",
  "areas": [
    { "id": "algo", "name": "Algorithms & Data Structures", "color": "#4f8ef7", "description": "..." }
  ],
  "topics": [
    {
      "id": "algo.sorting",
      "name": "Sorting",
      "parent": "algo",
      "kind": "module",
      "level": 1,
      "weight": 3,
      "requires": [],
      "sources": ["eth:252-0247", "mit:6.1210"],
      "anki_tag": "algorithms",
      "summary": "Comparison and non-comparison sorting algorithms."
    },
    {
      "id": "algo.sorting.quicksort",
      "name": "Quicksort",
      "parent": "algo.sorting",
      "kind": "topic",
      "level": 1,
      "weight": 2,
      "requires": ["algo.sorting.divide-conquer"],
      "sources": ["eth:252-0247", "mit:6.1210", "cmu:15-122"],
      "anki_tag": "algorithms",
      "summary": "Partition-based sorting; expected O(n log n), worst case O(n^2)."
    }
  ]
}
```

Fields:

| Field | Type | Notes |
|---|---|---|
| `id` | string | Unique, permanent. |
| `name` | string | Short, in English. |
| `parent` | string | Area id for a module; module id for a topic. |
| `kind` | `module` \| `topic` | Hierarchy is area → module → topic (exactly three levels). Areas live in `areas`. |
| `level` | 1, 2 or 3 | Typical study year (ETH-like ordering). |
| `weight` | 1–5 | Estimated effort for a learner with a general IT background: 1 ≈ under 1 h, 2 ≈ 1–2 h, 3 ≈ 3–5 h, 4 ≈ 6–10 h, 5 ≈ more than 10 h. Used for forecasts and node size. A module's weight is derived (sum of its topics), so set it only on topics; modules may omit it. |
| `requires` | string[] | Direct prerequisites only (no transitive ones). A topic id, or a module id meaning "all topics of that module". Must be acyclic. Prerequisites may cross areas. |
| `sources` | string[] | Where the topic comes from. Format `<prefix>:<ref>` with prefix `eth`, `mit`, `cmu`, `cam`, `ox`, `stanford`, `epfl`; `ref` is a course code or short course title. At least one source per topic. Topics from several universities list all of them. |
| `anki_tag` | string | One coarse English tag, e.g. `algorithms`. Usually inherited from the module, so set it on the module and omit it on topics unless it differs. |
| `summary` | string | One sentence. |
| `deprecated` | boolean | Optional; retired topics stay in the file. |

## `progress.json`

```json
{
  "version": 1,
  "topics": {
    "algo.sorting.quicksort": {
      "status": "done",
      "depth": "standard",
      "started": "2026-12-20",
      "finished": "2026-12-22",
      "confidence": 3,
      "notes": "..."
    },
    "math.linear-algebra.eigenvalues": {
      "status": "todo",
      "depth": "skip",
      "skip_reason": "known"
    }
  },
  "sessions": [
    { "date": "2026-12-20", "minutes": 40, "topics": ["algo.sorting.quicksort"], "note": "..." }
  ]
}
```

- A topic without an entry means `status: todo`, `depth: standard`.
- `status`: `todo` \| `learning` \| `done`.
- `depth` (the owner chooses and may change it at any time):
  - `skip`: not studied. Needs `skip_reason`: `known` (already knows it) or `not_interested`. Still unlocks dependent topics; excluded from forecasts.
  - `survey`: overview only, a handful of graph nodes.
  - `standard`: normal depth (default).
  - `deep`: full graph, many cards.
- `confidence`: 1–5, the assistant's assessment of mastery; later may be informed by Anki review data.
- `sessions` are append-only; `minutes` is a positive integer. This is the source for study time statistics, streaks and the forecast.
- Keys of `topics` must be topic ids (not module ids) that exist in `curriculum.json`.

A topic is **unlocked** when all its `requires` are `done` or have `depth: skip`.

## `graph/<topic-id>.json` (layer 2)

One file per topic, created when the owner starts studying it. Example `graph/algo.hashing.hash-tables.json`:

```json
{
  "version": 1,
  "topic": "algo.hashing.hash-tables",
  "nodes": [
    {
      "id": "hash-table",
      "label": "Hash table",
      "type": "data-structure",
      "summary": "Maps keys to buckets via a hash function.",
      "anki": { "status": "none", "note_ids": [] }
    },
    {
      "id": "collision",
      "label": "Collision",
      "type": "concept",
      "summary": "Two keys mapped to the same bucket.",
      "anki": { "status": "published", "note_ids": [1700000000001] }
    }
  ],
  "edges": [
    {
      "from": "hash-table",
      "relation": "has-property",
      "to": "collision",
      "anki": { "status": "none", "note_ids": [] }
    }
  ]
}
```

- Node `id`: lowercase slug, unique inside the file. Reference a node of another file as `<topic-id>#<node-id>`.
- Node `type`: free but small vocabulary: `concept`, `definition`, `algorithm`, `data-structure`, `property`, `theorem`, `technique`, `example`, `tool`.
- Edge `relation` (closed set): `is-a`, `part-of`, `requires`, `contrasts-with`, `implements`, `has-property`, `example-of`, `used-for`.
- `anki.status`: `none` (no card), `proposed` (card suggested, owner has not approved), `published` (card exists; `note_ids` filled). Graph building never creates cards on its own.
- The graph grows as the owner studies. How big it gets follows the topic's `depth`.

## `tracks/<track-id>.json`

A track is a curated learning path through `curriculum.json` towards a goal (for example a specialisation). It holds no progress: status, depth and time stay in `progress.json`, so tracks can overlap and change without touching the study data.

```json
{
  "version": 1,
  "id": "ai-ml-llm",
  "name": "AI, Machine Learning and LLM Integration",
  "description": "...",
  "targets": ["ai.llm-applications.production-llm-systems"],
  "stages": [
    { "id": "foundations", "name": "Foundations", "topics": ["math.logic-proofs.propositional-logic"] }
  ]
}
```

- `id`: slug, equal to the file name.
- `targets`: topics the path leads to; each must appear in a stage.
- `stages`: ordered; `topics` are topic ids (not modules) in study order, each listed once. The whole path is in dependency order: every prerequisite of a topic (including those inherited from its module) appears earlier.
- A track lists every prerequisite of its targets. A topic with `depth: skip` stays in the list and still counts as met.

## Source of truth

- Structure and prerequisites: `curriculum.json`.
- Learning paths: `tracks/*.json` (order only, no state).
- Progress and time: `progress.json`.
- Entities and relations: `graph/*.json`.
- Memory strength: Anki (read it, do not copy it into the JSON).
