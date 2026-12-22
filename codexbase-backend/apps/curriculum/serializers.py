def serialize_question_for_client(q) -> dict:
    """Zero-leakage serializer: strips canonical_answer, accepted_variants, full_solution, and flag_token."""
    data = {
        'id': q.id,
        'language': q.language,
        'pool': q.pool,
        'title': q.title,
        'topic': q.topic.name if getattr(q, 'topic', None) else q.topic_id,
        'difficulty': q.difficulty,
        'questionType': q.question_type,
        'prompt': q.prompt,
        'starterCode': q.starter_code,
        'sampleCase': q.sample_case,
    }
    if q.mission_number is not None:
        data['missionNumber'] = q.mission_number
    if q.mission_title:
        data['missionTitle'] = q.mission_title
    if q.flag_number is not None:
        data['flagNumber'] = q.flag_number
    if q.tap_chips:
        data['tapChips'] = q.tap_chips
    return data


def serialize_relic_card(relic) -> dict:
    return {
        'slug': relic.slug,
        'name': relic.name,
        'form': relic.form,
        'tier': relic.tier,
        'rarity': relic.rarity,
        'realm': relic.realm,
        'skillName': relic.skill_name,
        'skillDescription': relic.skill_description,
        'lore': relic.lore,
        'unlockRequirement': relic.unlock_requirement,
        'bossPool': relic.boss_pool,
        'maxUsesPerMission': relic.max_uses_per_mission,
        'imageUrl': relic.image_url,
        'trademarkScreened': relic.trademark_screened,
        'artOwnershipConfirmed': relic.art_ownership_confirmed,
    }


def serialize_language_track(track) -> dict:
    return {
        'id': track.id,
        'label': track.label,
        'shortLabel': track.short_label,
        'realmName': track.realm_name,
        'description': track.description,
    }
