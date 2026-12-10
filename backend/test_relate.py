
from pathlib import Path
import relate

# Persistent local storage
ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT_DIR / "data" / "projects"

DATA_DIR.mkdir(parents=True, exist_ok=True)

DB_PATH = DATA_DIR / "test_graph.rl"

print("Relate version:", relate.__version__)
print("Database path:", DB_PATH)

with relate.connect(str(DB_PATH)) as conn:

    # Create business goal
    conn.execute(
        """
        MERGE (g:Goal {id: $id})
        SET g.title = $title
        """,
        {
            "id": "goal-001",
            "title": "Automate customer service"
        }
    )

    # Create requirement
    conn.execute(
        """
        MERGE (r:Requirement {id: $id})
        SET r.title = $title
        """,
        {
            "id": "req-001",
            "title": "Salesforce integration"
        }
    )

    # Create blind spot
    conn.execute(
        """
        MERGE (b:BlindSpot {id: $id})
        SET b.title = $title,
            b.status = $status,
            b.severity = $severity
        """,
        {
            "id": "gap-001",
            "title": "Salesforce API access",
            "status": "open",
            "severity": "critical"
        }
    )

    # Create discovery question
    conn.execute(
        """
        MERGE (q:Question {id: $id})
        SET q.text = $text
        """,
        {
            "id": "question-001",
            "text": "Does your Salesforce plan allow API access?"
        }
    )

    # Create graph relationships
    conn.execute("""
        MATCH (g:Goal {id: 'goal-001'})
        MATCH (r:Requirement {id: 'req-001'})
        MERGE (g)-[:REQUIRES]->(r)
    """)

    conn.execute("""
        MATCH (r:Requirement {id: 'req-001'})
        MATCH (b:BlindSpot {id: 'gap-001'})
        MERGE (r)-[:DEPENDS_ON]->(b)
    """)

    conn.execute("""
        MATCH (b:BlindSpot {id: 'gap-001'})
        MATCH (q:Question {id: 'question-001'})
        MERGE (b)-[:RESOLVED_BY]->(q)
    """)

    print("\nGraph created successfully.")

    # Query connected context
    results = conn.execute("""
        MATCH (g:Goal)-[:REQUIRES]->(r:Requirement)
        MATCH (r)-[:DEPENDS_ON]->(b:BlindSpot)
        MATCH (b)-[:RESOLVED_BY]->(q:Question)
        RETURN g.title AS goal,
               r.title AS requirement,
               b.title AS blindspot,
               b.severity AS severity,
               q.text AS question
    """)

    for row in results:
        print("\n=== DISCOVERY INTELLIGENCE ===")

        for key, value in row.items():
            print(f"{key}: {value}")

print("\nDatabase saved:", DB_PATH.exists())
