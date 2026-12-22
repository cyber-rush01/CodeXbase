from django.urls import path
from .views import (
    AdaptiveNextView,
    BlueprintView,
    CtfArenaView,
    CtfLeaderboardView,
    CtfSubmitView,
    GateG0VerifyView,
    GlobalTopChallengersView,
    MissionsListView,
    MissionSubmitView,
)

urlpatterns = [
    path('missions', MissionsListView.as_view(), name='missions-list'),
    path('missions/submit', MissionSubmitView.as_view(), name='missions-submit'),
    path('ctf', CtfArenaView.as_view(), name='ctf-arena'),
    path('ctf/leaderboard', CtfLeaderboardView.as_view(), name='ctf-leaderboard'),
    path('ctf/submit', CtfSubmitView.as_view(), name='ctf-submit'),
    path('leaderboard/top-challengers', GlobalTopChallengersView.as_view(), name='global-top-challengers'),
    path('adaptive/next', AdaptiveNextView.as_view(), name='adaptive-next'),
    path('blueprint', BlueprintView.as_view(), name='blueprint'),
    path('gate-g0/verify', GateG0VerifyView.as_view(), name='gate-g0-verify'),
]
