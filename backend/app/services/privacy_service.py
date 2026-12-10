
import re
from collections import defaultdict


class PrivacyService:

    PATTERNS = {
        "PASSWORD": (
            r'(?i)\b(?:password|passwd|pwd|contraseña)'
            r'\s*[:=]\s*(?:"[^"]+"|\'[^\']+\'|[^\s,;]+)'
        ),

        "API_KEY": (
            r'(?i)\b(?:api[_-]?key|secret[_-]?key)'
            r'\s*[:=]\s*(?:"[^"]+"|\'[^\']+\'|[^\s,;]+)'
        ),

        "TOKEN": (
            r'(?i)\bBearer\s+[A-Za-z0-9._~+/\-=]+'
        ),

        "EMAIL": (
            r'\b[A-Za-z0-9._%+-]+'
            r'@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b'
        ),

        "IP": (
            r'\b(?:\d{1,3}\.){3}\d{1,3}\b'
        ),

        "CURP": (
            r'\b[A-Z]{4}\d{6}[HM][A-Z]{5}'
            r'[A-Z0-9]\d\b'
        ),

        "RFC": (
            r'\b[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}\b'
        ),

        "PHONE": (
            r'(?<![\w\d])(?:\+52[\s-]?)?'
            r'(?:\(?\d{2}\)?[\s-]?\d{4}'
            r'[\s-]?\d{4}|\d{3}[\s-]?'
            r'\d{3}[\s-]?\d{4})(?![\w\d])'
        )
    }

    def sanitize(self, text: str) -> dict:

        sanitized_text = text
        counters = defaultdict(int)
        unique_counters = defaultdict(int)
        replacements = {}

        for category, pattern in self.PATTERNS.items():

            def replace(match):

                value = match.group(0)
                key = (category, value)

                counters[category] += 1

                if key not in replacements:

                    unique_counters[category] += 1

                    replacements[key] = (
                        f"[{category}_"
                        f"{unique_counters[category]}]"
                    )

                return replacements[key]

            sanitized_text = re.sub(
                pattern,
                replace,
                sanitized_text
            )

        return {
            "sanitized_text": sanitized_text,
            "sensitive_items_detected": sum(
                counters.values()
            ),
            "unique_sensitive_items": len(replacements),
            "categories": dict(counters),
            "processing_mode": "local",
            "external_api_used": False
        }


privacy_service = PrivacyService()
