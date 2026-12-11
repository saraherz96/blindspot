
from app.schemas.question import (
    AffectedEntity,
    ScoreBreakdown,
    RankedQuestion,
    QuestionRankingResponse
)

from app.services.relate_service import relate_service
from app.services.graph_service import graph_service


class QuestionEngine:

    def calculate_score(
        self,
        severity: int,
        decisions: int,
        goals: int,
        requirements: int
    ) -> ScoreBreakdown:

        severity_score = 3 * severity
        decision_score = 2 * decisions
        goal_score = goals
        requirement_score = requirements

        total = (
            severity_score
            + decision_score
            + goal_score
            + requirement_score
        )

        return ScoreBreakdown(
            severity_score=severity_score,
            decision_score=decision_score,
            goal_score=goal_score,
            requirement_score=requirement_score,
            total=total
        )

    def get_priority_level(self, score: int) -> str:

        if score >= 12:
            return "Critical"

        if score >= 7:
            return "High"

        return "Medium"

    def get_persisted_questions(
        self,
        project_id: str
    ) -> list[dict]:

        query = """
        MATCH (b:BlindSpot)-[:RESOLVED_BY]->(q:Question)

        RETURN
            b.id AS blindspot_id,
            b.rule_id AS rule_id,
            b.title AS title,
            b.category AS category,
            b.severity AS severity,
            b.description AS impact,
            b.status AS blindspot_status,
            q.id AS question_id,
            q.title AS question,
            q.status AS question_status
        """

        return relate_service.execute(
            project_id,
            query
        )

    def get_affected_entities(
        self,
        graph,
        blindspot_id: str
    ) -> dict:

        nodes = {
            node.id: node
            for node in graph.nodes
        }

        affected_ids = {
            edge.source
            for edge in graph.edges
            if edge.target == blindspot_id
            and edge.type == "DEPENDS_ON"
        }

        # Traverse explicit upstream dependencies.
        # Do not traverse through the Project hub,
        # because that would inflate the impact score.

        dependency_types = {
            "DEPENDS_ON",
            "REQUIRES",
            "USES_SYSTEM"
        }

        allowed_types = {
            "Goal",
            "Requirement",
            "Decision",
            "System"
        }

        visited = set(affected_ids)
        visited.add(blindspot_id)

        frontier = set(affected_ids)

        # Bounded traversal to avoid cycles
        # and excessive graph expansion.

        for _ in range(3):

            next_frontier = set()

            for edge in graph.edges:

                if edge.type not in dependency_types:
                    continue

                if edge.target not in frontier:
                    continue

                source_node = nodes.get(edge.source)

                if source_node is None:
                    continue

                if source_node.type not in allowed_types:
                    continue

                if edge.source in visited:
                    continue

                next_frontier.add(edge.source)

            if not next_frontier:
                break

            visited.update(next_frontier)
            affected_ids.update(next_frontier)

            frontier = next_frontier

        groups = {
            "Requirement": [],
            "Decision": [],
            "Goal": [],
            "System": []
        }

        for node_id in sorted(affected_ids):

            node = nodes.get(node_id)

            if node is None:
                continue

            if node.type not in groups:
                continue

            groups[node.type].append(
                AffectedEntity(
                    id=node.id,
                    title=node.label,
                    type=node.type
                )
            )

        return groups

    def get_related_entities(
        self,
        graph,
        blindspot_id: str,
        relationship: str,
        entity_type: str
    ) -> list[AffectedEntity]:

        nodes = {
            node.id: node
            for node in graph.nodes
        }

        related_ids = {
            edge.target
            for edge in graph.edges
            if edge.source == blindspot_id
            and edge.type == relationship
        }

        result = []

        for node_id in sorted(related_ids):

            node = nodes.get(node_id)

            if node is None:
                continue

            if node.type != entity_type:
                continue

            result.append(
                AffectedEntity(
                    id=node.id,
                    title=node.label,
                    type=node.type
                )
            )

        return result

    def rank(
        self,
        project_id: str
    ) -> QuestionRankingResponse:

        graph = graph_service.get_graph(project_id)

        persisted_questions = (
            self.get_persisted_questions(project_id)
        )

        ranked_questions = []

        answered_questions = 0

        for item in persisted_questions:

            question_status = (
                item.get("question_status") or "open"
            )

            if question_status == "answered":

                answered_questions += 1

                continue

            if question_status != "open":
                continue

            blindspot_id = item["blindspot_id"]

            affected = self.get_affected_entities(
                graph,
                blindspot_id
            )

            requirements = affected["Requirement"]
            decisions = affected["Decision"]
            goals = affected["Goal"]
            systems = affected["System"]

            risks = self.get_related_entities(
                graph,
                blindspot_id,
                "INTRODUCES",
                "Risk"
            )

            evidence = self.get_related_entities(
                graph,
                blindspot_id,
                "SUPPORTED_BY",
                "Evidence"
            )

            severity = int(item["severity"])

            score = self.calculate_score(
                severity=severity,
                decisions=len(decisions),
                goals=len(goals),
                requirements=len(requirements)
            )

            explanation = (
                f"This question has severity {severity} "
                f"and is connected to "
                f"{len(requirements)} requirement(s), "
                f"{len(decisions)} decision(s), "
                f"{len(goals)} business goal(s), "
                f"and {len(systems)} system(s). "
                f"Priority score: {score.total}. "
                f"{item['impact']}"
            )

            ranked_question = RankedQuestion(
                id=item["question_id"],
                blindspot_id=blindspot_id,
                rule_id=item["rule_id"],
                title=item["title"],
                question=item["question"],
                category=item["category"],
                severity=severity,
                priority_score=score.total,
                priority_level=self.get_priority_level(
                    score.total
                ),
                status=question_status,
                impact=item["impact"],
                explanation=explanation,
                score_breakdown=score,
                affected_requirements=requirements,
                affected_decisions=decisions,
                affected_goals=goals,
                affected_systems=systems,
                related_risks=risks,
                supporting_evidence=evidence
            )

            ranked_questions.append(ranked_question)

        ranked_questions.sort(
            key=lambda item: (
                -item.priority_score,
                -item.severity,
                item.title,
                item.id
            )
        )

        total_questions = len(persisted_questions)

        completeness = (
            round(
                answered_questions
                / total_questions
                * 100,
                2
            )
            if total_questions > 0
            else 0.0
        )

        return QuestionRankingResponse(
            project_id=project_id,
            total_questions=total_questions,
            unanswered_questions=len(ranked_questions),
            answered_questions=answered_questions,
            discovery_completeness=completeness,
            next_best_question=(
                ranked_questions[0]
                if ranked_questions
                else None
            ),
            ranked_questions=ranked_questions
        )


question_engine = QuestionEngine()
