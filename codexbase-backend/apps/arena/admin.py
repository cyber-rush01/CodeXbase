from django.contrib import admin
from .models import BossSession, RelicAuditLedger, SkillCastEvent, UserRelic


@admin.register(BossSession)
class BossSessionAdmin(admin.ModelAdmin):
    list_display = ('id', 'user', 'target_relic', 'language', 'status', 'started_at_ms')
    list_filter = ('status', 'language', 'boss_pool')
    search_fields = ('user__email', 'target_relic__slug')


@admin.register(UserRelic)
class UserRelicAdmin(admin.ModelAdmin):
    list_display = ('user', 'relic', 'times_cast', 'unlocked_at')
    list_filter = ('relic',)
    search_fields = ('user__email', 'relic__name')


@admin.register(RelicAuditLedger)
class RelicAuditLedgerAdmin(admin.ModelAdmin):
    list_display = ('id', 'user', 'relic_name', 'boss_session', 'minted_at')
    list_filter = ('relic_name',)
    search_fields = ('user__email', 'audit_hash')


@admin.register(SkillCastEvent)
class SkillCastEventAdmin(admin.ModelAdmin):
    list_display = ('user', 'relic', 'context_type', 'mission_key', 'cast_at')
    list_filter = ('context_type', 'relic')
