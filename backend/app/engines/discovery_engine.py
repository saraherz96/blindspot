
from datetime import datetime, timezone
from uuid import uuid4

from app.knowledge.discovery_rules import DISCOVERY_RULES

from app.schemas.discovery import (
    AnswerRequest,
    AnswerResponse,
    AnswerRecord,
    DiscoveryHistoryResponse
)

from app.services.relate_service import relate_service
from app.services.graph_service import graph_service
from app.services.privacy_service import privacy_service

from app.engines.question_engine import question_engine


class DiscoveryEngine:

    def get_question(
        self,
        project_id: str,
        question_id: str
    ) -> dict | None:

        query = """
        MATCH (b:BlindSpot)-[:RESOLVED_BY]->(q:Question {
            id: $question_id
        })

        RETURN
            b.id AS blindspot_id,
            b.rule_id AS rule_id,
            b.status AS blindspot_status,
            q.id AS question_id,
            q.title AS question,
            q.status AS question_status
        """

        results = relate_service.execute(
            project_id,
            query,
            {"question_id": question_id}
        )

        return results[0] if results else None

    def classify_answer(
        self,
        rule_id: str,
        answer: str
    ) -> str:

        rule = next(
            (
                item for item in DISCOVERY_RULES
                if item["id"] == rule_id
            ),
            None
        )

        if rule is None:
            return "open"

        normalized = " ".join(
            answer.lower().split()
        )

        normalized = normalized.replace(
            "the api access", "api access"
        )

        uncertainty_terms = [
            "not sure",
            "i don't know",
            "need to check",
            "to be confirmed",
            "not confirmed",
            "no estoy seguro",
            "no sé",
            "por confirmar"
        ]

        if any(
            term in normalized
            for term in uncertainty_terms
        ):
            return "open"

        has_blocker = any(
            term in normalized
            for term in rule.get("blocker_terms", [])
        )

        has_resolution = any(
            term in normalized
            for term in rule.get("resolution_terms", [])
        )

        if has_blocker:
            return "blocked"

        if has_resolution:
            return "clarified"

        return "open"

    def submit_answer(
        self,
        project_id: str,
        question_id: str,
        data: AnswerRequest
    ) -> AnswerResponse:

        question = self.get_question(
            project_id,
            question_id
        )

        if question is None:
            raise LookupError("Question not found")

        privacy_result = privacy_service.sanitize(
            data.answer
        )

        sanitized_answer = privacy_result[
            "sanitized_text"
        ]

        if data.outcome is not None:
            new_status = data.outcome
            classification_mode = "manual"

        else:
            new_status = self.classify_answer(
                question["rule_id"],
                sanitized_answer
            )
            classification_mode = "rule_based"

        previous_status = (
            question["blindspot_status"] or "open"
        )

        question_status = (
            "open"
            if new_status == "open"
            else "answered"
        )

        risk_status = {
            "open": "potential",
            "clarified": "needs_review",
            "blocked": "active"
        }[new_status]

        answer_id = str(uuid4())

        evidence_id = graph_service.generate_id(
            project_id,
            "Evidence",
            sanitized_answer
        )

        created_at = datetime.now(
            timezone.utc
        ).isoformat()

        query = """
        MATCH (b:BlindSpot {id: $blindspot_id})
              -[:RESOLVED_BY]->
              (q:Question {id: $question_id})

        MATCH (b)-[:INTRODUCES]->(r:Risk)

        MERGE (a:Answer {id: $answer_id})

        SET a.title = $answer,
            a.description = $answer,
            a.entity_type = 'Answer',
            a.question_id = $question_id,
            a.status = $new_status,
            a.created_at = $created_at,
            a.classification_mode = $classification_mode

        MERGE (q)-[:HAS_ANSWER]->(a)

        MERGE (e:Evidence {id: $evidence_id})

        SET e.title = $answer,
            e.description = $answer,
            e.entity_type = 'Evidence'

        MERGE (a)-[:SUPPORTED_BY]->(e)
        MERGE (b)-[:SUPPORTED_BY]->(e)

        SET b.status = $new_status,
            b.updated_at = $created_at,
            b.answer_override = true,
            b.latest_answer_id = $answer_id,
            q.status = $question_status,
            q.updated_at = $created_at,
            r.status = $risk_status

        RETURN a.id AS answer_id
        """

        results = relate_service.execute(
            project_id,
            query,
            {
                "blindspot_id": question["blindspot_id"],
                "question_id": question_id,
                "answer_id": answer_id,
                "evidence_id": evidence_id,
                "answer": sanitized_answer,
                "new_status": new_status,
                "question_status": question_status,
                "risk_status": risk_status,
                "created_at": created_at,
                "classification_mode": classification_mode
            }
        )

        if not results:
            raise RuntimeError(
                "Question graph is incomplete"
            )

        ranking = question_engine.rank(project_id)

        privacy_report = {
            key: value
            for key, value in privacy_result.items()
            if key != "sanitized_text"
        }

        messages = {
            "open": (
                "Answer saved. More information is required."
            ),
            "clarified": (
                "Question clarified. Project priorities updated."
            ),
            "blocked": (
                "Technical blocker identified. Risk marked as active."
            )
        }

        return AnswerResponse(
            project_id=project_id,
            question_id=question_id,
            blindspot_id=question["blindspot_id"],
            answer_id=answer_id,
            previous_status=previous_status,
            new_status=new_status,
            question_status=question_status,
            risk_status=risk_status,
            classification_mode=classification_mode,
            privacy_report=privacy_report,
            discovery_completeness=ranking.discovery_completeness,
            total_questions=ranking.total_questions,
            answered_questions=ranking.answered_questions,
            unanswered_questions=ranking.unanswered_questions,
            next_best_question=ranking.next_best_question,
            message=messages[new_status]
        )

    def get_history(
        self,
        project_id: str
    ) -> DiscoveryHistoryResponse:

        query = """
        MATCH (q:Question)-[:HAS_ANSWER]->(a:Answer)

        RETURN
            a.id AS id,
            q.id AS question_id,
            a.description AS answer,
            a.status AS status,
            a.created_at AS created_at
        """

        results = relate_service.execute(
            project_id,
            query
        )

        answers = [
            AnswerRecord(**item)
            for item in results
        ]

        answers.sort(
            key=lambda item: item.created_at,
            reverse=True
        )

        return DiscoveryHistoryResponse(
            project_id=project_id,
            total_answers=len(answers),
            answers=answers
        )


discovery_engine = DiscoveryEngine()
