from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models


class LanguageChoices(models.TextChoices):
    PYTHON = 'python', 'Python'
    SQL = 'sql', 'SQL'
    HTML_CSS = 'html_css', 'HTML & CSS'
    JAVASCRIPT = 'javascript', 'JavaScript'


class QuestionPoolChoices(models.TextChoices):
    LESSON = 'lesson', 'Lesson Quest'
    TUTORIAL_BOSS = 'tutorial_boss', 'Tutorial Boss'
    REAL_BOSS = 'real_boss', 'Real Boss'
    ADAPTIVE_PRACTICE = 'adaptive_practice', 'Adaptive Practice'
    CTF_ARENA = 'ctf_arena', 'CTF Arena'


class QuestionTypeChoices(models.TextChoices):
    FILL_IN = 'fill_in', 'Fill In'
    ALGORITHMIC = 'algorithmic', 'Algorithmic'


class RelicFormChoices(models.TextChoices):
    CRYSTAL = 'crystal', 'Crystal'
    PRISM = 'prism', 'Prism'
    GEAR = 'gear', 'Gear'


class RelicRarityChoices(models.TextChoices):
    UNCOMMON = 'Uncommon', 'Uncommon'
    RARE = 'Rare', 'Rare'
    EPIC = 'Epic', 'Epic'


class LanguageTrack(models.Model):
    id = models.CharField(max_length=20, primary_key=True, choices=LanguageChoices.choices)
    label = models.CharField(max_length=60)
    short_label = models.CharField(max_length=30)
    realm_name = models.CharField(max_length=80)
    description = models.TextField()

    class Meta:
        ordering = ['id']

    def __str__(self) -> str:
        return self.label


class Topic(models.Model):
    id = models.CharField(max_length=80, primary_key=True)
    slug = models.SlugField(max_length=80, unique=True)
    language = models.CharField(max_length=20, choices=LanguageChoices.choices)
    name = models.CharField(max_length=100)
    description = models.TextField(blank=True, default='')

    class Meta:
        ordering = ['language', 'name']

    def __str__(self) -> str:
        return f'{self.language}: {self.name}'


class Question(models.Model):
    id = models.CharField(max_length=40, primary_key=True)
    topic = models.ForeignKey(Topic, on_delete=models.PROTECT, related_name='questions')
    language = models.CharField(max_length=20, choices=LanguageChoices.choices)
    pool = models.CharField(max_length=30, choices=QuestionPoolChoices.choices)
    mission_number = models.PositiveSmallIntegerField(null=True, blank=True)
    mission_title = models.CharField(max_length=120, null=True, blank=True)
    flag_number = models.PositiveSmallIntegerField(null=True, blank=True)
    flag_token = models.CharField(max_length=120, null=True, blank=True)
    title = models.CharField(max_length=160)
    difficulty = models.PositiveSmallIntegerField(choices=[(1, 'Tier 1'), (2, 'Tier 2'), (3, 'Tier 3')], default=1)
    question_type = models.CharField(max_length=20, choices=QuestionTypeChoices.choices, default='fill_in')
    prompt = models.TextField()
    starter_code = models.TextField()
    sample_case = models.TextField()
    editorial = models.TextField()
    canonical_answer = models.TextField()
    accepted_variants = models.JSONField(default=list, blank=True)
    full_solution = models.TextField()
    tap_chips = models.JSONField(null=True, blank=True)
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='authored_questions',
    )
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='reviewed_questions',
    )

    class Meta:
        ordering = ['language', 'pool', 'mission_number', 'flag_number', 'id']
        indexes = [
            models.Index(fields=['language', 'pool', 'mission_number']),
            models.Index(fields=['topic', 'difficulty', 'pool']),
        ]

    def clean(self):
        if self.reviewed_by and self.author and self.reviewed_by_id == self.author_id:
            raise ValidationError('Question author cannot peer-review their own question (Gate G1 rule).')

    def __str__(self) -> str:
        return f'[{self.id}] {self.title}'


class RelicCard(models.Model):
    slug = models.SlugField(max_length=60, primary_key=True)
    name = models.CharField(max_length=80)
    form = models.CharField(max_length=20, choices=RelicFormChoices.choices, default='crystal')
    tier = models.PositiveSmallIntegerField(choices=[(1, 'Tier 1'), (2, 'Tier 2'), (3, 'Tier 3')], default=2)
    rarity = models.CharField(max_length=20, choices=RelicRarityChoices.choices, default='Uncommon')
    realm = models.CharField(max_length=100, default='Python Storm Realm')
    skill_name = models.CharField(max_length=120)
    skill_description = models.TextField()
    lore = models.TextField()
    unlock_requirement = models.CharField(max_length=220)
    boss_pool = models.CharField(
        max_length=30,
        choices=[('tutorial_boss', 'Tutorial Boss'), ('real_boss', 'Real Boss')],
        default='tutorial_boss',
    )
    max_uses_per_mission = models.PositiveSmallIntegerField(default=1)
    image_url = models.CharField(max_length=255, blank=True, default='')
    trademark_screened = models.BooleanField(default=True)
    art_ownership_confirmed = models.BooleanField(default=True)

    class Meta:
        ordering = ['tier', 'name']

    def __str__(self) -> str:
        return f'{self.name} ({self.rarity})'


class ProgressAttempt(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='progress_attempts')
    question = models.ForeignKey(Question, on_delete=models.CASCADE, related_name='attempts')
    topic = models.ForeignKey(Topic, on_delete=models.PROTECT, related_name='attempts')
    language = models.CharField(max_length=20, choices=LanguageChoices.choices)
    passed = models.BooleanField(default=False)
    cleared = models.BooleanField(default=False)
    submitted_at_ms = models.BigIntegerField()

    class Meta:
        ordering = ['-submitted_at_ms']
        indexes = [
            models.Index(fields=['user', 'topic', '-submitted_at_ms']),
            models.Index(fields=['user', 'question', 'passed']),
        ]
