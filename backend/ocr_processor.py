"""
OCR Processor for EcoMetrics AI.
Extracts raw text from uploaded images and PDFs using Tesseract.
"""

import logging
from pathlib import Path

logger = logging.getLogger(__name__)


def process_image(image_path: str) -> str:
    """Run Tesseract OCR on an image file and return extracted text."""
    try:
        import pytesseract
        from PIL import Image

        img = Image.open(image_path)
        text: str = pytesseract.image_to_string(img)
        return text.strip()
    except Exception as exc:
        logger.error("OCR image processing failed for %s: %s", image_path, exc)
        return ""


def process_pdf(pdf_path: str) -> str:
    """Convert each PDF page to an image and run Tesseract OCR on it."""
    try:
        from pdf2image import convert_from_path

        pages = convert_from_path(pdf_path, dpi=200)
        page_texts: list[str] = []
        for i, page in enumerate(pages):
            try:
                import pytesseract

                text = pytesseract.image_to_string(page)
                page_texts.append(text.strip())
            except Exception as exc:
                logger.error("OCR failed on page %d of %s: %s", i + 1, pdf_path, exc)

        return "\n\n".join(filter(None, page_texts))
    except Exception as exc:
        logger.error("PDF processing failed for %s: %s", pdf_path, exc)
        return ""


def process_file(file_path: str, file_type: str) -> str:
    """Route file to the appropriate OCR processor based on MIME type or extension."""
    suffix = Path(file_path).suffix.lower()
    is_pdf = file_type in ("application/pdf", "pdf") or suffix == ".pdf"

    if is_pdf:
        return process_pdf(file_path)

    image_mime_prefixes = ("image/",)
    image_extensions = {".jpg", ".jpeg", ".png", ".tiff", ".tif", ".bmp", ".gif", ".webp"}

    if any(file_type.startswith(p) for p in image_mime_prefixes) or suffix in image_extensions:
        return process_image(file_path)

    logger.warning("Unsupported file type '%s' for path %s", file_type, file_path)
    return ""
