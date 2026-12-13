# Brief: generate `curriculum.json` (layer 1)

**Task:** fill `curriculum.json` with the full topic tree for a self-paced computer science study plan, following `docs/SCHEMA.md` exactly. Do the work carefully; this file is the backbone of the whole project and quality matters more than speed.

Read first: `AGENTS.md`, `docs/SCHEMA.md`, `README.md`.

## Audience

An experienced IT professional (15+ years, full stack, many industries) who wants to systematize his knowledge. He already knows a lot, so topics must be fine-grained enough to let him mark many of them `skip`. Do not assume a school leaver.

## Sources

Use the official curricula linked in `README.md`:

- **Skeleton:** ETH Zurich BSc Computer Science. Cover every first-, second- and third-year core course. Fetch the official course catalogue pages for the course contents (the programme page only lists course titles).
- **Additions:** MIT 6-3 and Carnegie Mellon BS in Computer Science, where they cover something ETH does not (for example machine learning in the core, functional programming, concurrency and parallelism, security, software engineering practice, ethics).
- **Cross-checks:** Cambridge Tripos, Oxford, Stanford, EPFL. Use them to catch missing topics and to see how modern programmes order things.
- The CMU course list in the README came from a third-party summary. Verify it against the official CMU pages before relying on it.

Fetch the pages; do not write from memory. Every topic needs at least one entry in `sources`.

## Target size and shape

- About **400–600 topics** in total (`kind: topic`), grouped in about 80–120 modules, in about 15–25 areas.
- Each topic is one coherent idea a learner can finish in roughly 1–10 hours (`weight` 1–5). Split larger ones, merge trivial ones.
- Suggested areas (not binding, adjust to the sources): mathematical foundations (discrete, linear algebra, calculus, probability and statistics, numerical methods), programming and paradigms, algorithms and data structures, theory of computation, digital design and computer architecture, systems programming and operating systems, computer networks, databases and information systems, concurrency, parallel and distributed systems, software engineering, programming languages, compilers and formal methods, security and cryptography, machine learning and AI, visual computing and graphics, human-computer interaction, ethics and society.
- Names and summaries in English, one-sentence summaries.

## Prerequisites (`requires`)

- Direct prerequisites only (transitive reduction): if A requires B and B requires C, A does not list C.
- Must be acyclic. Cross-area links are encouraged, since they are what makes the graph useful ("finishing this opens those").
- Good prerequisites make the "unlocked topics" view meaningful: avoid both a flat graph and one giant chain.
- Use the `level` field (1–3) consistently with the ETH year ordering.

## Process (do the stages in order and commit after each)

1. **Skeleton for approval:** `areas` and modules only (no topics). Show it to the owner and wait for approval.
2. **Topics:** fill topics area by area, with `sources`, `weight`, `level`, `summary`.
3. **Prerequisites:** add `requires`, then validate.
4. **Review:** check coverage of every ETH core course and of the MIT/CMU additions; list anything intentionally left out.

Work on a branch `curriculum-v1`, run `python3 scripts/validate.py` before every commit, push the branch and tell the owner what is ready for review.

## Quality bar

- No duplicates or near-duplicates across modules.
- No orphan topics (every topic has a valid parent chain; every module has at least 2 topics).
- No vague topics such as "Introduction" or "Advanced topics".
- Topic ids are final once committed, so choose them carefully.
- Be honest about uncertainty: if a source was not reachable or is ambiguous, say so in your report.
