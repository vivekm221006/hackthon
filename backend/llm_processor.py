"""
LLM Processor for EcoMetrics AI.
Uses Google Gemini 1.5 Flash to extract structured emission data from raw OCR text.
Falls back to realistic mock data when no API key is configured.
"""

import json
import logging
import os

from dotenv import load_dotenv

from models import OCRResult

load_dotenv()
logger = logging.getLogger(__name__)

_SYSTEM_PROMPT = (
    "You are an expert carbon accountant. "
    "Extract all emission-related data from this document text. "
    "Return a JSON array where each item has: "
    "source_type (one of: electricity, natural_gas, diesel, gasoline, propane, "
    "air_travel, hotel_stay, waste, water, freight_road, freight_air, paper), "
    "amount (numeric value), unit (the unit of measurement), "
    "confidence (0.0-1.0). "
    "Only return valid JSON array, nothing else."
)

_MOCK_RESULTS: list[dict] = [
    {"source_type": "electricity", "amount": 12000, "unit": "kWh", "confidence": 0.95},
    {"source_type": "natural_gas", "amount": 500, "unit": "m3", "confidence": 0.88},
    {"source_type": "diesel", "amount": 300, "unit": "liters", "confidence": 0.82},
    {"source_type": "air_travel", "amount": 8500, "unit": "km", "confidence": 0.79},
    {"source_type": "waste", "amount": 2.5, "unit": "tonnes", "confidence": 0.75},
]


def _parse_ocr_results(raw: str) -> list[OCRResult]:
    """Parse a JSON string returned by the LLM into a list of OCRResult objects."""
    # Strip markdown code fences if present
    cleaned = raw.strip()
    if cleaned.startswith("```"):
        lines = cleaned.splitlines()
        cleaned = "\n".join(lines[1:-1] if lines[-1].strip() == "```" else lines[1:])

    data = json.loads(cleaned)
    if not isinstance(data, list):
        raise ValueError("Expected a JSON array from LLM")

    results: list[OCRResult] = []
    for item in data:
        try:
            results.append(
                OCRResult(
                    source_type=str(item["source_type"]),
                    amount=float(item["amount"]),
                    unit=str(item["unit"]),
                    confidence=float(item.get("confidence", 0.5)),
                )
            )
        except (KeyError, TypeError, ValueError) as exc:
            logger.warning("Skipping malformed LLM item %s: %s", item, exc)

    return results


def extract_emissions_from_text(text: str) -> list[OCRResult]:
    """
    Send *text* to Gemini and return extracted OCRResult objects.
    If GEMINI_API_KEY is absent or the call fails, return mock data.
    """
    api_key = os.getenv("GEMINI_API_KEY", "").strip()

    if not api_key:
        logger.info("GEMINI_API_KEY not set – returning mock emission data")
        return [OCRResult(**item) for item in _MOCK_RESULTS]

    try:
        import google.generativeai as genai

        genai.configure(api_key=api_key)
        model = genai.GenerativeModel("gemini-1.5-flash")

        prompt = f"{_SYSTEM_PROMPT}\n\nDocument text:\n{text}"
        response = model.generate_content(prompt)
        raw_text: str = response.text

        return _parse_ocr_results(raw_text)

    except json.JSONDecodeError as exc:
        logger.error("Failed to parse Gemini JSON response: %s", exc)
        return []
    except Exception as exc:
        logger.error("Gemini API call failed: %s", exc)
        return []
