
from types import SimpleNamespace

from app.engines.discovery_engine import discovery_engine
from app.engines.blindspot_engine import blindspot_engine
from app.engines.question_engine import question_engine

from app.schemas.discovery import AnswerRequest

from app.services.relate_service import relate_service
from app.services.graph_service import graph_service


def test_blocked_answer():

    result = discovery_engine.classify_answer(
        "CRM_API_ACCESS",
        "Our Salesforce plan does not include API access."
    )

    assert result == "blocked"


def test_clarified_answer():

    result = discovery_engine.classify_answer(
        "CRM_API_ACCESS",
        "Salesforce API access is enabled."
    )

    assert result == "clarified"


def test_uncertain_answer():

    result = discovery_engine.classify_answer(
        "CRM_API_ACCESS",
        "I'm not sure. I need to check."
    )

    assert result == "open"


def test_unknown_rule():

    result = discovery_engine.classify_answer(
        "UNKNOWN_RULE",
        "Some answer"
    )

    assert result == "open"


def test_blocker_precedence():

    result = discovery_engine.classify_answer(
        "CRM_API_ACCESS",
        "API access is enabled in sandbox, "
        "but production API access is disabled."
    )

    assert result == "blocked"


def test_submit_answer(monkeypatch):

    monkeypatch.setattr(
        discovery_engine,
        "get_question",
        lambda project_id, question_id: {
            "blindspot_id": "blindspot-1",
            "rule_id": "CRM_API_ACCESS",
            "blindspot_status": "open",
            "question_status": "open"
        }
    )

    captured = {}

    def mock_execute(
        project_id,
        query,
        parameters=None
    ):
        captured.update(parameters or {})

        return [
            {"answer_id": "answer-1"}
        ]

    monkeypatch.setattr(
        relate_service,
        "execute",
        mock_execute
    )

    monkeypatch.setattr(
        question_engine,
        "rank",
        lambda project_id: SimpleNamespace(
            discovery_completeness=12.5,
            total_questions=8,
            answered_questions=1,
            unanswered_questions=7,
            next_best_question=None
        )
    )

    result = discovery_engine.submit_answer(
        project_id="test-project",
        question_id="question-1",
        data=AnswerRequest(
            answer=(
                "API access is not available. "
                "Contact admin@example.com"
            )
        )
    )

    assert result.new_status == "blocked"
    assert result.question_status == "answered"
    assert result.risk_status == "active"
    assert result.discovery_completeness == 12.5

    assert "admin@example.com" not in captured["answer"]
    assert "[EMAIL_1]" in captured["answer"]

    assert result.privacy_report[
        "sensitive_items_detected"
    ] == 1


def test_manual_classification(monkeypatch):

    monkeypatch.setattr(
        discovery_engine,
        "get_question",
        lambda project_id, question_id: {
            "blindspot_id": "blindspot-1",
            "rule_id": "CRM_API_ACCESS",
            "blindspot_status": "open"
        }
    )

    monkeypatch.setattr(
        relate_service,
        "execute",
        lambda *args, **kwargs: [
            {"answer_id": "answer-1"}
        ]
    )

    monkeypatch.setattr(
        question_engine,
        "rank",
        lambda project_id: SimpleNamespace(
            discovery_completeness=12.5,
            total_questions=8,
            answered_questions=1,
            unanswered_questions=7,
            next_best_question=None
        )
    )

    result = discovery_engine.submit_answer(
        project_id="test-project",
        question_id="question-1",
        data=AnswerRequest(
            answer="No tenemos acceso a la API.",
            outcome="blocked"
        )
    )

    assert result.new_status == "blocked"
    assert result.classification_mode == "manual"


def test_answer_override_preserved(monkeypatch):

    graph = SimpleNamespace(
        nodes=[
            SimpleNamespace(
                id="salesforce-node",
                type="System",
                label="Salesforce",
                description="CRM integration required"
            )
        ],
        edges=[]
    )

    blindspot_id = graph_service.generate_id(
        "test-project",
        "BlindSpot",
        "CRM_API_ACCESS"
    )

    monkeypatch.setattr(
        graph_service,
        "get_graph",
        lambda project_id: graph
    )

    monkeypatch.setattr(
        blindspot_engine,
        "get_answer_overrides",
        lambda project_id: {
            blindspot_id: "blocked"
        }
    )

    monkeypatch.setattr(
        blindspot_engine,
        "persist",
        lambda *args, **kwargs: None
    )

    result = blindspot_engine.detect(
        "test-project"
    )

    assert result.blocked == 1
    assert result.open == 0
    assert result.blindspots[0].status == "blocked"
