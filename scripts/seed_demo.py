"""Seed a synthetic NovaRetail demo project into a new, persistent Relate database.

Uses the existing BlindSpot backend services directly (no API server required):
ProjectService -> (ExtractionService) -> GraphService -> BlindSpotEngine -> QuestionEngine
-> (DiscoveryEngine for optional answers).

Modes
-----
fixture (default)  Deterministic. Loads examples/novaretail_context.json, a hand-authored
                   synthetic ExtractedContext. No Ollama or LLM is involved.
ai                 Full workflow. Sends examples/novaretail_discovery.txt through the real
                   local extraction pipeline (privacy sanitization + Ollama). Output depends
                   on the model.

Safety
------
* Always creates a NEW project (UUID4); existing projects are never modified.
* Uses only the synthetic files in examples/; never requires real client data.
* --export-store refuses to overwrite an existing file.
* --import-store copies a store into data/projects/<its project id>/ unchanged and
  does nothing if that project already exists.

Run from the repository root with the backend virtual environment, e.g.:
    backend/.venv/Scripts/python scripts/seed_demo.py            (Windows)
    backend/.venv/bin/python scripts/seed_demo.py                (macOS / Linux)
"""

from __future__ import annotations

import argparse
import json
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BACKEND = ROOT / "backend"
EXAMPLES = ROOT / "examples"
sys.path.insert(0, str(BACKEND))

from app.engines.blindspot_engine import blindspot_engine  # noqa: E402
from app.engines.discovery_engine import discovery_engine  # noqa: E402
from app.engines.question_engine import question_engine  # noqa: E402
from app.schemas.discovery import AnswerRequest  # noqa: E402
from app.schemas.extraction import ExtractedContext  # noqa: E402
from app.schemas.project import ProjectCreate  # noqa: E402
from app.services.graph_service import graph_service  # noqa: E402
from app.services.privacy_service import privacy_service  # noqa: E402
from app.services.project_service import project_service  # noqa: E402
from app.services.relate_service import relate_service  # noqa: E402

CONVERSATION_FILE = EXAMPLES / "novaretail_discovery.txt"
CONTEXT_FILE = EXAMPLES / "novaretail_context.json"
ANSWERS_FILE = EXAMPLES / "novaretail_answers.json"

DEMO_PROJECT = ProjectCreate(
    name="NovaRetail (synthetic demo)",
    industry="Retail",
    goal=(
        "Automate customer service with an AI agent that answers "
        "product inquiries and tracks orders."
    ),
)


def load_answers() -> list[dict]:
    return json.loads(ANSWERS_FILE.read_text(encoding="utf-8"))["answers"]


def verify_answers() -> bool:
    """Check every synthetic answer against the real rule-based classifier."""
    ok = True
    print("Verifying synthetic answers against backend discovery rules:")
    for item in load_answers():
        sanitized = privacy_service.sanitize(item["answer"])["sanitized_text"]
        status = discovery_engine.classify_answer(item["rule_id"], sanitized)
        match = status == item["expected_status"]
        ok &= match
        print(
            f"  [{'OK' if match else 'MISMATCH'}] {item['rule_id']:<18} "
            f"expected={item['expected_status']:<9} actual={status}"
        )
    return ok


def load_fixture_context(source_text: str) -> ExtractedContext:
    raw = json.loads(CONTEXT_FILE.read_text(encoding="utf-8"))
    raw.pop("_comment", None)
    context = ExtractedContext.model_validate(raw)
    # Same evidence rule the extraction service enforces: evidence must be verbatim.
    for category in ExtractedContext.model_fields:
        for item in getattr(context, category):
            if item.evidence not in source_text:
                raise SystemExit(
                    f"Fixture evidence not found in source text: {item.evidence!r}"
                )
    return context


def extract_with_ai(project_id: str, text: str, model: str) -> ExtractedContext:
    from app.services.extraction_service import extraction_service

    print(f"Running local extraction with Ollama model '{model}' (this may take a while)...")
    result = extraction_service.extract(project_id=project_id, text=text, model=model)
    report = result.privacy_report
    print(
        f"  Extraction finished in {result.processing_time_seconds}s; "
        f"{report.get('sensitive_items_detected', 0)} sensitive item(s) masked."
    )
    return result.context


def import_store(source: Path) -> int:
    """Copy a pre-built Relate store into data/projects/<its project id>/graph.rl.

    The project ID is kept unchanged: BlindSpot, Question and Risk node IDs are hashes of
    (project_id, rule_id), so re-keying a store would make detection create duplicates.
    Refuses if that project already exists locally.
    """
    import relate

    if not source.is_file():
        raise SystemExit(f"Store not found: {source}")
    with relate.connect(str(source), read_only=True) as conn:
        projects = [dict(r) for r in conn.execute("MATCH (p:Project) RETURN p.id AS id, p.name AS name")]
    if len(projects) != 1:
        raise SystemExit(f"Expected exactly one Project node in {source}, found {len(projects)}")
    project_id = projects[0]["id"]
    target = relate_service.data_dir / project_id / "graph.rl"
    if target.parent.exists():
        print(f"Project {project_id} already exists at {target.parent}; nothing was changed.")
        return 0
    target.parent.mkdir(parents=True)
    shutil.copyfile(source, target)
    print(f"Imported {source} as project '{projects[0]['name']}'")
    print(f"Project ID:    {project_id}")
    print(f"Relate store:  {target}")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--mode", choices=["fixture", "ai"], default="fixture")
    parser.add_argument("--model", help="Installed Ollama model name (required for --mode ai)")
    parser.add_argument("--answers", action="store_true", help="Also submit the synthetic answers in examples/novaretail_answers.json")
    parser.add_argument("--verify-answers", action="store_true", help="Only verify the synthetic answers against the rules, then exit")
    parser.add_argument("--export-store", type=Path, help="Copy the resulting graph.rl to this path (refuses to overwrite)")
    parser.add_argument("--import-store", type=Path, help="Load a pre-built store (e.g. examples/demo_graph.rl) as a new project, then exit")
    args = parser.parse_args()

    if args.verify_answers:
        return 0 if verify_answers() else 1

    if args.import_store:
        return import_store(args.import_store)

    if args.mode == "ai" and not args.model:
        parser.error("--mode ai requires --model (e.g. --model qwen2.5:3b)")

    if args.export_store and args.export_store.exists():
        parser.error(f"Refusing to overwrite existing file: {args.export_store}")

    source_text = CONVERSATION_FILE.read_text(encoding="utf-8").strip()

    # 1. New project (UUID4 -> new directory; nothing existing is touched).
    project = project_service.create_project(DEMO_PROJECT)
    db_path = relate_service.get_db_path(project.id)
    print(f"Created project {project.name}  id={project.id}")

    # 2. Context: deterministic fixture or real local AI extraction.
    if args.mode == "fixture":
        print("Mode: deterministic fixture (no LLM; hand-authored synthetic context)")
        context = load_fixture_context(source_text)
    else:
        print("Mode: full AI extraction (local Ollama)")
        context = extract_with_ai(project.id, source_text, args.model)

    # 3. Build the Relate knowledge graph.
    build = graph_service.build_graph(project_id=project.id, context=context)
    print(f"Graph built: {build.processed_items} item(s), {build.total_nodes} nodes, {build.total_edges} relationships")

    # 4. Rule-based BlindSpot detection (persists BlindSpot / Question / Risk nodes).
    detection = blindspot_engine.detect(project.id)
    print(
        f"BlindSpots: {detection.total_blindspots} total, {detection.open} open, "
        f"{detection.blocked} blocked, {detection.clarified} clarified, "
        f"{detection.critical} critical unresolved"
    )

    # 5. Optional continuous discovery answers.
    if args.answers:
        print("Submitting synthetic client answers:")
        for item in load_answers():
            question_id = graph_service.generate_id(project.id, "Question", item["rule_id"])
            try:
                result = discovery_engine.submit_answer(
                    project_id=project.id,
                    question_id=question_id,
                    data=AnswerRequest(answer=item["answer"]),
                )
            except LookupError:
                print(f"  [skipped] {item['rule_id']}: no such question in this graph")
                continue
            print(
                f"  {item['rule_id']:<18} {result.previous_status} -> {result.new_status:<9} "
                f"risk={result.risk_status}"
            )
        # Same explicit refresh point the frontend uses after an answer.
        detection = blindspot_engine.detect(project.id)

    # 6. Graph-based question ranking.
    ranking = question_engine.rank(project.id)
    graph = graph_service.get_graph(project.id)

    print()
    print("BlindSpots:")
    for b in detection.blindspots:
        print(f"  {b.status:<9} sev={b.severity} {b.title} ({b.rule_id})")
    print()
    print(
        f"Questions: {ranking.total_questions} total, {ranking.answered_questions} answered; "
        f"discovery completeness {ranking.discovery_completeness}%"
    )
    for i, q in enumerate(ranking.ranked_questions, start=1):
        b = q.score_breakdown
        print(
            f"  #{i} score={q.priority_score:<3} ({q.priority_level}) {q.question}  "
            f"[3x{q.severity} + 2x{len(q.affected_decisions)} + {len(q.affected_goals)} + {len(q.affected_requirements)} = {b.total}]"
        )

    print()
    print(f"Final graph: {graph.total_nodes} nodes, {graph.total_edges} relationships")
    print(f"Project ID:    {project.id}")
    print(f"Relate store:  {db_path}")

    if args.export_store:
        args.export_store.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(db_path, args.export_store)
        print(f"Exported copy: {args.export_store.resolve()}")

    print()
    print("Inspect it with:  python scripts/inspect_graph.py " + project.id)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
