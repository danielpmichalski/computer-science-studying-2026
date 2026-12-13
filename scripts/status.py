#!/usr/bin/env python3
"""Print study status: topics in progress, unlocked topics, Anki coverage of graphs.

Usage: python3 scripts/status.py [--root DIR] [--limit N]
Read-only. Standard library only.
"""
import argparse, json, os, sys

HOURS = {1: 0.75, 2: 1.5, 3: 4, 4: 8, 5: 12}


def load(path, default=None):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        return default


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
    ap.add_argument("--limit", type=int, default=15)
    a = ap.parse_args()
    cur = load(os.path.join(a.root, "curriculum.json"))
    prog = load(os.path.join(a.root, "progress.json"), {"topics": {}, "sessions": []})
    if not cur:
        sys.exit("curriculum.json not found")
    byid = {t["id"]: t for t in cur["topics"]}
    entry = prog.get("topics", {})
    st = lambda i: entry.get(i, {}).get("status", "todo")
    depth = lambda i: entry.get(i, {}).get("depth", "standard")
    topics = [t for t in cur["topics"] if t.get("kind") == "topic" and not t.get("deprecated")]
    mods = {t["id"]: t for t in cur["topics"] if t.get("kind") == "module"}

    def met(r):
        return st(r) == "done" or depth(r) == "skip"

    def reqs(t):
        m = mods.get(t.get("parent"), {})
        return list(m.get("requires", [])) + list(t.get("requires", []))

    def unlocked(t):
        return st(t["id"]) != "done" and depth(t["id"]) != "skip" and all(met(r) for r in reqs(t))

    sess = prog.get("sessions", [])
    mins = sum(s.get("minutes", 0) for s in sess)
    done = [t for t in topics if st(t["id"]) == "done"]
    print(f"Topics: {len(topics)} | done {len(done)} | sessions {len(sess)} | {mins} min total")
    if sess:
        print("Last session:", sess[-1].get("date"), "-", sess[-1].get("note", ""))

    print("\nIN PROGRESS")
    for t in topics:
        if st(t["id"]) == "learning":
            e = entry.get(t["id"], {})
            print(f"  {t['id']}  [{depth(t['id'])}] {t['name']}  graph:{'yes' if os.path.exists(os.path.join(a.root, 'graph', t['id'] + '.json')) else 'no'}  {e.get('notes', '')}")

    print("\nUNLOCKED (ready to study; learning first, then lower level, lighter effort)")
    un = [t for t in topics if unlocked(t) and st(t["id"]) != "learning"]
    un.sort(key=lambda t: (t.get("level", 9), t.get("weight", 9), t["id"]))
    for t in un[: a.limit]:
        print(f"  {t['id']}  L{t.get('level')} ~{HOURS.get(t.get('weight'), '?')}h  {t['name']}")
    if len(un) > a.limit:
        print(f"  ... {len(un) - a.limit} more")

    print("\nANKI COVERAGE (from graph/*.json)")
    gdir = os.path.join(a.root, "graph")
    found = False
    for fn in sorted(os.listdir(gdir)) if os.path.isdir(gdir) else []:
        if not fn.endswith(".json"):
            continue
        g = load(os.path.join(gdir, fn))
        items = g.get("nodes", []) + g.get("edges", [])
        c = {"none": 0, "proposed": 0, "published": 0}
        for i in items:
            c[i.get("anki", {}).get("status", "none")] += 1
        found = True
        print(f"  {g.get('topic')}: {len(g.get('nodes', []))} nodes, {len(g.get('edges', []))} edges | cards published {c['published']}, proposed {c['proposed']}, none {c['none']}")
    if not found:
        print("  (no graphs yet)")


if __name__ == "__main__":
    main()
