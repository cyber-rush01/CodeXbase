import { CTF_QUESTIONS } from './ctfCurriculum';
import { LANGUAGE_TRACKS, MULTI_LANG_QUESTIONS } from './multiLangCurriculum';
import type { QuestionRecord, RelicDefinition } from './types';

export { CTF_QUESTIONS, LANGUAGE_TRACKS };

export const MVP_RELICS: RelicDefinition[] = [
  {
    slug: 'storm-core',
    name: 'Storm Core',
    form: 'crystal',
    tier: 2,
    rarity: 'Uncommon',
    realm: 'Python Storm Realm',
    skillName: 'First-Line Solution Reveal',
    skillDescription:
      'Reveals the function signature and opening solution line inside Lesson Quests and Adaptive Practice. Disabled in Boss Trials.',
    lore: 'Forged from the concentrated voltage of the initial conduit breach. Emits an axiomatic harmonic pulse.',
    unlockRequirement: 'Pass Tutorial Boss (3 random questions from 8-question pool)',
    bossPool: 'tutorial_boss',
    maxUsesPerMission: 1,
    imageUrl: '/src/assets/images/relic_storm_core_1794898022941.jpg',
    trademarkScreened: true,
    artOwnershipConfirmed: true,
  },
  {
    slug: 'tide-prism',
    name: 'Tide Prism',
    form: 'prism',
    tier: 3,
    rarity: 'Rare',
    realm: 'Python Storm Realm',
    skillName: 'Execution Trajectory Hint',
    skillDescription:
      'Highlights the core algorithmic invariant and opening structure for Lesson and Practice challenges. Disabled in Boss Trials.',
    lore: 'Resonates with hydro-dynamic memory streams, buffering algorithmic throughput across sliding windows.',
    unlockRequirement: 'Pass Real Boss Trial (Tier 3 hardened pool)',
    bossPool: 'real_boss',
    maxUsesPerMission: 1,
    imageUrl: '/src/assets/images/relic_tide_prism_1794898023102.jpg',
    trademarkScreened: true,
    artOwnershipConfirmed: true,
  },
  {
    slug: 'ember-gear',
    name: 'Ember Gear',
    form: 'gear',
    tier: 3,
    rarity: 'Epic',
    realm: 'Python Storm Realm',
    skillName: 'Kinetic Recursion Primer',
    skillDescription:
      'Exposes the opening state initialization and loop boundary for complex challenges in Practice mode. Disabled in Boss Trials.',
    lore: 'Rotates at deterministic frequencies, converting recursion overhead into linear momentum.',
    unlockRequirement: 'Pass Real Boss Trial (Tier 3 hardened pool)',
    bossPool: 'real_boss',
    maxUsesPerMission: 1,
    imageUrl: '/src/assets/images/relic_ember_gear_1794898023291.jpg',
    trademarkScreened: true,
    artOwnershipConfirmed: true,
  },
];

const PYTHON_MVP_RAW: Omit<QuestionRecord, 'language'>[] = [
  // ===========================================================================
  // POOL 1: LESSON QUESTS (16 Questions across 8 Missions)
  // ===========================================================================
  {
    id: 'PY-LQ-01',
    pool: 'lesson',
    missionNumber: 1,
    missionTitle: 'The Storm Conduit',
    title: 'Type Cast Telemetry Stream',
    topic: 'Variables & Casting',
    difficulty: 1,
    questionType: 'fill_in',
    prompt:
      'Telemetry packets arrive as string sensor values. Complete `calibrate_signal(raw_signal: str) -> int` to cast `raw_signal` to an integer and multiply by calibration factor `8`.',
    starterCode: 'def calibrate_signal(raw_signal: str) -> int:\n    return ',
    sampleCase: 'calibrate_signal("12") -> 96',
    editorial:
      'Python int() converts base-10 numerical strings. Multiplying by 8 calculates the baseline mana conduit flow rate.',
    canonicalAnswer: 'def calibrate_signal(raw_signal: str) -> int:\n    return int(raw_signal) * 8',
    acceptedVariants: [
      'def calibrate_signal(raw_signal: str) -> int:\n    return int(float(raw_signal)) * 8',
      'def calibrate_signal(raw_signal: str) -> int:\n    return int(raw_signal) << 3',
      'return int(raw_signal) * 8',
    ],
    fullSolution: 'def calibrate_signal(raw_signal: str) -> int:\n    return int(raw_signal) * 8',
    tapChips: ['def calibrate_signal(raw_signal: str) -> int:', 'return int(raw_signal) * 8'],
  },
  {
    id: 'PY-LQ-02',
    pool: 'lesson',
    missionNumber: 1,
    missionTitle: 'The Storm Conduit',
    title: 'F-String Power Diagnostic',
    topic: 'Variables & Casting',
    difficulty: 1,
    questionType: 'fill_in',
    prompt:
      'Given `core_name: str` and `voltage: float`, return an interpolated diagnostic string matching `"[CORE_NAME] OPERATING AT {voltage:.2f}V"`.',
    starterCode: 'def format_diagnostic(core_name: str, voltage: float) -> str:\n    return ',
    sampleCase: 'format_diagnostic("alpha", 14.285) -> "[ALPHA] OPERATING AT 14.29V"',
    editorial:
      'F-strings allow inline `.upper()` transformations alongside fixed-point precision format specifiers (`:.2f`).',
    canonicalAnswer:
      'def format_diagnostic(core_name: str, voltage: float) -> str:\n    return f"[{core_name.upper()}] OPERATING AT {voltage:.2f}V"',
    acceptedVariants: [
      'def format_diagnostic(core_name: str, voltage: float) -> str:\n    return "[{}] OPERATING AT {:.2f}V".format(core_name.upper(), voltage)',
      'return f"[{core_name.upper()}] OPERATING AT {voltage:.2f}V"',
    ],
    fullSolution:
      'def format_diagnostic(core_name: str, voltage: float) -> str:\n    return f"[{core_name.upper()}] OPERATING AT {voltage:.2f}V"',
    tapChips: [
      'def format_diagnostic(core_name: str, voltage: float) -> str:',
      'return f"[{core_name.upper()}] OPERATING AT {voltage:.2f}V"',
    ],
  },
  {
    id: 'PY-LQ-03',
    pool: 'lesson',
    missionNumber: 2,
    missionTitle: 'Conduit Branching',
    title: 'Pressure Threshold Sentry',
    topic: 'Conditionals',
    difficulty: 1,
    questionType: 'algorithmic',
    prompt:
      'If `psi` exceeds `1200`, return `"CRITICAL"`. If between `800` and `1200` inclusive, return `"STABLE"`. Otherwise return `"UNDERCURRENT"`.',
    starterCode: 'def inspect_pressure(psi: int) -> str:\n    ',
    sampleCase: 'inspect_pressure(800) -> "STABLE"',
    editorial:
      'Ordered guard clauses evaluate the upper bound first so the `elif psi >= 800` branch cleanly captures `[800, 1200]`.',
    canonicalAnswer:
      'def inspect_pressure(psi: int) -> str:\n    if psi > 1200:\n        return "CRITICAL"\n    elif psi >= 800:\n        return "STABLE"\n    return "UNDERCURRENT"',
    acceptedVariants: [
      'def inspect_pressure(psi: int) -> str:\n    return "CRITICAL" if psi > 1200 else ("STABLE" if psi >= 800 else "UNDERCURRENT")',
      'def inspect_pressure(psi: int) -> str:\n    if psi > 1200:\n        return "CRITICAL"\n    if psi >= 800:\n        return "STABLE"\n    return "UNDERCURRENT"',
    ],
    fullSolution:
      'def inspect_pressure(psi: int) -> str:\n    if psi > 1200:\n        return "CRITICAL"\n    elif psi >= 800:\n        return "STABLE"\n    return "UNDERCURRENT"',
    tapChips: [
      'def inspect_pressure(psi: int) -> str:',
      'if psi > 1200: return "CRITICAL"',
      'elif psi >= 800: return "STABLE"',
      'return "UNDERCURRENT"',
    ],
  },
  {
    id: 'PY-LQ-04',
    pool: 'lesson',
    missionNumber: 2,
    missionTitle: 'Conduit Branching',
    title: 'Multi-Flag Gateway Verification',
    topic: 'Conditionals',
    difficulty: 1,
    questionType: 'fill_in',
    prompt:
      'Return `True` only if `is_admin` is True OR (`clearance_level >= 4` and `has_cipher_key` is True).',
    starterCode:
      'def can_access_gate(is_admin: bool, clearance_level: int, has_cipher_key: bool) -> bool:\n    return ',
    sampleCase: 'can_access_gate(False, 4, True) -> True',
    editorial:
      'Python operator precedence binds `and` tighter than `or`, but explicit parentheses make security predicates unambiguous.',
    canonicalAnswer:
      'def can_access_gate(is_admin: bool, clearance_level: int, has_cipher_key: bool) -> bool:\n    return is_admin or (clearance_level >= 4 and has_cipher_key)',
    acceptedVariants: [
      'def can_access_gate(is_admin: bool, clearance_level: int, has_cipher_key: bool) -> bool:\n    return bool(is_admin or (clearance_level >= 4 and has_cipher_key))',
      'return is_admin or (clearance_level >= 4 and has_cipher_key)',
    ],
    fullSolution:
      'def can_access_gate(is_admin: bool, clearance_level: int, has_cipher_key: bool) -> bool:\n    return is_admin or (clearance_level >= 4 and has_cipher_key)',
    tapChips: [
      'def can_access_gate(is_admin: bool, clearance_level: int, has_cipher_key: bool) -> bool:',
      'return is_admin or (clearance_level >= 4 and has_cipher_key)',
    ],
  },
  {
    id: 'PY-LQ-05',
    pool: 'lesson',
    missionNumber: 3,
    missionTitle: 'Arcane Sequences',
    title: 'Memory Buffer Tail Slice',
    topic: 'Lists & Slicing',
    difficulty: 1,
    questionType: 'fill_in',
    prompt: 'Extract the last `k` memory frames from list `frames` in chronological order. Return `[]` if `k <= 0`.',
    starterCode: 'def extract_recent_frames(frames: list[int], k: int) -> list[int]:\n    return ',
    sampleCase: 'extract_recent_frames([10, 20, 30, 40, 50], 3) -> [30, 40, 50]',
    editorial: 'Negative slice bounds (`frames[-k:]`) handle tail extraction cleanly; guarding `k > 0` prevents returning the whole list for `k = 0`.',
    canonicalAnswer:
      'def extract_recent_frames(frames: list[int], k: int) -> list[int]:\n    return frames[-k:] if k > 0 else []',
    acceptedVariants: [
      'def extract_recent_frames(frames: list[int], k: int) -> list[int]:\n    return frames[-k:]',
      'return frames[-k:] if k > 0 else []',
    ],
    fullSolution:
      'def extract_recent_frames(frames: list[int], k: int) -> list[int]:\n    return frames[-k:] if k > 0 else []',
    tapChips: [
      'def extract_recent_frames(frames: list[int], k: int) -> list[int]:',
      'return frames[-k:] if k > 0 else []',
    ],
  },
  {
    id: 'PY-LQ-06',
    pool: 'lesson',
    missionNumber: 3,
    missionTitle: 'Arcane Sequences',
    title: 'Resonant Frequency Inversion',
    topic: 'Lists & Slicing',
    difficulty: 1,
    questionType: 'algorithmic',
    prompt: 'Reverse the list of frequency impulses without mutating the original input array `impulses`.',
    starterCode: 'def reverse_frequencies(impulses: list[int]) -> list[int]:\n    return ',
    sampleCase: 'reverse_frequencies([1, 5, 9]) -> [9, 5, 1]',
    editorial: 'Slice step `::-1` allocates a reversed shallow copy without mutating the caller list.',
    canonicalAnswer:
      'def reverse_frequencies(impulses: list[int]) -> list[int]:\n    return impulses[::-1]',
    acceptedVariants: [
      'def reverse_frequencies(impulses: list[int]) -> list[int]:\n    return list(reversed(impulses))',
      'return impulses[::-1]',
    ],
    fullSolution:
      'def reverse_frequencies(impulses: list[int]) -> list[int]:\n    return impulses[::-1]',
    tapChips: ['def reverse_frequencies(impulses: list[int]) -> list[int]:', 'return impulses[::-1]'],
  },
  {
    id: 'PY-LQ-07',
    pool: 'lesson',
    missionNumber: 4,
    missionTitle: 'Loop Synapses',
    title: 'Energy Harvester Accumulator',
    topic: 'Loops & Comprehensions',
    difficulty: 1,
    questionType: 'algorithmic',
    prompt: 'Sum all positive energy values in `readings`, skipping any corrupted negative noise spikes.',
    starterCode: 'def harvest_energy(readings: list[int]) -> int:\n    return ',
    sampleCase: 'harvest_energy([12, -4, 0, 25, -19, 8]) -> 45',
    editorial: 'A filtered generator inside `sum()` computes positive totals in O(N) time and O(1) auxiliary space.',
    canonicalAnswer:
      'def harvest_energy(readings: list[int]) -> int:\n    return sum(val for val in readings if val > 0)',
    acceptedVariants: [
      'def harvest_energy(readings: list[int]) -> int:\n    return sum(x for x in readings if x > 0)',
      'def harvest_energy(readings: list[int]) -> int:\n    return sum(filter(lambda x: x > 0, readings))',
    ],
    fullSolution:
      'def harvest_energy(readings: list[int]) -> int:\n    return sum(val for val in readings if val > 0)',
    tapChips: [
      'def harvest_energy(readings: list[int]) -> int:',
      'return sum(val for val in readings if val > 0)',
    ],
  },
  {
    id: 'PY-LQ-08',
    pool: 'lesson',
    missionNumber: 4,
    missionTitle: 'Loop Synapses',
    title: 'Count Passing Scores',
    topic: 'Loops & Comprehensions',
    difficulty: 1,
    questionType: 'algorithmic',
    prompt: 'Count how many numbers in `scores` are greater than or equal to `limit`.',
    starterCode: 'def count_passing(scores: list[int], limit: int = 70) -> int:\n    ',
    sampleCase: 'count_passing([55, 70, 82, 64, 90], 70) -> 3',
    editorial: 'A `for` loop with a simple `total += 1` counter or `sum(1 for s in scores if s >= limit)` counts matching values clearly.',
    canonicalAnswer:
      'def count_passing(scores: list[int], limit: int = 70) -> int:\n    total = 0\n    for s in scores:\n        if s >= limit:\n            total += 1\n    return total',
    acceptedVariants: [
      'def count_passing(scores: list[int], limit: int = 70) -> int:\n    return sum(1 for s in scores if s >= limit)',
      'def count_passing(scores: list[int], limit: int = 70) -> int:\n    return len([s for s in scores if s >= limit])',
    ],
    fullSolution:
      'def count_passing(scores: list[int], limit: int = 70) -> int:\n    total = 0\n    for s in scores:\n        if s >= limit:\n            total += 1\n    return total',
    tapChips: [
      'def count_passing(scores: list[int], limit: int = 70) -> int:',
      'total = 0',
      'for s in scores:',
      'if s >= limit: total += 1',
      'return total',
    ],
  },
  {
    id: 'PY-LQ-09',
    pool: 'lesson',
    missionNumber: 5,
    missionTitle: 'Lexical Vaults',
    title: 'Rune Frequency Registry',
    topic: 'Dictionaries',
    difficulty: 1,
    questionType: 'algorithmic',
    prompt: 'Count the occurrence of each glyph character in string `glyph_stream`. Return a `dict[str, int]`.',
    starterCode: 'def count_glyphs(glyph_stream: str) -> dict[str, int]:\n    ',
    sampleCase: 'count_glyphs("ABBAA") -> {"A": 3, "B": 2}',
    editorial: '`dict.get(ch, 0) + 1` or `collections.Counter` builds frequency registries in linear time.',
    canonicalAnswer:
      'def count_glyphs(glyph_stream: str) -> dict[str, int]:\n    counts = {}\n    for ch in glyph_stream:\n        counts[ch] = counts.get(ch, 0) + 1\n    return counts',
    acceptedVariants: [
      'from collections import Counter\ndef count_glyphs(glyph_stream: str) -> dict[str, int]:\n    return dict(Counter(glyph_stream))',
    ],
    fullSolution:
      'def count_glyphs(glyph_stream: str) -> dict[str, int]:\n    counts = {}\n    for ch in glyph_stream:\n        counts[ch] = counts.get(ch, 0) + 1\n    return counts',
  },
  {
    id: 'PY-LQ-10',
    pool: 'lesson',
    missionNumber: 5,
    missionTitle: 'Lexical Vaults',
    title: 'Safe Dictionary Role Lookup',
    topic: 'Dictionaries',
    difficulty: 1,
    questionType: 'fill_in',
    prompt:
      'Return the role string for `user_id` from `roles` using `.get()`, defaulting to `"GUEST"` if missing.',
    starterCode: 'def get_user_role(roles: dict[str, str], user_id: str) -> str:\n    return ',
    sampleCase: 'get_user_role({"u1": "ADMIN"}, "u2") -> "GUEST"',
    editorial: '`dict.get(key, default)` avoids `KeyError` when an optional key is absent.',
    canonicalAnswer:
      'def get_user_role(roles: dict[str, str], user_id: str) -> str:\n    return roles.get(user_id, "GUEST")',
    acceptedVariants: [
      'def get_user_role(roles: dict[str, str], user_id: str) -> str:\n    return roles[user_id] if user_id in roles else "GUEST"',
      'return roles.get(user_id, "GUEST")',
    ],
    fullSolution:
      'def get_user_role(roles: dict[str, str], user_id: str) -> str:\n    return roles.get(user_id, "GUEST")',
    tapChips: [
      'def get_user_role(roles: dict[str, str], user_id: str) -> str:',
      'return roles.get(user_id, "GUEST")',
    ],
  },
  {
    id: 'PY-LQ-11',
    pool: 'lesson',
    missionNumber: 6,
    missionTitle: 'Tuples & Sets Basics',
    title: 'Format Coordinate Tuple',
    topic: 'Tuples & Sets',
    difficulty: 1,
    questionType: 'fill_in',
    prompt: 'Unpack a `(x, y)` integer tuple `point` and return the formatted string `f"X:{x},Y:{y}"`.',
    starterCode: 'def format_point(point: tuple[int, int]) -> str:\n    x, y = point\n    return ',
    sampleCase: 'format_point((4, 9)) -> "X:4,Y:9"',
    editorial: 'Tuple unpacking assigns `x` and `y` cleanly in one readable statement.',
    canonicalAnswer:
      'def format_point(point: tuple[int, int]) -> str:\n    x, y = point\n    return f"X:{x},Y:{y}"',
    acceptedVariants: [
      'def format_point(point: tuple[int, int]) -> str:\n    return f"X:{point[0]},Y:{point[1]}"',
      'return f"X:{x},Y:{y}"',
    ],
    fullSolution:
      'def format_point(point: tuple[int, int]) -> str:\n    x, y = point\n    return f"X:{x},Y:{y}"',
    tapChips: ['def format_point(point: tuple[int, int]) -> str:', 'x, y = point', 'return f"X:{x},Y:{y}"'],
  },
  {
    id: 'PY-LQ-12',
    pool: 'lesson',
    missionNumber: 6,
    missionTitle: 'Tuples & Sets Basics',
    title: 'Sorted Unique Items',
    topic: 'Tuples & Sets',
    difficulty: 1,
    questionType: 'fill_in',
    prompt: 'Remove duplicate strings from `tags` and return them as a sorted list.',
    starterCode: 'def unique_tags(tags: list[str]) -> list[str]:\n    return ',
    sampleCase: 'unique_tags(["sql", "py", "sql"]) -> ["py", "sql"]',
    editorial: 'Wrapping a list in `set()` removes duplicates, and `sorted()` returns an ordered list.',
    canonicalAnswer:
      'def unique_tags(tags: list[str]) -> list[str]:\n    return sorted(set(tags))',
    acceptedVariants: [
      'def unique_tags(tags: list[str]) -> list[str]:\n    return sorted(list(set(tags)))',
      'return sorted(set(tags))',
    ],
    fullSolution:
      'def unique_tags(tags: list[str]) -> list[str]:\n    return sorted(set(tags))',
    tapChips: ['def unique_tags(tags: list[str]) -> list[str]:', 'return sorted(set(tags))'],
  },
  {
    id: 'PY-LQ-13',
    pool: 'lesson',
    missionNumber: 7,
    missionTitle: 'Functions & Gentle Recursion',
    title: 'Greeting Badge Helper',
    topic: 'Variables & Casting',
    difficulty: 1,
    questionType: 'fill_in',
    prompt:
      'Return a friendly greeting string `f"[{role}] Welcome, {name}!"` with default `role = "Initiate"`.',
    starterCode: 'def greet_learner(name: str, role: str = "Initiate") -> str:\n    return ',
    sampleCase: 'greet_learner("Nova") -> "[Initiate] Welcome, Nova!"',
    editorial: 'Default parameter values let callers omit optional arguments without losing clarity.',
    canonicalAnswer:
      'def greet_learner(name: str, role: str = "Initiate") -> str:\n    return f"[{role}] Welcome, {name}!"',
    acceptedVariants: [
      'return f"[{role}] Welcome, {name}!"',
    ],
    fullSolution:
      'def greet_learner(name: str, role: str = "Initiate") -> str:\n    return f"[{role}] Welcome, {name}!"',
    tapChips: [
      'def greet_learner(name: str, role: str = "Initiate") -> str:',
      'return f"[{role}] Welcome, {name}!"',
    ],
  },
  {
    id: 'PY-LQ-14',
    pool: 'lesson',
    missionNumber: 7,
    missionTitle: 'Functions & Gentle Recursion',
    title: 'Recursive Sum 1 to N',
    topic: 'Recursion',
    difficulty: 2,
    questionType: 'algorithmic',
    prompt:
      'Compute the sum of integers from `1` up to `n` recursively. When `n <= 0`, return `0`.',
    starterCode: 'def sum_to_n(n: int) -> int:\n    ',
    sampleCase: 'sum_to_n(4) -> 10',
    editorial: 'Every recursive function starts with a clear base case (`n <= 0`) before calling `n + sum_to_n(n - 1)`.',
    canonicalAnswer:
      'def sum_to_n(n: int) -> int:\n    if n <= 0:\n        return 0\n    return n + sum_to_n(n - 1)',
    acceptedVariants: [
      'def sum_to_n(n: int) -> int:\n    return 0 if n <= 0 else n + sum_to_n(n - 1)',
    ],
    fullSolution:
      'def sum_to_n(n: int) -> int:\n    if n <= 0:\n        return 0\n    return n + sum_to_n(n - 1)',
    tapChips: [
      'def sum_to_n(n: int) -> int:',
      'if n <= 0: return 0',
      'return n + sum_to_n(n - 1)',
    ],
  },
  {
    id: 'PY-LQ-15',
    pool: 'lesson',
    missionNumber: 8,
    missionTitle: 'Safe Error Handling',
    title: 'Safe Integer Converter',
    topic: 'Error Handling',
    difficulty: 1,
    questionType: 'algorithmic',
    prompt:
      'Convert `raw: str` to `int` inside a `try/except ValueError` block, returning `0` if conversion fails.',
    starterCode: 'def safe_to_int(raw: str) -> int:\n    ',
    sampleCase: 'safe_to_int("42") -> 42, safe_to_int("abc") -> 0',
    editorial: 'Catching `ValueError` specifically handles non-numeric strings cleanly without crashing.',
    canonicalAnswer:
      'def safe_to_int(raw: str) -> int:\n    try:\n        return int(raw)\n    except ValueError:\n        return 0',
    acceptedVariants: [
      'def safe_to_int(raw: str) -> int:\n    try:\n        return int(raw)\n    except (ValueError, TypeError):\n        return 0',
    ],
    fullSolution:
      'def safe_to_int(raw: str) -> int:\n    try:\n        return int(raw)\n    except ValueError:\n        return 0',
    tapChips: ['def safe_to_int(raw: str) -> int:', 'try: return int(raw)', 'except ValueError: return 0'],
  },
  {
    id: 'PY-LQ-16',
    pool: 'lesson',
    missionNumber: 8,
    missionTitle: 'Safe Error Handling',
    title: 'Clean Non-Empty Username',
    topic: 'Error Handling',
    difficulty: 2,
    questionType: 'fill_in',
    prompt:
      'Strip whitespace from `name`. If empty, raise `ValueError("EMPTY_NAME")`. Otherwise return the cleaned string.',
    starterCode: 'def clean_username(name: str) -> str:\n    cleaned = name.strip()\n    ',
    sampleCase: 'clean_username("  Ada  ") -> "Ada", clean_username("   ") -> raises ValueError',
    editorial: 'Validating trimmed user input early prevents blank records from entering storage.',
    canonicalAnswer:
      'def clean_username(name: str) -> str:\n    cleaned = name.strip()\n    if not cleaned:\n        raise ValueError("EMPTY_NAME")\n    return cleaned',
    acceptedVariants: [
      'def clean_username(name: str) -> str:\n    if not name.strip():\n        raise ValueError("EMPTY_NAME")\n    return name.strip()',
    ],
    fullSolution:
      'def clean_username(name: str) -> str:\n    cleaned = name.strip()\n    if not cleaned:\n        raise ValueError("EMPTY_NAME")\n    return cleaned',
    tapChips: [
      'def clean_username(name: str) -> str:',
      'cleaned = name.strip()',
      'if not cleaned: raise ValueError("EMPTY_NAME")',
      'return cleaned',
    ],
  },

  // ===========================================================================
  // POOL 2: TUTORIAL BOSS POOL (8 Questions -> Awards Storm Core)
  // ===========================================================================
  {
    id: 'PY-TB-01',
    pool: 'tutorial_boss',
    title: 'Harmonic Sieve',
    topic: 'Boss: Conduit Invariants',
    difficulty: 2,
    questionType: 'algorithmic',
    prompt: 'Filter integer array `signals`, returning only numbers divisible by `3` or `5`, but NOT both.',
    starterCode: 'def harmonic_sieve(signals: list[int]) -> list[int]:\n    return ',
    sampleCase: 'harmonic_sieve([3, 5, 15, 7, 9]) -> [3, 5, 9]',
    editorial: 'Boolean XOR (`^`) cleanly expresses exclusive divisibility.',
    canonicalAnswer:
      'def harmonic_sieve(signals: list[int]) -> list[int]:\n    return [x for x in signals if (x % 3 == 0) ^ (x % 5 == 0)]',
    acceptedVariants: [
      'def harmonic_sieve(signals: list[int]) -> list[int]:\n    return [x for x in signals if (x % 3 == 0 or x % 5 == 0) and not (x % 15 == 0)]',
    ],
    fullSolution:
      'def harmonic_sieve(signals: list[int]) -> list[int]:\n    return [x for x in signals if (x % 3 == 0) ^ (x % 5 == 0)]',
  },
  {
    id: 'PY-TB-02',
    pool: 'tutorial_boss',
    title: 'Kinetic Surge Normalizer',
    topic: 'Boss: Conduit Invariants',
    difficulty: 2,
    questionType: 'algorithmic',
    prompt:
      'Replace negative integers in `surges` with `(left + right) // 2` using neighbors (`0` if out of bounds).',
    starterCode: 'def normalize_surges(surges: list[int]) -> list[int]:\n    ',
    sampleCase: 'normalize_surges([10, -1, 20]) -> [10, 15, 20]',
    editorial: 'Copy the slice first so neighbor reads remain deterministic across sequential updates.',
    canonicalAnswer:
      'def normalize_surges(surges: list[int]) -> list[int]:\n    res = surges[:]\n    n = len(res)\n    for i in range(n):\n        if res[i] < 0:\n            left = res[i - 1] if i > 0 else 0\n            right = surges[i + 1] if i < n - 1 else 0\n            res[i] = (left + right) // 2\n    return res',
    acceptedVariants: [
      'def normalize_surges(surges: list[int]) -> list[int]:\n    return [((surges[i-1] if i > 0 else 0) + (surges[i+1] if i < len(surges)-1 else 0)) // 2 if v < 0 else v for i, v in enumerate(surges)]',
    ],
    fullSolution:
      'def normalize_surges(surges: list[int]) -> list[int]:\n    res = surges[:]\n    n = len(res)\n    for i in range(n):\n        if res[i] < 0:\n            left = res[i - 1] if i > 0 else 0\n            right = surges[i + 1] if i < n - 1 else 0\n            res[i] = (left + right) // 2\n    return res',
  },
  {
    id: 'PY-TB-03',
    pool: 'tutorial_boss',
    title: 'Cipher Glyph Decryption',
    topic: 'Boss: Conduit Invariants',
    difficulty: 2,
    questionType: 'algorithmic',
    prompt:
      'Shift each alphabetic character in `cipher_text` forward by `shift` places modulo 26, preserving case and punctuation.',
    starterCode: 'def decrypt_glyph(cipher_text: str, shift: int) -> str:\n    ',
    sampleCase: 'decrypt_glyph("Abc!", 2) -> "Cde!"',
    editorial: 'Modulo 26 wrap-around anchored on `ord("a")` and `ord("A")` handles arbitrarily large shifts.',
    canonicalAnswer:
      'def decrypt_glyph(cipher_text: str, shift: int) -> str:\n    out = []\n    for ch in cipher_text:\n        if "a" <= ch <= "z":\n            out.append(chr((ord(ch) - ord("a") + shift) % 26 + ord("a")))\n        elif "A" <= ch <= "Z":\n            out.append(chr((ord(ch) - ord("A") + shift) % 26 + ord("A")))\n        else:\n            out.append(ch)\n    return "".join(out)',
    acceptedVariants: [],
    fullSolution:
      'def decrypt_glyph(cipher_text: str, shift: int) -> str:\n    out = []\n    for ch in cipher_text:\n        if "a" <= ch <= "z":\n            out.append(chr((ord(ch) - ord("a") + shift) % 26 + ord("a")))\n        elif "A" <= ch <= "Z":\n            out.append(chr((ord(ch) - ord("A") + shift) % 26 + ord("A")))\n        else:\n            out.append(ch)\n    return "".join(out)',
  },
  {
    id: 'PY-TB-04',
    pool: 'tutorial_boss',
    title: 'Conduit Matrix Transpose',
    topic: 'Boss: Conduit Invariants',
    difficulty: 2,
    questionType: 'algorithmic',
    prompt: 'Given an M x N matrix of integers, return its N x M transposed matrix.',
    starterCode: 'def transpose_matrix(matrix: list[list[int]]) -> list[list[int]]:\n    ',
    sampleCase: 'transpose_matrix([[1, 2, 3], [4, 5, 6]]) -> [[1, 4], [2, 5], [3, 6]]',
    editorial: '`zip(*matrix)` unpacks rows into column tuples in idiomatic Python.',
    canonicalAnswer:
      'def transpose_matrix(matrix: list[list[int]]) -> list[list[int]]:\n    if not matrix or not matrix[0]:\n        return []\n    return [list(row) for row in zip(*matrix)]',
    acceptedVariants: [
      'def transpose_matrix(matrix: list[list[int]]) -> list[list[int]]:\n    return [[matrix[j][i] for j in range(len(matrix))] for i in range(len(matrix[0]))]',
      'def transpose_matrix(matrix: list[list[int]]) -> list[list[int]]:\n    return [list(r) for r in zip(*matrix)]',
    ],
    fullSolution:
      'def transpose_matrix(matrix: list[list[int]]) -> list[list[int]]:\n    if not matrix or not matrix[0]:\n        return []\n    return [list(row) for row in zip(*matrix)]',
  },
  {
    id: 'PY-TB-05',
    pool: 'tutorial_boss',
    title: 'Run-Length Telemetry Compressor',
    topic: 'Boss: Conduit Invariants',
    difficulty: 2,
    questionType: 'algorithmic',
    prompt: 'Compress string `s` using run-length encoding (e.g. `"AAABBC"` -> `"A3B2C1"`).',
    starterCode: 'def compress_telemetry(s: str) -> str:\n    ',
    sampleCase: 'compress_telemetry("AAABBC") -> "A3B2C1"',
    editorial: 'Appending chunks to a list and joining once guarantees O(N) string assembly.',
    canonicalAnswer:
      'def compress_telemetry(s: str) -> str:\n    if not s:\n        return ""\n    res = []\n    current_char = s[0]\n    count = 1\n    for ch in s[1:]:\n        if ch == current_char:\n            count += 1\n        else:\n            res.append(f"{current_char}{count}")\n            current_char = ch\n            count = 1\n    res.append(f"{current_char}{count}")\n    return "".join(res)',
    acceptedVariants: [],
    fullSolution:
      'def compress_telemetry(s: str) -> str:\n    if not s:\n        return ""\n    res = []\n    current_char = s[0]\n    count = 1\n    for ch in s[1:]:\n        if ch == current_char:\n            count += 1\n        else:\n            res.append(f"{current_char}{count}")\n            current_char = ch\n            count = 1\n    res.append(f"{current_char}{count}")\n    return "".join(res)',
  },
  {
    id: 'PY-TB-06',
    pool: 'tutorial_boss',
    title: 'Palindromic Rune Validator',
    topic: 'Boss: Conduit Invariants',
    difficulty: 2,
    questionType: 'algorithmic',
    prompt: 'Determine if `rune_phrase` is a palindrome, ignoring non-alphanumeric characters and case.',
    starterCode: 'def is_valid_rune(rune_phrase: str) -> bool:\n    ',
    sampleCase: 'is_valid_rune("A man, a plan, a canal: Panama") -> True',
    editorial: 'Filtering with `.isalnum()` and `.lower()` normalizes arbitrary punctuation before mirror check.',
    canonicalAnswer:
      'def is_valid_rune(rune_phrase: str) -> bool:\n    clean = [ch.lower() for ch in rune_phrase if ch.isalnum()]\n    return clean == clean[::-1]',
    acceptedVariants: [
      'def is_valid_rune(rune_phrase: str) -> bool:\n    s = "".join(c.lower() for c in rune_phrase if c.isalnum())\n    return s == s[::-1]',
    ],
    fullSolution:
      'def is_valid_rune(rune_phrase: str) -> bool:\n    clean = [ch.lower() for ch in rune_phrase if ch.isalnum()]\n    return clean == clean[::-1]',
  },
  {
    id: 'PY-TB-07',
    pool: 'tutorial_boss',
    title: 'Anomaly Peak Identifier',
    topic: 'Boss: Conduit Invariants',
    difficulty: 2,
    questionType: 'algorithmic',
    prompt: 'Return all indices `i` where `heights[i]` is strictly greater than both `heights[i-1]` and `heights[i+1]`.',
    starterCode: 'def find_peaks(heights: list[int]) -> list[int]:\n    return ',
    sampleCase: 'find_peaks([1, 4, 2, 5, 3]) -> [1, 3]',
    editorial: 'Iterating from `1` to `len(heights) - 1` avoids boundary index errors naturally.',
    canonicalAnswer:
      'def find_peaks(heights: list[int]) -> list[int]:\n    return [i for i in range(1, len(heights) - 1) if heights[i] > heights[i - 1] and heights[i] > heights[i + 1]]',
    acceptedVariants: [
      'def find_peaks(heights: list[int]) -> list[int]:\n    return [i for i in range(1, len(heights) - 1) if heights[i - 1] < heights[i] > heights[i + 1]]',
    ],
    fullSolution:
      'def find_peaks(heights: list[int]) -> list[int]:\n    return [i for i in range(1, len(heights) - 1) if heights[i] > heights[i - 1] and heights[i] > heights[i + 1]]',
  },
  {
    id: 'PY-TB-08',
    pool: 'tutorial_boss',
    title: 'Mana Allocation Knapsack (Greedy)',
    topic: 'Boss: Conduit Invariants',
    difficulty: 2,
    questionType: 'algorithmic',
    prompt: 'Given item costs `costs` and total mana `budget`, return the maximum number of items acquirable.',
    starterCode: 'def max_acquired_relics(costs: list[int], budget: int) -> int:\n    ',
    sampleCase: 'max_acquired_relics([5, 2, 8, 1], 4) -> 2',
    editorial: 'Sorting costs ascending greedily maximizes item count within a fixed budget.',
    canonicalAnswer:
      'def max_acquired_relics(costs: list[int], budget: int) -> int:\n    costs_sorted = sorted(costs)\n    count = 0\n    for c in costs_sorted:\n        if budget >= c:\n            budget -= c\n            count += 1\n        else:\n            break\n    return count',
    acceptedVariants: [],
    fullSolution:
      'def max_acquired_relics(costs: list[int], budget: int) -> int:\n    costs_sorted = sorted(costs)\n    count = 0\n    for c in costs_sorted:\n        if budget >= c:\n            budget -= c\n            count += 1\n        else:\n            break\n    return count',
  },

  // ===========================================================================
  // POOL 3: REAL BOSS POOL (8 Questions -> Awards Tide Prism / Ember Gear)
  // ===========================================================================
  {
    id: 'PY-RB-01',
    pool: 'real_boss',
    title: 'Kinetic Monotonic Frame Fold',
    topic: 'Boss: Tier 3 Algorithms',
    difficulty: 3,
    questionType: 'algorithmic',
    prompt: 'Compute max values in sliding window `k` over `impulses` in O(N) amortized time using a deque.',
    starterCode: 'from collections import deque\n\ndef fold_kinetic_frames(impulses: list[int], k: int) -> list[int]:\n    ',
    sampleCase: 'fold_kinetic_frames([1, 3, -1, -3, 5, 3, 6, 7], 3) -> [3, 3, 5, 5, 6, 7]',
    editorial: 'A decreasing monotonic deque maintains the window maximum at `deq[0]` in O(N) total operations.',
    canonicalAnswer:
      'from collections import deque\ndef fold_kinetic_frames(impulses: list[int], k: int) -> list[int]:\n    deq = deque()\n    result = []\n    for i, val in enumerate(impulses):\n        if deq and deq[0] < i - k + 1:\n            deq.popleft()\n        while deq and impulses[deq[-1]] <= val:\n            deq.pop()\n        deq.append(i)\n        if i >= k - 1:\n            result.append(impulses[deq[0]])\n    return result',
    acceptedVariants: [],
    fullSolution:
      'from collections import deque\ndef fold_kinetic_frames(impulses: list[int], k: int) -> list[int]:\n    deq = deque()\n    result = []\n    for i, val in enumerate(impulses):\n        if deq and deq[0] < i - k + 1:\n            deq.popleft()\n        while deq and impulses[deq[-1]] <= val:\n            deq.pop()\n        deq.append(i)\n        if i >= k - 1:\n            result.append(impulses[deq[0]])\n    return result',
  },
  {
    id: 'PY-RB-02',
    pool: 'real_boss',
    title: 'Tide Prism Hydro-Cache (LRU)',
    topic: 'Boss: Tier 3 Algorithms',
    difficulty: 3,
    questionType: 'algorithmic',
    prompt: 'Implement an O(1) `HydroCache` LRU buffer with `get(key)` and `put(key, value)` using `OrderedDict`.',
    starterCode: 'from collections import OrderedDict\n\nclass HydroCache:\n    ',
    sampleCase: 'HydroCache(2): put(1,1), put(2,2), get(1)->1, put(3,3) evicts 2',
    editorial: '`OrderedDict.move_to_end` and `popitem(last=False)` deliver O(1) recency tracking.',
    canonicalAnswer:
      'from collections import OrderedDict\nclass HydroCache:\n    def __init__(self, capacity: int):\n        self.cap = capacity\n        self.cache = OrderedDict()\n    def get(self, key: int) -> int:\n        if key not in self.cache:\n            return -1\n        self.cache.move_to_end(key)\n        return self.cache[key]\n    def put(self, key: int, value: int) -> None:\n        if key in self.cache:\n            self.cache.move_to_end(key)\n        self.cache[key] = value\n        if len(self.cache) > self.cap:\n            self.cache.popitem(last=False)',
    acceptedVariants: [],
    fullSolution:
      'from collections import OrderedDict\nclass HydroCache:\n    def __init__(self, capacity: int):\n        self.cap = capacity\n        self.cache = OrderedDict()\n    def get(self, key: int) -> int:\n        if key not in self.cache:\n            return -1\n        self.cache.move_to_end(key)\n        return self.cache[key]\n    def put(self, key: int, value: int) -> None:\n        if key in self.cache:\n            self.cache.move_to_end(key)\n        self.cache[key] = value\n        if len(self.cache) > self.cap:\n            self.cache.popitem(last=False)',
  },
  {
    id: 'PY-RB-03',
    pool: 'real_boss',
    title: 'Reverse Linked Conduit',
    topic: 'Boss: Tier 3 Algorithms',
    difficulty: 3,
    questionType: 'algorithmic',
    prompt: 'Reverse a singly-linked list `head` iteratively in O(N) time and O(1) auxiliary space.',
    starterCode: 'def reverse_conduit(head):\n    ',
    sampleCase: '1 -> 2 -> 3 -> None  ==>  3 -> 2 -> 1 -> None',
    editorial: 'Iterative three-pointer rewiring avoids Python recursion stack limits on 50,000-node lists.',
    canonicalAnswer:
      'def reverse_conduit(head):\n    prev = None\n    curr = head\n    while curr:\n        nxt = curr.next\n        curr.next = prev\n        prev = curr\n        curr = nxt\n    return prev',
    acceptedVariants: [],
    fullSolution:
      'def reverse_conduit(head):\n    prev = None\n    curr = head\n    while curr:\n        nxt = curr.next\n        curr.next = prev\n        prev = curr\n        curr = nxt\n    return prev',
  },
  {
    id: 'PY-RB-04',
    pool: 'real_boss',
    title: 'Interval Overlap Coalescence',
    topic: 'Boss: Tier 3 Algorithms',
    difficulty: 3,
    questionType: 'algorithmic',
    prompt: 'Merge overlapping `[start, end]` intervals into non-overlapping spans sorted by start time.',
    starterCode: 'def merge_intervals(intervals: list[list[int]]) -> list[list[int]]:\n    ',
    sampleCase: 'merge_intervals([[1,3],[2,6],[8,10]]) -> [[1,6],[8,10]]',
    editorial: 'Sorting by start coordinate enables a single linear pass merging overlapping tail bounds.',
    canonicalAnswer:
      'def merge_intervals(intervals: list[list[int]]) -> list[list[int]]:\n    if not intervals:\n        return []\n    intervals.sort(key=lambda x: x[0])\n    merged = [intervals[0]]\n    for start, end in intervals[1:]:\n        if start <= merged[-1][1]:\n            merged[-1][1] = max(merged[-1][1], end)\n        else:\n            merged.append([start, end])\n    return merged',
    acceptedVariants: [],
    fullSolution:
      'def merge_intervals(intervals: list[list[int]]) -> list[list[int]]:\n    if not intervals:\n        return []\n    intervals.sort(key=lambda x: x[0])\n    merged = [intervals[0]]\n    for start, end in intervals[1:]:\n        if start <= merged[-1][1]:\n            merged[-1][1] = max(merged[-1][1], end)\n        else:\n            merged.append([start, end])\n    return merged',
  },
  {
    id: 'PY-RB-05',
    pool: 'real_boss',
    title: 'Trapped Energy Reservoir',
    topic: 'Boss: Tier 3 Algorithms',
    difficulty: 3,
    questionType: 'algorithmic',
    prompt: 'Given elevation array `height`, calculate trapped rainwater units in O(N) time and O(1) space.',
    starterCode: 'def trap_energy(height: list[int]) -> int:\n    ',
    sampleCase: 'trap_energy([0,1,0,2,1,0,1,3,2,1,2,1]) -> 6',
    editorial: 'Two inward pointers tracking `left_max` and `right_max` compute trapped columns in one pass.',
    canonicalAnswer:
      'def trap_energy(height: list[int]) -> int:\n    if not height:\n        return 0\n    left, right = 0, len(height) - 1\n    left_max, right_max = 0, 0\n    ans = 0\n    while left < right:\n        if height[left] < height[right]:\n            if height[left] >= left_max:\n                left_max = height[left]\n            else:\n                ans += left_max - height[left]\n            left += 1\n        else:\n            if height[right] >= right_max:\n                right_max = height[right]\n            else:\n                ans += right_max - height[right]\n            right -= 1\n    return ans',
    acceptedVariants: [],
    fullSolution:
      'def trap_energy(height: list[int]) -> int:\n    if not height:\n        return 0\n    left, right = 0, len(height) - 1\n    left_max, right_max = 0, 0\n    ans = 0\n    while left < right:\n        if height[left] < height[right]:\n            if height[left] >= left_max:\n                left_max = height[left]\n            else:\n                ans += left_max - height[left]\n            left += 1\n        else:\n            if height[right] >= right_max:\n                right_max = height[right]\n            else:\n                ans += right_max - height[right]\n            right -= 1\n    return ans',
  },
  {
    id: 'PY-RB-06',
    pool: 'real_boss',
    title: 'Top-K Frequent Telemetry Packets',
    topic: 'Boss: Tier 3 Algorithms',
    difficulty: 3,
    questionType: 'algorithmic',
    prompt: 'Return the `k` most frequent packet IDs from `packets` in O(N log k) time.',
    starterCode: 'import heapq\nfrom collections import Counter\n\ndef top_k_packets(packets: list[int], k: int) -> list[int]:\n    ',
    sampleCase: 'top_k_packets([1,1,1,2,2,3], 2) -> [1, 2]',
    editorial: '`heapq.nlargest` over `Counter` maintains a bounded k-heap without sorting all distinct keys.',
    canonicalAnswer:
      'import heapq\nfrom collections import Counter\ndef top_k_packets(packets: list[int], k: int) -> list[int]:\n    counts = Counter(packets)\n    return heapq.nlargest(k, counts.keys(), key=counts.get)',
    acceptedVariants: [],
    fullSolution:
      'import heapq\nfrom collections import Counter\ndef top_k_packets(packets: list[int], k: int) -> list[int]:\n    counts = Counter(packets)\n    return heapq.nlargest(k, counts.keys(), key=counts.get)',
  },
  {
    id: 'PY-RB-07',
    pool: 'real_boss',
    title: 'Cyclic Dependency Resolution',
    topic: 'Boss: Tier 3 Algorithms',
    difficulty: 3,
    questionType: 'algorithmic',
    prompt: 'Return topological task order using Kahn’s BFS algorithm; return `[]` if a cycle exists.',
    starterCode: 'from collections import deque\n\ndef resolve_dependencies(num_tasks: int, prereqs: list[list[int]]) -> list[int]:\n    ',
    sampleCase: 'resolve_dependencies(2, [[1, 0]]) -> [0, 1]',
    editorial: 'Comparing processed node count against `num_tasks` detects directed cycles reliably.',
    canonicalAnswer:
      'from collections import deque\ndef resolve_dependencies(num_tasks: int, prereqs: list[list[int]]) -> list[int]:\n    adj = [[] for _ in range(num_tasks)]\n    indegree = [0] * num_tasks\n    for dest, src in prereqs:\n        adj[src].append(dest)\n        indegree[dest] += 1\n    q = deque([i for i in range(num_tasks) if indegree[i] == 0])\n    order = []\n    while q:\n        node = q.popleft()\n        order.append(node)\n        for nxt in adj[node]:\n            indegree[nxt] -= 1\n            if indegree[nxt] == 0:\n                q.append(nxt)\n    return order if len(order) == num_tasks else []',
    acceptedVariants: [],
    fullSolution:
      'from collections import deque\ndef resolve_dependencies(num_tasks: int, prereqs: list[list[int]]) -> list[int]:\n    adj = [[] for _ in range(num_tasks)]\n    indegree = [0] * num_tasks\n    for dest, src in prereqs:\n        adj[src].append(dest)\n        indegree[dest] += 1\n    q = deque([i for i in range(num_tasks) if indegree[i] == 0])\n    order = []\n    while q:\n        node = q.popleft()\n        order.append(node)\n        for nxt in adj[node]:\n            indegree[nxt] -= 1\n            if indegree[nxt] == 0:\n                q.append(nxt)\n    return order if len(order) == num_tasks else []',
  },
  {
    id: 'PY-RB-08',
    pool: 'real_boss',
    title: 'Hyper-Matrix Monotonic Sieve',
    topic: 'Boss: Tier 3 Algorithms',
    difficulty: 3,
    questionType: 'algorithmic',
    prompt: 'Track harmonic maximums across sliding window `k` in `impulse` using a monotonic deque.',
    starterCode: 'from collections import deque\n\ndef solve_matrix(impulse: list[int], k: int) -> list[int]:\n    ',
    sampleCase: 'solve_matrix([2, 1, 5, 3], 2) -> [2, 5, 5]',
    editorial: 'Popping smaller tail indices ensures the deque front always holds the active window peak.',
    canonicalAnswer:
      'from collections import deque\ndef solve_matrix(impulse: list[int], k: int) -> list[int]:\n    deq = deque()\n    res = []\n    for i, n in enumerate(impulse):\n        while deq and impulse[deq[-1]] <= n:\n            deq.pop()\n        deq.append(i)\n        if deq[0] == i - k:\n            deq.popleft()\n        if i >= k - 1:\n            res.append(impulse[deq[0]])\n    return res',
    acceptedVariants: [],
    fullSolution:
      'from collections import deque\ndef solve_matrix(impulse: list[int], k: int) -> list[int]:\n    deq = deque()\n    res = []\n    for i, n in enumerate(impulse):\n        while deq and impulse[deq[-1]] <= n:\n            deq.pop()\n        deq.append(i)\n        if deq[0] == i - k:\n            deq.popleft()\n        if i >= k - 1:\n            res.append(impulse[deq[0]])\n    return res',
  },

  // ===========================================================================
  // POOL 4: ADAPTIVE PRACTICE VAULT (8 Questions -> Dynamic Accuracy Router)
  // ===========================================================================
  {
    id: 'PY-AP-01',
    pool: 'adaptive_practice',
    title: 'Palindrome Suffix Extractor',
    topic: 'Lists & Slicing',
    difficulty: 1,
    questionType: 'algorithmic',
    prompt: 'Return the longest suffix of string `s` that forms a valid palindrome.',
    starterCode: 'def longest_palindromic_suffix(s: str) -> str:\n    ',
    sampleCase: 'longest_palindromic_suffix("abcbaba") -> "ababa"',
    editorial: 'Scanning from index 0 finds the earliest suffix matching its reverse slice.',
    canonicalAnswer:
      'def longest_palindromic_suffix(s: str) -> str:\n    for i in range(len(s)):\n        sub = s[i:]\n        if sub == sub[::-1]:\n            return sub\n    return ""',
    acceptedVariants: [],
    fullSolution:
      'def longest_palindromic_suffix(s: str) -> str:\n    for i in range(len(s)):\n        sub = s[i:]\n        if sub == sub[::-1]:\n            return sub\n    return ""',
  },
  {
    id: 'PY-AP-02',
    pool: 'adaptive_practice',
    title: 'Nested Dict Depth Probe',
    topic: 'Recursion',
    difficulty: 2,
    questionType: 'algorithmic',
    prompt: 'Find the maximum nesting depth of dictionary `d` (empty dict -> 0, flat dict -> 1).',
    starterCode: 'def dict_depth(d: dict) -> int:\n    ',
    sampleCase: 'dict_depth({"a": {"b": 1}}) -> 2',
    editorial: 'Recursively inspects `isinstance(v, dict)` children and adds 1 for the current level.',
    canonicalAnswer:
      'def dict_depth(d: dict) -> int:\n    if not isinstance(d, dict) or not d:\n        return 0\n    max_child = 0\n    for v in d.values():\n        if isinstance(v, dict):\n            max_child = max(max_child, dict_depth(v))\n    return 1 + max_child',
    acceptedVariants: [],
    fullSolution:
      'def dict_depth(d: dict) -> int:\n    if not isinstance(d, dict) or not d:\n        return 0\n    max_child = 0\n    for v in d.values():\n        if isinstance(v, dict):\n            max_child = max(max_child, dict_depth(v))\n    return 1 + max_child',
  },
  {
    id: 'PY-AP-03',
    pool: 'adaptive_practice',
    title: 'Subarray Sum Counter (K-Sum Map)',
    topic: 'Dictionaries',
    difficulty: 2,
    questionType: 'algorithmic',
    prompt: 'Count continuous subarrays in `nums` whose sum equals `k` in O(N) time.',
    starterCode: 'def count_subarrays_with_sum(nums: list[int], k: int) -> int:\n    ',
    sampleCase: 'count_subarrays_with_sum([1, 1, 1], 2) -> 2',
    editorial: 'Seeding `prefix_counts = {0: 1}` captures subarrays starting from index 0.',
    canonicalAnswer:
      'def count_subarrays_with_sum(nums: list[int], k: int) -> int:\n    prefix_counts = {0: 1}\n    curr_sum = 0\n    total = 0\n    for n in nums:\n        curr_sum += n\n        total += prefix_counts.get(curr_sum - k, 0)\n        prefix_counts[curr_sum] = prefix_counts.get(curr_sum, 0) + 1\n    return total',
    acceptedVariants: [],
    fullSolution:
      'def count_subarrays_with_sum(nums: list[int], k: int) -> int:\n    prefix_counts = {0: 1}\n    curr_sum = 0\n    total = 0\n    for n in nums:\n        curr_sum += n\n        total += prefix_counts.get(curr_sum - k, 0)\n        prefix_counts[curr_sum] = prefix_counts.get(curr_sum, 0) + 1\n    return total',
  },
  {
    id: 'PY-AP-04',
    pool: 'adaptive_practice',
    title: 'Anagram Equivalence Grouping',
    topic: 'Dictionaries',
    difficulty: 2,
    questionType: 'algorithmic',
    prompt: 'Group a list of strings `words` into lists of anagrams.',
    starterCode: 'from collections import defaultdict\n\ndef group_anagrams(words: list[str]) -> list[list[str]]:\n    ',
    sampleCase: 'group_anagrams(["eat", "tea", "tan"]) -> [["eat", "tea"], ["tan"]]',
    editorial: 'Sorted character tuples serve as deterministic hash keys for anagram equivalence classes.',
    canonicalAnswer:
      'from collections import defaultdict\ndef group_anagrams(words: list[str]) -> list[list[str]]:\n    groups = defaultdict(list)\n    for w in words:\n        key = tuple(sorted(w))\n        groups[key].append(w)\n    return list(groups.values())',
    acceptedVariants: [],
    fullSolution:
      'from collections import defaultdict\ndef group_anagrams(words: list[str]) -> list[list[str]]:\n    groups = defaultdict(list)\n    for w in words:\n        key = tuple(sorted(w))\n        groups[key].append(w)\n    return list(groups.values())',
  },
  {
    id: 'PY-AP-05',
    pool: 'adaptive_practice',
    title: 'Binary Search Threshold Invariant',
    topic: 'Loops & Comprehensions',
    difficulty: 2,
    questionType: 'algorithmic',
    prompt: 'Return the lowest index in sorted `nums` where `nums[index] >= val`, or `len(nums)` if none.',
    starterCode: 'def lower_bound(nums: list[int], val: int) -> int:\n    ',
    sampleCase: 'lower_bound([1, 3, 5, 7], 4) -> 2',
    editorial: 'Half-open `[low, high)` bounds converge cleanly without off-by-one stalls.',
    canonicalAnswer:
      'def lower_bound(nums: list[int], val: int) -> int:\n    low, high = 0, len(nums)\n    while low < high:\n        mid = (low + high) // 2\n        if nums[mid] < val:\n            low = mid + 1\n        else:\n            high = mid\n    return low',
    acceptedVariants: [],
    fullSolution:
      'def lower_bound(nums: list[int], val: int) -> int:\n    low, high = 0, len(nums)\n    while low < high:\n        mid = (low + high) // 2\n        if nums[mid] < val:\n            low = mid + 1\n        else:\n            high = mid\n    return low',
  },
  {
    id: 'PY-AP-06',
    pool: 'adaptive_practice',
    title: 'Fast Exponential Modular Mana',
    topic: 'Loops & Comprehensions',
    difficulty: 2,
    questionType: 'algorithmic',
    prompt: 'Compute `(base ** exp) % mod` via binary exponentiation without 3-arg `pow()`.',
    starterCode: 'def fast_modular_exp(base: int, exp: int, mod: int) -> int:\n    ',
    sampleCase: 'fast_modular_exp(2, 10, 1000) -> 24',
    editorial: 'Squaring the base and reducing modulo at each bit step achieves O(log exp) runtime.',
    canonicalAnswer:
      'def fast_modular_exp(base: int, exp: int, mod: int) -> int:\n    res = 1\n    base %= mod\n    while exp > 0:\n        if exp % 2 == 1:\n            res = (res * base) % mod\n        base = (base * base) % mod\n        exp //= 2\n    return res',
    acceptedVariants: [],
    fullSolution:
      'def fast_modular_exp(base: int, exp: int, mod: int) -> int:\n    res = 1\n    base %= mod\n    while exp > 0:\n        if exp % 2 == 1:\n            res = (res * base) % mod\n        base = (base * base) % mod\n        exp //= 2\n    return res',
  },
  {
    id: 'PY-AP-07',
    pool: 'adaptive_practice',
    title: 'Longest Non-Repeating Substring',
    topic: 'Lists & Slicing',
    difficulty: 3,
    questionType: 'algorithmic',
    prompt: 'Find the length of the longest substring of `s` without repeating characters in O(N) time.',
    starterCode: 'def longest_unique_substring(s: str) -> int:\n    ',
    sampleCase: 'longest_unique_substring("abcabcbb") -> 3',
    editorial: 'Sliding window `start` jumps directly past the previous occurrence of any repeated character.',
    canonicalAnswer:
      'def longest_unique_substring(s: str) -> int:\n    last_pos = {}\n    start = 0\n    max_len = 0\n    for i, ch in enumerate(s):\n        if ch in last_pos and last_pos[ch] >= start:\n            start = last_pos[ch] + 1\n        last_pos[ch] = i\n        max_len = max(max_len, i - start + 1)\n    return max_len',
    acceptedVariants: [],
    fullSolution:
      'def longest_unique_substring(s: str) -> int:\n    last_pos = {}\n    start = 0\n    max_len = 0\n    for i, ch in enumerate(s):\n        if ch in last_pos and last_pos[ch] >= start:\n            start = last_pos[ch] + 1\n        last_pos[ch] = i\n        max_len = max(max_len, i - start + 1)\n    return max_len',
  },
  {
    id: 'PY-AP-08',
    pool: 'adaptive_practice',
    title: 'Matrix Island Cluster Count',
    topic: 'Recursion',
    difficulty: 3,
    questionType: 'algorithmic',
    prompt: 'Count the number of distinct `"1"` land islands in a 2D binary grid.',
    starterCode: 'def count_islands(grid: list[list[str]]) -> int:\n    ',
    sampleCase: 'count_islands([["1","1","0"],["0","1","0"],["0","0","1"]]) -> 2',
    editorial: 'Flood-fill DFS marks connected components so each island is counted exactly once.',
    canonicalAnswer:
      'def count_islands(grid: list[list[str]]) -> int:\n    if not grid:\n        return 0\n    rows, cols = len(grid), len(grid[0])\n    visited = set()\n    islands = 0\n    def dfs(r, c):\n        if (r, c) in visited or r < 0 or r >= rows or c < 0 or c >= cols or grid[r][c] == "0":\n            return\n        visited.add((r, c))\n        dfs(r + 1, c)\n        dfs(r - 1, c)\n        dfs(r, c + 1)\n        dfs(r, c - 1)\n    for r in range(rows):\n        for c in range(cols):\n            if grid[r][c] == "1" and (r, c) not in visited:\n                dfs(r, c)\n                islands += 1\n    return islands',
    acceptedVariants: [],
    fullSolution:
      'def count_islands(grid: list[list[str]]) -> int:\n    if not grid:\n        return 0\n    rows, cols = len(grid), len(grid[0])\n    visited = set()\n    islands = 0\n    def dfs(r, c):\n        if (r, c) in visited or r < 0 or r >= rows or c < 0 or c >= cols or grid[r][c] == "0":\n            return\n        visited.add((r, c))\n        dfs(r + 1, c)\n        dfs(r - 1, c)\n        dfs(r, c + 1)\n        dfs(r, c - 1)\n    for r in range(rows):\n        for c in range(cols):\n            if grid[r][c] == "1" and (r, c) not in visited:\n                dfs(r, c)\n                islands += 1\n    return islands',
  },
];

export const MVP_QUESTIONS: QuestionRecord[] = PYTHON_MVP_RAW.map((q) => ({
  ...q,
  language: 'python',
}));

export const ALL_CURRICULUM_QUESTIONS: QuestionRecord[] = [
  ...MVP_QUESTIONS,
  ...MULTI_LANG_QUESTIONS,
  ...CTF_QUESTIONS,
];

export interface SimpleCompletionStep {
  stepNumber: number;
  title: string;
  timeframe: string;
  summary: string;
  checklist: string[];
  skipForNow: string;
}

export const SIMPLE_COMPLETION_ROADMAP: SimpleCompletionStep[] = [
  {
    stepNumber: 1,
    title: 'Lock the Core Loop & Gate G0 First',
    timeframe: 'Week 1–2',
    summary:
      'Before building extra pages, payments, or CTF tournaments, get the 4 core Django modules working end-to-end and verified by your 13 automated Gate G0 tests.',
    checklist: [
      'Run setup_dev.sh to start PostgreSQL 16 + Django migrations',
      'Implement apps/core_loop/grader.py (quote & whitespace normalization)',
      'Implement apps/core_loop/session_service.py (30-min signed session sampling 3 of 8)',
      'Implement apps/core_loop/unlock_service.py (select_for_update atomic mint + RelicAuditLedger)',
      'Run pytest apps/core_loop/tests/test_gate_g0_acceptance.py until all 13 pass',
    ],
    skipForNow: 'Skip Firecracker VM sandboxing, Stripe webhooks, and CTF Arena until Beta works.',
  },
  {
    stepNumber: 2,
    title: 'Seed the 40 MVP Questions & 3 Relics',
    timeframe: 'Week 3',
    summary:
      'Populate the Python Storm Realm with the 40 calibrated questions (16 Lesson, 8 Tutorial Boss, 8 Real Boss, 8 Practice) and have a second reviewer verify all 16 Boss questions.',
    checklist: [
      'Load the 3 abstract Relics (Storm Core, Tide Prism, Ember Gear) via scripts/seed_database.py',
      'Enforce author != reviewed_by in Question.clean() before status = PUBLISHED',
      'Confirm every fill-in question lists at least 2 accepted normalized variants',
      'Verify adaptive engine selects rolling last-10 accuracy (<50% L1, <80% L2, >=80% L3)',
    ],
    skipForNow: 'Skip JavaScript, SQL, and HTML/CSS tracks (planned for v2.5 after Python beta).',
  },
  {
    stepNumber: 3,
    title: 'Connect the 4-Screen React Frontend',
    timeframe: 'Week 4',
    summary:
      'Keep the React client thin and untrusted: it only renders sanitized prompts, submits code to DRF endpoints, and displays the server-returned Relic or Blind Fail verdict.',
    checklist: [
      'Missions workspace: 8 Python missions + Relic skill button (disabled in Boss mode)',
      'Boss Arena: 30-min timer, 3 sampled questions, Pass/Blind-Fail verdict screen',
      'Relic Vault: Displays unlocked Storm Core, Tide Prism, Ember Gear + audit hash',
      'Adaptive Practice: Calls GET /api/v1/adaptive/next for weak-topic practice',
    ],
    skipForNow: 'Skip custom animations, Pro upgrade modals, and leaderboard cosmetics.',
  },
  {
    stepNumber: 4,
    title: 'Run the 15-Learner Beta Validation',
    timeframe: 'Week 5–6',
    summary:
      'Deploy to staging and test with 15–20 beginners from classmates or coding communities. Measure the 3 core retention signals before expanding scope.',
    checklist: [
      'Target: 70%+ finish the Tutorial Boss and earn Storm Core',
      'Target: 50%+ report collecting Relics motivates continued practice',
      'Target: 30%+ return on Day 2 without reminders',
      'Retire or rewrite any question with abnormal failure or hint spikes',
    ],
    skipForNow: 'Do not add new languages or paid Pro tiers until Day-2 retention passes.',
  },
];

export interface DjangoModuleNode {
  path: string;
  role: string;
  files: { name: string; purpose: string }[];
  snippetTitle: string;
  snippetCode: string;
}

export const DJANGO_ARCHITECTURE_NODES: DjangoModuleNode[] = [
  {
    path: 'apps/core_loop/',
    role: 'Gate G0 Server-Authoritative Grader, Boss Session & Atomic Relic Unlock',
    files: [
      { name: 'models.py', purpose: 'BossExamSession (30m TTL, signature), SessionQuestion, RelicAuditLedger' },
      { name: 'grader.py', purpose: 'GraderService.normalize_code() & multi-variant checker' },
      { name: 'session_service.py', purpose: 'Random 3-of-8 sampler, single-use nonce validation' },
      { name: 'unlock_service.py', purpose: 'Sole authorized path to mint UserRelic using select_for_update()' },
      { name: 'tests/test_gate_g0_acceptance.py', purpose: '13 automated acceptance tests blocking beta until green' },
    ],
    snippetTitle: 'apps/core_loop/unlock_service.py — Sole Atomic Relic Mint',
    snippetCode: `@transaction.atomic
def process_boss_submission(cls, session_id: str, user, answers: dict):
    session = BossSession.objects.select_for_update().get(id=session_id)
    if session.user_id != user.id:
        raise PermissionDenied("Session belongs to another gladiator.")
    if session.is_expired():
        session.status = BossSessionStatus.EXPIRED
        session.save(update_fields=["status"])
        return {"passed": False, "reason": "SESSION_EXPIRED"}
    if session.status != BossSessionStatus.ACTIVE:
        return {"passed": False, "reason": "SESSION_ALREADY_CONCLUDED"}

    # Zero-Leakage evaluation: never expose which index failed
    for q in session.questions.all():
        if not GraderService.evaluate_question(q, answers.get(str(q.id), "")):
            session.status = BossSessionStatus.FAILED
            session.save(update_fields=["status"])
            return {"passed": False, "verdict": "BLIND_FAIL"}

    RelicAuditLedger.objects.create(
        user=user,
        relic=session.target_relic,
        boss_session=session,
        audit_hash=audit_hash,
    )
    UserRelic.objects.create(user=user, relic=session.target_relic)
    session.status = BossSessionStatus.COMPLETED
    session.save(update_fields=["status"])
    return {"passed": True, "relic_minted": session.target_relic.name}`,
  },
  {
    path: 'apps/curriculum/',
    role: '40-Question MVP Bank & 2nd-Person Peer Review Workflow (Gate G1)',
    files: [
      { name: 'models.py', purpose: 'Realm, Topic, Question (canonical_answer locked server-side), clean() blocks self-review' },
      { name: 'serializers.py', purpose: 'PublicQuestionSerializer strips canonical_answer & full_solution' },
      { name: 'fixtures/mvp_40_questions.json', purpose: '16 Lesson + 8 Tutorial Boss + 8 Real Boss + 8 Practice' },
    ],
    snippetTitle: 'apps/curriculum/models.py — Peer Review & Zero-Leakage Guard',
    snippetCode: `class Question(models.Model):
    realm = models.CharField(max_length=20, choices=Realm.choices)
    difficulty = models.PositiveSmallIntegerField(choices=[(1, "Tier 1"), (2, "Tier 2"), (3, "Tier 3")])
    canonical_answer = models.TextField()
    accepted_alternatives = models.JSONField(default=list)
    status = models.CharField(max_length=20, choices=QuestionReviewStatus.choices)
    author = models.ForeignKey(User, on_delete=models.SET_NULL, null=True)
    reviewed_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, related_name="reviewed_questions")

    def clean(self):
        if self.reviewed_by and self.reviewed_by == self.author:
            raise ValidationError("Author cannot review their own question (G1 Rule).")`,
  },
  {
    path: 'apps/relics/',
    role: 'Abstract Collectible Artifacts & Fair-Play Skill Engine',
    files: [
      { name: 'models.py', purpose: 'Relic (no faces/text art), UserRelic UniqueConstraint(user, relic)' },
      { name: 'skill_engine.py', purpose: 'Enforces ownership, max 1 skill per mission, disabled in Boss & CTF' },
    ],
    snippetTitle: 'apps/relics/skill_engine.py — Fair-Play Lockout Rules',
    snippetCode: `def validate_cast(cls, user, relic, context_type: str, mission_id: str):
    if not UserRelic.objects.filter(user=user, relic=relic).exists():
        return False, "RELIC_NOT_OWNED"
    if context_type == "boss_exam":
        return False, "FAIR_PLAY_BOSS_LOCKOUT"
    if context_type == "ctf_arena":
        return False, "FAIR_PLAY_CTF_LOCKOUT"
    if mission_uses_exhausted(user, mission_id):
        return False, "MAX_USES_EXHAUSTED"
    return True, "READY"`,
  },
  {
    path: 'apps/adaptive/',
    role: 'Rolling 10-Answer Accuracy Router & 3-Day Cooldown Filter',
    files: [
      { name: 'models.py', purpose: 'UserProgressHistory, TopicMasteryLevel' },
      { name: 'engine.py', purpose: 'Computes accuracy over last 10 attempts per topic -> L1/L2/L3' },
    ],
    snippetTitle: 'apps/adaptive/engine.py — Master Plan §8 Level Formula',
    snippetCode: `def compute_topic_level(last_10_results: list[bool]) -> int:
    if not last_10_results:
        return 1
    accuracy = sum(1 for ok in last_10_results if ok) / len(last_10_results)
    if accuracy < 0.50:
        return 1
    if accuracy < 0.80:
        return 2
    return 3`,
  },
];
