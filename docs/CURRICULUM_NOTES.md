# Curriculum build notes (handoff)

Working notes for whoever continues `docs/CURRICULUM_BRIEF.md`. Read this after the brief.

## Status (2026-12-13)

| Stage | State |
|---|---|
| 1. Skeleton (areas, modules) | Done, approved by the owner: 24 areas, 134 modules (135 after stage 4). |
| 2. Topics | Done: 549 topics (550 after stage 4), every topic has `sources`, `weight`, `level`, `summary`. |
| 3. Prerequisites (`requires`) | Done: 879 direct edges (270 cross-area) after stage 4, set on topics only (module `requires` stay empty, no module-id targets). |
| 4. Review | Done, changes approved by the owner on 2026-12-13; awaiting final review of branch `curriculum-v1`. See "Stage 4 result". |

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
- Level oddities spotted (fixed in stage 4, see below; the ids here are the old ones): `algo.optimization-approximation.metric-tsp-approximation` is level 1 inside a level-3 module; `algo.dictionaries.treaps` is level 3 inside a level-1 module; `algo.randomized.randomized-algebraic` and `algo.geometric.point-location` are level 3 inside level-1 modules.

## Hints for stage 3

- Direct prerequisites only; the validator warns about redundant (transitive) ones and errors on cycles.
- `requires` may name a module id, meaning "all topics of that module". Use it sparingly; topic-level edges make the "unlocked" view more useful.
- Follow ETH ordering: a level-1 topic should not require a level-3 topic.
- Cross-area edges are wanted, e.g. `sec.public-key-crypto.rsa` requires `math.number-theory-algebra.modular-arithmetic`; `ml.linear-models.gradient-descent` requires `math.multivariable-analysis.partial-derivatives`.
- Commit in small steps (e.g. one commit per area) and run the validator before each commit.

## Stage 4 result (2026-12-13)

### Sources checked in stage 4

- ETH programme page (inf.ethz.ch/studies/bachelor.html): compulsory courses of years 1 and 2.
- ETH course catalogue (VVZ), read in a real browser: programme structure and catalogue data (abstract, content) of every compulsory course. Autumn courses from semester 2026W, spring courses from 2027S (the current 2026/27 programme). Year 3 "core courses" are the eight compulsory courses of the three majors.
- MIT 6-3 degree chart (catalog.mit.edu): required core and track structure.
- CMU: the official catalog (coursecatalog.web.cmu.edu) was again unreachable (blocked for automated fetchers and failed in the browser). Core courses and elective areas come from the CSD sample curriculum schedule PDF (2024).
- Not fetched in stage 4: course syllabi of MIT, CMU, Cambridge, Oxford, Stanford, EPFL.

### ETH coverage

Every compulsory course of years 1–3 has topics with its `eth:<number>` source; no gaps:

- Year 1: 252-0025, 252-0026, 252-0027, 401-0131, 227-0003, 252-0029, 252-0030, 401-0212.
- Year 2: 252-0057, 252-0061, 401-0213, 401-0663, 252-0058, 252-0063, 252-0064, 401-0614.
- Year 3 core (majors): 252-0206, 252-3110, 252-0209, 252-0210, 252-0217, 252-0216, 252-0220, 252-0211.

The VVZ content is empty or generic for 252-0029, 252-0030, 252-0064, 401-0213 and 252-0209; for those the earlier sources (course pages, abstract) stand.

### MIT 6-3 and CMU coverage

- MIT required core (6.1010, 6.1020, 6.1200, 6.1210, 6.1400/6.1220, 6.1800/6.1810/6.5831, 6.1903, 6.1910) is in `sources`.
- CMU core (15-122, 15-150, 15-151, 15-210, 15-213, 15-251, 15-451, 21-122, 21-241, 21-266) is in `sources`; the elective areas (logics and languages, software systems, AI, domains) are covered.
- Additions beyond ETH are present: machine learning, functional programming, concurrency and parallelism, security, software engineering practice, ethics.

### Changes made

Id changes (made before the merge into `main`, as allowed by the owner):

- `algo.dictionaries.treaps` → `algo.randomized-advanced.treaps`
- `algo.geometric.point-location` → `algo.randomized-advanced.point-location`
- `algo.randomized.randomized-algebraic` → `algo.randomized-advanced.randomized-algebraic`
- `algo.optimization-approximation.metric-tsp-approximation` → `algo.graph-advanced.metric-tsp-approximation`
- `conc.lock-free.consensus-transactional-memory` → `conc.lock-free.consensus-number` + `conc.lock-free.transactional-memory`
- removed `bigdata.batch-processing.resource-management` (merged into `bigdata.cloud-infrastructure.cluster-management`)
- new module `algo.randomized-advanced` (level 3, `eth:252-0209`); new topic `sec.protocols.ipsec-vpn`

Other changes:

- Levels: the three year-3 topics of Algorithms, Probability, and Computing left their level-1 modules; metric TSP (taught in year 1) left the level-3 module. No edge goes from a lower `level` to a higher one.
- Sources added where the catalogue lists the content: `eth:252-0058` (lambda calculus), `eth:252-0216` (design patterns), `eth:252-0220` (transformers, LLMs), `eth:252-0061` (profiling, optimization), `eth:252-0206` (sampling). `cmu:17-200` on `ethics.professional.*` is title-only.
- Summaries no longer repeat other topics (trees-connectivity, cloud-service-models, secure-development); clearer summary for privacy-enhancing-technologies; HRU and reference monitors named.
- Weight 2 → 3: deep-generative-models, dataflow-systolic-multithreading, query-languages-data-shapes, logistic-regression, gpu-programming.
- Prerequisites: type-inference requires simply-typed lambda calculus (not System F); link-analysis also requires graph-representations; raft requires leader-election and replication-strategies (not paxos, owner's decision).
- Graph after stage 4: 12 roots, 169 leaves, longest chain still 22 (ends at `ai.nlp.large-language-models`).

### Intentionally left out

- Owner's earlier decisions: robotics, embedded systems.
- ETH Information Security case studies: digital payment systems, blind signatures and e-cash, time stamping, GSM.
- ETH programme parts that are not course content: Science in Perspective, minor courses, seminar, Bachelor's thesis, and the ETH bachelor electives list.
- CMU requirements outside computer science (science/engineering, humanities, minor); the CMU probability course (only a placeholder in the sample schedule, no course to cite).

### Known weak spots (not changed)

- No topic has weight 4 or 5; 417 of 550 topics have weight 2. Forecasts may run short; revisit once real study times are logged.
- `conc.parallel-models.gpu-programming` is level 3 inside a level-1 module (only source: Stanford CS149). Modules with a single level-3 topic inside a level-2 module (pcp-intro, sat-smt, denotational-semantics, separation-logic, alloy) were left as they are.
- `pl.language-concepts.ownership-memory-safety` cites `eth:252-0061`, but the SPCA catalogue entry does not mention Rust or ownership.
- `fm.logic-deduction.*`: ETH Discrete Mathematics lists "proof calculi" without naming them, so `eth:252-0025` was not added there.
- `ai.search.adversarial-search` requires `ai.decision-making.bandits` only because its summary includes Monte Carlo tree search.
- Sourcing listed as weakest after stage 2 is unchanged (`vc.animation`, `compbio.*`, `sig.*` beyond the ETH electives, `ethics.*`).
