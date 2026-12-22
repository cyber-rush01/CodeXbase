from django.contrib import admin
from .models import LanguageTrack, ProgressAttempt, Question, RelicCard, Topic


@admin.register(LanguageTrack)
class LanguageTrackAdmin(admin.ModelAdmin):
    list_display = ('id', 'label', 'short_label', 'realm_name')
    search_fields = ('id', 'label', 'realm_name')


@admin.register(Topic)
class TopicAdmin(admin.ModelAdmin):
    list_display = ('id', 'name', 'language', 'slug')
    list_filter = ('language',)
    search_fields = ('id', 'name', 'slug', 'description')
    prepopulated_fields = {'slug': ('name',)}


@admin.register(Question)
class QuestionAdmin(admin.ModelAdmin):
    list_display = ('id', 'title', 'language', 'pool', 'topic', 'difficulty', 'question_type')
    list_filter = ('language', 'pool', 'difficulty', 'question_type')
    search_fields = ('id', 'title', 'prompt', 'topic__name')
    autocomplete_fields = ('topic',)
    fieldsets = (
        (
            'Identity & Categorization',
            {
                'fields': (
                    'id',
                    'language',
                    'pool',
                    'topic',
                    'difficulty',
                    'question_type',
                    'mission_number',
                    'mission_title',
                    'flag_number',
                    'flag_token',
                )
            },
        ),
        (
            'Prompt & Starter Code',
            {'fields': ('title', 'prompt', 'starter_code', 'sample_case', 'tap_chips')},
        ),
        (
            'Server-Authoritative Answer Key & Peer Review',
            {
                'fields': (
                    'canonical_answer',
                    'accepted_variants',
                    'full_solution',
                    'editorial',
                    'author',
                    'reviewed_by',
                )
            },
        ),
    )


@admin.register(RelicCard)
class RelicCardAdmin(admin.ModelAdmin):
    list_display = ('slug', 'name', 'form', 'tier', 'rarity', 'boss_pool', 'skill_name')
    list_filter = ('rarity', 'tier', 'form', 'boss_pool', 'trademark_screened')
    search_fields = ('slug', 'name', 'skill_name', 'lore')
    prepopulated_fields = {'slug': ('name',)}


@admin.register(ProgressAttempt)
class ProgressAttemptAdmin(admin.ModelAdmin):
    list_display = ('user', 'question', 'language', 'passed', 'cleared', 'submitted_at_ms')
    list_filter = ('language', 'passed', 'cleared')
    search_fields = ('user__email', 'question__id', 'question__title')
    readonly_fields = ('user', 'question', 'topic', 'language', 'passed', 'cleared', 'submitted_at_ms')
