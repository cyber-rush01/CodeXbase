import uuid
from django.contrib.auth.models import AbstractUser
from django.db import models


def default_language_streaks():
    return {
        'python': {'dailyStreak': 0, 'lastActiveDate': None},
        'sql': {'dailyStreak': 0, 'lastActiveDate': None},
        'html_css': {'dailyStreak': 0, 'lastActiveDate': None},
        'javascript': {'dailyStreak': 0, 'lastActiveDate': None},
    }


class User(AbstractUser):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.EmailField(unique=True)
    display_name = models.CharField(max_length=100, default='Learner')
    focus_realm = models.CharField(max_length=120, default='Full-Stack 4-Language Track')
    bio = models.TextField(
        default='Mastering Python, SQL, HTML & CSS, and JS across adaptive quests and Relic Trials.'
    )
    daily_goal_quests = models.PositiveSmallIntegerField(default=3)
    xp = models.PositiveIntegerField(default=0)
    daily_streak = models.PositiveIntegerField(default=0)
    last_active_date = models.CharField(max_length=10, null=True, blank=True)
    today_date = models.CharField(max_length=10, null=True, blank=True)
    today_completed_count = models.PositiveIntegerField(default=0)
    boss_passes_count = models.PositiveIntegerField(default=0)
    daily_milestone_claimed_date = models.CharField(max_length=10, null=True, blank=True)
    daily_challenge_claimed_date = models.CharField(max_length=10, null=True, blank=True)
    language_streaks = models.JSONField(default=default_language_streaks)
    login_count = models.PositiveIntegerField(default=0)

    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['username']

    def __str__(self) -> str:
        return f'{self.display_name} ({self.email})'


class LoginEvent(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='login_events')
    email = models.EmailField()
    auth_method = models.CharField(max_length=32, default='session')
    logged_in_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-logged_in_at']

    def __str__(self) -> str:
        return f'{self.email} @ {self.logged_in_at:%Y-%m-%d %H:%M:%S}'
