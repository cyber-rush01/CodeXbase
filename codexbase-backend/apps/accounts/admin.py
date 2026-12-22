from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from .models import LoginEvent, User


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = (
        'email',
        'display_name',
        'xp',
        'daily_streak',
        'login_count',
        'last_login',
        'is_staff',
    )
    list_filter = ('is_staff', 'is_superuser', 'is_active', 'focus_realm')
    search_fields = ('email', 'display_name', 'username')
    ordering = ('-last_login', '-date_joined')

    fieldsets = (
        (None, {'fields': ('email', 'username', 'password')}),
        ('Learner Profile', {'fields': ('display_name', 'focus_realm', 'bio', 'daily_goal_quests')}),
        (
            'Progression & Logins',
            {
                'fields': (
                    'xp',
                    'daily_streak',
                    'last_active_date',
                    'today_completed_count',
                    'boss_passes_count',
                    'login_count',
                    'last_login',
                )
            },
        ),
        ('Permissions', {'fields': ('is_active', 'is_staff', 'is_superuser', 'groups', 'user_permissions')}),
    )


@admin.register(LoginEvent)
class LoginEventAdmin(admin.ModelAdmin):
    list_display = ('email', 'user', 'auth_method', 'logged_in_at')
    list_filter = ('auth_method', 'logged_in_at')
    search_fields = ('email', 'user__display_name')
    readonly_fields = ('user', 'email', 'auth_method', 'logged_in_at')

    def has_add_permission(self, request):
        return False
