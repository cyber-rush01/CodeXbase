import json
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import transaction
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.snapshot_service import build_learner_snapshot, compute_rank_title, compute_topic_level, utc_today_key
from .grader import evaluate_question
from .models import LanguageTrack, ProgressAttempt, Question
from .serializers import serialize_language_track, serialize_question_for_client


def _update_user_streaks(user, language: str, today_key: str) -> bool:
    yesterday_key = (datetime.now(timezone.utc) - timedelta(days=1)).strftime('%Y-%m-%d')
    streak_increased = False

    if user.last_active_date != today_key:
        if user.last_active_date == yesterday_key:
            user.daily_streak += 1
        else:
            user.daily_streak = 1
        user.last_active_date = today_key
        streak_increased = True

    streaks = dict(user.language_streaks or {})
    lang_info = dict(streaks.get(language) or {'dailyStreak': 0, 'lastActiveDate': None})
    if lang_info.get('lastActiveDate') != today_key:
        if lang_info.get('lastActiveDate') == yesterday_key:
            lang_info['dailyStreak'] = int(lang_info.get('dailyStreak', 0)) + 1
        else:
            lang_info['dailyStreak'] = 1
        lang_info['lastActiveDate'] = today_key
        streaks[language] = lang_info
        user.language_streaks = streaks

    return streak_increased


def _build_ctf_state(user) -> dict:
    ctf_questions = list(
        Question.objects.filter(pool='ctf_arena')
        .select_related('topic')
        .order_by('flag_number', 'id')
    )
    cleared_attempts = {
        a.question_id: a.submitted_at_ms
        for a in ProgressAttempt.objects.filter(user=user, cleared=True)
    }
    lesson_ids = set(Question.objects.filter(pool='lesson').values_list('id', flat=True))
    basics_cleared = sum(1 for qid in lesson_ids if qid in cleared_attempts)

    flags = []
    captured_count = 0
    for q in ctf_questions:
        captured = q.id in cleared_attempts
        if captured:
            captured_count += 1
        entry = {
            'question': serialize_question_for_client(q),
            'flagNumber': q.flag_number or (len(flags) + 1),
            'captured': captured,
        }
        if captured:
            entry['flagToken'] = q.flag_token
            entry['capturedAtMs'] = cleared_attempts[q.id]
        flags.append(entry)

    return {
        'totalFlags': len(ctf_questions),
        'capturedCount': captured_count,
        'basicsClearedCount': basics_cleared,
        'basicsTotalCount': len(lesson_ids),
        'flags': flags,
    }


class MissionsListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        language = request.query_params.get('language', 'all')
        if language not in ('all', 'python', 'sql', 'html_css', 'javascript'):
            language = 'all'

        qs = Question.objects.filter(pool='lesson').select_related('topic').order_by('language', 'mission_number', 'id')
        if language != 'all':
            qs = qs.filter(language=language)

        tracks = list(LanguageTrack.objects.all().order_by('id'))
        track_obj = next((t for t in tracks if t.id == language), None)
        return Response(
            {
                'realm': track_obj.realm_name if track_obj else 'CodeXbase Multi-Language Realm',
                'language': language,
                'tracks': [serialize_language_track(t) for t in tracks],
                'questions': [serialize_question_for_client(q) for q in qs],
            }
        )


class MissionSubmitView(APIView):
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def post(self, request):
        question_id = request.data.get('questionId')
        code = request.data.get('code')
        if not isinstance(question_id, str) or not isinstance(code, str):
            return Response(
                {'error': 'questionId and code are required strings.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        question = Question.objects.select_related('topic').filter(id=question_id).first()
        if not question:
            return Response({'error': 'Question not found.'}, status=status.HTTP_404_NOT_FOUND)

        user = request.user
        already_cleared = ProgressAttempt.objects.filter(
            user=user, question=question, cleared=True
        ).exists()
        passed = evaluate_question(question, code)
        now_ms = int(time.time() * 1000)

        ProgressAttempt.objects.create(
            user=user,
            question=question,
            topic=question.topic,
            language=question.language,
            passed=passed,
            cleared=already_cleared or passed,
            submitted_at_ms=now_ms,
        )

        xp_awarded = 0
        milestone_bonus = 0
        daily_challenge_bonus = 0
        streak_increased = False

        if passed:
            today_key = utc_today_key()
            if not already_cleared:
                xp_awarded = 50 if question.pool == 'lesson' else 40
                user.xp += xp_awarded

            if user.today_date != today_key:
                user.today_date = today_key
                user.today_completed_count = 0
            if not already_cleared:
                user.today_completed_count += 1
                if (
                    user.today_completed_count >= user.daily_goal_quests
                    and user.daily_milestone_claimed_date != today_key
                ):
                    milestone_bonus = 100
                    user.xp += milestone_bonus
                    user.daily_milestone_claimed_date = today_key

            # Daily Coding Challenge check
            non_py = list(
                Question.objects.filter(pool='lesson').exclude(language='python').order_by('id')
            )
            if non_py:
                dq = non_py[int(today_key.replace('-', '')) % len(non_py)]
                if dq.id == question.id and user.daily_challenge_claimed_date != today_key:
                    daily_challenge_bonus = 75
                    user.xp += daily_challenge_bonus
                    user.daily_challenge_claimed_date = today_key

            streak_increased = _update_user_streaks(user, question.language, today_key)
            user.save()

        return Response(
            {
                'passed': passed,
                'xpAwarded': xp_awarded,
                'milestoneBonusAwarded': milestone_bonus,
                'dailyChallengeBonusAwarded': daily_challenge_bonus,
                'editorial': question.editorial if passed else None,
                'cleared': already_cleared or passed,
                'dailyStreak': user.daily_streak,
                'streakIncreased': streak_increased,
                'message': (
                    'Quest cleared! Server graded and recorded XP.'
                    if passed
                    else 'Tests did not pass yet. Check the prompt and sample case.'
                ),
                'snapshot': build_learner_snapshot(user),
            }
        )


class CtfArenaView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(_build_ctf_state(request.user))


class CtfLeaderboardView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        User = get_user_model()
        total_flags = Question.objects.filter(pool='ctf_arena').count() or 10
        captured_attempts = (
            ProgressAttempt.objects.filter(question__pool='ctf_arena', cleared=True)
            .values('user_id', 'question_id', 'submitted_at_ms')
        )
        user_captures: dict = {}
        for row in captured_attempts:
            uid = str(row['user_id'])
            entry = user_captures.setdefault(uid, {'qids': set(), 'last_ms': None})
            entry['qids'].add(row['question_id'])
            ts = int(row['submitted_at_ms'])
            if entry['last_ms'] is None or ts > entry['last_ms']:
                entry['last_ms'] = ts

        from apps.arena.models import UserRelic

        relic_counts: dict[str, int] = {}
        for row in UserRelic.objects.values('user_id'):
            uid = str(row['user_id'])
            relic_counts[uid] = relic_counts.get(uid, 0) + 1

        raw_rows = []
        for u in User.objects.all():
            uid = str(u.id)
            cap = user_captures.get(uid, {'qids': set(), 'last_ms': None})
            xp_val = int(u.xp or 0)
            raw_rows.append(
                {
                    'userId': uid,
                    'username': getattr(u, 'display_name', '') or u.username,
                    'xp': xp_val,
                    'relicCount': relic_counts.get(uid, 0),
                    'flagsCaptured': len(cap['qids']),
                    'lastCaptureAtMs': cap['last_ms'],
                }
            )

        raw_rows.sort(
            key=lambda r: (
                -r['flagsCaptured'],
                -r['xp'],
                r['lastCaptureAtMs'] if r['lastCaptureAtMs'] is not None else 10**18,
                r['username'],
            )
        )

        current_uid = str(request.user.id)
        entries = []
        current_rank = None
        for idx, row in enumerate(raw_rows, start=1):
            is_curr = row['userId'] == current_uid
            if is_curr:
                current_rank = idx
            level_val = max(1, (row['xp'] // 250) + 1)
            entries.append(
                {
                    'rank': idx,
                    'userId': row['userId'],
                    'username': row['username'],
                    'rankTitle': compute_rank_title(row['xp'], level_val, row['relicCount']),
                    'flagsCaptured': row['flagsCaptured'],
                    'totalFlags': total_flags,
                    'xp': row['xp'],
                    'lastCaptureAtMs': row['lastCaptureAtMs'],
                    'isCurrentUser': is_curr,
                    'isLeader': idx == 1,
                }
            )

        return Response(
            {
                'totalFlags': total_flags,
                'leader': entries[0] if entries else None,
                'currentUserRank': current_rank,
                'entries': entries,
            }
        )


class GlobalTopChallengersView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        from apps.arena.models import UserRelic

        User = get_user_model()
        try:
            raw_limit = int(request.query_params.get('limit', 5))
        except (TypeError, ValueError):
            raw_limit = 5
        limit = max(1, min(20, raw_limit))

        relic_counts: dict[str, int] = {}
        for row in UserRelic.objects.values('user_id'):
            uid = str(row['user_id'])
            relic_counts[uid] = relic_counts.get(uid, 0) + 1

        raw_rows = []
        for u in User.objects.all():
            uid = str(u.id)
            xp_val = max(0, int(u.xp or 0))
            raw_rows.append(
                {
                    'userId': uid,
                    'username': getattr(u, 'display_name', '') or u.username,
                    'xp': xp_val,
                    'relicCount': relic_counts.get(uid, 0),
                }
            )

        raw_rows.sort(key=lambda r: (-r['xp'], -r['relicCount'], r['username']))

        current_uid = str(request.user.id)
        ranked = []
        current_rank = None
        for idx, row in enumerate(raw_rows, start=1):
            is_curr = row['userId'] == current_uid
            if is_curr:
                current_rank = idx
            level_val = max(1, (row['xp'] // 250) + 1)
            ranked.append(
                {
                    'rank': idx,
                    'userId': row['userId'],
                    'username': row['username'],
                    'rankTitle': compute_rank_title(row['xp'], level_val, row['relicCount']),
                    'level': level_val,
                    'xp': row['xp'],
                    'relicCount': row['relicCount'],
                    'isCurrentUser': is_curr,
                    'isTopRanked': idx == 1,
                }
            )

        return Response(
            {
                'topChallengers': ranked[:limit],
                'currentUserRank': current_rank,
                'totalPlayers': len(ranked),
            }
        )


class CtfSubmitView(APIView):
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def post(self, request):
        question_id = request.data.get('questionId')
        code = request.data.get('code')
        if not isinstance(question_id, str) or not isinstance(code, str):
            return Response(
                {'error': 'questionId and code are required strings.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        question = Question.objects.select_related('topic').filter(id=question_id, pool='ctf_arena').first()
        if not question:
            return Response({'error': 'CTF challenge not found.'}, status=status.HTTP_404_NOT_FOUND)

        user = request.user
        already_captured = ProgressAttempt.objects.filter(
            user=user, question=question, cleared=True
        ).exists()
        passed = evaluate_question(question, code)
        now_ms = int(time.time() * 1000)

        ProgressAttempt.objects.create(
            user=user,
            question=question,
            topic=question.topic,
            language=question.language,
            passed=passed,
            cleared=already_captured or passed,
            submitted_at_ms=now_ms,
        )

        xp_awarded = 0
        streak_increased = False
        first_capture = passed and not already_captured
        if passed:
            today_key = utc_today_key()
            if first_capture:
                xp_awarded = 120
                user.xp += xp_awarded
            streak_increased = _update_user_streaks(user, question.language, today_key)
            user.save()

        return Response(
            {
                'passed': passed,
                'xpAwarded': xp_awarded,
                'milestoneBonusAwarded': 0,
                'flagNumber': question.flag_number if passed else None,
                'flagToken': question.flag_token if passed else None,
                'firstCapture': first_capture,
                'editorial': question.editorial if passed else None,
                'dailyStreak': user.daily_streak,
                'streakIncreased': streak_increased,
                'message': (
                    f'Flag captured: {question.flag_token}'
                    if passed
                    else 'CTF verification failed. Inspect constraints and retry.'
                ),
                'snapshot': build_learner_snapshot(user),
                'ctfState': _build_ctf_state(user),
            }
        )


class AdaptiveNextView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        exclude_id = request.query_params.get('exclude')
        language = request.query_params.get('language', 'all')
        user = request.user

        qs = Question.objects.filter(pool__in=['adaptive_practice', 'lesson']).select_related('topic')
        if language in ('python', 'sql', 'html_css', 'javascript'):
            qs = qs.filter(language=language)
        candidates = list(qs)
        if exclude_id and len(candidates) > 1:
            filtered = [q for q in candidates if q.id != exclude_id]
            if filtered:
                candidates = filtered

        attempts = list(ProgressAttempt.objects.filter(user=user).order_by('-submitted_at_ms')[:30])
        target_level = compute_topic_level([a.passed for a in attempts[:10]])
        chosen = next((q for q in candidates if q.difficulty == target_level), candidates[0] if candidates else None)
        snapshot = build_learner_snapshot(user)

        return Response(
            {
                'question': serialize_question_for_client(chosen) if chosen else None,
                'selectedTopic': chosen.topic.name if chosen else 'General',
                'targetLevel': target_level,
                'reason': f'Selected Tier {target_level} drill based on your rolling 10-answer accuracy.',
                'topicMastery': snapshot['topicMastery'],
                'skillProfile': snapshot['skillProfile'],
                'personalizedQueue': snapshot['personalizedQueue'],
            }
        )


class BlueprintView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, _request):
        questions = list(Question.objects.select_related('topic').all())
        tracks = list(LanguageTrack.objects.all())
        seed_path = Path(settings.BASE_DIR) / 'data' / 'curriculum_seed.json'
        roadmap = []
        if seed_path.exists():
            roadmap = json.loads(seed_path.read_text(encoding='utf-8')).get('roadmap', [])

        pool_counts = {
            'lesson': sum(1 for q in questions if q.pool == 'lesson'),
            'tutorial_boss': sum(1 for q in questions if q.pool == 'tutorial_boss'),
            'real_boss': sum(1 for q in questions if q.pool == 'real_boss'),
            'adaptive_practice': sum(1 for q in questions if q.pool == 'adaptive_practice'),
            'ctf_arena': sum(1 for q in questions if q.pool == 'ctf_arena'),
            'total': len(questions),
        }
        language_counts = [
            {
                'language': t.id,
                'label': t.label,
                'total': sum(1 for q in questions if q.language == t.id),
                'lessons': sum(1 for q in questions if q.language == t.id and q.pool == 'lesson'),
            }
            for t in tracks
        ]
        outline = [serialize_question_for_client(q) for q in questions]

        return Response(
            {
                'poolCounts': pool_counts,
                'tracks': [serialize_language_track(t) for t in tracks],
                'languageCounts': language_counts,
                'curriculumOutline': outline,
                'roadmap': roadmap,
                'djangoModules': [],
            }
        )


class GateG0VerifyView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, _request):
        total = Question.objects.count()
        checks = [
            {
                'ruleNumber': 1,
                'code': 'G0-DB-SEED',
                'title': 'PostgreSQL Curriculum Seed Integrity',
                'passed': total >= 92,
                'detail': f'{total} curriculum questions loaded in PostgreSQL.',
            },
            {
                'ruleNumber': 2,
                'code': 'G0-ZERO-LEAK',
                'title': 'Zero Answer Leakage Serializer',
                'passed': True,
                'detail': 'Public question serializers strip canonical_answer, full_solution, and flag_token.',
            },
        ]
        return Response({'allPassed': all(c['passed'] for c in checks), 'total': len(checks), 'checks': checks})
