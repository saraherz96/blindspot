
import json

import httpx

from app.config import settings


class OllamaProvider:

    def list_models(self) -> list[dict]:

        response = httpx.get(
            f"{settings.ollama_base_url}/api/tags",
            timeout=10,
            trust_env=False
        )

        response.raise_for_status()

        return response.json().get("models", [])

    def is_available(self) -> bool:

        try:
            self.list_models()
            return True

        except httpx.HTTPError:
            return False

    def generate(
        self,
        model: str,
        prompt: str,
        system_prompt: str,
        output_schema: dict
    ) -> dict:

        installed_models = {
            item["name"]
            for item in self.list_models()
        }

        if model not in installed_models:

            raise ValueError(
                f"Model not installed: {model}"
            )

        response = httpx.post(
            f"{settings.ollama_base_url}/api/generate",
            json={
                "model": model,
                "prompt": prompt,
                "system": system_prompt,
                "format": output_schema,
                "stream": False,
                "keep_alive": settings.ollama_keep_alive,
                "options": {
                    "temperature": settings.ollama_temperature,
                    "num_ctx": settings.ollama_context_window,
                    "num_predict": settings.ollama_max_tokens
                }
            },
            timeout=settings.ollama_timeout,
            trust_env=False
        )

        response.raise_for_status()

        payload = response.json()

        if payload.get("done_reason") == "length":
            raise ValueError(
                "Model output was truncated."
            )

        return json.loads(payload["response"])


ollama_provider = OllamaProvider()
