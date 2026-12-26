#!/usr/bin/env python3
"""Print study status: topics in progress, unlocked topics, Anki coverage of graphs.

Usage: python3 scripts/status.py [--root DIR] [--limit N] [--track ID]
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
    ap.add_argument("--track", help="id of a file in tracks/ to show progress and next topics for")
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

    if a.track:
        tr = load(os.path.join(a.root, "tracks", a.track + ".json"))
        if not tr:
            sys.exit(f"tracks/{a.track}.json not found")
        print(f"\nTRACK {tr['id']}: {tr['name']}")
        left = 0.0
        for stg in tr["stages"]:
            ids = [i for i in stg["topics"] if depth(i) != "skip"]
            nd = sum(1 for i in ids if st(i) == "done")
            hrs = sum(HOURS.get(byid[i].get("weight"), 0) for i in ids if st(i) != "done")
            left += hrs
            print(f"  {stg['name']}: {nd}/{len(ids)} done, ~{hrs:g}h left")
        print(f"  Total remaining: ~{left:g}h")
        nxt = [i for stg in tr["stages"] for i in stg["topics"] if st(i) != "done" and depth(i) != "skip"]
        print("  NEXT ON TRACK (in order)")
        for i in nxt[: a.limit]:
            print(f"    {i}  [{st(i)}] ~{HOURS.get(byid[i].get('weight'), '?')}h  {byid[i]['name']}")

    print("\nFLASHCARD COVERAGE (from graph/*.json)")
    gdir = os.path.join(a.root, "graph")
    found = False
    for fn in sorted(os.listdir(gdir)) if os.path.isdir(gdir) else []:
        if not fn.endswith(".json"):
            continue
        g = load(os.path.join(gdir, fn))
        items = g.get("nodes", []) + g.get("edges", [])
        covered = sum(1 for i in items if i.get("flashcard_ids"))
        cards = {n for i in items for n in i.get("flashcard_ids", [])}
        found = True
        print(f"  {g.get('topic')}: {len(g.get('nodes', []))} nodes, {len(g.get('edges', []))} edges | with cards {covered}, without {len(items) - covered}, unique notes {len(cards)}")
    if not found:
        print("  (no graphs yet)")


if __name__ == "__main__":
    main()
