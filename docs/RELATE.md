# BlindSpot × Relate

> Every engagement is a graph. Every BlindSpot is something that other things depend on.

This document explains how BlindSpot uses **Relate** (`relate-db` 1.6.0), the embedded graph database with Cypher, why a graph is the right model for discovery, and exactly which work Relate does and which work is done in Python. All queries below are copied from the implementation, lightly reformatted.

---

## 1. Discovery is a connected-context problem

A list of open questions does not tell you which one to ask first. What makes a question urgent is what depends on its answer:

```
Goal "Automate customer service with an AI agent"
Requirement "Integrate Salesforce" ──DEPENDS_ON──▶ BlindSpot "Salesforce API Access" ──RESOLVED_BY──▶ "Does your Salesforce plan include API access?"
System "Salesforce"             ──DEPENDS_ON──▶            │
                                                           └──INTRODUCES──▶ Risk "Salesforce API Access"
```

When the client says *"Our current Salesforce plan does not include API access"*, that answer is not just stored text. It changes the BlindSpot to **blocked**, makes its Risk **active**, and removes the question from the open ranking. The other questions are re-ranked. The answer is linked back as evidence. The whole state is a set of entities and relationships that changes over time, which is what a graph database is for.

## 2. Why an embedded graph database, and why Relate

| Need | How Relate meets it in BlindSpot |
|---|---|
| Model entities, evidence, gaps, questions, risks and answers as connected data | Property graph with labels and typed relationships, queried with **Cypher** (`MERGE`, `MATCH`, `SET`) |
| Keep confidential engagements on the consultant's machine | **Embedded**: runs in-process inside the FastAPI backend; no server, port or credentials |
| Isolate clients from each other | **One database file per project**: `data/projects/<project-id>/graph.rl` |
| Survive restarts; hand a judge or colleague a single artifact | **File-based persistence**; a project is one `.rl` file that can be inspected or copied |
| Idempotent, re-runnable pipeline steps | Cypher `MERGE` on deterministic IDs |
| Zero-friction local setup for a hackathon demo | `pip install relate-db`, then `relate.connect(path)` |

## 3. Operating mode used

- **Embedded, file-backed, read-write**, via the Python package `relate` (`import relate`).
- Opened with `relate.connect(str(db_path))`, in the default namespace (`neo4j`), as a context manager.
- One connection per operation: `RelateService.execute` opens, runs one parameterized statement, materializes the rows into `dict`s and closes. A process-wide `threading.RLock` serializes access.
- The read-only inspector (`scripts/inspect_graph.py`) uses `relate.connect(path, read_only=True)`.

**Not used** by this repository: Bolt or other network protocols, a Relate server, vector types or vector search, MCP, in-memory databases (outside a quick capability check during development), schema/ontology namespaces. Graph algorithms are not executed inside Relate. Traversal and scoring happen in Python (see §8).

## 4. Python integration

`backend/app/services/relate_service.py` (abridged):

```python
class RelateService:
    _lock = RLock()

    def __init__(self):
        root = Path(__file__).resolve().parents[3]        # repository root
        self.data_dir = root / "data" / "projects"
        self.data_dir.mkdir(parents=True, exist_ok=True)

    def get_db_path(self, project_id: str) -> Path:
        safe_id = str(UUID(project_id))                   # rejects path traversal
        project_dir = self.data_dir / safe_id
        project_dir.mkdir(parents=True, exist_ok=True)
        return project_dir / "graph.rl"

    def execute(self, project_id, query, parameters=None) -> list[dict]:
        db_path = self.get_db_path(project_id)
        with self._lock:
            with relate.connect(str(db_path)) as conn:
                result = conn.execute(query, parameters or {})
                return [dict(row) for row in result]
```

All values reach Cypher as **parameters** (`$title`, `$evidence`, …). The only interpolated parts are node labels and relationship types, and those come from a fixed internal mapping, never from user input.

## 5. Database files

| Path | Contents |
|---|---|
| `data/projects/<project-id>/graph.rl` | The project's complete graph. Created on project creation. Git-ignored (`data/`, `*.rl`) |
| `examples/demo_graph.rl` | A **synthetic** pre-built NovaRetail store produced by `scripts/seed_demo.py --answers --export-store`. Explicitly allowed by `.gitignore` |
| `data/projects/test_graph.rl` | Created only if you run the manual script `backend/test_relate.py` |

`ProjectService.list_projects` discovers projects by scanning `data/projects/*/graph.rl` and reading each `Project` node. There is no central registry.

## 6. Graph schema

### Node labels and properties

| Label | Created by | Key properties |
|---|---|---|
| `Project` | `RelateService.initialize_project` | `id` (UUID), `name`, `industry`, `goal` |
| `Goal`, `Requirement`, `System`, `Constraint`, `Decision`, `Stakeholder` | `GraphService.build_graph` | `id`, `title`, `description`, `entity_type` |
| `Evidence` | `build_graph`, `submit_answer` | `id`, `title` = `description` = verbatim (sanitized) quote, `entity_type` |
| `BlindSpot` | `BlindSpotEngine.persist` | `id`, `rule_id`, `title`, `description` (impact), `category`, `severity` (1–3), `status` (`open`/`clarified`/`blocked`); after an answer: `answer_override`, `latest_answer_id`, `updated_at` |
| `Question` | `BlindSpotEngine.persist` | `id`, `title` = `description` = question text, `status` (`open`/`answered`), `updated_at` |
| `Risk` | `BlindSpotEngine.persist` | `id`, `title`, `description`, `severity`, `status` (`potential`/`needs_review`/`active`) |
| `Answer` | `DiscoveryEngine.submit_answer` | `id` (UUID4), `title` = `description` = sanitized answer, `question_id`, `status`, `created_at` (UTC ISO 8601), `classification_mode` (`rule_based`/`manual`) |

IDs other than Project and Answer are deterministic: `sha256(f"{project_id}:{type}:{normalized value}")[:32]`. For example, a BlindSpot ID is `hash(project, "BlindSpot", rule_id)`, and an entity ID hashes its normalized title.

### Relationship types

| Relationship | Pattern | Meaning |
|---|---|---|
| `HAS_GOAL`, `HAS_REQUIREMENT`, `USES_SYSTEM`, `HAS_CONSTRAINT`, `HAS_DECISION`, `HAS_STAKEHOLDER` | `(Project)→(entity)` | Extracted project context |
| `SUPPORTED_BY` | `(entity)→(Evidence)`, `(BlindSpot)→(Evidence)`, `(Answer)→(Evidence)` | Provenance: the verbatim text behind a fact |
| `HAS_BLINDSPOT` | `(Project)→(BlindSpot)` | Detected gap |
| `DEPENDS_ON` | `(entity)→(BlindSpot)` | This entity is affected until the gap is resolved |
| `RESOLVED_BY` | `(BlindSpot)→(Question)` | The question that closes the gap |
| `INTRODUCES` | `(BlindSpot)→(Risk)` | The risk carried by the gap |
| `HAS_ANSWER` | `(Question)→(Answer)` | Client answers over time |

`REQUIRES` appears in the ranking traversal and its unit tests, but the current pipeline does not create it.

```mermaid
graph LR
    P((Project)) -->|HAS_REQUIREMENT| RQ["Requirement<br/>Integrate Salesforce"]
    P -->|USES_SYSTEM| S["System<br/>Salesforce"]
    RQ -->|SUPPORTED_BY| E1["Evidence<br/>'We need to integrate Salesforce.'"]
    S -->|SUPPORTED_BY| E1
    RQ -.->|DEPENDS_ON| B{{"BlindSpot<br/>Salesforce API Access<br/>status: blocked"}}
    S -.->|DEPENDS_ON| B
    P -->|HAS_BLINDSPOT| B
    B -->|SUPPORTED_BY| E1
    B -->|RESOLVED_BY| Q["Question<br/>Does your Salesforce plan<br/>include API access?<br/>status: answered"]
    B -->|INTRODUCES| R["Risk<br/>status: active"]
    Q -->|HAS_ANSWER| A["Answer<br/>status: blocked"]
    A -->|SUPPORTED_BY| E2["Evidence<br/>'Our current Salesforce plan<br/>does not include API access.'"]
    B -->|SUPPORTED_BY| E2
```

## 7. Representative Cypher from the implementation

**Create a project** (`relate_service.initialize_project`)

```cypher
MERGE (p:Project {id: $id})
SET p.name = $name, p.industry = $industry, p.goal = $goal
RETURN p.id AS id, p.name AS name, p.industry AS industry, p.goal AS goal
```

**Merge an extracted entity with its evidence** (`graph_service.build_graph`; `{node_label}` and `{relationship}` come from a fixed mapping)

```cypher
MATCH (p:Project {id: $project_id})
MERGE (n:{node_label} {id: $entity_id})
SET n.title = $title, n.description = $description, n.entity_type = $entity_type
MERGE (p)-[:{relationship}]->(n)
MERGE (e:Evidence {id: $evidence_id})
SET e.title = $evidence, e.description = $evidence, e.entity_type = 'Evidence'
MERGE (n)-[:SUPPORTED_BY]->(e)
RETURN n.id AS id
```

**Read the whole graph** (`graph_service.get_graph`)

```cypher
MATCH (n)
RETURN n.id AS id, n.title AS title, n.name AS name,
       n.entity_type AS entity_type, n.description AS description
```
```cypher
MATCH (a)-[r]->(b)
RETURN a.id AS source, b.id AS target, type(r) AS relationship
```

**Persist a BlindSpot with its Question and Risk** (`blindspot_engine.persist`)

```cypher
MATCH (p:Project {id: $project_id})
MERGE (b:BlindSpot {id: $blindspot_id})
SET b.title = $title, b.description = $impact, b.entity_type = 'BlindSpot',
    b.rule_id = $rule_id, b.category = $category,
    b.severity = $severity, b.status = $status
MERGE (p)-[:HAS_BLINDSPOT]->(b)
MERGE (q:Question {id: $question_id})
SET q.title = $question, q.description = $question,
    q.entity_type = 'Question', q.status = $question_status
MERGE (b)-[:RESOLVED_BY]->(q)
MERGE (r:Risk {id: $risk_id})
SET r.title = $title, r.description = $impact, r.entity_type = 'Risk',
    r.severity = $severity, r.status = $risk_status
MERGE (b)-[:INTRODUCES]->(r)
RETURN b.id AS id
```

**Link affected entities and evidence**

```cypher
MATCH (b:BlindSpot {id: $blindspot_id})
MATCH (n {id: $node_id})
MERGE (n)-[:DEPENDS_ON]->(b)
RETURN n.id AS id
```
```cypher
MATCH (b:BlindSpot {id: $blindspot_id})
MATCH (e:Evidence {id: $evidence_id})
MERGE (b)-[:SUPPORTED_BY]->(e)
RETURN e.id AS id
```

**Answer overrides respected by detection**

```cypher
MATCH (b:BlindSpot)
WHERE b.answer_override = true
RETURN b.id AS id, b.status AS status
```

**Questions to rank** (`question_engine.get_persisted_questions`)

```cypher
MATCH (b:BlindSpot)-[:RESOLVED_BY]->(q:Question)
RETURN b.id AS blindspot_id, b.rule_id AS rule_id, b.title AS title,
       b.category AS category, b.severity AS severity, b.description AS impact,
       b.status AS blindspot_status, q.id AS question_id,
       q.title AS question, q.status AS question_status
```

**Record a client answer and update state in one statement** (`discovery_engine.submit_answer`)

```cypher
MATCH (b:BlindSpot {id: $blindspot_id})-[:RESOLVED_BY]->(q:Question {id: $question_id})
MATCH (b)-[:INTRODUCES]->(r:Risk)
MERGE (a:Answer {id: $answer_id})
SET a.title = $answer, a.description = $answer, a.entity_type = 'Answer',
    a.question_id = $question_id, a.status = $new_status,
    a.created_at = $created_at, a.classification_mode = $classification_mode
MERGE (q)-[:HAS_ANSWER]->(a)
MERGE (e:Evidence {id: $evidence_id})
SET e.title = $answer, e.description = $answer, e.entity_type = 'Evidence'
MERGE (a)-[:SUPPORTED_BY]->(e)
MERGE (b)-[:SUPPORTED_BY]->(e)
SET b.status = $new_status, b.updated_at = $created_at,
    b.answer_override = true, b.latest_answer_id = $answer_id,
    q.status = $question_status, q.updated_at = $created_at,
    r.status = $risk_status
RETURN a.id AS answer_id
```

**Answer history**

```cypher
MATCH (q:Question)-[:HAS_ANSWER]->(a:Answer)
RETURN a.id AS id, q.id AS question_id, a.description AS answer,
       a.status AS status, a.created_at AS created_at
```

## 8. What runs in Relate vs. in Python

| Operation | Relate (Cypher) | Python |
|---|---|---|
| Persist projects, entities, evidence, BlindSpots, questions, risks, answers | ✅ `MERGE` / `SET` | Builds IDs and parameters |
| Read the project graph | ✅ `MATCH` all nodes and edges | Converts rows to `GraphNode` / `GraphEdge` |
| Match rule triggers against entity text | | ✅ Substring matching in `BlindSpotEngine.detect` |
| Decide BlindSpot status | | ✅ Blocker/resolution terms + persisted overrides |
| Find affected entities, traverse dependencies | | ✅ Bounded traversal over the edge list in `QuestionEngine` |
| Score and rank questions | | ✅ |
| Classify answers | | ✅ `DiscoveryEngine.classify_answer` |
| Update statuses after an answer | ✅ single statement | Chooses the new statuses |
| Read open/answered questions, overrides, history | ✅ pattern `MATCH` | Sorting, completeness |

Relate is the **system of record and the query layer**. The discovery intelligence (rules, traversal, scoring) is deliberately plain Python over graph data. That keeps it transparent and unit-testable (31 pytest tests). Moving traversal into Cypher path queries is a natural next step.

## 9. How affected entities are identified

1. **Detection creates the dependency edges.** For each rule, a context node (Goal, Requirement, System, Constraint, Decision or Stakeholder) whose `title + description` contains a trigger (for example `salesforce`, `whatsapp`, `ai agent`, `track orders`) gets `(node)-[:DEPENDS_ON]->(BlindSpot)`.
2. **Ranking reads them back.** `QuestionEngine.get_affected_entities` starts with the sources of incoming `DEPENDS_ON` edges. It then expands up to 3 hops over `DEPENDS_ON`, `REQUIRES` and `USES_SYSTEM` edges whose source is a Goal, Requirement, Decision or System. Already-visited nodes are skipped and it never passes through the Project node, which is connected to everything and would inflate every score.
3. The results are grouped into Goals, Requirements, Decisions and Systems. Risks come from `INTRODUCES` and evidence from `SUPPORTED_BY`.

In graphs produced by the current pipeline, only step 2's direct `DEPENDS_ON` sources contribute. The builder does not yet create entity-to-entity edges such as `REQUIRES`. The multi-hop path is covered by `test_graph_dependency_traversal`.

## 10. How relationships drive question ranking

```
priority_score = 3 × severity + 2 × |affected Decisions| + |affected Goals| + |affected Requirements|
priority_level = Critical if score ≥ 12, High if score ≥ 7, else Medium
order          = score ↓, severity ↓, title ↑, id ↑
```

Example from the seeded NovaRetail demo, with the real output of `scripts/seed_demo.py`: *How is customer consent collected and managed?* gets `3×3 + 2×1 + 0 + 0 = 11`. The *Customer Data Privacy* BlindSpot is severity 3, and the decision *Use WhatsApp as the customer channel* depends on it.

**Limitations, stated plainly.** This is a transparent prioritization heuristic, not a validated or calibrated risk-prediction model:

- The weights (3, 2, 1, 1) are design choices that have not been fitted to data.
- Systems, constraints and stakeholders that depend on a BlindSpot are shown but not scored.
- Severity comes from the rule, not from the client's context.
- Trigger matching is lexical, so wording affects which dependencies exist.

## 11. How client answers update the graph

| Classified outcome | BlindSpot.status | Question.status | Risk.status | Graph additions |
|---|---|---|---|---|
| `open` (uncertain, or no rule term) | `open` | `open` (stays ranked) | `potential` | Answer + Evidence |
| `clarified` (resolution term) | `clarified` | `answered` | `needs_review` | Answer + Evidence |
| `blocked` (blocker term) | `blocked` | `answered` | `active` | Answer + Evidence |

In every case, `b.answer_override = true` is set. The next detection run reads it and keeps the answered status instead of re-deriving one from the original conversation.

## 12. Confirmed blockers vs. unanswered questions

These two states are often confused, and BlindSpot keeps them distinct in the graph:

- **Unanswered (open)**: we do not know yet. The question stays in the ranking and the risk is only `potential`.
- **Confirmed blocker (blocked)**: we do know, and the answer is bad. The question counts as answered (discovery progressed), so it leaves the ranking. The BlindSpot is `blocked` and its **Risk becomes `active`**. Answering the question does not make the risk go away. The web app shows such BlindSpots under *Blocked* and counts them as *Active blockers*.

## 13. Persistence across restarts

All state lives in the project's `graph.rl`: entities, evidence, BlindSpots, statuses, overrides and answers. Nothing is cached in the API process between requests. After restarting Uvicorn (or the machine), `GET /api/projects` rediscovers each project from its file, and the history, statuses and ranking come back unchanged. [DEMO.md](DEMO.md#7-verify-persistence-across-a-restart) walks through checking this.

## 14. Inspecting the graph (for judges)

Use the backend virtual environment's Python (it has `relate` installed), from the repository root:

```bash
# List all local project stores
python scripts/inspect_graph.py

# Summary: node labels, relationship types, BlindSpot → Question/Risk statuses, answers
python scripts/inspect_graph.py examples/demo_graph.rl
python scripts/inspect_graph.py <project-id>

# Any read-only Cypher query
python scripts/inspect_graph.py examples/demo_graph.rl --query "MATCH (n)-[:DEPENDS_ON]->(b:BlindSpot {rule_id: 'CRM_API_ACCESS'}) RETURN labels(n) AS label, n.title AS title"
python scripts/inspect_graph.py examples/demo_graph.rl --query "MATCH (q:Question)-[:HAS_ANSWER]->(a:Answer) RETURN q.title AS question, a.status AS outcome"
```

The inspector opens stores with `relate.connect(path, read_only=True)`, so it cannot modify them. Directly in Python:

```python
import relate
with relate.connect("examples/demo_graph.rl", read_only=True) as conn:
    for row in conn.execute("MATCH (b:BlindSpot) RETURN b.title AS title, b.status AS status"):
        print(dict(row))
```

Note: a store is tied to its project ID, because BlindSpot and Question IDs hash it. `seed_demo.py --import-store` therefore installs `examples/demo_graph.rl` under its original ID instead of re-keying it.
