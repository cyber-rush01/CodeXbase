import type { QuestionRecord } from './types';

/**
 * Dedicated Hard-Level CTF Game ("Capture 10 Flags") pool.
 * Advanced algorithmic, bitwise, SQL subquery/window, async JS, and security-hardened
 * CSS challenges live here so main Missions stay beginner-friendly and progressive.
 */
export const CTF_QUESTIONS: QuestionRecord[] = [
  {
    id: 'CTF-01',
    language: 'python',
    pool: 'ctf_arena',
    flagNumber: 1,
    flagToken: 'CODEX{FLAG_01_BITMASK_FILTER}',
    title: 'Flag 01 · Bitwise Branch Mask Filter',
    topic: 'CTF: Bitwise & Algorithms',
    difficulty: 2,
    questionType: 'fill_in',
    prompt:
      'Filter `cache_entries` to entries with `ts >= threshold_ts` and `(entry["mask"] & branch_mask) == branch_mask`. Return matching entry IDs.',
    starterCode:
      'def evaluate_branch_predicate(cache_entries: list[dict], threshold_ts: int, branch_mask: int = 0b1011) -> list[str]:\n    return ',
    sampleCase:
      "evaluate_branch_predicate([{'id': '0xFA', 'ts': 1040, 'mask': 11}], 1000) -> ['0xFA']",
    editorial:
      'Bitwise AND (`&`) verifies all required bit flags in `branch_mask` are enabled simultaneously.',
    canonicalAnswer:
      'def evaluate_branch_predicate(cache_entries: list[dict], threshold_ts: int, branch_mask: int = 0b1011) -> list[str]:\n    return [entry["id"] for entry in cache_entries if entry["ts"] >= threshold_ts and (entry["mask"] & branch_mask) == branch_mask]',
    acceptedVariants: [
      'return [e["id"] for e in cache_entries if e["ts"] >= threshold_ts and (e["mask"] & branch_mask) == branch_mask]',
    ],
    fullSolution:
      'def evaluate_branch_predicate(cache_entries: list[dict], threshold_ts: int, branch_mask: int = 0b1011) -> list[str]:\n    return [entry["id"] for entry in cache_entries if entry["ts"] >= threshold_ts and (entry["mask"] & branch_mask) == branch_mask]',
  },
  {
    id: 'CTF-02',
    language: 'python',
    pool: 'ctf_arena',
    flagNumber: 2,
    flagToken: 'CODEX{FLAG_02_PREFIX_KSUM}',
    title: 'Flag 02 · Subarray K-Sum Signal Counter',
    topic: 'CTF: Bitwise & Algorithms',
    difficulty: 2,
    questionType: 'algorithmic',
    prompt:
      'Count continuous subarrays in `nums` whose sum equals `k` in O(N) time using a prefix-sum frequency dictionary.',
    starterCode: 'def count_subarrays_with_sum(nums: list[int], k: int) -> int:\n    ',
    sampleCase: 'count_subarrays_with_sum([1, 1, 1], 2) -> 2',
    editorial:
      'Seeding `prefix_counts = {0: 1}` captures subarrays starting at index 0 in O(N) time.',
    canonicalAnswer:
      'def count_subarrays_with_sum(nums: list[int], k: int) -> int:\n    prefix_counts = {0: 1}\n    curr_sum = 0\n    total = 0\n    for n in nums:\n        curr_sum += n\n        total += prefix_counts.get(curr_sum - k, 0)\n        prefix_counts[curr_sum] = prefix_counts.get(curr_sum, 0) + 1\n    return total',
    acceptedVariants: [],
    fullSolution:
      'def count_subarrays_with_sum(nums: list[int], k: int) -> int:\n    prefix_counts = {0: 1}\n    curr_sum = 0\n    total = 0\n    for n in nums:\n        curr_sum += n\n        total += prefix_counts.get(curr_sum - k, 0)\n        prefix_counts[curr_sum] = prefix_counts.get(curr_sum, 0) + 1\n    return total',
  },
  {
    id: 'CTF-03',
    language: 'sql',
    pool: 'ctf_arena',
    flagNumber: 3,
    flagToken: 'CODEX{FLAG_03_SCALAR_SUBQUERY}',
    title: 'Flag 03 · Above-Average XP Subquery',
    topic: 'CTF: Advanced SQL',
    difficulty: 2,
    questionType: 'algorithmic',
    prompt:
      'Select `username` from `learners` whose `xp` is strictly greater than the average `xp` across all learners.',
    starterCode: 'SELECT username\nFROM learners\nWHERE xp > ',
    sampleCase: 'Scalar subquery comparing each row against AVG(xp)',
    editorial:
      'A scalar subquery `(SELECT AVG(xp) FROM learners)` evaluates the global average threshold inside `WHERE`.',
    canonicalAnswer: 'SELECT username FROM learners WHERE xp > (SELECT AVG(xp) FROM learners)',
    acceptedVariants: ['SELECT username\nFROM learners\nWHERE xp > (SELECT AVG(xp) FROM learners);'],
    fullSolution: 'SELECT username\nFROM learners\nWHERE xp > (SELECT AVG(xp) FROM learners);',
  },
  {
    id: 'CTF-04',
    language: 'sql',
    pool: 'ctf_arena',
    flagNumber: 4,
    flagToken: 'CODEX{FLAG_04_WINDOW_RANK}',
    title: 'Flag 04 · Window Rank Leaderboard Cipher',
    topic: 'CTF: Advanced SQL',
    difficulty: 3,
    questionType: 'algorithmic',
    prompt:
      'Select `username`, `xp`, and `RANK() OVER (ORDER BY xp DESC) AS rank_pos` from `learners`.',
    starterCode: 'SELECT username, xp, ',
    sampleCase: 'Uses SQL window function RANK() OVER (ORDER BY xp DESC)',
    editorial:
      'Window functions compute row-level rankings without collapsing rows like `GROUP BY`.',
    canonicalAnswer: 'SELECT username, xp, RANK() OVER (ORDER BY xp DESC) AS rank_pos FROM learners',
    acceptedVariants: [],
    fullSolution:
      'SELECT username, xp, RANK() OVER (ORDER BY xp DESC) AS rank_pos\nFROM learners;',
  },
  {
    id: 'CTF-05',
    language: 'javascript',
    pool: 'ctf_arena',
    flagNumber: 5,
    flagToken: 'CODEX{FLAG_05_ASYNC_GUARD}',
    title: 'Flag 05 · Guarded Async Fetch Shield',
    topic: 'CTF: Async & Closures',
    difficulty: 2,
    questionType: 'algorithmic',
    prompt:
      'Write `async function loadState(url)` that awaits `fetch(url)`, throws `new Error("HTTP " + res.status)` if `!res.ok`, and returns `res.json()`.',
    starterCode: 'async function loadState(url) {\n  ',
    sampleCase: 'Rejects non-2xx HTTP responses instead of silently parsing error pages',
    editorial: '`fetch()` only rejects on network failure, so checking `res.ok` guards HTTP errors.',
    canonicalAnswer:
      'async function loadState(url) {\n  const res = await fetch(url);\n  if (!res.ok) throw new Error("HTTP " + res.status);\n  return res.json();\n}',
    acceptedVariants: [
      'async function loadState(url) {\n  const res = await fetch(url);\n  if (!res.ok) {\n    throw new Error(`HTTP ${res.status}`);\n  }\n  return await res.json();\n}',
    ],
    fullSolution:
      'async function loadState(url) {\n  const res = await fetch(url);\n  if (!res.ok) throw new Error("HTTP " + res.status);\n  return res.json();\n}',
  },
  {
    id: 'CTF-06',
    language: 'javascript',
    pool: 'ctf_arena',
    flagNumber: 6,
    flagToken: 'CODEX{FLAG_06_MEMO_VAULT}',
    title: 'Flag 06 · Lexical Memoization Vault',
    topic: 'CTF: Async & Closures',
    difficulty: 3,
    questionType: 'algorithmic',
    prompt:
      'Implement `memoize(fn)` using a `new Map()` cache keyed on the first argument `arg`, checking `cache.has(arg)` before invoking `fn(arg)`.',
    starterCode: 'function memoize(fn) {\n  const cache = new Map();\n  ',
    sampleCase: 'Returns cached result on repeat calls without re-invoking fn',
    editorial: '`Map.has(arg)` distinguishes cached `0` or `undefined` values from cache misses.',
    canonicalAnswer:
      'function memoize(fn) {\n  const cache = new Map();\n  return (arg) => {\n    if (cache.has(arg)) return cache.get(arg);\n    const val = fn(arg);\n    cache.set(arg, val);\n    return val;\n  };\n}',
    acceptedVariants: [],
    fullSolution:
      'function memoize(fn) {\n  const cache = new Map();\n  return (arg) => {\n    if (cache.has(arg)) return cache.get(arg);\n    const val = fn(arg);\n    cache.set(arg, val);\n    return val;\n  };\n}',
  },
  {
    id: 'CTF-07',
    language: 'html_css',
    pool: 'ctf_arena',
    flagNumber: 7,
    flagToken: 'CODEX{FLAG_07_MOTION_GUARD}',
    title: 'Flag 07 · Auto-Fit Responsive Grid Shield',
    topic: 'CTF: Layout Hardening',
    difficulty: 2,
    questionType: 'algorithmic',
    prompt:
      'Configure `.vault-grid` with `display: grid;`, `grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));`, and `gap: 24px;`.',
    starterCode: '.vault-grid {\n  ',
    sampleCase: 'Fluid responsive grid preventing column overflow across viewports',
    editorial: '`auto-fit` with `minmax(260px, 1fr)` prevents overflow without manual breakpoints.',
    canonicalAnswer:
      '.vault-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 24px; }',
    acceptedVariants: [],
    fullSolution:
      '.vault-grid {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));\n  gap: 24px;\n}',
  },
  {
    id: 'CTF-08',
    language: 'python',
    pool: 'ctf_arena',
    flagNumber: 8,
    flagToken: 'CODEX{FLAG_08_MONOTONIC_DEQUE}',
    title: 'Flag 08 · Monotonic Sliding Window Fold',
    topic: 'CTF: Hard Systems',
    difficulty: 3,
    questionType: 'algorithmic',
    prompt:
      'Compute max values in sliding window `k` over `impulses` in O(N) amortized time using a decreasing `deque`.',
    starterCode: 'from collections import deque\n\ndef fold_kinetic_frames(impulses: list[int], k: int) -> list[int]:\n    ',
    sampleCase: 'fold_kinetic_frames([1, 3, -1, -3, 5, 3, 6, 7], 3) -> [3, 3, 5, 5, 6, 7]',
    editorial:
      'A decreasing monotonic deque keeps the active window maximum at `deq[0]` in O(N) time.',
    canonicalAnswer:
      'from collections import deque\ndef fold_kinetic_frames(impulses: list[int], k: int) -> list[int]:\n    deq = deque()\n    result = []\n    for i, val in enumerate(impulses):\n        if deq and deq[0] < i - k + 1:\n            deq.popleft()\n        while deq and impulses[deq[-1]] <= val:\n            deq.pop()\n        deq.append(i)\n        if i >= k - 1:\n            result.append(impulses[deq[0]])\n    return result',
    acceptedVariants: [],
    fullSolution:
      'from collections import deque\ndef fold_kinetic_frames(impulses: list[int], k: int) -> list[int]:\n    deq = deque()\n    result = []\n    for i, val in enumerate(impulses):\n        if deq and deq[0] < i - k + 1:\n            deq.popleft()\n        while deq and impulses[deq[-1]] <= val:\n            deq.pop()\n        deq.append(i)\n        if i >= k - 1:\n            result.append(impulses[deq[0]])\n    return result',
  },
  {
    id: 'CTF-09',
    language: 'python',
    pool: 'ctf_arena',
    flagNumber: 9,
    flagToken: 'CODEX{FLAG_09_LRU_CACHE}',
    title: 'Flag 09 · Hydro-Cache LRU Eviction',
    topic: 'CTF: Hard Systems',
    difficulty: 3,
    questionType: 'algorithmic',
    prompt:
      'Implement an O(1) `HydroCache` LRU buffer with `get(key)` and `put(key, value)` using `OrderedDict`.',
    starterCode: 'from collections import OrderedDict\n\nclass HydroCache:\n    ',
    sampleCase: 'HydroCache(2): put(1,1), put(2,2), get(1)->1, put(3,3) evicts 2',
    editorial: '`OrderedDict.move_to_end` and `popitem(last=False)` deliver O(1) LRU eviction.',
    canonicalAnswer:
      'from collections import OrderedDict\nclass HydroCache:\n    def __init__(self, capacity: int):\n        self.cap = capacity\n        self.cache = OrderedDict()\n    def get(self, key: int) -> int:\n        if key not in self.cache:\n            return -1\n        self.cache.move_to_end(key)\n        return self.cache[key]\n    def put(self, key: int, value: int) -> None:\n        if key in self.cache:\n            self.cache.move_to_end(key)\n        self.cache[key] = value\n        if len(self.cache) > self.cap:\n            self.cache.popitem(last=False)',
    acceptedVariants: [],
    fullSolution:
      'from collections import OrderedDict\nclass HydroCache:\n    def __init__(self, capacity: int):\n        self.cap = capacity\n        self.cache = OrderedDict()\n    def get(self, key: int) -> int:\n        if key not in self.cache:\n            return -1\n        self.cache.move_to_end(key)\n        return self.cache[key]\n    def put(self, key: int, value: int) -> None:\n        if key in self.cache:\n            self.cache.move_to_end(key)\n        self.cache[key] = value\n        if len(self.cache) > self.cap:\n            self.cache.popitem(last=False)',
  },
  {
    id: 'CTF-10',
    language: 'python',
    pool: 'ctf_arena',
    flagNumber: 10,
    flagToken: 'CODEX{FLAG_10_TOPO_DECODER}',
    title: 'Flag 10 · Cycle-Aware Topological Decoder',
    topic: 'CTF: Hard Systems',
    difficulty: 3,
    questionType: 'algorithmic',
    prompt:
      'Return topological task order using Kahn’s BFS algorithm (`adj`, `indegree`, `deque`); return `[]` if a cycle exists.',
    starterCode:
      'from collections import deque\n\ndef resolve_dependencies(num_tasks: int, prereqs: list[list[int]]) -> list[int]:\n    ',
    sampleCase: 'resolve_dependencies(2, [[1, 0]]) -> [0, 1]',
    editorial:
      'Comparing processed node count against `num_tasks` detects directed cycles reliably.',
    canonicalAnswer:
      'from collections import deque\ndef resolve_dependencies(num_tasks: int, prereqs: list[list[int]]) -> list[int]:\n    adj = [[] for _ in range(num_tasks)]\n    indegree = [0] * num_tasks\n    for dest, src in prereqs:\n        adj[src].append(dest)\n        indegree[dest] += 1\n    q = deque([i for i in range(num_tasks) if indegree[i] == 0])\n    order = []\n    while q:\n        node = q.popleft()\n        order.append(node)\n        for nxt in adj[node]:\n            indegree[nxt] -= 1\n            if indegree[nxt] == 0:\n                q.append(nxt)\n    return order if len(order) == num_tasks else []',
    acceptedVariants: [],
    fullSolution:
      'from collections import deque\ndef resolve_dependencies(num_tasks: int, prereqs: list[list[int]]) -> list[int]:\n    adj = [[] for _ in range(num_tasks)]\n    indegree = [0] * num_tasks\n    for dest, src in prereqs:\n        adj[src].append(dest)\n        indegree[dest] += 1\n    q = deque([i for i in range(num_tasks) if indegree[i] == 0])\n    order = []\n    while q:\n        node = q.popleft()\n        order.append(node)\n        for nxt in adj[node]:\n            indegree[nxt] -= 1\n            if indegree[nxt] == 0:\n                q.append(nxt)\n    return order if len(order) == num_tasks else []',
  },
];
