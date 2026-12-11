
import time

from app.config import settings

from app.services.privacy_service import (
    privacy_service
)

from app.intelligence.ollama_provider import (
    ollama_provider
)

from app.schemas.extraction import (
    ExtractedContext,
    ExtractionResponse
)

from app.prompts.extraction import (
    EXTRACTION_SYSTEM_PROMPT
)


class ExtractionService:

    def validate_evidence(
        self,
        context: ExtractedContext,
        source_text: str
    ) -> ExtractedContext:

        categories = [
            "goals",
            "requirements",
            "systems",
            "constraints",
            "decisions",
            "stakeholders"
        ]

        for category in categories:

            items = getattr(context, category)

            verified_items = [
                item
                for item in items
                if item.evidence.strip()
                and item.evidence in source_text
            ]

            setattr(
                context,
                category,
                verified_items
            )

        return context

    def extract(
        self,
        project_id: str,
        text: str,
        model: str
    ) -> ExtractionResponse:

        start = time.perf_counter()

        if len(text) > settings.max_input_chars:

            raise ValueError(
                "Context exceeds the MVP input limit."
            )

        # 1. Sanitize sensitive information
        privacy_result = privacy_service.sanitize(
            text
        )

        sanitized_text = privacy_result[
            "sanitized_text"
        ]

        # 2. Prepare untrusted client context
        prompt = (
            "Extract factual information from "
            "the following client context:\n\n"
            "<client_context>\n"
            f"{sanitized_text}\n"
            "</client_context>"
        )

        # 3. Generate structured output locally
        result = ollama_provider.generate(
            model=model,
            prompt=prompt,
            system_prompt=EXTRACTION_SYSTEM_PROMPT,
            output_schema=(
                ExtractedContext.model_json_schema()
            )
        )

        # 4. Validate response structure
        context = ExtractedContext.model_validate(
            result
        )

        # 5. Validate evidence against source
        context = self.validate_evidence(
            context,
            sanitized_text
        )

        # 6. Remove sanitized text from report
        privacy_report = {
            key: value
            for key, value in privacy_result.items()
            if key != "sanitized_text"
        }

        elapsed = time.perf_counter() - start

        return ExtractionResponse(
            project_id=project_id,
            model=model,
            processing_mode="local",
            processing_time_seconds=round(
                elapsed, 2
            ),
            privacy_report=privacy_report,
            context=context
        )


extraction_service = ExtractionService()
