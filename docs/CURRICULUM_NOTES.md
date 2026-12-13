# Curriculum build notes (handoff)

Working notes for whoever continues `docs/CURRICULUM_BRIEF.md`. Read this after the brief.

## Status (2026-12-13)

| Stage | State |
|---|---|
| 1. Skeleton (areas, modules) | Done, approved by the owner: 24 areas, 134 modules. |
| 2. Topics | Done: 549 topics, every topic has `sources`, `weight`, `level`, `summary`. |
| 3. Prerequisites (`requires`) | Done, awaiting owner review: 876 direct edges (268 cross-area), set on topics only (module `requires` stay empty, no module-id targets). |
| 4. Review | **Next.** Not started. |

All work is on branch `curriculum-v1`. `python3 scripts/validate.py` reports 0 errors, 0 warnings.

## Decisions by the owner

- **Ids are permanent only after `curriculum-v1` is merged into `main`.** Until then ids may still be renamed or removed if needed (tell the owner).
- Extra areas beyond the ETH skeleton, at the owner's request: Big Data & Cloud Computing (`bigdata`), Signal Processing (`sig`), Computational Biology (`compbio`), Information Retrieval (`db.ir-*`), string algorithms (`algo.string-*`).
- Intentionally left out, at the owner's request: robotics, embedded systems.
- Stream processing topics (`bigdata.streaming-analytics.stream-processing`, `.distributed-logs`) stay even though no fetched syllabus covers them.
- The visualization (`index.html`) is built separately; do not work on it here.

## Sources: how topics were checked

- ETH course contents come from the official course catalogue (VVZ), semesters 2026S and 2026W, read in a real browser (`vorlesungen.ethz.ch` blocks automated fetchers). ETH sources use course numbers, e.g. `eth:252-0057`.
- Where the VVZ entry is only a short abstract, the course's own page was used: Parallel Programming 2026 (spcl.inf.ethz.ch/Teaching/2026-pp), Computer Networks 2025 (netsec.ethz.ch/courses/cn-2025), Algorithms, Probability, and Computing 2025 (algopt.inf.ethz.ch/courses/APC25), Algorithms and Probability (latest official schedule: cadmo.ethz.ch, FS19), Rigorous Software Engineering (eth-sri.github.io/teaching/rse2026).
- Master-level ETH courses used for added areas: Big Data `eth:263-3010`, Cloud Computing Architecture `eth:263-3855`. Electives: Signals and Systems `eth:227-0045`, `eth:151-0575`; Computational Systems Biology `eth:636-0007`; Statistical Models in Computational Biology `eth:636-0702`.
- MIT: degree chart and EECS track lists from catalog.mit.edu (subject numbers verified, contents not syllabus-checked).
- CMU: the official catalog (coursecatalog.web.cmu.edu) was unreachable. Core courses and constrained-elective categories come from CSD's sample schedule PDF and the SCS undergraduate info packet. CMU contents are not syllabus-checked.
- Weakest sourcing: `vc.animation` (MIT 6.4400 title only), `compbio.sequence-alignment` / `compbio.genome-analysis` (MIT 6.8701, CMU 02-250, 02-614), `sig.*` beyond the ETH electives, `ethics.*`.

## Stage 3 result

- Graph shape: 12 root topics (no prerequisites), 165 leaf topics (nothing depends on them), longest chain 22 topics (ends at `ai.nlp.large-language-models`). On average a topic has 18 transitive prerequisites.
- Roots: `math.logic-proofs.propositional-logic`, `math.matrices-linear-systems.vectors`, `prog.imperative.values-types-control-flow`, `arch.digital-logic.transistors-gates`, `arch.data-representation.integer-representation`, `net.architecture.packet-switching`, `sec.foundations.goals-threat-modelling`, `hci.design-process.user-research`, `hci.human-factors.perception-cognition`, `ethics.professional.ethical-frameworks`, `ethics.law-policy.data-protection`, `ethics.law-policy.intellectual-property`.
- No edge goes from a lower `level` to a higher one. Where that would have been the natural edge, it was left out: `arch.sequential-logic.hardware-fsms` does not require `theory.automata.dfa`; `sys.exceptional-control-flow.signals` does not require `sys.processes-scheduling.*`; `db.storage-indexing.pages-buffer` does not require `sys.file-systems.storage-devices`; `conc.parallel-models.data-parallelism` does not require `prog.functional.*`.
- Edges are pedagogical judgement based on the course orderings already recorded in `sources`, not on a fetched prerequisite list; no source was re-fetched for stage 3.
- Level oddities spotted (not changed, for stage 4): `algo.optimization-approximation.metric-tsp-approximation` is level 1 inside a level-3 module; `algo.dictionaries.treaps` is level 3 inside a level-1 module; `algo.randomized.randomized-algebraic` and `algo.geometric.point-location` are level 3 inside level-1 modules.

## Hints for stage 3

- Direct prerequisites only; the validator warns about redundant (transitive) ones and errors on cycles.
- `requires` may name a module id, meaning "all topics of that module". Use it sparingly; topic-level edges make the "unlocked" view more useful.
- Follow ETH ordering: a level-1 topic should not require a level-3 topic.
- Cross-area edges are wanted, e.g. `sec.public-key-crypto.rsa` requires `math.number-theory-algebra.modular-arithmetic`; `ml.linear-models.gradient-descent` requires `math.multivariable-analysis.partial-derivatives`.
- Commit in small steps (e.g. one commit per area) and run the validator before each commit.
