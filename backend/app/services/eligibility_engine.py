"""Eligibility evaluation engine.

Deterministic, configurable, versioned, and explainable. Evaluates an
application against a job's published requirements (built-in fields plus
custom JobEligibilityRule rows) and stores per-rule outcomes so the decision
is auditable and never silently rewritten.
"""

from datetime import datetime, timezone
from typing import Any, Optional

from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.models.application import Application
from app.models.eligibility import EligibilityEvaluation, EligibilityRuleResult
from app.models.job import Job, JobEligibilityRule
from app.repositories.job import JobRepository


# Ordered education levels for deterministic comparison.
LEVEL_ORDER = {
    "class_10": 1,
    "class_12": 2,
    "diploma": 3,
    "ug": 4,
    "pg": 5,
    "doctorate": 6,
}

LEVEL_LABELS = {
    "class_10": "Class 10",
    "class_12": "Class 12",
    "diploma": "Diploma",
    "ug": "Undergraduate",
    "pg": "Postgraduate",
    "doctorate": "Doctorate",
}


class EligibilityEngineService:
    """Service responsible for deterministic eligibility evaluation."""

    def __init__(self, db: Session | None = None) -> None:
        self._owns_session = db is None
        self.db = db if db is not None else SessionLocal()

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        if self._owns_session:
            self.db.close()

    # ------------------------------------------------------------------
    # Entry point
    # ------------------------------------------------------------------
    def evaluate_application(self, application: Application) -> EligibilityEvaluation:
        """Evaluate an application against its job's eligibility rules.

        Returns the persisted EligibilityEvaluation with per-rule results.
        """
        job_repo = JobRepository(self.db)
        job = job_repo.get(application.job_id)
        if not job:
            raise ValueError(f"Job {application.job_id} not found")

        education_records = application.education_records or []
        experience_records = application.experience_records or []
        documents = application.documents or []
        form_data = self._parse_form_data(application.application_data)

        rules_version = f"job:{job.id}"

        evaluation = EligibilityEvaluation(
            application_id=application.id,
            job_id=job.id,
            rules_version=rules_version,
            overall_result="needs_review",
        )
        self.db.add(evaluation)
        self.db.commit()
        self.db.refresh(evaluation)

        rule_results: list[EligibilityRuleResult] = []

        # --- Built-in job rules ---
        rule_results.extend(
            self._evaluate_education_level(job, education_records)
        )
        rule_results.extend(
            self._evaluate_marks(job, education_records)
        )
        rule_results.extend(
            self._evaluate_graduation_year(job, education_records)
        )
        rule_results.extend(
            self._evaluate_backlog(job, education_records)
        )
        rule_results.extend(
            self._evaluate_experience(job, experience_records)
        )
        rule_results.extend(
            self._evaluate_required_documents(job, documents)
        )

        # --- Custom JobEligibilityRule rows ---
        for rule in job.eligibility_rules:
            rule_results.append(
                self._evaluate_custom_rule(rule, form_data, education_records, experience_records)
            )

        # Persist rule results
        for rr in rule_results:
            rr.evaluation_id = evaluation.id
            self.db.add(rr)

        overall = self._compute_overall(rule_results)
        evaluation.overall_result = overall
        self.db.add(evaluation)
        self.db.commit()
        self.db.refresh(evaluation)
        # Eager-load rule_results while the session is open so the returned
        # object can be serialized after the session closes.
        _ = evaluation.rule_results
        return evaluation

    # ------------------------------------------------------------------
    # Individual rule evaluators
    # ------------------------------------------------------------------
    def _evaluate_education_level(
        self, job: Job, records: list
    ) -> list[EligibilityRuleResult]:
        results: list[EligibilityRuleResult] = []
        if not job.min_education_level:
            return results
        required_level = job.min_education_level
        candidate_level = self._highest_completed_level(records)
        evaluated = candidate_level or "none"
        passed = bool(candidate_level) and LEVEL_ORDER.get(candidate_level, 0) >= LEVEL_ORDER.get(required_level, 0)
        results.append(
            EligibilityRuleResult(
                rule_id="min_education_level",
                rule_type="education",
                field="education_level",
                operator="gte",
                evaluated_value=evaluated,
                required_value=required_level,
                outcome="passed" if passed else "failed",
                reason=(
                    f"Candidate's highest completed level ({LEVEL_LABELS.get(candidate_level, candidate_level) if candidate_level else 'none'}) "
                    f"meets the required {LEVEL_LABELS.get(required_level, required_level)}"
                    if passed
                    else f"Candidate's highest completed level ({candidate_level or 'none'}) is below the required {required_level}"
                ),
            )
        )
        return results

    def _evaluate_marks(
        self, job: Job, records: list
    ) -> list[EligibilityRuleResult]:
        results: list[EligibilityRuleResult] = []
        if job.min_marks_percentage is None and job.min_cgpa is None:
            return results
        percentages = [
            float(r.percentage)
            for r in records
            if r.is_completed and r.percentage is not None
        ]
        cgpas = [
            float(r.cgpa)
            for r in records
            if r.is_completed and r.cgpa is not None
        ]
        best_pct = max(percentages) if percentages else None
        best_cgpa = max(cgpas) if cgpas else None

        if job.min_marks_percentage is not None:
            passed = best_pct is not None and best_pct >= job.min_marks_percentage
            results.append(
                EligibilityRuleResult(
                    rule_id="min_marks_percentage",
                    rule_type="marks",
                    field="percentage",
                    operator="gte",
                    evaluated_value=str(best_pct) if best_pct is not None else "not provided",
                    required_value=str(job.min_marks_percentage),
                    outcome="passed" if passed else "failed",
                    reason=(
                        f"Best percentage {best_pct}% meets the required {job.min_marks_percentage}%"
                        if passed
                        else f"Best percentage {best_pct or 'not provided'}% is below the required {job.min_marks_percentage}%"
                    ),
                )
            )
        if job.min_cgpa is not None:
            passed = best_cgpa is not None and best_cgpa >= job.min_cgpa
            results.append(
                EligibilityRuleResult(
                    rule_id="min_cgpa",
                    rule_type="cgpa",
                    field="cgpa",
                    operator="gte",
                    evaluated_value=str(best_cgpa) if best_cgpa is not None else "not provided",
                    required_value=str(job.min_cgpa),
                    outcome="passed" if passed else "failed",
                    reason=(
                        f"Best CGPA {best_cgpa} meets the required {job.min_cgpa}"
                        if passed
                        else f"Best CGPA {best_cgpa or 'not provided'} is below the required {job.min_cgpa}"
                    ),
                )
            )
        return results

    def _evaluate_graduation_year(
        self, job: Job, records: list
    ) -> list[EligibilityRuleResult]:
        results: list[EligibilityRuleResult] = []
        if job.min_graduation_year is None and job.max_graduation_year is None:
            return results
        completed_years = [
            int(r.completion_year)
            for r in records
            if r.is_completed and r.completion_year is not None
        ]
        latest_year = max(completed_years) if completed_years else None
        evaluated = str(latest_year) if latest_year is not None else "not provided"
        passed = True
        reasons: list[str] = []
        if job.min_graduation_year is not None:
            if latest_year is None or latest_year < job.min_graduation_year:
                passed = False
                reasons.append(f"below minimum {job.min_graduation_year}")
        if job.max_graduation_year is not None:
            if latest_year is None or latest_year > job.max_graduation_year:
                passed = False
                reasons.append(f"above maximum {job.max_graduation_year}")
        if not reasons:
            reasons.append(f"graduation year {latest_year or 'not provided'} is within range")
        results.append(
            EligibilityRuleResult(
                rule_id="graduation_year",
                rule_type="year",
                field="completion_year",
                operator="range",
                evaluated_value=evaluated,
                required_value=f"{job.min_graduation_year or '-'} to {job.max_graduation_year or '-'}",
                outcome="passed" if passed else "failed",
                reason="; ".join(reasons),
            )
        )
        return results

    def _evaluate_backlog(
        self, job: Job, records: list
    ) -> list[EligibilityRuleResult]:
        results: list[EligibilityRuleResult] = []
        if job.backlog_allowed:
            return results
        has_backlog = any(
            (r.backlog_info or "").strip()
            for r in records
            if r.is_completed
        )
        passed = not has_backlog
        results.append(
            EligibilityRuleResult(
                rule_id="no_backlog",
                rule_type="backlog",
                field="backlog_info",
                operator="required",
                evaluated_value="has backlog" if has_backlog else "no backlog",
                required_value="no backlog",
                outcome="passed" if passed else "failed",
                reason=(
                    "No backlogs reported"
                    if passed
                    else "Backlog reported; backlogs are not allowed for this job"
                ),
            )
        )
        return results

    def _evaluate_experience(
        self, job: Job, records: list
    ) -> list[EligibilityRuleResult]:
        results: list[EligibilityRuleResult] = []
        if job.min_experience_years is None:
            return results
        total_years = sum(
            float(r.duration_years or 0)
            for r in records
        )
        passed = total_years >= job.min_experience_years
        results.append(
            EligibilityRuleResult(
                rule_id="min_experience_years",
                rule_type="experience",
                field="duration_years",
                operator="gte",
                evaluated_value=str(total_years),
                required_value=str(job.min_experience_years),
                outcome="passed" if passed else "failed",
                reason=(
                    f"Total experience {total_years} years meets the required {job.min_experience_years} years"
                    if passed
                    else f"Total experience {total_years} years is below the required {job.min_experience_years} years"
                ),
            )
        )
        return results

    def _evaluate_required_documents(
        self, job: Job, documents: list
    ) -> list[EligibilityRuleResult]:
        results: list[EligibilityRuleResult] = []
        required = self._parse_required_documents(job.required_documents)
        if not required:
            return results
        present = {d.category for d in documents if d.category}
        missing = [c for c in required if c not in present]
        passed = not missing
        results.append(
            EligibilityRuleResult(
                rule_id="required_documents",
                rule_type="documents",
                field="documents",
                operator="required",
                evaluated_value=", ".join(sorted(present)) if present else "none",
                required_value=", ".join(required),
                outcome="passed" if passed else "failed",
                reason=(
                    "All required documents present"
                    if passed
                    else "Missing required documents: " + ", ".join(missing)
                ),
            )
        )
        return results

    def _evaluate_custom_rule(
        self,
        rule: JobEligibilityRule,
        form_data: dict,
        education_records: list,
        experience_records: list,
    ) -> EligibilityRuleResult:
        evaluated_value = self._resolve_field_value(
            rule.field, form_data, education_records, experience_records
        )
        passed = self._apply_operator(
            rule.operator, evaluated_value, rule.required_value
        )
        return EligibilityRuleResult(
            rule_id=rule.rule_id,
            rule_type=rule.rule_type,
            field=rule.field,
            operator=rule.operator,
            evaluated_value=evaluated_value,
            required_value=rule.required_value,
            outcome="passed" if passed else "failed",
            reason=(
                f"Field '{rule.field}' = {evaluated_value} satisfies rule '{rule.rule_id}'"
                if passed
                else f"Field '{rule.field}' = {evaluated_value} does not satisfy rule '{rule.rule_id}' (required {rule.operator} {rule.required_value})"
            ),
        )

    # ------------------------------------------------------------------
    # Helpers
    # ------------------------------------------------------------------
    @staticmethod
    def _highest_completed_level(records: list) -> str | None:
        best: str | None = None
        best_order = -1
        for r in records:
            if r.is_completed and r.level and LEVEL_ORDER.get(r.level, 0) > best_order:
                best = r.level
                best_order = LEVEL_ORDER[r.level]
        return best

    @staticmethod
    def _resolve_field_value(
        field: str,
        form_data: dict,
        education_records: list,
        experience_records: list,
    ) -> str | None:
        if field in form_data:
            return str(form_data[field])
        # education aggregate fields
        if field == "highest_education_level":
            level = EligibilityEngineService._highest_completed_level(education_records)
            return level or "none"
        if field == "total_experience_years":
            return str(
                sum(float(r.duration_years or 0) for r in experience_records)
            )
        return None

    @staticmethod
    def _apply_operator(
        operator: Optional[str], evaluated: str | None, required: str | None
    ) -> bool:
        if evaluated is None:
            return False
        if operator == "required":
            return bool(str(evaluated).strip())
        if operator == "eq":
            return str(evaluated) == str(required)
        if operator == "gte":
            try:
                return float(evaluated) >= float(required)
            except (TypeError, ValueError):
                return str(evaluated) >= str(required)
        if operator == "lte":
            try:
                return float(evaluated) <= float(required)
            except (TypeError, ValueError):
                return str(evaluated) <= str(required)
        if operator == "contains":
            return str(required) in str(evaluated)
        return False

    @staticmethod
    def _compute_overall(rule_results: list[EligibilityRuleResult]) -> str:
        if not rule_results:
            return "needs_review"
        failed = [r for r in rule_results if r.outcome == "failed"]
        if failed:
            return "failed"
        return "passed"

    @staticmethod
    def _parse_form_data(application_data: Any) -> dict:
        if not application_data:
            return {}
        import json

        try:
            data = json.loads(application_data)
            return data if isinstance(data, dict) else {}
        except Exception:
            return {}

    @staticmethod
    def _parse_required_documents(required_documents: Any) -> list[str]:
        if not required_documents:
            return []
        import json

        try:
            data = json.loads(required_documents)
            if isinstance(data, list):
                return [str(d) for d in data]
        except Exception:
            pass
        return [d.strip() for d in str(required_documents).split(",") if d.strip()]
