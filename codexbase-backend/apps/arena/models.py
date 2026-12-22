import uuid
from django.conf import settings
from django.db import models
from apps.curriculum.models import RelicCard


class BossSessionStatusChoices(models.TextChoices):
    ACTIVE = 'ACTIVE', 'Active'
    PASSED = 'PASSED', 'Passed'
    COMPLETED = 'COMPLETED', 'Completed'
    FAILED = 'FAILED', 'Failed'
    EXPIRED = 'EXPIRED', 'Expired'


class BossSession(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='boss_sessions')
    language = models.CharField(max_length=20, default='python')
    target_relic = models.ForeignKey(RelicCard, on_delete=models.PROTECT, related_name='boss_sessions')
    boss_pool = models.CharField(max_length=30)
    question_ids = models.JSONField(default=list)
    status = models.CharField(
        max_length=20,
        choices=BossSessionStatusChoices.choices,
        default=BossSessionStatusChoices.ACTIVE,
    )
    started_at_ms = models.BigIntegerField()
    expires_at_ms = models.BigIntegerField()
    submitted_at_ms = models.BigIntegerField(null=True, blank=True)
    session_signature = models.CharField(max_length=128)

    class Meta:
        ordering = ['-started_at_ms']


class UserRelic(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='unlocked_relics')
    relic = models.ForeignKey(RelicCard, on_delete=models.PROTECT, related_name='owners')
    unlocked_at = models.DateTimeField(auto_now_add=True)
    times_cast = models.PositiveIntegerField(default=0)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=['user', 'relic'], name='unique_user_relic_unlock'),
        ]


class RelicAuditLedger(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='relic_audit_entries')
    relic = models.ForeignKey(RelicCard, on_delete=models.PROTECT)
    relic_name = models.CharField(max_length=80)
    boss_session = models.ForeignKey(BossSession, on_delete=models.CASCADE)
    minted_at = models.DateTimeField(auto_now_add=True)
    audit_hash = models.CharField(max_length=128)

    class Meta:
        ordering = ['-minted_at']


class SkillCastEvent(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='skill_casts')
    relic = models.ForeignKey(RelicCard, on_delete=models.PROTECT)
    context_type = models.CharField(max_length=30)
    mission_key = models.CharField(max_length=120)
    question_id = models.CharField(max_length=40)
    cast_at = models.DateTimeField(auto_now_add=True)
