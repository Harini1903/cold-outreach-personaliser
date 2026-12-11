
from unittest.mock import patch, MagicMock
from types import SimpleNamespace

from app.services import gemini_service


class TemporaryAPIError(Exception):
    status_code = 503


def test_gemini_retry():

    mock_client = MagicMock()

    # Simulate two temporary failures, followed by success
    mock_client.models.generate_content.side_effect = [
        TemporaryAPIError("Server unavailable"),
        TemporaryAPIError("Server unavailable"),
        SimpleNamespace(
            text="SUBJECT:\nTest email\n\nEMAIL_BODY:\nHello!\n\nFOLLOW_UP:\nChecking in!"
        )
    ]

    with patch.object(
        gemini_service,
        "GEMINI_API_KEY",
        "test-api-key"
    ), patch.object(
        gemini_service.genai,
        "Client",
        return_value=mock_client
    ), patch.object(
        gemini_service.time,
        "sleep"
    ) as mock_sleep:

        result = gemini_service.generate_with_gemini(
            "Test outreach prompt"
        )

        assert "SUBJECT:" in result

        assert (
            mock_client.models.generate_content.call_count == 3
        )

        assert [
            call.args[0] for call in mock_sleep.call_args_list
        ] == [1, 4]

        print("PASS: Gemini retry test successful!")
        print("Gemini attempts:", mock_client.models.generate_content.call_count)
        print("Retry delays:", [1, 4])
        print("Generated response:", result)


if __name__ == "__main__":
    test_gemini_retry()
