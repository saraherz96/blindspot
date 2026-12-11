"""Inspect a BlindSpot Relate graph without modifying it.

The database is opened with relate.connect(..., read_only=True): writes are refused
and a missing store is not created.

Usage (from the repository root, with the backend virtual environment):
    python scripts/inspect_graph.py                       list project stores in data/projects
    python scripts/inspect_graph.py <project-id>          summarize data/projects/<id>/graph.rl
    python scripts/inspect_graph.py path/to/graph.rl      summarize any .rl file
    python scripts/inspect_graph.py <target> --query "MATCH (b:BlindSpot) RETURN b.title, b.status"
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from uuid import UUID

import relate

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "data" / "projects"


def resolve(target: str) -> Path:
    path = Path(target)
    if path.suffix == ".rl":
        return path
    return DATA_DIR / str(UUID(target)) / "graph.rl"


def rows(conn, query: str, params: dict | None = None) -> list[dict]:
    return [dict(r) for r in conn.execute(query, params or {})]


def list_projects() -> None:
    if not DATA_DIR.exists():
        print(f"No data directory yet: {DATA_DIR}")
        return
    print(f"Project stores in {DATA_DIR}:")
    for directory in sorted(DATA_DIR.iterdir()):
        db = directory / "graph.rl"
        if not directory.is_dir() or not db.exists():
            continue
        with relate.connect(str(db), read_only=True) as conn:
            project = rows(conn, "MATCH (p:Project) RETURN p.id AS id, p.name AS name")
            nodes = rows(conn, "MATCH (n) RETURN count(n) AS c")[0]["c"]
        name = project[0]["name"] if project else "?"
        print(f"  {directory.name}  {nodes:>3} nodes  {name}")


def summarize(db: Path) -> None:
    with relate.connect(str(db), read_only=True) as conn:
        print(f"Store: {db.resolve()}")
        for p in rows(conn, "MATCH (p:Project) RETURN p.id AS id, p.name AS name, p.industry AS industry"):
            print(f"Project: {p['name']} ({p['industry']})  id={p['id']}")

        print("\nNodes by label:")
        for r in rows(conn, "MATCH (n) RETURN labels(n) AS labels, count(*) AS c"):
            print(f"  {':'.join(r['labels']):<14} {r['c']}")

        print("\nRelationships by type:")
        for r in rows(conn, "MATCH ()-[r]->() RETURN type(r) AS t, count(*) AS c"):
            print(f"  {r['t']:<16} {r['c']}")

        print("\nBlindSpots -> Question / Risk:")
        for r in rows(
            conn,
            """
            MATCH (b:BlindSpot)-[:RESOLVED_BY]->(q:Question)
            MATCH (b)-[:INTRODUCES]->(r:Risk)
            RETURN b.title AS title, b.severity AS severity, b.status AS status,
                   q.status AS question_status, r.status AS risk_status
            """,
        ):
            print(
                f"  {r['status']:<9} sev={r['severity']}  {r['title']:<28} "
                f"question={r['question_status']:<8} risk={r['risk_status']}"
            )

        answers = rows(
            conn,
            """
            MATCH (q:Question)-[:HAS_ANSWER]->(a:Answer)
            RETURN q.title AS question, a.description AS answer,
                   a.status AS status, a.created_at AS created_at
            """,
        )
        print(f"\nAnswers ({len(answers)}):")
        for a in sorted(answers, key=lambda x: x["created_at"] or ""):
            print(f"  {a['created_at']}  {a['status']:<9} {a['question']}\n      \"{a['answer']}\"")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("target", nargs="?", help="Project ID or path to a .rl file")
    parser.add_argument("--query", help="Run a read-only Cypher query and print rows as JSON")
    args = parser.parse_args()

    if not args.target:
        list_projects()
        return 0

    db = resolve(args.target)
    if not db.exists():
        print(f"Store not found: {db}", file=sys.stderr)
        return 1

    if args.query:
        with relate.connect(str(db), read_only=True) as conn:
            for r in rows(conn, args.query):
                print(json.dumps(r, default=str))
        return 0

    summarize(db)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
