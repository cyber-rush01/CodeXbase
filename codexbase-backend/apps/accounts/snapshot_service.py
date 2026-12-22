import math
from datetime import datetime, timezone
from apps.arena.models import RelicAuditLedger, UserRelic
from apps.curriculum.models import LanguageTrack, ProgressAttempt, Question, Topic
from apps.curriculum.serializers import serialize_question_for_client

RANKS = [
    (0, 'Realm Initiate'),
    (250, 'Storm Apprentice'),
    (600, 'Conduit Architect'),
    (1200, 'Grand Archmage'),
]


def compute_rank_title(xp: int, level: int, relics_count: int) -> str:
    if relics_count >= 3 or xp >= 1200 or level >= 5:
        return 'Grand Archmage'
    if relics_count >= 2 or xp >= 600 or level >= 3:
        return 'Conduit Architect'
    if relics_count >= 1 or xp >= 250 or level >= 2:
        return 'Storm Apprentice'
    return 'Realm Initiate'


def utc_today_key() -> str:
    return datetime.now(timezone.utc).strftime('%Y-%m-%d')


def utc_reset_ms() -> int:
    now = datetime.now(timezone.utc)
    tomorrow = now.replace(hour=0, minute=0, second=0, microsecond=0)
    return int(tomorrow.timestamp() * 1000) + 86_400_000


def compute_topic_level(results: list[bool]) -> int:
    if not results:
        return 1
    accuracy = sum(1 for ok in results if ok) / len(results)
    if accuracy < 0.50:
        return 1
    if accuracy < 0.80:
        return 2
    return 3


def serialize_auth_user(user) -> dict:
    return {
        'id': str(user.id),
        'email': user.email,
        'username': user.display_name,
        'createdAt': user.date_joined.isoformat(),
    }


def build_learner_snapshot(user) -> dict:
    today_key = utc_today_key()
    level = max(1, math.floor(user.xp / 250) + 1)
    next_threshold = level * 250
    xp_to_next = max(0, next_threshold - user.xp)

    attempts = list(
        ProgressAttempt.objects.filter(user=user)
        .select_related('question', 'topic')
        .order_by('-submitted_at_ms')
    )
    cleared_ids = sorted({a.question_id for a in attempts if a.cleared})
    cleared_set = set(cleared_ids)

    unlocked_relics = [
        {
            'slug': ur.relic_id,
            'unlockedAt': ur.unlocked_at.isoformat(),
            'timesCast': ur.times_cast,
        }
        for ur in UserRelic.objects.filter(user=user).order_by('unlocked_at')
    ]

    audit_ledger = [
        {
            'id': str(entry.id),
            'userId': str(user.id),
            'relicSlug': entry.relic_id,
            'relicName': entry.relic_name,
            'bossSessionId': str(entry.boss_session_id),
            'mintedAt': entry.minted_at.isoformat(),
            'auditHash': entry.audit_hash,
        }
        for entry in RelicAuditLedger.objects.filter(user=user).order_by('-minted_at')
    ]

    topics = list(Topic.objects.all().order_by('language', 'name'))
    topic_mastery = []
    for topic in topics:
        window = [a for a in attempts if a.topic_id == topic.id][:10]
        correct = sum(1 for a in window if a.passed)
        acc = round((correct / len(window)) * 100) if window else 0
        topic_mastery.append(
            {
                'topic': topic.name,
                'language': topic.language,
                'attemptsInWindow': len(window),
                'correctInWindow': correct,
                'accuracyPct': acc,
                'level': compute_topic_level([a.passed for a in window]),
            }
        )

    lesson_questions = list(Question.objects.filter(pool='lesson'))
    tracks = list(LanguageTrack.objects.all().order_by('id'))
    streaks = user.language_streaks or {}
    language_stats = []
    for track in tracks:
        track_lessons = [q for q in lesson_questions if q.language == track.id]
        cleared_lessons = sum(1 for q in track_lessons if q.id in cleared_set)
        s_info = streaks.get(track.id, {})
        language_stats.append(
            {
                'language': track.id,
                'label': track.label,
                'shortLabel': track.short_label,
                'realmName': track.realm_name,
                'totalLessons': len(track_lessons),
                'clearedLessons': cleared_lessons,
                'dailyStreak': s_info.get('dailyStreak', 0),
                'lastActiveDate': s_info.get('lastActiveDate'),
            }
        )

    ctf_questions = list(Question.objects.filter(pool='ctf_arena'))
    captured_flag_ids = [q.id for q in ctf_questions if q.id in cleared_set]

    non_py_lessons = sorted(
        [q for q in lesson_questions if q.language != 'python'],
        key=lambda q: q.id,
    )
    daily_challenge = None
    if non_py_lessons:
        day_index = int(today_key.replace('-', '')) % len(non_py_lessons)
        dq = non_py_lessons[day_index]
        lang_labels = {'sql': 'SQL', 'html_css': 'HTML & CSS', 'javascript': 'JavaScript'}
        daily_challenge = {
            'dateKey': today_key,
            'questionId': dq.id,
            'language': dq.language,
            'languageLabel': lang_labels.get(dq.language, dq.language),
            'title': dq.title,
            'topic': dq.topic.name,
            'difficulty': dq.difficulty,
            'bonusXp': 75,
            'completed': user.daily_challenge_claimed_date == today_key or dq.id in cleared_set,
            'resetsAtMs': utc_reset_ms(),
        }

    recent_activity = [
        {
            'id': f'att-{a.id}',
            'label': f"{'Cleared' if a.passed else 'Attempted'} {a.question.title}",
            'kind': 'ctf' if a.question.pool == 'ctf_arena' else 'mission',
            'passed': a.passed,
            'timestampMs': a.submitted_at_ms,
        }
        for a in attempts[:8]
    ]

    total_attempts = len(attempts)
    total_passed = sum(1 for a in attempts if a.passed)
    overall_acc = round((total_passed / total_attempts) * 100) if total_attempts else 0
    eval_level = compute_topic_level([a.passed for a in attempts[:10]])
    skill_labels = {1: 'Foundational Explorer', 2: 'Tactical Builder', 3: 'Systems Challenger'}

    attempted_topics = [tm for tm in topic_mastery if tm['attemptsInWindow'] > 0]
    weakest = min(attempted_topics, key=lambda t: t['accuracyPct'], default=None)
    strongest = max(attempted_topics, key=lambda t: t['accuracyPct'], default=None)

    today_completed = user.today_completed_count if user.today_date == today_key else 0
    goal = max(1, user.daily_goal_quests)
    milestone_awarded = user.daily_milestone_claimed_date == today_key

    # Personalized adaptive queue preview
    practice_questions = list(
        Question.objects.filter(pool__in=['adaptive_practice', 'lesson']).select_related('topic')[:6]
    )
    personalized_queue = [
        {
            'question': serialize_question_for_client(q),
            'topicLevel': eval_level,
            'topicAccuracyPct': overall_acc,
            'matchReason': f'Calibrated for Tier {eval_level} {q.topic.name} practice',
        }
        for q in practice_questions
    ]

    return {
        'userId': str(user.id),
        'email': user.email,
        'username': user.display_name,
        'rankTitle': compute_rank_title(user.xp, level, len(unlocked_relics)),
        'focusRealm': user.focus_realm,
        'bio': user.bio,
        'dailyGoalQuests': goal,
        'xp': user.xp,
        'level': level,
        'nextLevelXpThreshold': next_threshold,
        'xpToNextLevel': xp_to_next,
        'dailyStreak': user.daily_streak,
        'lastActiveDate': user.last_active_date,
        'languageStreaks': streaks,
        'todayCompletedCount': today_completed,
        'bossPassesCount': user.boss_passes_count,
        'dailyMilestoneTarget': goal,
        'dailyMilestoneBonusXp': 100,
        'dailyMilestoneMet': today_completed >= goal,
        'dailyMilestoneAwarded': milestone_awarded,
        'dailyMilestoneClaimedDate': user.daily_milestone_claimed_date,
        'dailyChallenge': daily_challenge,
        'clearedQuestionIds': cleared_ids,
        'unlockedRelics': unlocked_relics,
        'auditLedger': audit_ledger,
        'topicMastery': topic_mastery,
        'languageStats': language_stats,
        'recentAttemptsCount': total_attempts,
        'recentActivity': recent_activity,
        'ctfFlagsCaptured': len(captured_flag_ids),
        'ctfTotalFlags': len(ctf_questions) or 10,
        'capturedFlagIds': captured_flag_ids,
        'skillProfile': {
            'evaluatedSkillLevel': eval_level,
            'skillLabel': skill_labels[eval_level],
            'overallAccuracyPct': overall_acc,
            'totalAttempts': total_attempts,
            'totalPassed': total_passed,
            'weakestTopic': (
                {
                    'topic': weakest['topic'],
                    'language': weakest['language'],
                    'accuracyPct': weakest['accuracyPct'],
                    'level': weakest['level'],
                }
                if weakest
                else None
            ),
            'strongestTopic': (
                {
                    'topic': strongest['topic'],
                    'language': strongest['language'],
                    'accuracyPct': strongest['accuracyPct'],
                    'level': strongest['level'],
                }
                if strongest
                else None
            ),
        },
        'personalizedQueue': personalized_queue,
    }
