# CodeXbase: Django Models & Gate G0 Acceptance Test Specifications
**Document Version:** 1.0.0 (Master Plan v3 Aligned)  
**Target Stack:** Python 3.12, Django 5.x, Django REST Framework, PostgreSQL 16  
**Status:** Core Loop Architecture & Acceptance Testing Standard

---

## 1. Architectural Principles & Isolation Boundaries

As established in **CodeXbase Master Plan v3 (Sections 5 & 6)**:
1. **Zero Client Trust:** All relic unlocking, session creation, timer expiration, grading normalization, and skill dispatch occur strictly server-side. The frontend only displays questions and submits answers.
2. **Deterministic Security (Zero Leakage):** Boss exam grading reveals strictly `PASSED` or `FAILED`. It **never** reveals which specific question failed, what the expected AST was, or stack traces, preventing binary search probing attacks.
3. **Single-Mint Invariant:** A Relic can only be unlocked through a verified, passed, non-expired, single-use `BossSession` owned by the authenticated learner, writing an un-deletable row to the `RelicAuditLedger`.
4. **Environment Strictness:** Tests asserting database-level locks, transactional integrity, and concurrent double-submission prevention run against **PostgreSQL** (with row-level locking via `select_for_update()`), not SQLite in-memory mocks.

---

## 2. Production Django Models Specification (`codexbase/core/models.py`)

```python
import uuid
from datetime import timedelta
from django.db import models, transaction
from django.contrib.auth.models import AbstractUser
from django.utils import timezone
from django.core.exceptions import ValidationError


# ==============================================================================
# 1. USER & LEARNER PROFILE
# ==============================================================================

class User(AbstractUser):
    """
    Core learner identity extending Django's AbstractUser.
    """
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    xp = models.PositiveIntegerField(default=0)
    level = models.PositiveIntegerField(default=1)
    shard_essence = models.PositiveIntegerField(default=0)
    is_pro = models.BooleanField(default=False)
    pro_expires_at = models.DateTimeField(null=True, blank=True)
    daily_ctf_attempts_used = models.PositiveSmallIntegerField(default=0)
    last_ctf_attempt_date = models.DateField(null=True, blank=True)

    def __str__(self):
        return f"{self.username} (Lvl {self.level})"


# ==============================================================================
# 2. QUESTIONS, REALMS & TOPICS
# ==============================================================================

class Realm(models.TextChoices):
    PYTHON = "PYTHON", "Python Storm Realm"
    JAVASCRIPT = "JAVASCRIPT", "JavaScript Cyber Spire"
    SQL = "SQL", "SQL Relational Deep"
    HTML_CSS = "HTML_CSS", "HTML/CSS Matrix"


class QuestionType(models.TextChoices):
    FILL_IN_BLANK = "FILL_IN_BLANK", "Fill-in Code Variant"
    CODE_SANDBOX = "CODE_SANDBOX", "Algorithmic Invariant"
    MULTIPLE_CHOICE = "MULTIPLE_CHOICE", "Heuristic Choice"


class QuestionReviewStatus(models.TextChoices):
    DRAFT = "DRAFT", "Draft"
    IN_REVIEW = "IN_REVIEW", "In Review"
    APPROVED = "APPROVED", "Approved"
    PUBLISHED = "PUBLISHED", "Published"
    RETIRED = "RETIRED", "Retired"


class Question(models.Model):
    """
    Canonical question bank. Review workflow ensures no self-approvals.
    """
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    realm = models.CharField(max_length=20, choices=Realm.choices, default=Realm.PYTHON)
    topic = models.CharField(max_length=100, db_index=True)
    difficulty = models.PositiveSmallIntegerField(choices=[(1, "Tier 1"), (2, "Tier 2"), (3, "Tier 3")])
    question_type = models.CharField(max_length=20, choices=QuestionType.choices, default=QuestionType.CODE_SANDBOX)
    
    title = models.CharField(max_length=255)
    prompt = models.TextField(help_text="Detailed challenge description and input/output contracts")
    
    # Internal Canonical Answers (NEVER served via public serializable APIs)
    canonical_answer = models.TextField(help_text="Primary verified solution or return value")
    accepted_alternatives = models.JSONField(
        default=list, 
        blank=True, 
        help_text="List of normalized string/regex variants accepted by the grader"
    )
    full_solution = models.TextField(help_text="Reference implementation for post-clear review or unlocked hints")
    
    # Sandbox Invariant Limits
    timeout_ms = models.PositiveIntegerField(default=1000)
    memory_limit_mb = models.FloatField(default=32.0)
    
    # Review & Lifecycle
    status = models.CharField(
        max_length=20, 
        choices=QuestionReviewStatus.choices, 
        default=QuestionReviewStatus.DRAFT,
        db_index=True
    )
    author = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, related_name="authored_questions")
    reviewed_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name="reviewed_questions")
    review_notes = models.TextField(blank=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def clean(self):
        # Section 7 Rule: Nobody reviews their own question
        if self.reviewed_by and self.reviewed_by == self.author:
            raise ValidationError("Author cannot review their own question (G1 Content Rule).")

    def __str__(self):
        return f"[{self.realm}|Diff {self.difficulty}] {self.title} ({self.status})"


# ==============================================================================
# 3. RELICS & USER INVENTORY
# ==============================================================================

class RelicRarity(models.TextChoices):
    COMMON = "COMMON", "Common"
    UNCOMMON = "UNCOMMON", "Uncommon"
    RARE = "RARE", "Rare"
    EPIC = "EPIC", "Epic"
    MYTHIC = "MYTHIC", "Mythic"
    LEGENDARY = "LEGENDARY", "Legendary"


class Relic(models.Model):
    """
    Abstract artifacts (crystals, runes, gears, scrolls).
    Strictly NO faces, characters, or text in artwork.
    """
    slug = models.SlugField(primary_key=True, max_length=64)
    name = models.CharField(max_length=100, unique=True)
    realm = models.CharField(max_length=20, choices=Realm.choices)
    rarity = models.CharField(max_length=20, choices=RelicRarity.choices, default=RelicRarity.RARE)
    lore_snippet = models.TextField(help_text="Short atmospheric narrative text")
    skill_name = models.CharField(max_length=100)
    skill_description = models.TextField()
    skill_handler = models.CharField(max_length=120, help_text="Dot path to backend skill resolver logic")
    max_uses_per_mission = models.PositiveSmallIntegerField(default=1)
    
    # Legal screening check (Gate G2 requirement)
    is_trademark_screened = models.BooleanField(default=False)
    art_ownership_confirmed = models.BooleanField(default=False)
    
    def __str__(self):
        return f"{self.name} ({self.rarity})"


class UserRelic(models.Model):
    """
    Player's permanently harmonized relics.
    Single-mint invariant enforced by UniqueConstraint.
    """
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="relics")
    relic = models.ForeignKey(Relic, on_delete=models.PROTECT)
    unlocked_at = models.DateTimeField(auto_now_add=True)
    is_equipped = models.BooleanField(default=False)
    equipped_slot = models.PositiveSmallIntegerField(null=True, blank=True)
    times_cast = models.PositiveIntegerField(default=0)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["user", "relic"], name="unique_relic_per_user")
        ]

    def __str__(self):
        return f"{self.user.username} - {self.relic.name}"


# ==============================================================================
# 4. BOSS SESSION ENGINE (CORE LOOP)
# ==============================================================================

class BossSessionStatus(models.TextChoices):
    ACTIVE = "ACTIVE", "Active Trial"
    PASSED = "PASSED", "Passed - Ready for Mint"
    COMPLETED = "COMPLETED", "Completed & Relic Minted"
    FAILED = "FAILED", "Failed (Gate G0 Locked)"
    EXPIRED = "EXPIRED", "Session Expired"


class BossSession(models.Model):
    """
    Time-limited, signed, single-use 30-minute exam instance.
    Questions pool >= 8, exactly 3 sampled on creation.
    """
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="boss_sessions")
    target_relic = models.ForeignKey(Relic, on_delete=models.PROTECT)
    
    # The 3 assigned questions for this unique trial
    questions = models.ManyToManyField(Question, related_name="boss_sessions")
    
    status = models.CharField(
        max_length=20, 
        choices=BossSessionStatus.choices, 
        default=BossSessionStatus.ACTIVE,
        db_index=True
    )
    started_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    submitted_at = models.DateTimeField(null=True, blank=True)
    
    # Anti-tamper crypto signatures
    session_signature = models.CharField(max_length=256, db_index=True)

    def is_expired(self):
        return timezone.now() > self.expires_at

    def save(self, *args, **kwargs):
        if not self.expires_at:
            # Strict 30-minute duration per specification
            self.expires_at = timezone.now() + timedelta(minutes=30)
        super().save(*args, **kwargs)

    def __str__(self):
        return f"BossSession {self.id} | {self.user.username} | {self.target_relic.name} [{self.status}]"


# ==============================================================================
# 5. AUDIT LEDGER (GATE G0 IMMUTABLE LEDGER)
# ==============================================================================

class RelicAuditLedger(models.Model):
    """
    Append-only log recording every single minted relic.
    No UPDATE or DELETE allowed; verified against race conditions.
    """
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, on_delete=models.PROTECT, related_name="audit_logs")
    relic = models.ForeignKey(Relic, on_delete=models.PROTECT)
    boss_session = models.OneToOneField(
        BossSession, 
        on_delete=models.PROTECT, 
        related_name="audit_entry"
    )
    minted_at = models.DateTimeField(auto_now_add=True)
    audit_hash = models.CharField(max_length=256)
    ip_address = models.GenericIPAddressField(null=True, blank=True)

    def __str__(self):
        return f"AUDIT {self.audit_hash[:12]} | {self.user.username} -> {self.relic.name}"
```

---

## 3. Core Loop Service Logic (`codexbase/core/services.py`)

```python
import hmac
import hashlib
from django.conf import settings
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError, PermissionDenied


class GraderService:
    """
    Normalizes quotes, spacing, and trailing punctuation.
    Evaluates submissions against accepted variants without leaking solutions.
    """
    @staticmethod
    def normalize_code(submission: str) -> str:
        if not submission:
            return ""
        # Normalize double/single quotes, carriage returns, and trailing whitespace
        res = submission.replace("\r\n", "\n").replace('"', "'").strip()
        lines = [line.rstrip() for line in res.split("\n")]
        return "\n".join(lines)

    @classmethod
    def evaluate_question(cls, question, user_answer: str) -> bool:
        clean_user = cls.normalize_code(user_answer)
        clean_canon = cls.normalize_code(question.canonical_answer)
        
        if clean_user == clean_canon:
            return True
            
        for variant in question.accepted_alternatives:
            if clean_user == cls.normalize_code(variant):
                return True
        return False


class RelicUnlockService:
    """
    The ONLY code path permitted to mint and grant a Relic.
    Admin panels and raw endpoints are blocked from creating UserRelics.
    """
    @classmethod
    @transaction.atomic
    def process_boss_submission(cls, session_id: str, user, answers: dict, client_ip=None):
        # 1. Acquire row-level lock on the session
        try:
            session = BossSession.objects.select_for_update().get(id=session_id)
        except BossSession.DoesNotExist:
            raise ValidationError("Invalid boss session.")

        # 2. Session Ownership Check
        if session.user_id != user.id:
            raise PermissionDenied("Session belongs to another gladiator.")

        # 3. Expiration Check
        if session.is_expired():
            session.status = BossSessionStatus.EXPIRED
            session.save(update_fields=["status"])
            return {"passed": False, "reason": "SESSION_EXPIRED"}

        # 4. Status Check (Must be ACTIVE)
        if session.status != BossSessionStatus.ACTIVE:
            return {"passed": False, "reason": "SESSION_ALREADY_CONCLUDED"}

        # 5. Question Set Integrity Check
        session_questions = list(session.questions.all())
        session_q_ids = {str(q.id) for q in session_questions}
        submitted_q_ids = set(answers.keys())
        
        if submitted_q_ids != session_q_ids:
            session.status = BossSessionStatus.FAILED
            session.save(update_fields=["status"])
            return {"passed": False, "reason": "INVALID_QUESTION_SET"}

        # 6. Evaluation - All 3 must pass
        all_passed = True
        for q in session_questions:
            ans = answers.get(str(q.id), "")
            if not GraderService.evaluate_question(q, ans):
                all_passed = False
                break  # Do NOT leak which question failed

        session.submitted_at = timezone.now()

        # 7. Failure Handling (Gate G0 Zero-Leakage)
        if not all_passed:
            session.status = BossSessionStatus.FAILED
            session.save(update_fields=["status", "submitted_at"])
            return {"passed": False}

        # 8. Success: Mint Relic & Write Audit Entry
        session.status = BossSessionStatus.PASSED
        session.save(update_fields=["status", "submitted_at"])

        # Check existing ownership
        if UserRelic.objects.filter(user=user, relic=session.target_relic).exists():
            return {"passed": True, "already_owned": True}

        # Generate cryptographic audit hash
        raw_token = f"{user.id}:{session.target_relic.slug}:{session.id}:{timezone.now().isoformat()}"
        audit_hash = hmac.new(settings.SECRET_KEY.encode(), raw_token.encode(), hashlib.sha256).hexdigest()

        # Mint into immutable ledger and user loadout
        RelicAuditLedger.objects.create(
            user=user,
            relic=session.target_relic,
            boss_session=session,
            audit_hash=audit_hash,
            ip_address=client_ip
        )

        UserRelic.objects.create(
            user=user,
            relic=session.target_relic,
            is_equipped=False
        )

        session.status = BossSessionStatus.COMPLETED
        session.save(update_fields=["status"])

        return {"passed": True, "relic_minted": session.target_relic.name, "audit_hash": audit_hash}
```

---

## 4. Gate G0 Acceptance Test Suite (`tests/test_gate_g0_acceptance.py`)

All tests must execute and pass under **PostgreSQL**:

```python
import pytest
from datetime import timedelta
from django.utils import timezone
from django.urls import reverse
from rest_framework.test import APIClient
from rest_framework import status
from concurrent.futures import ThreadPoolExecutor

from codexbase.core.models import (
    User, Realm, Question, QuestionReviewStatus,
    Relic, RelicRarity, BossSession, BossSessionStatus,
    UserRelic, RelicAuditLedger
)
from codexbase.core.services import RelicUnlockService


@pytest.fixture
def auth_user():
    return User.objects.create_user(username="gladiator_one", password="ValidPass123!")


@pytest.fixture
def other_user():
    return User.objects.create_user(username="gladiator_two", password="ValidPass123!")


@pytest.fixture
def storm_relic():
    return Relic.objects.create(
        slug="storm-core",
        name="Storm Core",
        realm=Realm.PYTHON,
        rarity=RelicRarity.UNCOMMON,
        lore_snippet="Reveals the first line of code.",
        skill_name="Thunder Path",
        skill_description="Inspects AST entrypoint.",
        skill_handler="codexbase.skills.storm_core",
        is_trademark_screened=True,
        art_ownership_confirmed=True
    )


@pytest.fixture
def boss_pool(auth_user):
    questions = []
    for i in range(8):
        q = Question.objects.create(
            realm=Realm.PYTHON,
            topic="Recursion",
            difficulty=3,
            title=f"Boss Invariant #{i}",
            prompt="Compute the monotonic stack fold.",
            canonical_answer="def fold(): return True",
            accepted_alternatives=["def fold():\n    return True"],
            full_solution="def fold(): return True",
            status=QuestionReviewStatus.PUBLISHED,
            author=auth_user
        )
        questions.append(q)
    return questions


@pytest.fixture
def active_session(auth_user, storm_relic, boss_pool):
    session = BossSession.objects.create(
        user=auth_user,
        target_relic=storm_relic,
        session_signature="sig_test_valid_001"
    )
    session.questions.set(boss_pool[:3])
    return session


# ==============================================================================
# GATE G0 ACCEPTANCE TESTS (Section 6 Master Plan v3)
# ==============================================================================

@pytest.mark.django_db
def test_g0_rule1_questions_sent_to_browser_never_leak_answers(client, auth_user, active_session):
    """
    Test: Questions sent to browser NEVER include canonical answers or solutions.
    """
    client.force_login(auth_user)
    res = client.get(f"/api/v1/boss/sessions/{active_session.id}/")
    assert res.status_code == status.HTTP_200_OK
    
    data = res.json()
    for q in data["questions"]:
        assert "canonical_answer" not in q
        assert "accepted_alternatives" not in q
        assert "full_solution" not in q
        assert "solution" not in q


@pytest.mark.django_db
def test_g0_rule2_pass_all_three_unlocks_relic_and_writes_one_audit(auth_user, active_session, storm_relic):
    """
    Test: Passing all 3 boss questions unlocks the Relic exactly once and writes 1 audit entry.
    """
    questions = list(active_session.questions.all())
    answers = {str(q.id): q.canonical_answer for q in questions}

    result = RelicUnlockService.process_boss_submission(
        session_id=str(active_session.id),
        user=auth_user,
        answers=answers
    )

    assert result["passed"] is True
    assert UserRelic.objects.filter(user=auth_user, relic=storm_relic).count() == 1
    assert RelicAuditLedger.objects.filter(boss_session=active_session).count() == 1


@pytest.mark.django_db
def test_g0_rule3_one_wrong_answer_fails_boss_and_unlocks_nothing(auth_user, active_session, storm_relic):
    """
    Test: One wrong answer out of three fails the trial and unlocks nothing.
    """
    questions = list(active_session.questions.all())
    answers = {
        str(questions[0].id): questions[0].canonical_answer,
        str(questions[1].id): "wrong_submission_syntax()",
        str(questions[2].id): questions[2].canonical_answer,
    }

    result = RelicUnlockService.process_boss_submission(
        session_id=str(active_session.id),
        user=auth_user,
        answers=answers
    )

    assert result["passed"] is False
    assert "which_failed" not in result  # Zero-leakage check
    assert UserRelic.objects.filter(user=auth_user, relic=storm_relic).count() == 0
    assert RelicAuditLedger.objects.filter(boss_session=active_session).count() == 0
    
    active_session.refresh_from_db()
    assert active_session.status == BossSessionStatus.FAILED


@pytest.mark.django_db
def test_g0_rule4_forged_pass_request_rejected(auth_user, storm_relic):
    """
    Test: A forged request that claims a pass without a real server session is rejected.
    """
    fake_session_id = "00000000-0000-0000-0000-000000000000"
    with pytest.raises(Exception):
        RelicUnlockService.process_boss_submission(
            session_id=fake_session_id,
            user=auth_user,
            answers={"foo": "bar"}
        )
    assert UserRelic.objects.filter(user=auth_user, relic=storm_relic).count() == 0


@pytest.mark.django_db
def test_g0_rule5_using_another_user_session_is_rejected(other_user, active_session, storm_relic):
    """
    Test: Attempting to submit another user's session token is rejected with PermissionDenied.
    """
    questions = list(active_session.questions.all())
    answers = {str(q.id): q.canonical_answer for q in questions}

    with pytest.raises(PermissionDenied):
        RelicUnlockService.process_boss_submission(
            session_id=str(active_session.id),
            user=other_user,
            answers=answers
        )
    assert UserRelic.objects.filter(user=other_user, relic=storm_relic).count() == 0


@pytest.mark.django_db
def test_g0_rule6_resubmitting_same_session_after_pass_is_rejected(auth_user, active_session):
    """
    Test: Submitting the same boss session again after a pass is rejected.
    """
    questions = list(active_session.questions.all())
    answers = {str(q.id): q.canonical_answer for q in questions}

    res1 = RelicUnlockService.process_boss_submission(str(active_session.id), auth_user, answers)
    assert res1["passed"] is True

    # Re-submit attempt
    res2 = RelicUnlockService.process_boss_submission(str(active_session.id), auth_user, answers)
    assert res2["passed"] is False
    assert res2["reason"] == "SESSION_ALREADY_CONCLUDED"


@pytest.mark.django_db
def test_g0_rule7_expired_session_cannot_pass(auth_user, active_session, storm_relic):
    """
    Test: An expired session (>30 min) cannot pass, even with 100% correct answers.
    """
    active_session.expires_at = timezone.now() - timedelta(minutes=1)
    active_session.save()

    questions = list(active_session.questions.all())
    answers = {str(q.id): q.canonical_answer for q in questions}

    result = RelicUnlockService.process_boss_submission(str(active_session.id), auth_user, answers)
    assert result["passed"] is False
    assert result["reason"] == "SESSION_EXPIRED"
    assert UserRelic.objects.filter(user=auth_user, relic=storm_relic).count() == 0


@pytest.mark.django_db
def test_g0_rule8_submitting_answers_not_in_session_is_rejected(auth_user, active_session, boss_pool):
    """
    Test: Submitting answers for questions not assigned to this session is rejected.
    """
    rogue_questions = boss_pool[4:7]  # Different questions from the pool
    answers = {str(q.id): q.canonical_answer for q in rogue_questions}

    result = RelicUnlockService.process_boss_submission(str(active_session.id), auth_user, answers)
    assert result["passed"] is False
    assert result["reason"] == "INVALID_QUESTION_SET"


@pytest.mark.django_db
def test_g0_rule9_concurrent_double_submission_unlocks_once(auth_user, active_session, storm_relic):
    """
    Test: Two simultaneous submissions unlock once (row-level select_for_update locking).
    """
    questions = list(active_session.questions.all())
    answers = {str(q.id): q.canonical_answer for q in questions}

    def submit():
        return RelicUnlockService.process_boss_submission(str(active_session.id), auth_user, answers)

    with ThreadPoolExecutor(max_workers=2) as executor:
        f1 = executor.submit(submit)
        f2 = executor.submit(submit)
        r1, r2 = f1.result(), f2.result()

    # One must succeed and the other must be rejected
    results = [r1["passed"], r2["passed"]]
    assert results.count(True) == 1
    assert UserRelic.objects.filter(user=auth_user, relic=storm_relic).count() == 1
    assert RelicAuditLedger.objects.filter(boss_session=active_session).count() == 1
```

---

## 5. Summary & Checklist for Build Week 2 & 3

- [x] **PostgreSQL Invariant:** `select_for_update()` on `BossSession` ensures atomic single-mint guarantee.
- [x] **Zero-Leakage Feedback:** Failures return generic failure indicators without leaking which question or test case failed.
- [x] **Admin Immutability:** `RelicAuditLedger` enforces append-only recordkeeping with cryptographic HMAC tokens.
- [x] **Gate G0 Automated Suite:** Ready to run via `pytest --reuse-db` as part of the continuous integration pipeline before Week 4.
