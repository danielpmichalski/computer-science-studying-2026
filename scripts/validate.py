#!/usr/bin/env python3
"""Validate curriculum.json, progress.json and graph/*.json against docs/SCHEMA.md.

Usage: python3 scripts/validate.py [--root PATH]
Exit code 0 = no errors, 1 = errors found. Standard library only.
"""
import argparse
import json
import re
import sys
from datetime import date
from pathlib import Path

PROJECT_ID = "computer-science-studying-2026"
ID_RE = re.compile(r"^[a-z0-9][a-z0-9-]*(\.[a-z0-9][a-z0-9-]*)*$")
SLUG_RE = re.compile(r"^[a-z0-9][a-z0-9-]*$")
SOURCE_PREFIXES = {"eth", "mit", "cmu", "cam", "ox", "stanford", "epfl"}
STATUSES = {"todo", "learning", "done"}
DEPTHS = {"skip", "survey", "standard", "deep"}
SKIP_REASONS = {"known", "not_interested"}
RELATIONS = {"is-a", "part-of", "requires", "contrasts-with", "implements",
             "has-property", "example-of", "used-for"}
ANKI_STATUSES = {"none", "proposed", "published"}
KINDS = {"module", "topic"}


class Report:
    def __init__(self):
        self.errors = []
        self.warnings = []

    def err(self, where, msg):
        self.errors.append(f"{where}: {msg}")

    def warn(self, where, msg):
        self.warnings.append(f"{where}: {msg}")


def load(path, rep):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        rep.err(str(path), "file not found")
    except json.JSONDecodeError as e:
        rep.err(str(path), f"invalid JSON: {e}")
    return None


def is_date(s):
    try:
        date.fromisoformat(s)
        return isinstance(s, str) and len(s) == 10
    except (TypeError, ValueError):
        return False


def check_curriculum(cur, rep):
    w = "curriculum.json"
    if cur.get("version") != 1:
        rep.err(w, "version must be 1")
    if cur.get("project_id") != PROJECT_ID:
        rep.err(w, f"project_id must be {PROJECT_ID!r}")

    areas, topics = cur.get("areas", []), cur.get("topics", [])
    area_ids, nodes = set(), {}

    for a in areas:
        aid = a.get("id")
        if not isinstance(aid, str) or not ID_RE.match(aid) or "." in aid:
            rep.err(w, f"area id invalid: {aid!r}")
            continue
        if aid in area_ids:
            rep.err(w, f"duplicate area id {aid}")
        area_ids.add(aid)
        if not a.get("name"):
            rep.err(w, f"area {aid}: missing name")

    for t in topics:
        tid = t.get("id")
        if not isinstance(tid, str) or not ID_RE.match(tid):
            rep.err(w, f"topic id invalid: {tid!r}")
            continue
        if tid in nodes or tid in area_ids:
            rep.err(w, f"duplicate id {tid}")
            continue
        nodes[tid] = t
        if t.get("kind") not in KINDS:
            rep.err(w, f"{tid}: kind must be one of {sorted(KINDS)}")
        if not t.get("name"):
            rep.err(w, f"{tid}: missing name")
        if t.get("level") not in (1, 2, 3):
            rep.err(w, f"{tid}: level must be 1, 2 or 3")
        wt = t.get("weight")
        if t.get("kind") == "topic":
            if not isinstance(wt, int) or isinstance(wt, bool) or not 1 <= wt <= 5:
                rep.err(w, f"{tid}: weight must be an integer 1-5")
            if not t.get("summary"):
                rep.warn(w, f"{tid}: missing summary")
        elif wt is not None and (not isinstance(wt, int) or not 1 <= wt <= 5):
            rep.err(w, f"{tid}: weight must be an integer 1-5")
        src = t.get("sources")
        if not isinstance(src, list) or not src:
            rep.err(w, f"{tid}: sources must be a non-empty list")
        else:
            for s in src:
                if not isinstance(s, str) or ":" not in s \
                        or s.split(":", 1)[0] not in SOURCE_PREFIXES or not s.split(":", 1)[1]:
                    rep.err(w, f"{tid}: bad source {s!r} (use <prefix>:<ref>, prefix in {sorted(SOURCE_PREFIXES)})")

    children = {}
    for tid, t in nodes.items():
        parent = t.get("parent")
        kind = t.get("kind")
        if kind == "module":
            if parent not in area_ids:
                rep.err(w, f"{tid}: module parent {parent!r} is not an area")
        elif kind == "topic":
            if parent not in nodes or nodes[parent].get("kind") != "module":
                rep.err(w, f"{tid}: topic parent {parent!r} is not a module")
        children.setdefault(parent, []).append(tid)
        if parent and not tid.startswith(f"{parent}."):
            rep.warn(w, f"{tid}: id does not start with parent id {parent!r}")

    for tid, t in nodes.items():
        if t.get("kind") == "module" and not t.get("deprecated"):
            n = sum(1 for c in children.get(tid, []) if not nodes[c].get("deprecated"))
            if n < 2:
                rep.warn(w, f"module {tid} has {n} topic(s) (expected at least 2)")
    for aid in area_ids:
        if not children.get(aid):
            rep.warn(w, f"area {aid} has no modules")

    def topics_of(x):
        if nodes[x].get("kind") == "module":
            return [c for c in children.get(x, [])]
        return [x]

    # requires: existence, then cycle detection on the topic-level graph
    edges = {}
    for tid, t in nodes.items():
        req = t.get("requires", [])
        if not isinstance(req, list):
            rep.err(w, f"{tid}: requires must be a list")
            continue
        targets = set()
        for r in req:
            if r not in nodes:
                rep.err(w, f"{tid}: requires unknown id {r!r}")
            elif r == tid:
                rep.err(w, f"{tid}: requires itself")
            else:
                targets.update(topics_of(r))
        if t.get("kind") == "topic":
            edges[tid] = targets - {tid}
        else:
            # a module's prerequisites apply to all its topics
            for c in children.get(tid, []):
                edges.setdefault(c, set()).update(targets)

    WHITE, GREY, BLACK = 0, 1, 2
    color = {k: WHITE for k in nodes}
    sys.setrecursionlimit(10000)

    def dfs(u, stack):
        color[u] = GREY
        stack.append(u)
        for v in edges.get(u, ()):
            if v not in color:
                continue
            if color[v] == GREY:
                cyc = stack[stack.index(v):] + [v]
                rep.err(w, "dependency cycle: " + " -> ".join(cyc))
            elif color[v] == WHITE:
                dfs(v, stack)
        stack.pop()
        color[u] = BLACK

    for k in list(nodes):
        if color[k] == WHITE:
            dfs(k, [])

    # transitive-reduction hint (warning only)
    def reach(u, seen):
        for v in edges.get(u, ()):
            if v not in seen:
                seen.add(v)
                reach(v, seen)
        return seen

    for tid, t in nodes.items():
        if t.get("kind") != "topic":
            continue
        direct = edges.get(tid, set())
        for d in direct:
            others = direct - {d}
            if any(d in reach(o, set()) for o in others):
                rep.warn(w, f"{tid}: requires {d} is redundant (already implied by another prerequisite)")
                break

    return nodes


def check_progress(prog, nodes, rep):
    w = "progress.json"
    if prog.get("version") != 1:
        rep.err(w, "version must be 1")
    for tid, p in prog.get("topics", {}).items():
        if tid not in nodes:
            rep.err(w, f"unknown topic id {tid!r}")
            continue
        if nodes[tid].get("kind") != "topic":
            rep.err(w, f"{tid}: progress entries must refer to topics, not modules")
        if p.get("status", "todo") not in STATUSES:
            rep.err(w, f"{tid}: bad status {p.get('status')!r}")
        depth = p.get("depth", "standard")
        if depth not in DEPTHS:
            rep.err(w, f"{tid}: bad depth {depth!r}")
        if depth == "skip" and p.get("skip_reason") not in SKIP_REASONS:
            rep.err(w, f"{tid}: depth skip needs skip_reason in {sorted(SKIP_REASONS)}")
        for k in ("started", "finished"):
            if k in p and not is_date(p[k]):
                rep.err(w, f"{tid}: {k} must be YYYY-MM-DD")
        if "confidence" in p and p["confidence"] not in (1, 2, 3, 4, 5):
            rep.err(w, f"{tid}: confidence must be 1-5")
        if p.get("status") == "done" and "finished" not in p and depth != "skip":
            rep.warn(w, f"{tid}: done without a finished date")
    last = None
    for i, s in enumerate(prog.get("sessions", [])):
        where = f"{w} sessions[{i}]"
        if not is_date(s.get("date")):
            rep.err(where, "date must be YYYY-MM-DD")
        else:
            if last and s["date"] < last:
                rep.warn(where, "sessions should be in chronological order")
            last = s["date"]
        m = s.get("minutes")
        if not isinstance(m, int) or isinstance(m, bool) or m <= 0:
            rep.err(where, "minutes must be a positive integer")
        for tid in s.get("topics", []):
            if tid not in nodes:
                rep.err(where, f"unknown topic id {tid!r}")


def check_anki(a, where, rep):
    if not isinstance(a, dict):
        rep.err(where, "anki must be an object")
        return
    st = a.get("status", "none")
    if st not in ANKI_STATUSES:
        rep.err(where, f"bad anki.status {st!r}")
    ids = a.get("note_ids", [])
    if not isinstance(ids, list) or not all(isinstance(i, int) for i in ids):
        rep.err(where, "anki.note_ids must be a list of integers")
    elif st == "published" and not ids:
        rep.err(where, "published but note_ids is empty")
    elif st != "published" and ids:
        rep.warn(where, "note_ids set but status is not published")


def check_graph(path, nodes, rep):
    w = f"graph/{path.name}"
    g = load(path, rep)
    if g is None:
        return
    topic = g.get("topic")
    if topic not in nodes:
        rep.err(w, f"unknown topic {topic!r}")
    elif path.name != f"{topic}.json":
        rep.err(w, f"file name must be {topic}.json")
    local = set()
    for n in g.get("nodes", []):
        nid = n.get("id")
        if not isinstance(nid, str) or not SLUG_RE.match(nid):
            rep.err(w, f"node id invalid: {nid!r}")
            continue
        if nid in local:
            rep.err(w, f"duplicate node id {nid}")
        local.add(nid)
        if not n.get("label"):
            rep.err(w, f"node {nid}: missing label")
        check_anki(n.get("anki", {}), f"{w} node {nid}", rep)

    def ref_ok(ref):
        if "#" in ref:
            t, _, n = ref.partition("#")
            other = path.parent / f"{t}.json"
            if not other.exists():
                return False
            try:
                with open(other, encoding="utf-8") as f:
                    return any(x.get("id") == n for x in json.load(f).get("nodes", []))
            except (OSError, json.JSONDecodeError):
                return False
        return ref in local

    for i, e in enumerate(g.get("edges", [])):
        where = f"{w} edges[{i}]"
        if e.get("relation") not in RELATIONS:
            rep.err(where, f"bad relation {e.get('relation')!r}")
        for k in ("from", "to"):
            if not isinstance(e.get(k), str) or not ref_ok(e[k]):
                rep.err(where, f"{k} {e.get(k)!r} does not resolve to a node")
        check_anki(e.get("anki", {}), where, rep)


def check_track(path, nodes, rep):
    w = f"tracks/{path.name}"
    t = load(path, rep)
    if not t:
        return
    if t.get("version") != 1:
        rep.err(w, "version must be 1")
    if t.get("id") != path.stem or not SLUG_RE.match(str(t.get("id"))):
        rep.err(w, f"id must be a slug equal to the file name ({path.stem!r})")
    if not t.get("name"):
        rep.err(w, "missing name")
    order, seen = [], set()
    for st in t.get("stages", []):
        if not SLUG_RE.match(str(st.get("id"))) or not st.get("name"):
            rep.err(w, f"stage needs a slug id and a name: {st.get('id')!r}")
        for x in st.get("topics", []):
            if x not in nodes or nodes[x].get("kind") != "topic":
                rep.err(w, f"{x!r} is not a topic of curriculum.json")
            elif nodes[x].get("deprecated"):
                rep.err(w, f"{x}: topic is deprecated")
            elif x in seen:
                rep.err(w, f"{x}: listed twice")
            else:
                seen.add(x)
                order.append(x)
    for x in t.get("targets", []):
        if x not in seen:
            rep.err(w, f"target {x!r} is not in any stage")

    def direct(x):
        out = []
        for r in nodes[x].get("requires", []):
            if r in nodes and nodes[r].get("kind") == "module":
                out += [c for c, n in nodes.items() if n.get("parent") == r and not n.get("deprecated")]
            else:
                out.append(r)
        m = nodes.get(nodes[x].get("parent"), {})
        for r in m.get("requires", []):
            out += [c for c, n in nodes.items() if n.get("parent") == r] if nodes.get(r, {}).get("kind") == "module" else [r]
        return out

    pos = {x: i for i, x in enumerate(order)}
    for x in order:
        for d in direct(x):
            if d not in pos:
                rep.err(w, f"{x}: prerequisite {d} is missing from the track")
            elif pos[d] > pos[x]:
                rep.err(w, f"{x}: appears before its prerequisite {d}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default=str(Path(__file__).resolve().parent.parent))
    root = Path(ap.parse_args().root)
    rep = Report()

    cur = load(root / "curriculum.json", rep)
    nodes = check_curriculum(cur, rep) if cur else {}
    prog = load(root / "progress.json", rep)
    if prog:
        check_progress(prog, nodes, rep)
    gdir = root / "graph"
    if gdir.is_dir():
        for p in sorted(gdir.glob("*.json")):
            check_graph(p, nodes, rep)

    tdir = root / "tracks"
    if tdir.is_dir():
        for p in sorted(tdir.glob("*.json")):
            check_track(p, nodes, rep)

    for m in rep.warnings:
        print("WARNING", m)
    for m in rep.errors:
        print("ERROR  ", m)
    n_topics = sum(1 for t in nodes.values() if t.get("kind") == "topic")
    print(f"\n{len(rep.errors)} error(s), {len(rep.warnings)} warning(s); "
          f"{n_topics} topics, {len(nodes) - n_topics} modules.")
    return 1 if rep.errors else 0


if __name__ == "__main__":
    sys.exit(main())
