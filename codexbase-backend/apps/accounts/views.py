from django.contrib.auth import authenticate, login, logout
from django.db.models import F
from django.middleware.csrf import get_token
from django.views.decorators.csrf import ensure_csrf_cookie
from django.utils.decorators import method_decorator
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.arena.models import BossSession, RelicAuditLedger, SkillCastEvent, UserRelic
from apps.curriculum.models import ProgressAttempt
from .models import LoginEvent, User, default_language_streaks
from .snapshot_service import build_learner_snapshot, serialize_auth_user


def record_user_login(user: User, auth_method: str = 'session') -> None:
    User.objects.filter(pk=user.pk).update(login_count=F('login_count') + 1)
    LoginEvent.objects.create(user=user, email=user.email, auth_method=auth_method)


@method_decorator(ensure_csrf_cookie, name='dispatch')
class SessionStatusView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        get_token(request)
        if not request.user or not request.user.is_authenticated:
            return Response({'authenticated': False, 'user': None})
        return Response(
            {
                'authenticated': True,
                'user': serialize_auth_user(request.user),
                'snapshot': build_learner_snapshot(request.user),
            }
        )


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(
            {
                'user': serialize_auth_user(request.user),
                'snapshot': build_learner_snapshot(request.user),
            }
        )


class RegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        email = str(request.data.get('email', '')).strip().lower()
        display_name = str(request.data.get('username', '')).strip()
        password = str(request.data.get('password', ''))
        focus_realm = str(request.data.get('focusRealm', 'Full-Stack 4-Language Track')).strip()

        if not email or '@' not in email or not display_name or len(password) < 6:
            return Response(
                {'error': 'Valid email, display name, and password (6+ chars) are required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if User.objects.filter(email=email).exists():
            return Response(
                {'error': 'An account with this email already exists.'},
                status=status.HTTP_409_CONFLICT,
            )

        user = User.objects.create_user(
            username=email,
            email=email,
            password=password,
            display_name=display_name,
            focus_realm=focus_realm or 'Full-Stack 4-Language Track',
        )
        login(request, user)
        record_user_login(user, 'register')
        user.refresh_from_db()
        return Response(
            {
                'user': serialize_auth_user(user),
                'snapshot': build_learner_snapshot(user),
            },
            status=status.HTTP_201_CREATED,
        )


class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        email = str(request.data.get('email', '')).strip().lower()
        password = str(request.data.get('password', ''))
        if not email or not password:
            return Response(
                {'error': 'Email and password are required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = authenticate(request, username=email, password=password)
        if user is None:
            return Response(
                {'error': 'Invalid email or password.'},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        login(request, user)
        record_user_login(user, 'session')
        user.refresh_from_db()
        return Response(
            {
                'user': serialize_auth_user(user),
                'snapshot': build_learner_snapshot(user),
            }
        )


class LogoutView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        logout(request)
        return Response({'ok': True})


class StateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(build_learner_snapshot(request.user))


class ProfileUpdateView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request):
        user = request.user
        data = request.data or {}
        if isinstance(data.get('username'), str) and data['username'].strip():
            user.display_name = data['username'].strip()
        if isinstance(data.get('focusRealm'), str) and data['focusRealm'].strip():
            user.focus_realm = data['focusRealm'].strip()
        if isinstance(data.get('bio'), str):
            user.bio = data['bio'].strip()
        if isinstance(data.get('dailyGoalQuests'), int):
            user.daily_goal_quests = max(1, min(20, data['dailyGoalQuests']))
        user.save()
        return Response(build_learner_snapshot(user))


class StateResetView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        user = request.user
        ProgressAttempt.objects.filter(user=user).delete()
        BossSession.objects.filter(user=user).delete()
        UserRelic.objects.filter(user=user).delete()
        RelicAuditLedger.objects.filter(user=user).delete()
        SkillCastEvent.objects.filter(user=user).delete()

        user.xp = 0
        user.daily_streak = 0
        user.last_active_date = None
        user.today_date = None
        user.today_completed_count = 0
        user.boss_passes_count = 0
        user.daily_milestone_claimed_date = None
        user.daily_challenge_claimed_date = None
        user.language_streaks = default_language_streaks()
        user.save()
        return Response(build_learner_snapshot(user))
