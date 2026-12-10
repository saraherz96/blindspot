
from app.services.privacy_service import privacy_service


def test_email_masking():

    result = privacy_service.sanitize(
        "Contact admin@example.com"
    )

    assert "admin@example.com" not in result["sanitized_text"]
    assert "[EMAIL_1]" in result["sanitized_text"]
    assert result["sensitive_items_detected"] == 1


def test_phone_masking():

    result = privacy_service.sanitize(
        "Call +52 55 1234 5678"
    )

    assert "[PHONE_1]" in result["sanitized_text"]
    assert "1234 5678" not in result["sanitized_text"]


def test_api_key_masking():

    result = privacy_service.sanitize(
        "api_key=demo12345678"
    )

    assert "demo12345678" not in result["sanitized_text"]
    assert "[API_KEY_1]" in result["sanitized_text"]


def test_ip_masking():

    result = privacy_service.sanitize(
        "Server IP: 192.168.1.100"
    )

    assert "[IP_1]" in result["sanitized_text"]


def test_business_context_preserved():

    text = (
        "Integrate Salesforce. "
        "Budget 15000 USD. "
        "Deadline two months."
    )

    result = privacy_service.sanitize(text)

    assert result["sanitized_text"] == text


def test_consistent_masking():

    result = privacy_service.sanitize(
        "admin@example.com and admin@example.com"
    )

    assert result["sanitized_text"].count("[EMAIL_1]") == 2
    assert result["sensitive_items_detected"] == 2
    assert result["unique_sensitive_items"] == 1


def test_local_processing():

    result = privacy_service.sanitize(
        "Automate customer service"
    )

    assert result["external_api_used"] is False
    assert result["processing_mode"] == "local"
