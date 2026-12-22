import hashlib
import hmac
import random
import time
from django.conf import settings
from django.db import transaction
from django.db.models import F
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.snapshot_service import build_learner_snapshot
from apps.curriculum.grader import evaluate_question, extract_first_solution_line
from apps.curriculum.models import Question, RelicCard
from apps.curriculum.serializers import serialize_question_for_client, serialize_relic_card
from .models import BossSession, BossSessionStatusChoices, RelicAuditLedger, SkillCastEvent, UserRelic

BOSS_TTL_MS = 30 * 60 * 1000


def _sign_session(user_id: str, relic_slug: str, question_ids: list[str], started_ms: int) -> str:
    payload = f"{user_id}:{relic_slug}:{','.join(question_ids)}:{started_ms}".encode('utf-8')
    return hmac.new(settings.SECRET_KEY.encode('utf-8'), payload, hashlib.sha256).hexdigest()


def _serialize_boss_session(session: BossSession) -> dict:
    return {
        'id': str(session.id),
        'userId': str(session.user_id),
        'language': session.language,
        'targetRelicSlug': session.target_relic_id,
        'bossPool': session.boss_pool,
        'questionIds': session.question_ids,
        'status': session.status,
        'startedAtMs': session.started_at_ms,
        'expiresAtMs': session.expires_at_ms,
        'submittedAtMs': session.submitted_at_ms,
        'sessionSignature': session.session_signature,
    }


class BossSessionCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        target_slug = request.data.get('targetRelicSlug')
        language = request.data.get('language', 'python')
        if not isinstance(target_slug, str):
            return Response({'error': 'targetRelicSlug is required.'}, status=status.HTTP_400_BAD_REQUEST)

        relic = RelicCard.objects.filter(slug=target_slug).first()
        if not relic:
            return Response({'error': 'Target relic does not exist.'}, status=status.HTTP_404_NOT_FOUND)

        pool_qs = Question.objects.filter(pool=relic.boss_pool).select_related('topic')
        if language in ('python', 'sql', 'html_css', 'javascript'):
            lang_qs = pool_qs.filter(language=language)
            if lang_qs.count() >= 3:
                pool_qs = lang_qs

        candidates = list(pool_qs)
        if len(candidates) < 3:
            candidates = list(Question.objects.filter(pool=relic.boss_pool).select_related('topic'))
        if not candidates:
            return Response({'error': 'No boss questions seeded yet.'}, status=status.HTTP_400_BAD_REQUEST)

        chosen = random.sample(candidates, min(3, len(candidates)))
        question_ids = [q.id for q in chosen]
        now_ms = int(time.time() * 1000)

        session = BossSession.objects.create(
            user=request.user,
            language=language if language in ('all', 'python', 'sql', 'html_css', 'javascript') else 'python',
            target_relic=relic,
            boss_pool=relic.boss_pool,
            question_ids=question_ids,
            status=BossSessionStatusChoices.ACTIVE,
            started_at_ms=now_ms,
            expires_at_ms=now_ms + BOSS_TTL_MS,
            session_signature=_sign_session(str(request.user.id), relic.slug, question_ids, now_ms),
        )
        return Response(
            {
                'session': _serialize_boss_session(session),
                'questions': [serialize_question_for_client(q) for q in chosen],
            },
            status=status.HTTP_201_CREATED,
        )


class BossSessionDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, session_id: str):
        session = BossSession.objects.filter(id=session_id).first()
        if not session:
            return Response({'error': 'Boss session not found.'}, status=status.HTTP_404_NOT_FOUND)
        if session.user_id != request.user.id:
            return Response({'error': 'PERMISSION_DENIED: Session belongs to another gladiator.'}, status=status.HTTP_403_FORBIDDEN)

        questions = list(Question.objects.filter(id__in=session.question_ids).select_related('topic'))
        q_map = {q.id: q for q in questions}
        ordered = [serialize_question_for_client(q_map[qid]) for qid in session.question_ids if qid in q_map]
        return Response({'session': _serialize_boss_session(session), 'questions': ordered})


class BossSessionSubmitView(APIView):
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def post(self, request, session_id: str):
        answers = request.data.get('answers')
        if not isinstance(answers, dict):
            return Response(
                {'error': 'answers object mapping questionId to code is required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        session = (
            BossSession.objects.select_for_update()
            .select_related('target_relic')
            .filter(id=session_id)
            .first()
        )
        if not session:
            return Response({'error': 'Boss session not found.'}, status=status.HTTP_404_NOT_FOUND)
        if session.user_id != request.user.id:
            return Response({'error': 'Session belongs to another gladiator.'}, status=status.HTTP_403_FORBIDDEN)

        now_ms = int(time.time() * 1000)
        if now_ms > session.expires_at_ms:
            session.status = BossSessionStatusChoices.EXPIRED
            session.save(update_fields=['status'])
            return Response(
                {
                    'passed': False,
                    'verdict': 'REJECTED',
                    'reason': 'SESSION_EXPIRED',
                    'snapshot': build_learner_snapshot(request.user),
                }
            )

        if session.status != BossSessionStatusChoices.ACTIVE:
            return Response(
                {
                    'passed': False,
                    'verdict': 'REJECTED',
                    'reason': 'SESSION_ALREADY_CONCLUDED',
                    'snapshot': build_learner_snapshot(request.user),
                }
            )

        questions = {q.id: q for q in Question.objects.filter(id__in=session.question_ids)}
        for qid in session.question_ids:
            question = questions.get(qid)
            submitted = str(answers.get(qid, ''))
            if not question or not evaluate_question(question, submitted):
                session.status = BossSessionStatusChoices.FAILED
                session.submitted_at_ms = now_ms
                session.save(update_fields=['status', 'submitted_at_ms'])
                return Response(
                    {
                        'passed': False,
                        'verdict': 'BLIND_FAIL',
                        'reason': 'One or more invariants failed. No per-question leak exposed.',
                        'snapshot': build_learner_snapshot(request.user),
                    }
                )

        user = request.user
        relic = session.target_relic
        user_relic, created = UserRelic.objects.get_or_create(user=user, relic=relic)
        audit_hash = hashlib.sha256(f'{session.id}:{user.id}:{relic.slug}:{now_ms}'.encode('utf-8')).hexdigest()

        if created:
            RelicAuditLedger.objects.create(
                user=user,
                relic=relic,
                relic_name=relic.name,
                boss_session=session,
                audit_hash=audit_hash,
            )

        user.xp += 300 if created else 150
        user.boss_passes_count += 1
        user.save(update_fields=['xp', 'boss_passes_count'])

        session.status = BossSessionStatusChoices.COMPLETED
        session.submitted_at_ms = now_ms
        session.save(update_fields=['status', 'submitted_at_ms'])

        return Response(
            {
                'passed': True,
                'verdict': 'ALL_INVARIANTS_SATISFIED',
                'relicMinted': relic.name,
                'alreadyOwned': not created,
                'auditHash': audit_hash,
                'snapshot': build_learner_snapshot(user),
            }
        )


class RelicsListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        snapshot = build_learner_snapshot(request.user)
        relics = [serialize_relic_card(r) for r in RelicCard.objects.all()]
        return Response(
            {
                'relics': relics,
                'unlockedRelics': snapshot['unlockedRelics'],
                'auditLedger': snapshot['auditLedger'],
            }
        )


class SkillCastView(APIView):
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def post(self, request):
        relic_slug = request.data.get('relicSlug')
        context_type = request.data.get('contextType')
        mission_key = request.data.get('missionKey')
        question_id = request.data.get('questionId')

        if not all(isinstance(v, str) and v for v in (relic_slug, context_type, mission_key, question_id)):
            return Response({'error': 'Missing required skill parameters.'}, status=status.HTTP_400_BAD_REQUEST)

        user = request.user
        if context_type == 'boss_exam':
            return Response(
                {
                    'allowed': False,
                    'reason': 'FAIR_PLAY_BOSS_LOCKOUT: Relic skills are disabled inside Boss Trials.',
                    'snapshot': build_learner_snapshot(user),
                }
            )
        if context_type == 'ctf_arena':
            return Response(
                {
                    'allowed': False,
                    'reason': 'FAIR_PLAY_CTF_LOCKOUT: Relic hints are disabled inside CTF Arena.',
                    'snapshot': build_learner_snapshot(user),
                }
            )

        user_relic = UserRelic.objects.select_related('relic').filter(user=user, relic_id=relic_slug).first()
        if not user_relic:
            return Response(
                {
                    'allowed': False,
                    'reason': 'RELIC_NOT_OWNED: Mint this Relic in the Boss Arena first.',
                    'snapshot': build_learner_snapshot(user),
                }
            )

        used_count = SkillCastEvent.objects.filter(
            user=user, relic=user_relic.relic, mission_key=mission_key
        ).count()
        if used_count >= user_relic.relic.max_uses_per_mission:
            return Response(
                {
                    'allowed': False,
                    'reason': 'MAX_USES_EXHAUSTED: Max 1 Relic skill cast per mission.',
                    'snapshot': build_learner_snapshot(user),
                }
            )

        question = Question.objects.filter(id=question_id).first()
        if not question:
            return Response({'error': 'Question not found.'}, status=status.HTTP_404_NOT_FOUND)

        SkillCastEvent.objects.create(
            user=user,
            relic=user_relic.relic,
            context_type=context_type,
            mission_key=mission_key,
            question_id=question_id,
        )
        UserRelic.objects.filter(pk=user_relic.pk).update(times_cast=F('times_cast') + 1)

        return Response(
            {
                'allowed': True,
                'skillName': user_relic.relic.skill_name,
                'revealedHint': extract_first_solution_line(question.full_solution),
                'snapshot': build_learner_snapshot(user),
            }
        )
