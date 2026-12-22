from django.urls import path
from .views import (
    LoginView,
    LogoutView,
    MeView,
    ProfileUpdateView,
    RegisterView,
    SessionStatusView,
    StateResetView,
    StateView,
)

urlpatterns = [
    path('auth/session', SessionStatusView.as_view(), name='auth-session'),
    path('auth/me', MeView.as_view(), name='auth-me'),
    path('auth/register', RegisterView.as_view(), name='auth-register'),
    path('auth/login', LoginView.as_view(), name='auth-login'),
    path('auth/logout', LogoutView.as_view(), name='auth-logout'),
    path('state', StateView.as_view(), name='learner-state'),
    path('state/reset', StateResetView.as_view(), name='learner-state-reset'),
    path('profile', ProfileUpdateView.as_view(), name='learner-profile'),
]
