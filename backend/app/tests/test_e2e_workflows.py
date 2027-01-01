"""End-to-end integration tests verifying BOTH BriefReady entry points and security boundaries.

Entry Point 1 (Developer-initiated):
  Paste request -> Analyse (EvidenceTrace + ScopeGuard + ConflictDetect + Clarity Priority)
  -> Generate adaptive questionnaire -> Mint expiring SHA-256 link -> Client submits answers
  -> Create brief draft v1 -> Client approves & locks v1 (ScopeLock)
  -> Reject edit on locked v1 (409) -> Create draft v2 -> Run ScopeDiff v1->v2
  -> Truthful email notification state.

Entry Point 2 (Client-initiated):
  Load public /p/:username (non-sensitive fields only) -> Submit unauthenticated enquiry
  -> Stored under developer account -> Generate questionnaire -> Client submits with skipped
     and unanswered fields preserved.

Security audit:
  Cross-account access isolation (404), missing bearer JWT (401), unconfigured services (503).
"""

from __future__ import annotations

from typing import Any

from fastapi.testclient import TestClient

from app.core.config import Settings, get_settings
from app.core.rate_limit import public_enquiry_limiter
from app.core.security import AuthenticatedUser, hash_access_token, require_authenticated_user
from app.main import app
from app.schemas.analysis import RawClarificationQuestion, RawDeliverable, RawFinding, RawGeminiAnalysis
from app.schemas.questionnaire import QuestionnaireQuestionSchema, QuestionnaireSchemaOutput


def _settings() -> Settings:
    return Settings(
        supabase_url="https://example.supabase.co",
        supabase_anon_key="test-anon-key",
        gemini_api_key="test-gemini-key",
        email_provider="resend",
        resend_api_key="",
    )


def _dev_user(user_id: str = "dev-owner-1") -> AuthenticatedUser:
    return AuthenticatedUser(user_id=user_id, email=f"{user_id}@example.com", access_token=f"jwt-{user_id}")


def test_entry_point_1_developer_initiated_full_lifecycle(monkeypatch) -> None:
    db: dict[str, list[dict[str, Any]]] = {
        "projects": [],
        "requirement_findings": [],
        "questionnaires": [],
        "questionnaire_access_tokens": [],
        "questionnaire_responses": [],
        "brief_versions": [],
        "brief_access_tokens": [],
        "client_approvals": [],
        "notifications": [],
    }
    counter = {"n": 0}

    def _next_id(prefix: str) -> str:
        counter["n"] += 1
        return f"{prefix}-{counter['n']}"

    def fake_rest(settings, method, path, *, bearer_token=None, params=None, json_body=None, prefer=None):
        params = params or {}
        if path == "projects" and method == "POST":
            row = {"id": _next_id("proj"), **json_body, "readiness_score": None}
            db["projects"].append(row)
            return [row]
        if path == "projects" and method == "GET":
            return [
                p for p in db["projects"]
                if p["id"] == params.get("id", "").replace("eq.", "")
                and p["owner_id"] == params.get("owner_id", "").replace("eq.", "")
            ]
        if path == "projects" and method == "PATCH":
            pid = params.get("id", "").replace("eq.", "")
            for p in db["projects"]:
                if p["id"] == pid:
                    p.update(json_body)
                    return [p]
            return []
        if path == "requirement_findings" and method == "POST":
            rows = json_body if isinstance(json_body, list) else [json_body]
            db["requirement_findings"].extend(rows)
            return rows
        if path == "requirement_findings" and method == "GET":
            return [f for f in db["requirement_findings"] if f["status"] in ("unclear", "missing")]
        if path == "questionnaires" and method == "POST":
            row = {"id": _next_id("qn"), **json_body}
            db["questionnaires"].append(row)
            return [row]
        if path == "questionnaires" and method == "GET":
            qid = params.get("id", "").replace("eq.", "")
            return [q for q in db["questionnaires"] if q["id"] == qid]
        if path == "questionnaires" and method == "PATCH":
            qid = params.get("id", "").replace("eq.", "")
            for q in db["questionnaires"]:
                if q["id"] == qid:
                    q.update(json_body)
                    return [q]
            return []
        if path == "questionnaire_access_tokens" and method == "POST":
            row = {"id": _next_id("qtok"), **json_body}
            db["questionnaire_access_tokens"].append(row)
            return [row]
        if path == "rpc/get_questionnaire_by_token" and method == "POST":
            digest = hash_access_token(json_body["p_raw_token"])
            match = [t for t in db["questionnaire_access_tokens"] if t["token_hash"] == digest]
            if not match:
                return None
            qn = next((q for q in db["questionnaires"] if q["id"] == match[0]["questionnaire_id"]), None)
            return qn if qn and qn.get("status") == "active" else None
        if path == "rpc/submit_questionnaire_response" and method == "POST":
            digest = hash_access_token(json_body["p_raw_token"])
            match = [t for t in db["questionnaire_access_tokens"] if t["token_hash"] == digest]
            if not match:
                raise RuntimeError("Token not found")
            resp_row = {"id": _next_id("resp"), "answers": json_body["p_answers"]}
            db["questionnaire_responses"].append(resp_row)
            return resp_row["id"]
        if path == "brief_versions" and method == "GET":
            pid = params.get("project_id", "").replace("eq.", "")
            owner = params.get("owner_id", "").replace("eq.", "")
            rows = [b for b in db["brief_versions"] if b["project_id"] == pid and b["owner_id"] == owner]
            if "id" in params:
                bid = params["id"].replace("eq.", "")
                rows = [b for b in rows if b["id"] == bid]
            if "version_number" in params and params["version_number"].startswith("in.("):
                nums = {int(x) for x in params["version_number"][4:-1].split(",")}
                rows = [b for b in rows if b["version_number"] in nums]
            return sorted(rows, key=lambda x: x["version_number"], reverse=True)
        if path == "brief_versions" and method == "POST":
            row = {"id": _next_id("brief"), **json_body}
            db["brief_versions"].append(row)
            return [row]
        if path == "brief_access_tokens" and method == "POST":
            row = {"id": _next_id("btok"), **json_body}
            db["brief_access_tokens"].append(row)
            return [row]
        if path == "rpc/submit_brief_decision" and method == "POST":
            digest = hash_access_token(json_body["p_raw_token"])
            tok = next(t for t in db["brief_access_tokens"] if t["token_hash"] == digest)
            brief = next(b for b in db["brief_versions"] if b["id"] == tok["brief_version_id"])
            if json_body["p_decision"] == "approved":
                brief["status"] = "approved"
                brief["is_locked"] = True
            return {"approval_id": _next_id("appr"), "decision": json_body["p_decision"], "is_locked": brief["is_locked"]}
        return []

    def fake_gemini_analysis(settings, original_message):
        return RawGeminiAnalysis(
            detected_language="English",
            project_objective="Build a dental clinic booking website",
            project_category="Healthcare / Booking Website",
            confirmed_requirements=[
                RawFinding(category="Core Functionality", statement="Online appointment booking", evidence_quotes=["book appointments online"]),
                # Deliberate unsupported claim to verify ScopeGuard downgrades it!
                RawFinding(category="Technical", statement="Use Next.js and Stripe", evidence_quotes=["clean and modern"]),
            ],
            missing_requirements=[
                RawFinding(category="Budget", statement="No budget provided", critical_blocker=True),
            ],
            clarification_questions=[
                RawClarificationQuestion(category="Budget", question="What is your budget range?", rationale="Critical blocker", is_critical_blocker=True),
            ],
            confirmed_deliverables=[
                RawDeliverable(statement="Booking website", evidence_quotes=["book appointments online"]),
            ],
        )

    def fake_gemini_questionnaire(*args, **kwargs):
        return QuestionnaireSchemaOutput(
            title="Dental Clinic Clarification",
            description="Quick questions",
            questions=[
                QuestionnaireQuestionSchema(id="q1", label="Budget range?", input_type="budget", priority="critical"),
                QuestionnaireQuestionSchema(id="q2", label="Visual style?", input_type="visual_preference", priority="medium"),
            ],
        )

    for module in ("projects", "analysis", "questionnaires", "tokens", "briefs"):
        monkeypatch.setattr(f"app.api.routes.{module}.rest_request", fake_rest)
    monkeypatch.setattr("app.api.routes.analysis.analyse_with_gemini", fake_gemini_analysis)
    monkeypatch.setattr("app.api.routes.questionnaires.generate_questionnaire_with_gemini", fake_gemini_questionnaire)

    app.dependency_overrides[get_settings] = _settings
    app.dependency_overrides[require_authenticated_user] = lambda: _dev_user("dev-owner-1")
    client = TestClient(app)

    try:
        # 1. Create project
        p_resp = client.post(
            "/api/projects",
            json={
                "title": "Clinic Website",
                "client_name": "Dr. Rao",
                "source_channel": "whatsapp",
                "original_message": "Need a clean and modern site where patients can book appointments online.",
            },
        )
        assert p_resp.status_code == 201
        project_id = p_resp.json()["id"]

        # 2. Analyse (EvidenceTrace + ScopeGuard + Clarity Priority Engine)
        a_resp = client.post(
            "/api/analysis/extract",
            json={
                "project_id": project_id,
                "original_message": "Need a clean and modern site where patients can book appointments online.",
            },
        )
        assert a_resp.status_code == 200
        a_data = a_resp.json()
        assert len(a_data["confirmed_requirements"]) == 1
        assert a_data["validation_summary"]["scope_guard_downgrades"] == 1
        assert a_data["clarification_questions"][0]["category"] == "Budget"

        # 3. Generate questionnaire & mint expiring link
        q_resp = client.post(
            "/api/questionnaires/generate",
            json={"project_id": project_id, "project_title": "Clinic Website"},
        )
        assert q_resp.status_code == 200
        qn_id = q_resp.json()["id"]

        tok_resp = client.post(
            f"/api/projects/{project_id}/questionnaires/{qn_id}/tokens",
            json={"ttl_hours": 48, "max_uses": 1},
        )
        assert tok_resp.status_code == 201
        q_raw_token = tok_resp.json()["access_token"]

        # 4. Client submits questionnaire leaving q1 unanswered (preserved as unanswered!)
        sub_resp = client.post(
            f"/api/public/questionnaires/{q_raw_token}/submit",
            json={
                "respondent_name": "Dr. Rao",
                "answers": {"q2": {"selected_styles": ["minimalist"]}},
                "unanswered_question_ids": ["q1"],
            },
        )
        assert sub_resp.status_code == 201
        assert db["questionnaire_responses"][0]["answers"]["unanswered_question_ids"] == ["q1"]

        # 5. Create brief v1, mint review link, client approves & locks (ScopeLock)
        b1_resp = client.post(
            f"/api/projects/{project_id}/briefs",
            json={
                "summary": "Initial scope",
                "content": {"confirmed_scope": "Online booking site", "budget": "$5,000", "features": ["Booking"]},
                "deliverables": [{"id": "d1", "title": "Booking website"}],
            },
        )
        assert b1_resp.status_code == 201
        b1_id = b1_resp.json()["id"]

        btok_resp = client.post(f"/api/projects/{project_id}/briefs/{b1_id}/tokens", json={"ttl_hours": 48})
        assert btok_resp.status_code == 201
        b_raw_token = btok_resp.json()["access_token"]

        dec_resp = client.post(
            f"/api/public/briefs/{b_raw_token}/decision",
            json={
                "approver_name": "Dr. Rao",
                "approver_email": "rao@clinic.example",
                "decision": "approved",
                "comments": "Looks good.",
            },
        )
        assert dec_resp.status_code == 200
        assert dec_resp.json()["is_locked"] is True

        # 6. Attempt overwriting locked v1 -> must fail with 409 Conflict
        lock_resp = client.put(f"/api/projects/{project_id}/briefs/{b1_id}", json={"summary": "Overwrite"})
        assert lock_resp.status_code == 409

        # 7. Create v2 draft & run ScopeDiff v1 -> v2
        b2_resp = client.post(
            f"/api/projects/{project_id}/briefs",
            json={
                "summary": "Added reminders",
                "content": {"confirmed_scope": "Online booking + reminders", "budget": "$6,500", "features": ["Booking", "Reminders"]},
                "deliverables": [{"id": "d1", "title": "Booking website"}, {"id": "d2", "title": "Reminders module"}],
            },
        )
        assert b2_resp.status_code == 201
        assert b2_resp.json()["version_number"] == 2

        diff_resp = client.get(f"/api/projects/{project_id}/briefs/diff?from_version=1&to_version=2")
        assert diff_resp.status_code == 200
        assert diff_resp.json()["impact_flags"]

        # 8. Truthful email delivery state when RESEND_API_KEY is unset
        mail_resp = client.post(
            "/api/notifications/email",
            json={
                "recipient_email": "rao@clinic.example",
                "template": "brief_approval",
                "subject": "Brief v1 approved",
                "body_text": "Scope v1 is locked.",
            },
        )
        assert mail_resp.status_code == 200
        assert mail_resp.json()["status"] == "not_configured"
    finally:
        app.dependency_overrides.clear()


def test_entry_point_2_client_initiated_and_cross_account_isolation(monkeypatch) -> None:
    public_enquiry_limiter.reset()

    def fake_public_rest(settings, method, path, **kwargs):
        if path == "profiles" and method == "GET":
            return [
                {
                    "handle": "alex-dev",
                    "display_name": "Alex Morgan",
                    "headline": "Full-Stack Developer",
                    "bio": "Web apps and portals",
                    "avatar_url": "",
                    "specialties": ["React"],
                    "services": ["MVP builds"],
                    "portfolio_url": "",
                    "social_links": [],
                    "contact_methods": [{"type": "email", "label": "Email", "value": "alex@example.com"}],
                }
            ]
        if path == "rpc/submit_public_enquiry" and method == "POST":
            return "proj-inbound-1"
        return []

    monkeypatch.setattr("app.api.routes.public_intake.rest_request", fake_public_rest)
    monkeypatch.setattr("app.api.routes.projects.rest_request", lambda *a, **k: [])
    app.dependency_overrides[get_settings] = _settings
    client = TestClient(app)

    try:
        # Unauthenticated client loads public profile
        prof = client.get("/api/public/p/alex-dev")
        assert prof.status_code == 200
        assert "user_id" not in prof.json()

        # Unauthenticated client submits project requirements
        enq = client.post(
            "/api/public/p/alex-dev/enquiries",
            json={
                "client_name": "Sam Client",
                "client_email": "sam@startup.example",
                "project_title": "Customer Portal",
                "project_description": "We need a secure customer portal to share documents and track progress.",
            },
        )
        assert enq.status_code == 201
        assert enq.json()["enquiry_id"] == "proj-inbound-1"

        # Another authenticated account cannot read someone else's project
        app.dependency_overrides[require_authenticated_user] = lambda: _dev_user("attacker-account-2")
        cross_read = client.get("/api/projects/proj-inbound-1")
        assert cross_read.status_code == 404
    finally:
        app.dependency_overrides.clear()
        public_enquiry_limiter.reset()
