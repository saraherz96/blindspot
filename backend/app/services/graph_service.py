
import hashlib

from app.schemas.extraction import ExtractedContext
from app.schemas.graph import (
    GraphNode,
    GraphEdge,
    GraphResponse,
    GraphBuildResponse
)
from app.services.relate_service import relate_service
from app.services.privacy_service import privacy_service


class GraphService:

    ENTITY_TYPES = {
        "goals": ("Goal", "HAS_GOAL"),
        "requirements": ("Requirement", "HAS_REQUIREMENT"),
        "systems": ("System", "USES_SYSTEM"),
        "constraints": ("Constraint", "HAS_CONSTRAINT"),
        "decisions": ("Decision", "HAS_DECISION"),
        "stakeholders": ("Stakeholder", "HAS_STAKEHOLDER")
    }

    def generate_id(
        self,
        project_id: str,
        entity_type: str,
        value: str
    ) -> str:

        normalized = " ".join(value.lower().split())

        raw = f"{project_id}:{entity_type}:{normalized}"

        return hashlib.sha256(
            raw.encode("utf-8")
        ).hexdigest()[:32]

    def build_graph(
        self,
        project_id: str,
        context: ExtractedContext
    ) -> GraphBuildResponse:

        processed_items = 0

        for category, mapping in self.ENTITY_TYPES.items():

            node_label, relationship = mapping

            items = getattr(context, category)

            for item in items:

                # Sanitize again before persistence
                title = privacy_service.sanitize(
                    item.title
                )["sanitized_text"]

                description = privacy_service.sanitize(
                    item.description
                )["sanitized_text"]

                evidence = privacy_service.sanitize(
                    item.evidence
                )["sanitized_text"]

                if not title.strip() or not evidence.strip():
                    continue

                entity_id = self.generate_id(
                    project_id,
                    node_label,
                    title
                )

                evidence_id = self.generate_id(
                    project_id,
                    "Evidence",
                    evidence
                )

                query = f"""
                MATCH (p:Project {{id: $project_id}})

                MERGE (n:{node_label} {{id: $entity_id}})

                SET n.title = $title,
                    n.description = $description,
                    n.entity_type = $entity_type

                MERGE (p)-[:{relationship}]->(n)

                MERGE (e:Evidence {{id: $evidence_id}})

                SET e.title = $evidence,
                    e.description = $evidence,
                    e.entity_type = 'Evidence'

                MERGE (n)-[:SUPPORTED_BY]->(e)

                RETURN n.id AS id
                """

                relate_service.execute(
                    project_id,
                    query,
                    {
                        "project_id": project_id,
                        "entity_id": entity_id,
                        "title": title,
                        "description": description,
                        "entity_type": node_label,
                        "evidence_id": evidence_id,
                        "evidence": evidence
                    }
                )

                processed_items += 1

        graph = self.get_graph(project_id)

        return GraphBuildResponse(
            project_id=project_id,
            status="success",
            processed_items=processed_items,
            total_nodes=graph.total_nodes,
            total_edges=graph.total_edges
        )

    def get_graph(
        self,
        project_id: str
    ) -> GraphResponse:

        node_query = """
        MATCH (n)
        RETURN
            n.id AS id,
            n.title AS title,
            n.name AS name,
            n.entity_type AS entity_type,
            n.description AS description
        """

        edge_query = """
        MATCH (a)-[r]->(b)
        RETURN
            a.id AS source,
            b.id AS target,
            type(r) AS relationship
        """

        node_results = relate_service.execute(
            project_id,
            node_query
        )

        edge_results = relate_service.execute(
            project_id,
            edge_query
        )

        nodes = []

        for row in node_results:

            nodes.append(
                GraphNode(
                    id=row["id"],
                    label=(
                        row.get("title")
                        or row.get("name")
                        or "Unknown"
                    ),
                    type=(
                        row.get("entity_type")
                        or "Project"
                    ),
                    description=(
                        row.get("description")
                        or ""
                    )
                )
            )

        edges = []

        for row in edge_results:

            source = row["source"]
            target = row["target"]
            relationship = row["relationship"]

            edge_id = self.generate_id(
                project_id,
                "Relationship",
                f"{source}:{relationship}:{target}"
            )

            edges.append(
                GraphEdge(
                    id=edge_id,
                    source=source,
                    target=target,
                    type=relationship
                )
            )

        return GraphResponse(
            project_id=project_id,
            nodes=nodes,
            edges=edges,
            total_nodes=len(nodes),
            total_edges=len(edges)
        )


graph_service = GraphService()
