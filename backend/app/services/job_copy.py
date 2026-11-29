"""Draft a job posting from the facts a recruiter already entered.

Uses Gemini when GEMINI_API_KEY is set. Otherwise writes the posting from
those facts and says so, instead of pretending a model ran.
"""

import json
import logging
import urllib.error
import urllib.request

from fastapi import HTTPException, status

from app.core.config import settings

logger = logging.getLogger(__name__)

EDUCATION_LABELS = {
    "class_10": "Class 10",
    "class_12": "Class 12",
    "diploma": "a diploma",
    "ug": "an undergraduate degree",
    "pg": "a postgraduate degree",
    "doctorate": "a doctorate",
}

DOCUMENT_LABELS = {
    "id_proof": "identity proof",
    "aadhaar": "Aadhaar",
    "pan": "PAN",
    "marksheet_10": "Class 10 marksheet",
    "marksheet_12": "Class 12 marksheet",
    "degree_certificate": "degree certificate",
    "experience_letter": "experience letter",
}


def generate_job_copy(
    *,
    title: str,
    organization: str | None,
    min_education_level: str | None,
    min_experience_years: float | None,
    required_documents: list[str],
) -> dict:
    """Return description, responsibilities, qualifications, and instructions."""
    title = title.strip()
    if not title:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Enter a job title before generating the posting.")
    facts = {
        "title": title,
        "organization": (organization or "").strip() or "the hiring organization",
        "education": EDUCATION_LABELS.get(min_education_level or "", "the education listed on the posting"),
        "experience": min_experience_years,
        "documents": [DOCUMENT_LABELS.get(item, item.replace("_", " ")) for item in required_documents],
    }
    if settings.gemini_api_key:
        generated = _from_model(facts)
        generated["source"] = "model"
        return generated
    draft = _from_facts(facts)
    draft["source"] = "draft"
    return draft


def _from_facts(facts: dict) -> dict:
    org = facts["organization"]
    title = facts["title"]
    education = facts["education"]
    years = facts["experience"]
    experience = f"at least {years:g} years of relevant experience" if years else "the experience stated on the posting"
    documents = facts["documents"] or ["the documents listed on the posting"]
    document_line = ", ".join(documents)
    return {
        "description": (
            f"{org} is hiring a {title}. The person in this role will do the work described in the responsibilities, "
            f"meet {education} as the minimum education, and bring {experience}. "
            f"Applications are checked against the uploaded documents. A match between the form and a file shows that they agree. "
            f"It is not a decision that a certificate is genuine."
        ),
        "responsibilities": "\n".join([
            f"Carry out the day-to-day work of a {title} at {org}.",
            "Complete the tasks assigned for the recruitment round you are in.",
            "Give accurate information on the application and upload the documents the posting asks for.",
            "Respond when the hiring team asks for a correction or another file.",
        ]),
        "required_qualifications": "\n".join([
            f"Minimum education: {education}.",
            f"Experience: {experience}.",
            f"Documents to upload: {document_line}.",
            "Name, PAN, and Aadhaar on the form must match the identity files you upload.",
        ]),
        "application_instructions": (
            f"Apply on VeriHire with the same name that appears on your documents. Upload {document_line}. "
            "Submit only after every required file is attached. You can withdraw the application until a final decision is recorded."
        ),
    }


def _from_model(facts: dict) -> dict:
    prompt = (
        "Write a hiring post as JSON with keys description, responsibilities, "
        "required_qualifications, and application_instructions. Use plain sentences. "
        "Responsibilities and qualifications must be newline-separated lines with no bullet characters. "
        "Do not invent a salary, location, or company fact that is not in the input. "
        f"Input: {json.dumps(facts)}"
    )
    url = (
        "https://generativelanguage.googleapis.com/v1beta/models/"
        f"{settings.gemini_model}:generateContent"
    )
    body = json.dumps({
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.4,
            "responseMimeType": "application/json",
        },
    }).encode()
    request = urllib.request.Request(
        url,
        data=body,
        headers={
            "Content-Type": "application/json",
            "x-goog-api-key": settings.gemini_api_key or "",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=40) as response:
            payload = json.loads(response.read().decode())
        content = payload["candidates"][0]["content"]["parts"][0]["text"]
        parsed = json.loads(_json_object(content))
    except (urllib.error.URLError, TimeoutError, KeyError, json.JSONDecodeError, IndexError) as exc:
        logger.error("Job copy generation failed: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="The description could not be generated. Check the model key and try again.",
        ) from exc
    required = ("description", "responsibilities", "required_qualifications", "application_instructions")
    if any(not str(parsed.get(key) or "").strip() for key in required):
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="The model returned an incomplete posting. Try again.",
        )
    return {key: str(parsed[key]).strip() for key in required}


def _json_object(content: str) -> str:
    text = content.strip()
    if text.startswith("```"):
        text = text.split("\n", 1)[-1]
        if text.endswith("```"):
            text = text[: text.rfind("```")]
    start = text.find("{")
    end = text.rfind("}")
    if start >= 0 and end > start:
        return text[start : end + 1]
    return text
