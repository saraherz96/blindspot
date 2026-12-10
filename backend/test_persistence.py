
from pathlib import Path
import relate

ROOT_DIR = Path(__file__).resolve().parent.parent

DB_PATH = (
    ROOT_DIR
    / "data"
    / "projects"
    / "test_graph.rl"
)

with relate.connect(
    str(DB_PATH),
    read_only=True
) as conn:

    nodes = conn.execute(
        "MATCH (n) RETURN count(n) AS total"
    ).single()

    relationships = conn.execute(
        "MATCH ()-[r]->() RETURN count(r) AS total"
    ).single()

    print("=== PERSISTENCE TEST ===")
    print("Total nodes:", nodes["total"])
    print("Total relationships:", relationships["total"])

    assert nodes["total"] == 4
    assert relationships["total"] == 3

    print("Persistence test passed.")
