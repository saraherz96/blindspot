
from types import SimpleNamespace

from app.engines.question_engine import question_engine
from app.services.graph_service import graph_service


def test_priority_score():

    result = question_engine.calculate_score(
        severity=3,
        decisions=2,
        goals=1,
        requirements=2
    )

    assert result.severity_score == 9
    assert result.decision_score == 4
    assert result.goal_score == 1
    assert result.requirement_score == 2
    assert result.total == 16


def test_priority_levels():

    assert question_engine.get_priority_level(12) == "Critical"
    assert question_engine.get_priority_level(7) == "High"
    assert question_engine.get_priority_level(3) == "Medium"


def test_zero_dependencies():

    result = question_engine.calculate_score(
        severity=3,
        decisions=0,
        goals=0,
        requirements=0
    )

    assert result.total == 9


def test_graph_dependency_traversal():

    graph = SimpleNamespace(
        nodes=[
            SimpleNamespace(
                id="requirement-1",
                type="Requirement",
                label="Integrate Salesforce"
            ),
            SimpleNamespace(
                id="goal-1",
                type="Goal",
                label="Automate customer service"
            ),
            SimpleNamespace(
                id="decision-1",
                type="Decision",
                label="Use Salesforce"
            )
        ],
        edges=[
            SimpleNamespace(
                source="requirement-1",
                target="blindspot-1",
                type="DEPENDS_ON"
            ),
            SimpleNamespace(
                source="goal-1",
                target="requirement-1",
                type="REQUIRES"
            ),
            SimpleNamespace(
                source="decision-1",
                target="blindspot-1",
                type="DEPENDS_ON"
            )
        ]
    )

    result = question_engine.get_affected_entities(
        graph,
        "blindspot-1"
    )

    assert len(result["Requirement"]) == 1
    assert len(result["Goal"]) == 1
    assert len(result["Decision"]) == 1


def test_duplicate_dependencies():

    graph = SimpleNamespace(
        nodes=[
            SimpleNamespace(
                id="requirement-1",
                type="Requirement",
                label="Integrate Salesforce"
            )
        ],
        edges=[
            SimpleNamespace(
                source="requirement-1",
                target="blindspot-1",
                type="DEPENDS_ON"
            ),
            SimpleNamespace(
                source="requirement-1",
                target="blindspot-1",
                type="DEPENDS_ON"
            )
        ]
    )

    result = question_engine.get_affected_entities(
        graph,
        "blindspot-1"
    )

    assert len(result["Requirement"]) == 1


def test_empty_question_ranking(monkeypatch):

    graph = SimpleNamespace(
        nodes=[],
        edges=[]
    )

    monkeypatch.setattr(
        graph_service,
        "get_graph",
        lambda project_id: graph
    )

    monkeypatch.setattr(
        question_engine,
        "get_persisted_questions",
        lambda project_id: []
    )

    result = question_engine.rank("test-project")

    assert result.total_questions == 0
    assert result.next_best_question is None
    assert result.discovery_completeness == 0.0


def test_answered_questions_excluded(monkeypatch):

    graph = SimpleNamespace(
        nodes=[],
        edges=[]
    )

    monkeypatch.setattr(
        graph_service,
        "get_graph",
        lambda project_id: graph
    )

    monkeypatch.setattr(
        question_engine,
        "get_persisted_questions",
        lambda project_id: [
            {
                "question_id": "question-1",
                "question_status": "answered"
            }
        ]
    )

    result = question_engine.rank("test-project")

    assert result.total_questions == 1
    assert result.answered_questions == 1
    assert result.unanswered_questions == 0
    assert result.next_best_question is None
    assert result.discovery_completeness == 100.0


def test_question_ranking(monkeypatch):

    graph = SimpleNamespace(
        nodes=[],
        edges=[]
    )

    questions = [
        {
            "question_id": "q1",
            "blindspot_id": "b1",
            "rule_id": "RULE_1",
            "title": "Medium severity question",
            "category": "Architecture",
            "severity": 1,
            "impact": "Architecture uncertainty",
            "question": "What is the expected traffic?",
            "question_status": "open"
        },
        {
            "question_id": "q2",
            "blindspot_id": "b2",
            "rule_id": "RULE_2",
            "title": "Critical severity question",
            "category": "Integration",
            "severity": 3,
            "impact": "Integration may fail",
            "question": "Is API access available?",
            "question_status": "open"
        }
    ]

    monkeypatch.setattr(
        graph_service,
        "get_graph",
        lambda project_id: graph
    )

    monkeypatch.setattr(
        question_engine,
        "get_persisted_questions",
        lambda project_id: questions
    )

    result = question_engine.rank("test-project")

    assert result.total_questions == 2
    assert result.next_best_question.id == "q2"
    assert result.ranked_questions[0].priority_score == 9
    assert result.ranked_questions[1].priority_score == 3
