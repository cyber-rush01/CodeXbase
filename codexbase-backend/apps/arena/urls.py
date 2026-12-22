from django.urls import path
from .views import (
    BossSessionCreateView,
    BossSessionDetailView,
    BossSessionSubmitView,
    RelicsListView,
    SkillCastView,
)

urlpatterns = [
    path('boss/sessions', BossSessionCreateView.as_view(), name='boss-session-create'),
    path('boss/sessions/<uuid:session_id>', BossSessionDetailView.as_view(), name='boss-session-detail'),
    path('boss/sessions/<uuid:session_id>/submit', BossSessionSubmitView.as_view(), name='boss-session-submit'),
    path('relics', RelicsListView.as_view(), name='relics-list'),
    path('skills/cast', SkillCastView.as_view(), name='skills-cast'),
]
