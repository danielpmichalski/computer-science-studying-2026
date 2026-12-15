# computer-science-studying-2026

A self-paced, long-term study plan that systematizes computer science knowledge using **current** undergraduate curricula from leading universities, together with a public progress tracker.

## Why this repo exists

I have 15+ years of professional experience in IT, but my knowledge was built on the job, not from a single coherent curriculum. This project fills the gaps and puts the knowledge in order: it follows what top universities teach their *new* students today (2026/27 programmes), not outdated syllabi.

There is no deadline. The goal is depth and a clear map of what I already know and what I can unlock next.

## How it works

- **Skeleton:** the ETH Zurich BSc in Computer Science, which has a clear, strictly ordered three-year structure.
- **Additions:** topics from MIT (6-3) and Carnegie Mellon (BS in CS), plus ideas from Cambridge, Oxford, Stanford and EPFL, where they cover something the skeleton does not (for example AI/ML in the core, functional programming, concurrency, security).
- **Topics:** roughly 400–600 small, hierarchical topics (area → module → topic), each with prerequisites, so the dependency graph shows what a finished topic unlocks.
- **Progress:** tracked in versioned JSON files in this repository, updated as I study with the help of an AI study assistant.
- **Visualization:** a static page on GitHub Pages reads the JSON and renders the knowledge graph, per-area progress, study-time statistics and a completion forecast. It is read-only; all changes happen through commits.
- **Retention:** every topic can be linked to a spaced-repetition (Anki) tag.

> Status: work in progress. The data schema and the topic tree are being designed first; the visualization comes last.

## Curricula used as references

All programmes below were checked online in December 2026. Everything here is public information published by the universities themselves.

### ETH Zurich (skeleton)
- [Bachelor's programme in Computer Science (D-INFK)](https://inf.ethz.ch/studies/bachelor.html)
- [ETH Bachelor Computer Science, programme overview](https://ethz.ch/en/studies/bachelor/bachelors-degree-programmes/engineering-sciences/computer-science.html)
- [Structure of ETH Bachelor's degree programmes](https://ethz.ch/en/studies/bachelor/prospective-students/features-of-eth-studies/programme-structure.html)
- [D-INFK Bachelor FAQ](https://inf.ethz.ch/studies/faq.html)
- [ETH course catalogue (VVZ)](https://www.vorlesungen.ethz.ch/Vorlesungsverzeichnis/sucheLehrangebotPre.view?lang=en): course contents for the Computer Science Bachelor, spring 2026 and autumn 2026 semesters. In `curriculum.json`, ETH sources use these course numbers (e.g. `eth:252-0057` = Theoretical Computer Science).

### MIT
- [6-3 Computer Science and Engineering, degree chart (MIT Catalog)](https://catalog.mit.edu/degree-charts/computer-science-engineering-course-6-3)
- [6-3 Computer Science and Engineering (MIT EECS)](https://www.eecs.mit.edu/academics/undergraduate-programs/curriculum/6-3-computer-science-and-engineering)
- [EECS undergraduate study (MIT Catalog)](https://catalog.mit.edu/schools/engineering/electrical-engineering-computer-science/#undergraduatestudytext)
- [EECS subject descriptions (MIT Catalog)](https://catalog.mit.edu/subjects/6/)

### Carnegie Mellon University
- [School of Computer Science: Bachelor's programmes overview](https://csd.cmu.edu/academics/bachelors/overview)
- [BS in Artificial Intelligence, curriculum](https://www.cs.cmu.edu/bs-in-artificial-intelligence/curriculum)
- [CMU Admission: Computer Science](https://admission.enrollment.cmu.edu/admission/majors-programs/school-of-computer-science/computer-science)
- The list of BS in CS core courses and constrained electives was first taken from a third-party summary ([libertify](https://www.libertify.com/universities/cmu-undergraduate-cs-program/)) and still needs to be verified against the official CMU catalog.

### University of Cambridge
- [Computer Science Tripos: courses 2026–27](https://www.cl.cam.ac.uk/teaching/2627/Registratn/)
- [Part IA / IB / II exam paper structure 2026](https://www.cl.cam.ac.uk/teaching/exams/exam-structure.pdf)
- [Department of Computer Science and Technology: teaching](https://www.cst.cam.ac.uk/teaching)
- [Undergraduate course page: Computer Science](https://www.undergraduate.study.cam.ac.uk/courses/computer-science-ba-hons-meng)

### University of Oxford
- [Computer Science BA/MCompSci: course structure](https://www.cs.ox.ac.uk/admissions/undergraduate/courses/computer_science.html)
- [Undergraduate Handbook 2026, Preliminary Examinations (first year)](https://www.cs.ox.ac.uk/files/15314/Handbook%202026%20Prelims%20V1.2.pdf)
- [Undergraduate Handbook 2025, Parts A and B (second and third year)](https://www.cs.ox.ac.uk/files/15037/Handbook%202025%20Parts%20A%20&%20B.pdf)
- [Computer Science information sheet, 2026 entry](https://www.ox.ac.uk/sites/files/oxford/field/field_document/Computer%20Science%20CIS%202026-entry.pdf)

### Stanford University
- [Computer Science BS, 2026–27 Bulletin](https://bulletin.stanford.edu/programs/undergraduate/computer-science/bachelor-of-science)
- [CS BS core requirements](https://www.cs.stanford.edu/bs-core-requirements)
- [CS BS degree requirements](https://www.cs.stanford.edu/bs-degree-requirements)

### EPFL
- [Informatique Bachelor: study plan](https://edu.epfl.ch/studyplan/fr/bachelor/informatique)
- [Computer Science, Bachelor's programme](https://www.epfl.ch/education/bachelor/programmes/informatique/)
- [English-taught Bachelor courses in Computer Science](https://www.epfl.ch/education/international/en/coming-to-epfl/semester-courses/studies/english-bachelor-courses/computer-science)

### Applied LLM and ML-engineering courses (added December 2026)
Used for the topics in `ai.llm-applications` and `ml.production`; these are mostly graduate or project courses, listed here because the core undergraduate programmes above cover little on building LLM applications.
- [Stanford CS 224G: Building and Scaling LLM Applications](https://web.stanford.edu/class/cs224g/)
- [Stanford CS 329Z: Engineering AI Agents](https://bulletin.stanford.edu/course/cs-329z)
- [Stanford CS 224V: Agentic AI](https://bulletin.stanford.edu/course/cs-224v)
- [CMU 11-766: Large Language Model Applications, spring 2026 (third-party summary, to be verified against the CMU page)](https://www.beri.net/learning/cmu-11-766-llm-applications-spring-2026)
- [CMU 17-445: Machine Learning in Production, spring 2026](https://mlip-cmu.github.io/s2026)
- [EPFL CS-552: Modern Natural Language Processing](https://nlp.epfl.ch/cs-552-modern-nlp)
- [Cambridge Deep Neural Networks (Part II, 2026-27)](https://www.cl.cam.ac.uk/teaching/2627/DNN/)

## Common ground across the curricula

- **Year 1:** programming, discrete mathematics, linear algebra, data structures and algorithms, probability, computer architecture.
- **Year 2:** operating systems and systems programming, theory of computation, databases, networks, functional programming, formal methods.
- **Year 3:** specialisation (systems and software engineering, data and AI, theory), electives, thesis or project.
- **Recent shifts:** machine learning and probability from year 1, functional programming from the start, mandatory concurrency and parallelism, security and ethics in the core.

## Disclaimer

This is a personal learning project. It is not affiliated with, or endorsed by, any of the universities listed. Course names and structures belong to their institutions and can change; always check the linked official pages for the current version.

## License

[MIT](LICENSE)
