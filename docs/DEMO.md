# BlindSpot Demo Guide: NovaRetail

All demo material is **synthetic**. NovaRetail is a fictional retailer and no real client data is involved.

| File | Purpose |
|---|---|
| `examples/novaretail_discovery.txt` | The synthetic client conversation |
| `examples/novaretail_context.json` | A **hand-authored** `ExtractedContext` fixture for deterministic seeding (not LLM output). Every evidence string is an exact quote from the conversation |
| `examples/novaretail_answers.json` | Synthetic client answers with their expected outcomes (blocked, clarified, open) |
| `examples/demo_graph.rl` | A pre-built synthetic Relate store (fixture + answers) |
| `scripts/seed_demo.py` | Creates a new demo project (fixture or AI mode), verifies answers, imports or exports stores |
| `scripts/inspect_graph.py` | Read-only graph inspection |

> The conversation:
> *NovaRetail wants to automate customer service using an AI agent. The agent must answer product inquiries and track orders. We need to integrate Salesforce. We decided to use WhatsApp. Our budget is 15000 USD. The deadline is two months.*

There are two paths:

- **A. Full AI-powered workflow**: the real product experience. Needs Ollama and takes about 10 s of inference on the reference machine.
- **B. Deterministic seeded demo**: the same graph, detection, ranking and answer engines, seeded from a fixed fixture. No LLM, a few seconds, identical results every time.

---

## 0. Start the system

Run the backend and frontend in two terminals (installation steps are in the [README](../README.md#getting-started)).

```powershell
# Terminal 1 (Windows)
cd backend
.\.venv\Scripts\Activate.ps1
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

```powershell
# Terminal 2
cd frontend
npm run dev
```

Open **http://127.0.0.1:5173**. The header should show **API online**.

On macOS/Linux, use `source .venv/bin/activate`. The other commands are the same. These platforms were not tested.

---

## A. Full AI-powered discovery workflow (web app)

Prerequisite: `ollama pull qwen2.5:3b` (or any installed model).

1. **Create a project.** Go to **Projects → New project**. *Fill synthetic NovaRetail demo* fills in the fields; click **Create project**. The app opens the **Discovery Workspace** for the new project. A new `data/projects/<id>/graph.rl` now exists.
2. **Load the synthetic conversation.** Click **Load synthetic NovaRetail demo**. The character counter shows the 5000-character backend limit.
3. **Choose a local model.** The **Installed Ollama model** list comes from `GET /api/intelligence/models`. The panel also shows available RAM and the backend's estimated recommendation.
4. **Analyze Discovery.** The pipeline runs five real backend stages and shows each one's state:
   1. *Privacy sanitization* and 2. *Local AI context extraction*: both run inside `POST /api/intelligence/projects/{id}/extract`. Sanitization is confirmed only when that response returns, with the number of masked items.
   2. *Knowledge graph construction*: `POST /api/graph/projects/{id}/build`.
   3. *BlindSpot detection*: `POST /api/blindspots/projects/{id}/detect`.
   4. *Question prioritization*: `GET /api/questions/projects/{id}/rank`.

   Then the extracted goals, requirements, systems, constraints, decisions, stakeholders and evidence quotes appear. If a stage fails, **Retry failed stage** resumes from it and keeps earlier results.
5. **Explore the graph.** Click **Explore knowledge graph**. Pan, zoom, drag, filter by entity type, search, toggle relationship labels, or switch layouts. Critical unresolved BlindSpots (red diamonds) have a subtle pulsing outline.
6. **Inspect the Salesforce BlindSpot.** Search *Salesforce API*, or open **BlindSpots** and click **View in graph** on *Salesforce API Access*. The details panel shows the status, severity and every relationship. The red path highlights the entities that `DEPENDS_ON` it (typically the *Salesforce* system and the Salesforce integration requirement).
7. **Inspect ranked questions.** Open **Question Intelligence**. It shows the next best question, its priority score and breakdown (`3×severity + 2×decisions + goals + requirements`), why it matters, the affected entities, and the full ranked list.
8. **Answer the Salesforce question.** Select *Salesforce API Access* in the ranked list and enter:

   > Our current Salesforce plan does not include API access.

   Leave **Automatic (rule-based)** selected and click **Submit answer**.
9. **Observe the confirmed blocker.** The result card shows *Technical blocker identified. Risk marked as active.*, with BlindSpot `open → Blocked`, Risk `active`, Question `answered`, classification `automatic rule-based`, and the new completeness.
10. **Observe graph changes.** Click **See graph update**. The BlindSpot now has a `HAS_ANSWER` path through its Question to a new **Answer** node and a new **Evidence** node (the sanitized answer), and its status is *Blocked*.
11. **Observe updated priorities.** The Salesforce question has left the ranking (it is answered). The others are re-ranked, and **Intelligence Overview** shows *Active blockers: 1*.
12. **Inspect answer history.** **Discovery Timeline** lists the answer with its timestamp, the question it answers, and the outcome *Confirmed blocker*.

**Results vary by model.** With `qwen2.5:3b` on the reference machine, extraction took about 8–11 s and produced 15 nodes, 18 relationships and 6 BlindSpots. The product and order data-source rules did not fire, because the model phrased those requirements differently. The app always shows whatever was actually extracted.

### A′. The same workflow through the API (PowerShell)

The following was run as written on Windows PowerShell 5.1 with `qwen2.5:3b`:

```powershell
$api = "http://127.0.0.1:8000"

# 1. Create a project
$project = Invoke-RestMethod -Method Post "$api/api/projects" -ContentType "application/json" -Body (@{
    name = "NovaRetail"; industry = "Retail"
    goal = "Automate customer service with an AI agent that answers product inquiries and tracks orders."
} | ConvertTo-Json)
$id = $project.id

# 2-3. Extract locally (sanitization happens inside this call)
$text = (Get-Content "examples/novaretail_discovery.txt" -Raw).Trim()
$extraction = Invoke-RestMethod -Method Post "$api/api/intelligence/projects/$id/extract" `
    -ContentType "application/json" -TimeoutSec 330 `
    -Body (@{ text = $text; model = "qwen2.5:3b" } | ConvertTo-Json)

# 4. Build the Relate graph
Invoke-RestMethod -Method Post "$api/api/graph/projects/$id/build" -ContentType "application/json" `
    -Body (@{ context = $extraction.context } | ConvertTo-Json -Depth 5)

# 5. Detect BlindSpots
$detection = Invoke-RestMethod -Method Post "$api/api/blindspots/projects/$id/detect"
$detection.blindspots | Select-Object title, severity_label, status

# 6. Rank questions
$ranking = Invoke-RestMethod "$api/api/questions/projects/$id/rank"
$ranking.ranked_questions | Select-Object priority_score, priority_level, question

# 7. Answer the Salesforce API access question
$q = $ranking.ranked_questions | Where-Object rule_id -eq "CRM_API_ACCESS"
Invoke-RestMethod -Method Post "$api/api/discovery/projects/$id/questions/$($q.id)/answer" `
    -ContentType "application/json" `
    -Body (@{ answer = "Our current Salesforce plan does not include API access." } | ConvertTo-Json)
# -> new_status: blocked, question_status: answered, risk_status: active, classification_mode: rule_based

# 8. History
(Invoke-RestMethod "$api/api/discovery/projects/$id/history").answers
```

`ConvertTo-Json -Depth 5` is required in step 4, because Windows PowerShell's default depth (2) would truncate the context. To set the outcome yourself, add `outcome = "clarified"` (or `open` / `blocked`) to the answer body.

---

## B. Deterministic seeded demo (no LLM)

From the **repository root**, using the backend virtual environment's Python:

```powershell
# Windows
backend\.venv\Scripts\python scripts\seed_demo.py --verify-answers
backend\.venv\Scripts\python scripts\seed_demo.py --answers
```

```bash
# macOS / Linux (not tested)
backend/.venv/bin/python scripts/seed_demo.py --verify-answers
backend/.venv/bin/python scripts/seed_demo.py --answers
```

`--verify-answers` checks every synthetic answer against the real classifier:

```
  [OK] CRM_API_ACCESS     expected=blocked   actual=blocked
  [OK] AI_HUMAN_HANDOFF   expected=clarified actual=clarified
  [OK] TRAFFIC_VOLUME     expected=clarified actual=clarified
  [OK] SUCCESS_METRICS    expected=open      actual=open
```

`--answers` creates a **new** project, *NovaRetail (synthetic demo)*, with a fresh UUID. Existing projects are never touched. Actual output (IDs differ per run):

```
Mode: deterministic fixture (no LLM; hand-authored synthetic context)
Graph built: 10 item(s), 17 nodes, 20 relationships
BlindSpots: 8 total, 8 open, 0 blocked, 0 clarified, 3 critical unresolved
Submitting synthetic client answers:
  CRM_API_ACCESS     open -> blocked   risk=active
  AI_HUMAN_HANDOFF   open -> clarified risk=needs_review
  TRAFFIC_VOLUME     open -> clarified risk=needs_review
  SUCCESS_METRICS    open -> open      risk=potential

Questions: 8 total, 3 answered; discovery completeness 37.5%
  #1 score=11  (High) How is customer consent collected and managed?  [3x3 + 2x1 + 0 + 0 = 11]
  #2 score=7   (High) How will the accuracy and reliability of the AI agent be evaluated?  [3x2 + 2x0 + 1 + 0 = 7]
  ...
Final graph: 49 nodes, 77 relationships
Project ID:    <uuid>
Relate store:  <repo>\data\projects\<uuid>\graph.rl
```

Without `--answers`, the project stops after detection and ranking (8 open BlindSpots), so you can submit the answers yourself in the web app as in path A, steps 6–12.

If the backend is running, the new project appears in the web app's project selector right away. Then use the **Knowledge Graph**, **BlindSpots**, **Question Intelligence** and **Timeline** pages as in path A.

### Other seed options

| Command | Effect |
|---|---|
| `seed_demo.py` | Fixture → graph → detection → ranking (no answers) |
| `seed_demo.py --mode ai --model qwen2.5:3b` | Same, but the context comes from the real local extraction pipeline |
| `seed_demo.py --answers --export-store <path>` | Also copies the resulting `graph.rl` to `<path>`; refuses to overwrite an existing file |
| `seed_demo.py --import-store examples/demo_graph.rl` | Installs the committed pre-built store as a project under its original ID; does nothing if that project already exists |

---

## Inspecting the graph without the web app

```powershell
backend\.venv\Scripts\python scripts\inspect_graph.py                         # list stores
backend\.venv\Scripts\python scripts\inspect_graph.py <project-id>            # summary
backend\.venv\Scripts\python scripts\inspect_graph.py examples\demo_graph.rl  # committed store
backend\.venv\Scripts\python scripts\inspect_graph.py <project-id> --query "MATCH (n)-[:DEPENDS_ON]->(b:BlindSpot {rule_id: 'CRM_API_ACCESS'}) RETURN labels(n) AS label, n.title AS title"
```

Summary output for the seeded store, abridged:

```
Nodes by label:      Project 1 · Goal 1 · Requirement 3 · System 2 · Constraint 2 · Decision 1 ·
                     Stakeholder 1 · Evidence 10 · BlindSpot 8 · Question 8 · Risk 8 · Answer 4
Relationships:       SUPPORTED_BY 27 · DEPENDS_ON 12 · HAS_BLINDSPOT 8 · RESOLVED_BY 8 · INTRODUCES 8 ·
                     HAS_ANSWER 4 · HAS_REQUIREMENT 3 · USES_SYSTEM 2 · HAS_CONSTRAINT 2 · HAS_GOAL 1 · ...
BlindSpots -> Question / Risk:
  blocked   sev=3  Salesforce API Access        question=answered risk=active
  clarified sev=3  Human Escalation             question=answered risk=needs_review
  open      sev=3  Customer Data Privacy        question=open     risk=potential
  ...
```

---

## 7. Verify persistence across a restart

1. Note a project ID that has answers (from the seed output, or the project selector).
2. Stop the backend (`Ctrl+C` in its terminal) and start it again:
   ```powershell
   uvicorn app.main:app --host 127.0.0.1 --port 8000
   ```
3. Check that the state came back from disk:
   ```powershell
   $api = "http://127.0.0.1:8000"; $id = "<project-id>"
   (Invoke-RestMethod "$api/api/discovery/projects/$id/history").answers | Select-Object status, answer
   (Invoke-RestMethod "$api/api/questions/projects/$id/rank") | Select-Object total_questions, answered_questions, discovery_completeness
   ```
4. In the web app, click **Sync** in the header. The graph, the blocked Salesforce BlindSpot and the timeline are unchanged.

This works because all state lives in `data/projects/<id>/graph.rl`. The API process keeps no state between requests (see [RELATE.md §13](RELATE.md#13-persistence-across-restarts)).

## Troubleshooting

| Symptom | Fix |
|---|---|
| `Port 8000/5173 is already in use` | An earlier backend or Vite process is still running. Reuse it, or stop it |
| *API offline* banner | Start the backend on `127.0.0.1:8000`, or set `VITE_API_URL` |
| Browser CORS error | The frontend must run on port 5173 (`localhost` or `127.0.0.1`) |
| *Local Ollama is unavailable* | Start Ollama; check `ollama list` |
| Extraction `422 Extraction failed: ValueError` | The model is not installed, or its output was truncated or invalid. Try again or use another model |
| Extraction `504` | The model took longer than 300 s. Use a smaller model or free RAM |
| Low memory warning | The backend's recommendation is an estimate. Smaller models are faster on constrained machines |
