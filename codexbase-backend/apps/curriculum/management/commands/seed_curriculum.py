import json
from pathlib import Path
from django.conf import settings
from django.core.management.base import BaseCommand
from django.utils.text import slugify
from apps.curriculum.models import LanguageTrack, Question, RelicCard, Topic


class Command(BaseCommand):
    help = 'Seeds PostgreSQL with CodeXbase tracks, topics, 92 curriculum questions, and 3 Relic cards.'

    def handle(self, *args, **options):
        seed_path = Path(settings.BASE_DIR) / 'data' / 'curriculum_seed.json'
        if not seed_path.exists():
            self.stderr.write(self.style.ERROR(f'Seed file not found: {seed_path}'))
            return

        payload = json.loads(seed_path.read_text(encoding='utf-8'))

        for track in payload.get('tracks', []):
            LanguageTrack.objects.update_or_create(
                id=track['id'],
                defaults={
                    'label': track['label'],
                    'short_label': track['shortLabel'],
                    'realm_name': track['realmName'],
                    'description': track['description'],
                },
            )

        for relic in payload.get('relics', []):
            RelicCard.objects.update_or_create(
                slug=relic['slug'],
                defaults={
                    'name': relic['name'],
                    'form': relic['form'],
                    'tier': relic['tier'],
                    'rarity': relic['rarity'],
                    'realm': relic['realm'],
                    'skill_name': relic['skillName'],
                    'skill_description': relic['skillDescription'],
                    'lore': relic['lore'],
                    'unlock_requirement': relic['unlockRequirement'],
                    'boss_pool': relic['bossPool'],
                    'max_uses_per_mission': relic['maxUsesPerMission'],
                    'image_url': relic['imageUrl'],
                    'trademark_screened': relic['trademarkScreened'],
                    'art_ownership_confirmed': relic['artOwnershipConfirmed'],
                },
            )

        for q in payload.get('questions', []):
            topic_name = q['topic']
            lang = q['language']
            topic_slug = slugify(f'{lang}-{topic_name}')
            topic, _ = Topic.objects.update_or_create(
                id=topic_slug,
                defaults={
                    'slug': topic_slug,
                    'language': lang,
                    'name': topic_name,
                    'description': f'{lang.upper()} curriculum topic: {topic_name}',
                },
            )
            Question.objects.update_or_create(
                id=q['id'],
                defaults={
                    'topic': topic,
                    'language': lang,
                    'pool': q['pool'],
                    'mission_number': q.get('missionNumber'),
                    'mission_title': q.get('missionTitle'),
                    'flag_number': q.get('flagNumber'),
                    'flag_token': q.get('flagToken'),
                    'title': q['title'],
                    'difficulty': q['difficulty'],
                    'question_type': q['questionType'],
                    'prompt': q['prompt'],
                    'starter_code': q['starterCode'],
                    'sample_case': q['sampleCase'],
                    'editorial': q['editorial'],
                    'canonical_answer': q['canonicalAnswer'],
                    'accepted_variants': q.get('acceptedVariants', []),
                    'full_solution': q['fullSolution'],
                    'tap_chips': q.get('tapChips'),
                },
            )

        self.stdout.write(
            self.style.SUCCESS(
                f"Seeded {LanguageTrack.objects.count()} tracks, "
                f"{Topic.objects.count()} topics, "
                f"{Question.objects.count()} questions, and "
                f"{RelicCard.objects.count()} relic cards."
            )
        )
