
from app.knowledge.discovery_rules import DISCOVERY_RULES

from app.schemas.blindspot import (
    BlindSpot,
    BlindSpotResponse
)

from app.services.graph_service import graph_service
from app.services.relate_service import relate_service


class BlindSpotEngine:

    SEVERITY_LABELS = {
        1: "Medium",
        2: "High",
        3: "Critical"
    }

    CONTEXT_TYPES = {
        "Goal",
        "Requirement",
        "System",
        "Constraint",
        "Decision",
        "Stakeholder"
    }


    def get_answer_overrides(
        self,
        project_id: str
    ) -> dict:

        query = """
        MATCH (b:BlindSpot)
        WHERE b.answer_override = true

        RETURN
            b.id AS id,
            b.status AS status
        """

        results = relate_service.execute(
            project_id,
            query
        )

        return {
            row["id"]: row["status"]
            for row in results
        }


    def detect(self, project_id: str) -> BlindSpotResponse:

        graph = graph_service.get_graph(project_id)
        answer_overrides = self.get_answer_overrides(
           project_id
        )
        

        context_nodes = [
            node for node in graph.nodes
            if node.type in self.CONTEXT_TYPES
        ]

        evidence_nodes = {
            node.id: node
            for node in graph.nodes
            if node.type == "Evidence"
        }

        blindspots = []

        for rule in DISCOVERY_RULES:

            affected_nodes = []

            for node in context_nodes:

                node_text = (
                    f"{node.label} {node.description}"
                ).lower()

                if any(
                    trigger in node_text
                    for trigger in rule["triggers"]
                ):
                    affected_nodes.append(node.id)

            if not affected_nodes:
                continue

            affected_ids = set(affected_nodes)

            evidence_ids = {
                edge.target
                for edge in graph.edges
                if edge.source in affected_ids
                and edge.type == "SUPPORTED_BY"
                and edge.target in evidence_nodes
            }

            relevant_context = " ".join(
                f"{node.label} {node.description}"
                for node in context_nodes
                if node.id in affected_ids
            ).lower()

            relevant_evidence = " ".join(
                evidence_nodes[evidence_id].description
                for evidence_id in evidence_ids
            ).lower()

            full_context = (
                f"{relevant_context} {relevant_evidence}"
            )

            has_blocker = any(
                term in full_context
                for term in rule.get("blocker_terms", [])
            )

            has_resolution = any(
                term in full_context
                for term in rule["resolution_terms"]
            )

            if has_blocker:
                status = "blocked"

            elif has_resolution:
                status = "clarified"

            else:
                status = "open"

            blindspot_id = graph_service.generate_id(
                project_id,
                "BlindSpot",
                rule["id"]
            )
            if blindspot_id in answer_overrides:
              status = answer_overrides[blindspot_id]  

            blindspot = BlindSpot(
                id=blindspot_id,
                rule_id=rule["id"],
                title=rule["title"],
                category=rule["category"],
                severity=rule["severity"],
                severity_label=self.SEVERITY_LABELS[
                    rule["severity"]
                ],
                status=status,
                question=rule["question"],
                impact=rule["impact"],
                affected_nodes=sorted(affected_ids),
                evidence_ids=sorted(evidence_ids)
            )

            self.persist(project_id, blindspot)

            blindspots.append(blindspot)

        status_order = {
            "blocked": 0,
            "open": 1,
            "clarified": 2
        }

        blindspots.sort(
            key=lambda item: (
                status_order[item.status],
                -item.severity,
                item.title
            )
        )

        active = [
            item for item in blindspots
            if item.status != "clarified"
        ]

        return BlindSpotResponse(
            project_id=project_id,
            total_blindspots=len(blindspots),
            open=sum(
                b.status == "open"
                for b in blindspots
            ),
            clarified=sum(
                b.status == "clarified"
                for b in blindspots
            ),
            blocked=sum(
                b.status == "blocked"
                for b in blindspots
            ),
            critical=sum(
                b.severity == 3 for b in active
            ),
            high=sum(
                b.severity == 2 for b in active
            ),
            medium=sum(
                b.severity == 1 for b in active
            ),
            blindspots=blindspots
        )

    def persist(
        self,
        project_id: str,
        blindspot: BlindSpot
    ):

        question_id = graph_service.generate_id(
            project_id,
            "Question",
            blindspot.rule_id
        )

        risk_id = graph_service.generate_id(
            project_id,
            "Risk",
            blindspot.rule_id
        )

        question_status = (
            "open"
            if blindspot.status == "open"
            else "answered"
        )

        risk_status = {
            "open": "potential",
            "blocked": "active",
            "clarified": "needs_review"
        }[blindspot.status]

        query = """
        MATCH (p:Project {id: $project_id})

        MERGE (b:BlindSpot {id: $blindspot_id})

        SET b.title = $title,
            b.description = $impact,
            b.entity_type = 'BlindSpot',
            b.rule_id = $rule_id,
            b.category = $category,
            b.severity = $severity,
            b.status = $status

        MERGE (p)-[:HAS_BLINDSPOT]->(b)

        MERGE (q:Question {id: $question_id})

        SET q.title = $question,
            q.description = $question,
            q.entity_type = 'Question',
            q.status = $question_status

        MERGE (b)-[:RESOLVED_BY]->(q)

        MERGE (r:Risk {id: $risk_id})

        SET r.title = $title,
            r.description = $impact,
            r.entity_type = 'Risk',
            r.severity = $severity,
            r.status = $risk_status

        MERGE (b)-[:INTRODUCES]->(r)

        RETURN b.id AS id
        """

        relate_service.execute(
            project_id,
            query,
            {
                "project_id": project_id,
                "blindspot_id": blindspot.id,
                "rule_id": blindspot.rule_id,
                "title": blindspot.title,
                "impact": blindspot.impact,
                "category": blindspot.category,
                "severity": blindspot.severity,
                "status": blindspot.status,
                "question_id": question_id,
                "question": blindspot.question,
                "question_status": question_status,
                "risk_id": risk_id,
                "risk_status": risk_status
            }
        )

        for node_id in blindspot.affected_nodes:

            relate_service.execute(
                project_id,
                """
                MATCH (b:BlindSpot {id: $blindspot_id})
                MATCH (n {id: $node_id})

                MERGE (n)-[:DEPENDS_ON]->(b)

                RETURN n.id AS id
                """,
                {
                    "blindspot_id": blindspot.id,
                    "node_id": node_id
                }
            )

        for evidence_id in blindspot.evidence_ids:

            relate_service.execute(
                project_id,
                """
                MATCH (b:BlindSpot {id: $blindspot_id})
                MATCH (e:Evidence {id: $evidence_id})

                MERGE (b)-[:SUPPORTED_BY]->(e)

                RETURN e.id AS id
                """,
                {
                    "blindspot_id": blindspot.id,
                    "evidence_id": evidence_id
                }
            )


blindspot_engine = BlindSpotEngine()

