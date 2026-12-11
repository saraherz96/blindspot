# Privacy in BlindSpot

BlindSpot is designed so that client discovery material can be analyzed **on the consultant's own machine**. This document describes what the implementation actually does, what it does not do, and the assumptions behind it.

> BlindSpot is a **prototype**. `GET /api/privacy/status` reports `"security_level": "prototype"`. It makes no claim of regulatory compliance, complete anonymization, or enterprise-grade security.

## 1. Local-first inference

- Context extraction calls **Ollama** at `OLLAMA_BASE_URL`, which defaults to `http://127.0.0.1:11434` (`backend/app/config.py`). With the default, conversation text never leaves the machine.
- No cloud AI service is called. `GET /api/intelligence/capabilities` returns `"cloud_fallback_enabled": false`, and no fallback is implemented.
- `httpx` is created with `trust_env=False`, so system proxy variables are ignored for Ollama calls.
- `keep_alive: 0` asks Ollama to unload the model after each request.
- **Your responsibility:** if you point `OLLAMA_BASE_URL` at another host, text is sent to that host. It is masked first (§3), but not otherwise protected.

## 2. Ollama

Ollama runs models locally. BlindSpot only lists installed models (`/api/tags`) and generates (`/api/generate`). It refuses models that are not installed and never pulls models itself. Model files are stored by Ollama, outside this repository.

## 3. Sensitive data masking

`PrivacyService` (`backend/app/services/privacy_service.py`) replaces matches with consistent placeholders such as `[EMAIL_1]`. The same value maps to the same placeholder within one call.

| Category | What the pattern targets |
|---|---|
| `PASSWORD` | `password`, `passwd`, `pwd`, `contraseña` followed by `:` or `=` and a value |
| `API_KEY` | `api_key`, `api-key`, `apikey`, `secret_key` followed by `:` or `=` and a value |
| `TOKEN` | `Bearer <token>` |
| `EMAIL` | Email addresses |
| `IP` | IPv4-shaped addresses |
| `CURP` | Mexican CURP identifiers |
| `RFC` | Mexican RFC tax identifiers |
| `PHONE` | 10-digit phone numbers, optional `+52` prefix, common separators |

**Where masking is applied**

| Data | Masked | When |
|---|---|---|
| Conversation text sent for extraction | ✅ | Before the prompt is built and sent to Ollama |
| Extracted titles, descriptions, evidence | ✅ | Again, before persistence (`build_graph`) |
| Client answers | ✅ | Before classification and persistence |
| Project name, industry, goal | ❌ | Stored as entered |
| Text sent to `POST /api/privacy/sanitize` | ✅ | The sanitized text is returned to the caller |

API responses include only a privacy report (counts per category), not the sanitized text, except `/api/privacy/sanitize`. On extraction errors, the backend logs only the exception type, not the content.

**Limitations of masking**

- It is regex-based and catches only the formats above. **Person names, company names, street addresses, account numbers, IBANs, free-form identifiers, non-Mexican national IDs, many international phone formats and IPv6 addresses are not masked.**
- Regexes can have false positives (for example, a 10-digit order number may be masked as a phone number).
- Masking is pseudonymization within one request, not anonymization. The surrounding context can still identify people or organizations.

## 4. Embedded graph persistence

- Each project is one **Relate** database file: `data/projects/<project-id>/graph.rl`.
- The backend persists **extracted, sanitized facts and verbatim (sanitized) evidence quotes**, plus sanitized answers. It does not persist the raw conversation (`raw_input_persisted_by_service: false`).
- Evidence quotes are, by design, exact sentences from the sanitized conversation. Treat the graph file as containing client information.
- `data/` and `*.rl` are git-ignored. The only committed store is the synthetic `examples/demo_graph.rl`.

## 5. Project-specific storage

- Every project has its own directory and database file. There is no shared database and no cross-project query path.
- Project IDs are validated as UUIDs before any path is built, which prevents path traversal through the API.
- To remove a project's data, stop the backend and delete its `data/projects/<project-id>/` directory. The API has no delete endpoint.

## 6. Frontend

- The conversation text is held in browser memory only. It is never written to `localStorage`, `sessionStorage` or cookies. Only the selected project ID is stored in `localStorage`.
- No analytics, CDN assets or external fonts. All assets are bundled locally.
- The browser talks only to the configured BlindSpot API (`VITE_API_URL`, default `http://127.0.0.1:8000`).

## 7. External API usage

| Destination | Used | Purpose |
|---|---|---|
| Ollama (`OLLAMA_BASE_URL`, default localhost) | Yes | Model listing and generation |
| Any cloud AI provider | No | — |
| Telemetry / analytics | No | — |

## 8. Threat assumptions

BlindSpot assumes:

1. **A single trusted user on a trusted machine.** The backend is started on `127.0.0.1` and is not exposed to a network.
2. **The operating system protects files at rest**, for example with full-disk encryption (BitLocker, FileVault, LUKS), because BlindSpot does not encrypt them itself.
3. **Ollama is local and trusted.**
4. **Client text may contain prompt-injection attempts.** The extraction prompt treats the text as untrusted data and asks the model not to follow instructions inside it. Model output is schema-validated, and items without verbatim evidence are dropped. This reduces the risk but cannot guarantee a model will never be manipulated.

Out of scope: multi-user deployments, network attackers, malicious local users, and compromised dependencies.

## 9. Missing production security controls

| Control | Status |
|---|---|
| Encryption at rest | **Not implemented** (`encryption_at_rest: false`) |
| Authentication | **Not implemented.** Any process that can reach the API port can use it |
| Authorization / per-user access control | **Not implemented** |
| TLS | **Not implemented.** Plain HTTP on localhost |
| Rate limiting | Not implemented |
| Audit logging | Not implemented (answers carry timestamps, but there is no access log) |
| Data retention / deletion API | Not implemented (delete the project directory manually) |
| CORS | Restricted to `http://localhost:5173` and `http://127.0.0.1:5173`. CORS is a browser control, not authentication |
| Input limits | Extraction text 10–5000 chars; answers 3–5000; project fields bounded |

## 10. Recommendations before using real client data

- Keep the backend bound to `127.0.0.1`. Do not use `--host 0.0.0.0`.
- Use full-disk encryption, and keep `data/` out of synced or shared folders.
- Review the conversation for names and other identifiers the regex patterns do not cover.
- Prefer the synthetic NovaRetail material in `examples/` for demos.
