# BlindSpot: Hackathon Submission

**Relate by Neo4j hackathon** · Author: **Sara Maza Hernández**

---

## Project name

**BlindSpot: Private Discovery Intelligence**

*Discover what you don't know. Protect what you already know.*

## Elevator pitch

The most expensive requirement is often the one nobody thought to ask about. BlindSpot turns client conversations into a persistent Relate knowledge graph. It detects the missing requirements and architectural risks hidden in that connected context, and recommends the next best discovery question, with a score you can trace back to the graph. Everything runs locally with Ollama.

## Inspiration

Anyone who has done technical presales or solution architecture knows the moment: weeks into a project, someone asks *"wait, does their Salesforce plan even include API access?"* The answer is no, and the plan falls apart.

Those gaps are rarely exotic. They hide in plain sight because discovery notes are flat text: *"we need to integrate Salesforce"* sits two lines away from *"we decided to use WhatsApp"*, and nothing connects either one to the question it should trigger. Consultants also cannot always paste client material into cloud AI tools.

We wanted a discovery copilot that **thinks in relationships** and **keeps client data on the consultant's machine**.

## What it does

1. **Extracts structured context locally.** A local Ollama model turns a conversation into goals, requirements, systems, constraints, decisions and stakeholders. Each item must quote its evidence verbatim, or it is dropped. Sensitive data (emails, phones, IPs, tokens, API keys, passwords, Mexican CURP/RFC) is masked before inference.
2. **Builds a persistent knowledge graph in Relate.** One embedded database file per engagement, with entities and evidence connected by typed relationships.
3. **Detects BlindSpots over connected context.** Eight discovery rules (CRM API access, customer data privacy, human escalation, success metrics, traffic volume, product data source, order tracking, AI evaluation) find which entities depend on each gap. Each BlindSpot is stored with the question that resolves it and the risk it introduces.
4. **Recommends the next best question, explainably.** Open questions are ranked by `3×severity + 2×dependent decisions + dependent goals + dependent requirements`. The UI shows the breakdown and every affected entity.
5. **Learns from answers.** Client answers are sanitized, classified (open, clarified or blocked) and written back to the graph. A confirmed blocker activates its risk, even though the question counts as answered. Priorities are recalculated and the history is kept.
6. **Shows it all** in a dark, interactive web app: an overview dashboard, a live five-stage discovery pipeline, a Cytoscape knowledge graph with dependency-path highlighting, and BlindSpot, question and timeline workspaces, plus a privacy center.

## How we built it

- **Relate (`relate-db` 1.6.0)**, embedded, as the system of record. Every project is `data/projects/<id>/graph.rl`. All writes are parameterized Cypher `MERGE`/`SET` on deterministic hash-based IDs, so every pipeline step is idempotent and re-runnable.
- **FastAPI + Pydantic v2** backend with services (Relate, graph, extraction, privacy, projects) and engines (BlindSpot, question, discovery).
- **Ollama** structured output: the Pydantic JSON schema is passed as `format`, with temperature 0. Output is validated with Pydantic and checked for verbatim evidence.
- **Rules as data.** Discovery rules are plain Python dictionaries (triggers, resolution terms, blocker terms, question, impact, severity), so they are easy to read and test.
- **React 19 + TypeScript + Vite + Tailwind 4** frontend, using **Cytoscape.js** for the living graph, Recharts for distributions and Motion for subtle transitions. It has a typed API layer, stale-response protection, and a pipeline that resumes from the stage that failed.
- **pytest**: 31 tests covering privacy masking, rules, detection, ranking and answer classification.
- **Reproducibility**: a deterministic seed script and a committed synthetic Relate store, so judges can inspect the graph without running a model.

## Why Relate

Discovery is a connected-context problem. A question matters because of what depends on its answer. In BlindSpot, the *Integrate Salesforce* requirement and the *Salesforce* system `DEPENDS_ON` the *Salesforce API Access* BlindSpot, which is `RESOLVED_BY` a question and `INTRODUCES` a risk. Client answers attach with `HAS_ANSWER`, and every fact is `SUPPORTED_BY` its evidence. Those relationships are the product.

Relate let us keep that graph **embedded, file-based and per project**: no server, no credentials, no shared tenant store. Each engagement is one inspectable file on the consultant's disk that survives restarts. That fits a privacy-sensitive, local-first tool, and it made the demo reproducible: judges can open `examples/demo_graph.rl` read-only and run Cypher against it.

To be precise about scope: Relate stores and queries the graph, while the rule matching, dependency traversal and scoring run in Python over the graph data read back from Relate.

## Challenges we ran into

- **Trusting a small local model.** 3B-parameter models sometimes invent facts. Requiring an exact-quote `evidence` for every item, and dropping items whose quote is not in the sanitized source, turned hallucinations into omissions, which are much safer for discovery.
- **Blocked vs. unanswered.** A question can be answered while the risk stays active. Modeling separate statuses for the BlindSpot, Question and Risk, plus a persisted `answer_override`, was what made continuous discovery behave correctly when detection runs again.
- **Idempotency.** Detection and graph builds are re-run often. Hash-based IDs with `MERGE` keep the graph from duplicating. The same design means a store is tied to its project ID, which we handled explicitly in the demo import.
- **Explainability over cleverness.** We chose a simple, visible scoring formula over an opaque one, so a consultant can defend *why* a question comes first.
- **Honest UI states.** The pipeline shows only real backend states, with no fake progress bars. That matters when local inference takes seconds to minutes.

## Accomplishments that we're proud of

- An end-to-end local loop, from conversation to graph to BlindSpots to the next best question to an answer and back into the graph, verified with a real local model (`qwen2.5:3b`, about 10 s of extraction on a laptop).
- The confirmed-blocker flow: one sentence from the client (*"Our current Salesforce plan does not include API access."*) visibly turns a gap into an active risk in the graph.
- A living graph UI where selecting a BlindSpot lights up the exact dependency path behind its priority.
- A reproducible, inspectable demo: deterministic seeding, a committed synthetic Relate store, and a read-only inspector.
- Privacy limits documented openly instead of over-claimed.

## What we learned

- Graphs change the question from *"what is missing?"* to *"what is missing, and what breaks because of it?"*, and that second half is what makes prioritization useful.
- Embedded graph databases are a strong fit for local-first, per-client tools: isolation and portability come almost for free.
- With small local models, validation does more for quality than prompt tuning.
- Explainable heuristics earn more trust from practitioners than scores they cannot audit.

## What's next for BlindSpot

- Entity-to-entity relationships (for example `Goal -REQUIRES-> Requirement`) so multi-hop impact counts in real graphs, with traversal moved into Cypher path queries.
- Configurable, multilingual rule packs per industry, and LLM-assisted answer classification with the consultant confirming the result.
- Document and transcript ingestion, stakeholder-aware questions, and exportable discovery reports.
- Encryption at rest and authentication for team deployments.

## Built with

`Relate` · `Cypher` · `Python` · `FastAPI` · `Pydantic` · `Ollama` · `qwen2.5` · `httpx` · `psutil` · `pytest` · `React` · `TypeScript` · `Vite` · `Tailwind CSS` · `Cytoscape.js` · `Recharts` · `Motion` · `Axios` · `Lucide`

---

## Demo video script (about 110 seconds)

> Record with the backend, Ollama and the web app running. Use a fresh project for the live AI part; if time is short, seed one beforehand (`scripts/seed_demo.py`) and show the graph from it.

| Time | Screen | Narration |
|---|---|---|
| 0:00–0:10 | Banner / Intelligence Overview | "The most expensive requirement is often the one nobody thought to ask about. This is BlindSpot: private discovery intelligence, built on Relate." |
| 0:10–0:25 | Projects → New project → Discovery Workspace, load NovaRetail | "A consultant just finished a call with NovaRetail. They want an AI agent on WhatsApp, integrated with Salesforce, for 15,000 dollars in two months. Sounds clear. It isn't." |
| 0:25–0:45 | Click Analyze Discovery; stages turn green | "Sensitive data is masked, then a local model, running in Ollama on this laptop, extracts goals, requirements, systems, decisions and the exact quotes behind them. Nothing goes to the cloud. Each fact becomes a node in this project's own embedded Relate graph." |
| 0:45–1:05 | Knowledge Graph; select *Salesforce API Access* | "BlindSpot runs discovery rules over that connected context. Here's one: Salesforce API access. The red path shows why it matters: the Salesforce integration requirement and the Salesforce system both depend on it. Every node links back to its evidence." |
| 1:05–1:20 | Question Intelligence: next best question, score breakdown | "Questions are ranked by what depends on them: severity, plus the decisions, goals and requirements in the graph. No black box. The breakdown is right here." |
| 1:20–1:40 | Answer the Salesforce question; blocker result card; graph update | "The client answers: 'Our current Salesforce plan does not include API access.' BlindSpot classifies it as a confirmed blocker. The question is answered, but the risk is now active. The graph gains the answer and its evidence, and the priorities are recalculated." |
| 1:40–1:52 | Timeline, then Privacy Center | "Every answer is kept in the project's history, persisted in Relate, and survives restarts. And we're explicit about our privacy limits." |
| 1:52–2:00 | Logo | "BlindSpot. Discover what you don't know. Protect what you already know." |

---

## Submission checklist

- [ ] Repository URL (public, or shared with the judges)
- [x] Demo video recorded and uploaded: https://youtu.be/gKffOz2-vF0 (linked in the README "Product demo" section)
- [x] Screenshots added to `assets/screenshots/` (01-overview … 09-settings) and shown in the README product tour
- [x] License selected: MIT (`LICENSE`, © 2026 Sara Maza Hernández)
- [ ] README links and commands checked on the final commit
