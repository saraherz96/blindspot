
from types import SimpleNamespace
import pytest
from app.knowledge.discovery_rules import DISCOVERY_RULES
from app.engines.blindspot_engine import blindspot_engine
from app.services.graph_service import graph_service

@pytest.fixture(autouse=True)
def mock_answer_overrides(monkeypatch):

    monkeypatch.setattr(
        blindspot_engine,
        "get_answer_overrides",
        lambda project_id: {}
    )


def mock_graph(monkeypatch, description):

    graph = SimpleNamespace(
        nodes=[
            SimpleNamespace(
                id="salesforce-node",
                type="System",
                label="Salesforce",
                description=description
            )
        ],
        edges=[]
    )

    monkeypatch.setattr(
        graph_service,
        "get_graph",
        lambda project_id: graph
    )

    monkeypatch.setattr(
        blindspot_engine,
        "persist",
        lambda project_id, blindspot: None
    )


def test_unique_rule_ids():

    ids = [
        rule["id"]
        for rule in DISCOVERY_RULES
    ]

    assert len(ids) == len(set(ids))


def test_valid_severity():

    for rule in DISCOVERY_RULES:
        assert rule["severity"] in [1, 2, 3]


def test_rules_have_required_fields():

    for rule in DISCOVERY_RULES:

        assert rule["id"]
        assert rule["title"]
        assert rule["question"]
        assert rule["impact"]
        assert rule["triggers"]

        assert "resolution_terms" in rule
        assert "blocker_terms" in rule


def test_missing_salesforce_api_access(monkeypatch):

    mock_graph(
        monkeypatch,
        "Salesforce integration required"
    )

    result = blindspot_engine.detect(
        "test-project"
    )

    assert result.total_blindspots == 1
    assert result.open == 1
    assert result.critical == 1

    blindspot = result.blindspots[0]

    assert blindspot.rule_id == "CRM_API_ACCESS"
    assert blindspot.status == "open"


def test_confirmed_salesforce_api_access(monkeypatch):

    mock_graph(
        monkeypatch,
        "Salesforce API access is enabled"
    )

    result = blindspot_engine.detect(
        "test-project"
    )

    assert result.total_blindspots == 1
    assert result.clarified == 1
    assert result.open == 0
    assert result.blocked == 0

    assert result.blindspots[0].status == "clarified"


def test_blocked_salesforce_api_access(monkeypatch):

    mock_graph(
        monkeypatch,
        "Salesforce API access is not available"
    )

    result = blindspot_engine.detect(
        "test-project"
    )

    assert result.total_blindspots == 1
    assert result.blocked == 1
    assert result.open == 0
    assert result.critical == 1

    assert result.blindspots[0].status == "blocked"


def test_irrelevant_context(monkeypatch):

    graph = SimpleNamespace(
        nodes=[
            SimpleNamespace(
                id="website-node",
                type="System",
                label="Static website",
                description="Company information website"
            )
        ],
        edges=[]
    )

    monkeypatch.setattr(
        graph_service,
        "get_graph",
        lambda project_id: graph
    )

    monkeypatch.setattr(
        blindspot_engine,
        "persist",
        lambda project_id, blindspot: None
    )

    result = blindspot_engine.detect(
        "test-project"
    )

    assert result.total_blindspots == 0


def test_evidence_relationship(monkeypatch):

    graph = SimpleNamespace(
        nodes=[
            SimpleNamespace(
                id="salesforce-node",
                type="System",
                label="Salesforce",
                description="CRM integration"
            ),
            SimpleNamespace(
                id="evidence-001",
                type="Evidence",
                label="Client statement",
                description="API access is not available"
            )
        ],
        edges=[
            SimpleNamespace(
                source="salesforce-node",
                target="evidence-001",
                type="SUPPORTED_BY"
            )
        ]
    )

    monkeypatch.setattr(
        graph_service,
        "get_graph",
        lambda project_id: graph
    )

    monkeypatch.setattr(
        blindspot_engine,
        "persist",
        lambda project_id, blindspot: None
    )

    result = blindspot_engine.detect(
        "test-project"
    )

    blindspot = result.blindspots[0]

    assert blindspot.status == "blocked"
    assert "evidence-001" in blindspot.evidence_ids
