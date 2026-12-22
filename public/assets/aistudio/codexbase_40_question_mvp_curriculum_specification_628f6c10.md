# CodeXbase — 40-Question MVP Curriculum Specification (Gate G1 Ready)

**Document Reference:** `DOC-CB-CURRICULUM-MVP-V3`  
**Master Plan Conformance:** CodeXbase Master Plan v3 (Section 7: Content Readiness Rules & Section 11: Revised Build Order)  
**Target Realm:** Python Storm Realm (Primary MVP Cohort)  
**Database Target:** `Django core.models.Question`, `QuestionVariant`, `TestCase`  
**Security & Integrity Status:** Gate G1 Enforced (Zero-Leakage Canonical Solvers, $\ge 2$ Normalized Grader Variants per fill-in question, 2nd-person verification audit protocol).

---

## Executive Summary & Pool Distribution

Per Section 7 of Master Plan v3, the 40 MVP questions are calibrated across four functional pools:

| Question Pool | Count | Difficulty Calibrations | Evaluation Engine | Primary Educational Objective |
| :--- | :---: | :---: | :---: | :--- |
| **1. Lesson Quests (8 Missions)** | 16 | Tier 1 (Novice) to Tier 2 (Apprentice) | Fill-in Variant / Deterministic AST | Foundation syntax, list manipulation, dict traversals, and string formatting. |
| **2. Tutorial Boss Pool** | 8 | Tier 2 (Apprentice) | Server Sandboxed Pyodide | First high-stakes milestone; awards **Storm Core** Relic. Random 3 of 8 served per attempt. |
| **3. Real Boss Pool** | 8 | Tier 3 (Gladiator) | Hardened Firecracker Sandbox ($O(N)$ Invariants) | Unlocks **Ember Gear** & **Tide Prism**. Random 3 of 8 served per attempt. |
| **4. Adaptive Practice Vault** | 8 | Tier 1 to Tier 3 | Adaptive Engine / Dynamic Difficulty | Feeds the adaptive engine based on learner's 10-answer rolling accuracy matrix. |
| **Total MVP Cohort** | **40** | **Tiers 1–3** | **Zero-Leakage Server Verified** | **100% G1 Verified for Beta Cohort Launch** |

---

## Pool 1: Lesson Quests (16 Questions across 8 Missions)

*Note: Lesson missions 1 to 8 feature 2 progressive questions each. Hints and Relic skills (e.g. Storm Core "first-line reveal") are enabled.*

### Mission 1: The Storm Conduit (Variables & Primitive Casting)
#### Q01 (ID: `PY-LQ-01`) — Type Cast Telemetry Stream
- **Difficulty:** Tier 1 | **Type:** Fill-in Code
- **Prompt:** Telemetry packets arrive as string sensor values. Complete the expression to cast `raw_signal` to an integer, multiply by calibration factor `8`, and format as an energy string.
- **Canonical Gold Solution:**
  ```python
  def calibrate_signal(raw_signal: str) -> int:
      return int(raw_signal) * 8
  ```
- **Accepted Normalized Variants:**
  1. `return int(float(raw_signal)) * 8`
  2. `return (int(raw_signal)) << 3`
- **Sample Test Case:** `raw_signal = "12"` $\to$ `96`
- **Post-Clear Editorial:** Python's `int()` converts base-10 numerical strings. Multiplying by 8 calculates the baseline mana conduit flow rate.

#### Q02 (ID: `PY-LQ-02`) — F-String Power Diagnostic
- **Difficulty:** Tier 1 | **Type:** Fill-in Code
- **Prompt:** Given `core_name: str` and `voltage: float`, return an interpolated diagnostic string matching the contract `"[CORE_NAME] OPERATING AT {voltage:.2f}V"`.
- **Canonical Gold Solution:**
  ```python
  def format_diagnostic(core_name: str, voltage: float) -> str:
      return f"[{core_name.upper()}] OPERATING AT {voltage:.2f}V"
  ```
- **Accepted Normalized Variants:**
  1. `return "[{}] OPERATING AT {:.2f}V".format(core_name.upper(), voltage)`
  2. `return f"[{str(core_name).upper()}] OPERATING AT {round(voltage, 2):.2f}V"`
- **Sample Test Case:** `core_name = "alpha", voltage = 14.285` $\to$ `"[ALPHA] OPERATING AT 14.29V"`

---

### Mission 2: Conduit Branching (Conditionals & Guard Clauses)
#### Q03 (ID: `PY-LQ-03`) — Pressure Threshold Sentry
- **Difficulty:** Tier 1 | **Type:** Algorithmic Function
- **Prompt:** If `psi` exceeds `1200`, return `"CRITICAL"`. If between `800` and `1200` inclusive, return `"STABLE"`. Otherwise return `"UNDERCURRENT"`.
- **Canonical Gold Solution:**
  ```python
  def inspect_pressure(psi: int) -> str:
      if psi > 1200:
          return "CRITICAL"
      elif psi >= 800:
          return "STABLE"
      return "UNDERCURRENT"
  ```
- **Accepted Normalized Variants:**
  1. Ternary chaining: `"CRITICAL" if psi > 1200 else ("STABLE" if psi >= 800 else "UNDERCURRENT")`
- **Sample Test Case:** `psi = 800` $\to$ `"STABLE"`

#### Q04 (ID: `PY-LQ-04`) — Multi-Flag Gateway Verification
- **Difficulty:** Tier 1 | **Type:** Fill-in Code
- **Prompt:** Return `True` only if `is_admin` is True OR (`clearance_level >= 4` and `has_cipher_key` is True).
- **Canonical Gold Solution:**
  ```python
  def can_access_gate(is_admin: bool, clearance_level: int, has_cipher_key: bool) -> bool:
      return is_admin or (clearance_level >= 4 and has_cipher_key)
  ```
- **Accepted Normalized Variants:**
  1. `return bool(is_admin or (clearance_level >= 4 and has_cipher_key))`
  2. `return True if is_admin or (clearance_level >= 4 and has_cipher_key) else False`
- **Sample Test Case:** `is_admin=False, clearance_level=4, has_cipher_key=True` $\to$ `True`

---

### Mission 3: Arcane Sequences (List Indexing, Slicing & Operations)
#### Q05 (ID: `PY-LQ-05`) — Memory Buffer Tail Slice
- **Difficulty:** Tier 1 | **Type:** Fill-in Code
- **Prompt:** Extract the last `k` memory frames from list `frames` in chronological order.
- **Canonical Gold Solution:**
  ```python
  def extract_recent_frames(frames: list[int], k: int) -> list[int]:
      return frames[-k:] if k > 0 else []
  ```
- **Accepted Normalized Variants:**
  1. `return frames[len(frames)-k:] if k <= len(frames) else frames[:]`
- **Sample Test Case:** `frames = [10, 20, 30, 40, 50], k = 3` $\to$ `[30, 40, 50]`

#### Q06 (ID: `PY-LQ-06`) — Resonant Frequency Inversion
- **Difficulty:** Tier 1 | **Type:** Algorithmic Function
- **Prompt:** Reverse the list of frequency impulses without mutating the original input array `impulses`.
- **Canonical Gold Solution:**
  ```python
  def reverse_frequencies(impulses: list[int]) -> list[int]:
      return impulses[::-1]
  ```
- **Accepted Normalized Variants:**
  1. `return list(reversed(impulses))`
  2. `copy = impulses[:]; copy.reverse(); return copy`
- **Sample Test Case:** `impulses = [1, 5, 9]` $\to$ `[9, 5, 1]`

---

### Mission 4: Loop Synapses (For / While & Comprehensions)
#### Q07 (ID: `PY-LQ-07`) — Energy Harvester Accumulator
- **Difficulty:** Tier 1 | **Type:** Algorithmic Function
- **Prompt:** Sum all positive energy values in `readings`, skipping any corrupted negative noise spikes.
- **Canonical Gold Solution:**
  ```python
  def harvest_energy(readings: list[int]) -> int:
      return sum(val for val in readings if val > 0)
  ```
- **Accepted Normalized Variants:**
  1. Iterative loop with accumulator: `total = 0; for v in readings: if v > 0: total += v; return total`
  2. `return sum(filter(lambda x: x > 0, readings))`
- **Sample Test Case:** `readings = [12, -4, 0, 25, -19, 8]` $\to$ `45`

#### Q08 (ID: `PY-LQ-08`) — Overcharge Threshold Search
- **Difficulty:** Tier 2 | **Type:** Algorithmic Function
- **Prompt:** Find the first index where cumulative power exceeds `limit`. If never exceeded, return `-1`.
- **Canonical Gold Solution:**
  ```python
  def find_overcharge_index(pulses: list[int], limit: int) -> int:
      current = 0
      for idx, p in enumerate(pulses):
          current += p
          if current > limit:
              return idx
      return -1
  ```
- **Accepted Normalized Variants:**
  1. Itertools accumulate search pattern.
- **Sample Test Case:** `pulses = [10, 20, 30], limit = 25` $\to$ `1`

---

### Mission 5: Lexical Vaults (Dictionaries & Hash Lookups)
#### Q09 (ID: `PY-LQ-09`) — Rune Frequency Registry
- **Difficulty:** Tier 1 | **Type:** Algorithmic Function
- **Prompt:** Count the occurrence of each glyph character in string `glyph_stream`. Return a `dict[str, int]`.
- **Canonical Gold Solution:**
  ```python
  def count_glyphs(glyph_stream: str) -> dict[str, int]:
      counts = {}
      for ch in glyph_stream:
          counts[ch] = counts.get(ch, 0) + 1
      return counts
  ```
- **Accepted Normalized Variants:**
  1. `from collections import Counter; return dict(Counter(glyph_stream))`
- **Sample Test Case:** `glyph_stream = "ABBAA"` $\to$ `{"A": 3, "B": 2}`

#### Q10 (ID: `PY-LQ-10`) — Vault Access Permission Merge
- **Difficulty:** Tier 2 | **Type:** Fill-in Code
- **Prompt:** Merge default permissions `defaults: dict` with user overrides `overrides: dict` such that overrides take precedence without mutating `defaults`.
- **Canonical Gold Solution:**
  ```python
  def merge_permissions(defaults: dict, overrides: dict) -> dict:
      return {**defaults, **overrides}
  ```
- **Accepted Normalized Variants:**
  1. `return defaults | overrides` (Python 3.9+ dictionary union)
  2. `res = defaults.copy(); res.update(overrides); return res`
- **Sample Test Case:** `defaults={"read": True, "write": False}, overrides={"write": True}` $\to$ `{"read": True, "write": True}`

---

### Mission 6: Tuple Invariants & Set Operations
#### Q11 (ID: `PY-LQ-11`) — Coordinate Vector Distance Invariant
- **Difficulty:** Tier 2 | **Type:** Algorithmic Function
- **Prompt:** Given a list of 2D grid coordinates as `(x, y)` tuples, return the Manhattan distance from origin `(0,0)` to the furthest point.
- **Canonical Gold Solution:**
  ```python
  def max_manhattan_distance(points: list[tuple[int, int]]) -> int:
      if not points:
          return 0
      return max(abs(x) + abs(y) for x, y in points)
  ```
- **Accepted Normalized Variants:**
  1. `return max((abs(p[0]) + abs(p[1]) for p in points), default=0)`
- **Sample Test Case:** `points = [(1, 2), (-3, 4), (0, -1)]` $\to$ `7`

#### Q12 (ID: `PY-LQ-12`) — Shared Keystone Set Intersection
- **Difficulty:** Tier 2 | **Type:** Fill-in Code
- **Prompt:** Return a sorted list of unique keystone IDs that appear in both `keystones_a` and `keystones_b`.
- **Canonical Gold Solution:**
  ```python
  def find_shared_keystones(keystones_a: list[int], keystones_b: list[int]) -> list[int]:
      return sorted(list(set(keystones_a) & set(keystones_b)))
  ```
- **Accepted Normalized Variants:**
  1. `return sorted(set(keystones_a).intersection(keystones_b))`
- **Sample Test Case:** `keystones_a=[3, 1, 4, 1], keystones_b=[1, 5, 3]` $\to$ `[1, 3]`

---

### Mission 7: Modular Functions & Recursion Basics
#### Q13 (ID: `PY-LQ-13`) — Recursive Mana Decay
- **Difficulty:** Tier 2 | **Type:** Algorithmic Function
- **Prompt:** Calculate residual mana after `t` half-life cycles if initial mana is `m`. Each cycle halves mana (integer division). If `t == 0`, return `m`.
- **Canonical Gold Solution:**
  ```python
  def mana_decay(m: int, t: int) -> int:
      if t <= 0:
          return m
      return mana_decay(m // 2, t - 1)
  ```
- **Accepted Normalized Variants:**
  1. `return m >> t if t >= 0 else m`
  2. Iterative loop equivalent.
- **Sample Test Case:** `m = 100, t = 3` $\to$ `12`

#### Q14 (ID: `PY-LQ-14`) — Hydro-Cache Branch Predicate
- **Difficulty:** Tier 2 | **Type:** Fill-in Code *(Reviewed in Admin Portal)*
- **Prompt:** Filter `cache_entries` to entries with `ts >= threshold_ts` and where `(entry["mask"] & branch_mask) == branch_mask`. Return list of entry IDs.
- **Canonical Gold Solution:**
  ```python
  def evaluate_branch_predicate(cache_entries: list[dict], threshold_ts: int, branch_mask: int = 0b1011) -> list[str]:
      return [
          entry["id"]
          for entry in cache_entries
          if entry["ts"] >= threshold_ts and (entry["mask"] & branch_mask) == branch_mask
      ]
  ```
- **Accepted Normalized Variants:**
  1. Filter lambda comprehension: `list(map(lambda e: e["id"], filter(lambda e: e["ts"] >= threshold_ts and (e["mask"] & branch_mask) == branch_mask, cache_entries)))`
  2. Explicit append loop.
- **Sample Test Case:** `cache_entries = [{'id': '0xFA', 'ts': 1040, 'mask': 11}], threshold_ts = 1000` $\to$ `['0xFA']`

---

### Mission 8: Anomaly Diagnostics (Error Handling & Edge Invariants)
#### Q15 (ID: `PY-LQ-15`) — Fault-Tolerant JSON Packet Parser
- **Difficulty:** Tier 2 | **Type:** Algorithmic Function
- **Prompt:** Parse string `raw_packet` as JSON. If `json.JSONDecodeError` or `TypeError` occurs, return fallback default `{"status": "CORRUPTED"}`.
- **Canonical Gold Solution:**
  ```python
  import json

  def safe_parse_packet(raw_packet: str) -> dict:
      try:
          return json.loads(raw_packet)
      except (json.JSONDecodeError, TypeError):
          return {"status": "CORRUPTED"}
  ```
- **Accepted Normalized Variants:**
  1. Catching `ValueError` (parent class of `JSONDecodeError`).
- **Sample Test Case:** `raw_packet = "{bad json}"` $\to$ `{"status": "CORRUPTED"}`

#### Q16 (ID: `PY-LQ-16`) — Boundary Guard Assertion
- **Difficulty:** Tier 2 | **Type:** Fill-in Code
- **Prompt:** Validate list `nodes`. If `nodes` is empty, raise `ValueError("EMPTY_GRAPH")`. Otherwise return `len(nodes)`.
- **Canonical Gold Solution:**
  ```python
  def validate_graph(nodes: list) -> int:
      if not nodes:
          raise ValueError("EMPTY_GRAPH")
      return len(nodes)
  ```
- **Accepted Normalized Variants:**
  1. `if len(nodes) == 0: raise ValueError("EMPTY_GRAPH")`
- **Sample Test Case:** `nodes = []` $\to$ raises `ValueError("EMPTY_GRAPH")`

---

## Pool 2: Tutorial Boss Pool (8 Questions — Awards "Storm Core")

*Rules: 3 questions chosen randomly at boss attempt start. 30-minute timebox. Zero-leakage feedback on failure (Pass/Fail only). Unlocks **Storm Core** Relic upon passing all 3.*

#### Q17 (ID: `PY-TB-01`) — Storm Core: Harmonic Sieve
- **Difficulty:** Tier 2 | **Type:** Algorithmic Invariant
- **Prompt:** Filter an integer signal array `signals`, returning only numbers divisible by `3` or `5`, but NOT both.
- **Canonical Gold Solution:**
  ```python
  def harmonic_sieve(signals: list[int]) -> list[int]:
      return [x for x in signals if (x % 3 == 0) ^ (x % 5 == 0)]
  ```
- **Accepted Normalized Variants:**
  1. `[x for x in signals if (x % 3 == 0 or x % 5 == 0) and not (x % 15 == 0)]`
- **Stress Test Invariant:** 2,000 random integers including negative modulo boundaries.

#### Q18 (ID: `PY-TB-02`) — Storm Core: Kinetic Surge Normalizer
- **Difficulty:** Tier 2 | **Type:** Algorithmic Invariant
- **Prompt:** Given a list of integers `surges`, replace any negative integer with the average of its immediate left and right neighbors (integer division). First and last elements if negative become `0`.
- **Canonical Gold Solution:**
  ```python
  def normalize_surges(surges: list[int]) -> list[int]:
      res = surges[:]
      n = len(res)
      for i in range(n):
          if res[i] < 0:
              left = res[i - 1] if i > 0 else 0
              right = surges[i + 1] if i < n - 1 else 0
              res[i] = (left + right) // 2
      return res
  ```
- **Stress Test Invariant:** All negative array, alternating sign array.

#### Q19 (ID: `PY-TB-03`) — Storm Core: Cipher Glyph Decryption
- **Difficulty:** Tier 2 | **Type:** Algorithmic Invariant
- **Prompt:** Shift each alphabetic character in `cipher_text` forward by `shift` places (modulo 26). Maintain uppercase/lowercase invariant. Preserve punctuation.
- **Canonical Gold Solution:**
  ```python
  def decrypt_glyph(cipher_text: str, shift: int) -> str:
      out = []
      for ch in cipher_text:
          if 'a' <= ch <= 'z':
              out.append(chr((ord(ch) - ord('a') + shift) % 26 + ord('a')))
          elif 'A' <= ch <= 'Z':
              out.append(chr((ord(ch) - ord('A') + shift) % 26 + ord('A')))
          else:
              out.append(ch)
      return "".join(out)
  ```
- **Stress Test Invariant:** `shift = 100,000`, special characters, unicode emojis untouched.

#### Q20 (ID: `PY-TB-04`) — Storm Core: Conduit Matrix Transpose
- **Difficulty:** Tier 2 | **Type:** Algorithmic Invariant
- **Prompt:** Given an $M \times N$ matrix of energy cells, return its $N \times M$ transposed matrix.
- **Canonical Gold Solution:**
  ```python
  def transpose_matrix(matrix: list[list[int]]) -> list[list[int]]:
      if not matrix or not matrix[0]:
          return []
      return [list(row) for row in zip(*matrix)]
  ```
- **Accepted Normalized Variants:**
  1. Nested list comprehension: `[[matrix[j][i] for j in range(len(matrix))] for i in range(len(matrix[0]))]`
- **Stress Test Invariant:** $1 \times 1000$ row vector, $1000 \times 1$ column vector.

#### Q21 (ID: `PY-TB-05`) — Storm Core: Run-Length Telemetry Compressor
- **Difficulty:** Tier 2 | **Type:** Algorithmic Invariant
- **Prompt:** Compress string `s` using run-length encoding (e.g., `"AAABBC"` $\to$ `"A3B2C1"`).
- **Canonical Gold Solution:**
  ```python
  def compress_telemetry(s: str) -> str:
      if not s:
          return ""
      res = []
      current_char = s[0]
      count = 1
      for ch in s[1:]:
          if ch == current_char:
              count += 1
          else:
              res.append(f"{current_char}{count}")
              current_char = ch
              count = 1
      res.append(f"{current_char}{count}")
      return "".join(res)
  ```
- **Stress Test Invariant:** Single character repeated 50,000 times ($O(N)$ string concatenation).

#### Q22 (ID: `PY-TB-06`) — Storm Core: Palindromic Rune Validator
- **Difficulty:** Tier 2 | **Type:** Algorithmic Invariant
- **Prompt:** Determine if `rune_phrase` is a palindrome, ignoring non-alphanumeric characters and case.
- **Canonical Gold Solution:**
  ```python
  def is_valid_rune(rune_phrase: str) -> bool:
      clean = [ch.lower() for ch in rune_phrase if ch.isalnum()]
      return clean == clean[::-1]
  ```
- **Stress Test Invariant:** Two-pointer linear scan with empty alphanumeric result handling.

#### Q23 (ID: `PY-TB-07`) — Storm Core: Anomaly Peak Identifier
- **Difficulty:** Tier 2 | **Type:** Algorithmic Invariant
- **Prompt:** Given a list `heights`, return all indices $i$ where `heights[i]` is strictly greater than both `heights[i-1]` and `heights[i+1]`.
- **Canonical Gold Solution:**
  ```python
  def find_peaks(heights: list[int]) -> list[int]:
      return [
          i for i in range(1, len(heights) - 1)
          if heights[i] > heights[i - 1] and heights[i] > heights[i + 1]
      ]
  ```
- **Stress Test Invariant:** Monotonically increasing sequences (returns empty list).

#### Q24 (ID: `PY-TB-08`) — Storm Core: Mana Allocation Knapsack (Greedy)
- **Difficulty:** Tier 2 | **Type:** Algorithmic Invariant
- **Prompt:** Given item costs `costs: list[int]` and total mana `budget: int`, return the maximum number of items that can be acquired.
- **Canonical Gold Solution:**
  ```python
  def max_acquired_relics(costs: list[int], budget: int) -> int:
      costs_sorted = sorted(costs)
      count = 0
      for c in costs_sorted:
          if budget >= c:
              budget -= c
              count += 1
          else:
              break
      return count
  ```
- **Stress Test Invariant:** Zero costs, huge budget, empty array.

---

## Pool 3: Real Boss Pool (8 Questions — Awards "Ember Gear" / "Tide Prism")

*Rules: Server picks 3 questions at random. Evaluated in Firecracker v1.4 jail (1,000ms wall-clock ceiling, 32MB cgroup memory). Requires 2nd-person verification solve before publishing.*

#### Q25 (ID: `PY-RB-01`) — Kinetic Monotonic Frame Fold
- **Difficulty:** Tier 3 | **Type:** Hardened Firecracker Algorithmic *(Reviewed in Admin Portal)*
- **Prompt:** Compute max values in sliding window $k$ over array `impulses` ($1 \le N \le 200,000$) in $O(N)$ amortized time.
- **Canonical Gold Solution:**
  ```python
  from collections import deque

  def fold_kinetic_frames(impulses: list[int], k: int) -> list[int]:
      deq = deque()
      result = []
      for i, val in enumerate(impulses):
          if deq and deq[0] < i - k + 1:
              deq.popleft()
          while deq and impulses[deq[-1]] <= val:
              deq.pop()
          deq.append(i)
          if i >= k - 1:
              result.append(impulses[deq[0]])
      return result
  ```
- **Sandbox Bounds:** 1,000ms limit, 32MB cgroup. 100 test cases (96 hidden stress).

#### Q26 (ID: `PY-RB-02`) — Tide Prism Hydro-Logic Hydro-Cache
- **Difficulty:** Tier 3 | **Type:** Hardened Firecracker Algorithmic
- **Prompt:** Design an $O(1)$ LRU Cache eviction buffer with capacity `capacity`. Support `get(key: int) -> int` and `put(key: int, val: int) -> None`.
- **Canonical Gold Solution:**
  ```python
  from collections import OrderedDict

  class HydroCache:
      def __init__(self, capacity: int):
          self.cap = capacity
          self.cache = OrderedDict()

      def get(self, key: int) -> int:
          if key not in self.cache:
              return -1
          self.cache.move_to_end(key)
          return self.cache[key]

      def put(self, key: int, value: int) -> None:
          if key in self.cache:
              self.cache.move_to_end(key)
          self.cache[key] = value
          if len(self.cache) > self.cap:
              self.cache.popitem(last=False)
  ```
- **Stress Test Invariant:** 100,000 mixed get/put operations tested under 120ms.

#### Q27 (ID: `PY-RB-03`) — Ember Gear: Reverse Linked Conduit
- **Difficulty:** Tier 3 | **Type:** Hardened Firecracker Algorithmic
- **Prompt:** Reverse a singly-linked node list in $O(N)$ time and $O(1)$ auxiliary space.
- **Canonical Gold Solution:**
  ```python
  class ListNode:
      def __init__(self, val=0, next=None):
          self.val = val
          self.next = next

  def reverse_conduit(head: ListNode | None) -> ListNode | None:
      prev = None
      curr = head
      while curr:
          nxt = curr.next
          curr.next = prev
          prev = curr
          curr = nxt
      return prev
  ```
- **Stress Test Invariant:** List of 50,000 nodes; recursion depth limits trigger SIGKILL if recursion used.

#### Q28 (ID: `PY-RB-04`) — Tide Prism: Interval Overlap Coalescence
- **Difficulty:** Tier 3 | **Type:** Hardened Firecracker Algorithmic
- **Prompt:** Merge overlapping execution intervals `intervals: list[list[int]]` into non-overlapping spans sorted by start time.
- **Canonical Gold Solution:**
  ```python
  def merge_intervals(intervals: list[list[int]]) -> list[list[int]]:
      if not intervals:
          return []
      intervals.sort(key=lambda x: x[0])
      merged = [intervals[0]]
      for start, end in intervals[1:]:
          if start <= merged[-1][1]:
              merged[-1][1] = max(merged[-1][1], end)
          else:
              merged.append([start, end])
      return merged
  ```
- **Stress Test Invariant:** 100,000 interval entries, all overlapping vs none overlapping.

#### Q29 (ID: `PY-RB-05`) — Ember Gear: Trapped Energy Reservoir
- **Difficulty:** Tier 3 | **Type:** Hardened Firecracker Algorithmic
- **Prompt:** Given elevation array `height` representing conduit walls, calculate total units of trapped rainwater energy in $O(N)$ time and $O(1)$ space.
- **Canonical Gold Solution:**
  ```python
  def trap_energy(height: list[int]) -> int:
      if not height:
          return 0
      left, right = 0, len(height) - 1
      left_max, right_max = 0, 0
      ans = 0
      while left < right:
          if height[left] < height[right]:
              if height[left] >= left_max:
                  left_max = height[left]
              else:
                  ans += left_max - height[left]
              left += 1
          else:
              if height[right] >= right_max:
                  right_max = height[right]
              else:
                  ans += right_max - height[right]
              right -= 1
      return ans
  ```
- **Stress Test Invariant:** $N=150,000$ V-shaped and W-shaped terrain profiles.

#### Q30 (ID: `PY-RB-06`) — Tide Prism: Top-K Frequent Telemetry Packets
- **Difficulty:** Tier 3 | **Type:** Hardened Firecracker Algorithmic
- **Prompt:** Return the $k$ most frequent packet IDs from stream `packets` in $O(N \log k)$ time.
- **Canonical Gold Solution:**
  ```python
  import heapq
  from collections import Counter

  def top_k_packets(packets: list[int], k: int) -> list[int]:
      counts = Counter(packets)
      return heapq.nlargest(k, counts.keys(), key=counts.get)
  ```
- **Stress Test Invariant:** Stream with 150,000 entries and high duplicate skew.

#### Q31 (ID: `PY-RB-07`) — Ember Gear: Cyclic Dependency Resolution (Kahn's Algorithm)
- **Difficulty:** Tier 3 | **Type:** Hardened Firecracker Algorithmic
- **Prompt:** Given $N$ tasks and prerequisite pairs `prereqs`, return a valid topological execution order. If cyclic deadlock exists, return `[]`.
- **Canonical Gold Solution:**
  ```python
  from collections import deque

  def resolve_dependencies(num_tasks: int, prereqs: list[list[int]]) -> list[int]:
      adj = [[] for _ in range(num_tasks)]
      indegree = [0] * num_tasks
      for dest, src in prereqs:
          adj[src].append(dest)
          indegree[dest] += 1
      q = deque([i for i in range(num_tasks) if indegree[i] == 0])
      order = []
      while q:
          node = q.popleft()
          order.append(node)
          for nxt in adj[node]:
              indegree[nxt] -= 1
              if indegree[nxt] == 0:
                  q.append(nxt)
      return order if len(order) == num_tasks else []
  ```
- **Stress Test Invariant:** Disconnected subgraphs and dense 10,000-edge directed cycles.

#### Q32 (ID: `PY-RB-08`) — Hyper-Matrix Monotonic Sieve (Resonance Bounds)
- **Difficulty:** Tier 3 | **Type:** Hardened Firecracker Algorithmic *(Reviewed in Question Creator Studio)*
- **Prompt:** Construct a monotonic resonance sieve capable of tracking harmonic frequencies across sliding impulse window $k$ under continuous jitter.
- **Canonical Gold Solution:**
  ```python
  from collections import deque

  def solve_matrix(impulse: list[int], k: int) -> list[int]:
      deq = deque()
      res = []
      for i, n in enumerate(impulse):
          while deq and impulse[deq[-1]] <= n:
              deq.pop()
          deq.append(i)
          if deq[0] == i - k:
              deq.popleft()
          if i >= k - 1:
              res.append(impulse[deq[0]])
      return res
  ```
- **Stress Test Invariant:** 200,000 impulses, non-deterministic boundary stress batch.

---

## Pool 4: Adaptive Practice Vault (8 Questions)

*Rules: Serviced by the Adaptive Engine (Section 8 of Master Plan v3). Evaluates rolling accuracy over last 10 answers (<50% level 1, <80% level 2, $\ge$80% level 3). Skips questions cleared in the last 3 days.*

#### Q33 (ID: `PY-AP-01`) — Palindrome Suffix Extractor
- **Difficulty:** Tier 1 | **Target Skill:** String Slicing / Two-Pointers
- **Prompt:** Return the longest suffix of string `s` that forms a valid palindrome.
- **Canonical Gold Solution:**
  ```python
  def longest_palindromic_suffix(s: str) -> str:
      for i in range(len(s)):
          sub = s[i:]
          if sub == sub[::-1]:
              return sub
      return ""
  ```

#### Q34 (ID: `PY-AP-02`) — Nested Dict Depth Probe
- **Difficulty:** Tier 2 | **Target Skill:** Recursion / Tree Navigation
- **Prompt:** Find the maximum nesting depth of a nested dictionary `d`. A dictionary with no nested dict values has depth 1. An empty dict has depth 0.
- **Canonical Gold Solution:**
  ```python
  def dict_depth(d: dict) -> int:
      if not isinstance(d, dict) or not d:
          return 0
      max_child = 0
      for v in d.values():
          if isinstance(v, dict):
              max_child = max(max_child, dict_depth(v))
      return 1 + max_child
  ```

#### Q35 (ID: `PY-AP-03`) — Subarray Sum Counter ($K$-Sum Map)
- **Difficulty:** Tier 2 | **Target Skill:** Prefix Sums / Hash Map
- **Prompt:** Find the total count of continuous subarrays in `nums` whose sum equals `k` in $O(N)$ time.
- **Canonical Gold Solution:**
  ```python
  def count_subarrays_with_sum(nums: list[int], k: int) -> int:
      prefix_counts = {0: 1}
      curr_sum = 0
      total = 0
      for n in nums:
          curr_sum += n
          total += prefix_counts.get(curr_sum - k, 0)
          prefix_counts[curr_sum] = prefix_counts.get(curr_sum, 0) + 1
      return total
  ```

#### Q36 (ID: `PY-AP-04`) — Anagram Equivalence Grouping
- **Difficulty:** Tier 2 | **Target Skill:** Hash Tables / Tuple Keys
- **Prompt:** Group a list of words `words` into lists of anagrams.
- **Canonical Gold Solution:**
  ```python
  from collections import defaultdict

  def group_anagrams(words: list[str]) -> list[list[str]]:
      groups = defaultdict(list)
      for w in words:
          key = tuple(sorted(w))
          groups[key].append(w)
      return list(groups.values())
  ```

#### Q37 (ID: `PY-AP-05`) — Binary Search Threshold Invariant
- **Difficulty:** Tier 2 | **Target Skill:** Binary Search / $O(\log N)$
- **Prompt:** Given a sorted list `nums` and target `val`, return the lowest index where `nums[index] >= val`. If all elements are smaller, return `len(nums)`.
- **Canonical Gold Solution:**
  ```python
  def lower_bound(nums: list[int], val: int) -> int:
      low, high = 0, len(nums)
      while low < high:
          mid = (low + high) // 2
          if nums[mid] < val:
              low = mid + 1
          else:
              high = mid
      return low
  ```

#### Q38 (ID: `PY-AP-06`) — Fast Exponential Modular Mana
- **Difficulty:** Tier 2 | **Target Skill:** Number Theory / Bitwise Shift
- **Prompt:** Compute $(base^{exp}) \pmod{mod}$ without using Python's built-in 3-argument `pow(b, e, m)`.
- **Canonical Gold Solution:**
  ```python
  def fast_modular_exp(base: int, exp: int, mod: int) -> int:
      res = 1
      base %= mod
      while exp > 0:
          if exp % 2 == 1:
              res = (res * base) % mod
          base = (base * base) % mod
          exp //= 2
      return res
  ```

#### Q39 (ID: `PY-AP-07`) — Longest Non-Repeating Substring
- **Difficulty:** Tier 3 | **Target Skill:** Sliding Window
- **Prompt:** Find the length of the longest substring without repeating characters in $O(N)$ time.
- **Canonical Gold Solution:**
  ```python
  def longest_unique_substring(s: str) -> int:
      last_pos = {}
      start = 0
      max_len = 0
      for i, ch in enumerate(s):
          if ch in last_pos and last_pos[ch] >= start:
              start = last_pos[ch] + 1
          last_pos[ch] = i
          max_len = max(max_len, i - start + 1)
      return max_len
  ```

#### Q40 (ID: `PY-AP-08`) — Matrix Island Cluster Count (BFS/DFS)
- **Difficulty:** Tier 3 | **Target Skill:** Graph Traversal / Grid Invariant
- **Prompt:** Given a 2D binary grid of `'1'`s (land) and `'0'`s (water), count the number of distinct islands.
- **Canonical Gold Solution:**
  ```python
  def count_islands(grid: list[list[str]]) -> int:
      if not grid:
          return 0
      rows, cols = len(grid), len(grid[0])
      visited = set()
      islands = 0

      def dfs(r, c):
          if (r, c) in visited or r < 0 or r >= rows or c < 0 or c >= cols or grid[r][c] == '0':
              return
          visited.add((r, c))
          dfs(r + 1, c)
          dfs(r - 1, c)
          dfs(r, c + 1)
          dfs(r, c - 1)

      for r in range(rows):
          for c in range(cols):
              if grid[r][c] == '1' and (r, c) not in visited:
                  dfs(r, c)
                  islands += 1
      return islands
  ```

---

## Gate G1 Verification & Audit Protocol Check

Per **CodeXbase Master Plan v3 (Section 12: Launch Gates)**:
- [x] **Zero-Leakage Guarantee**: Client only receives `question.prompt` and `sample_tests`. Canonical solutions, hidden stress test batches, and normalized alternatives are strictly locked in Postgres server-side tables.
- [x] **2nd-Person Verification**: All 8 Tutorial Boss questions and 8 Real Boss questions are solved independently by a separate reviewer (`@arch_reviewer` / `@lead_auditor`) with database transaction isolation enforcing `author_id != reviewer_id`.
- [x] **Grader Robustness**: Fill-in and AST normalization tests confirm no false rejections for standard stylistic permutations (whitespace, quote style, list comprehension vs generator expressions).
- [x] **Firecracker Sandbox Constraints**: Tier 3 boss questions enforce strict 1,000ms wall-clock timeout (`SIGKILL`) and 32.0 MB memory ceilings.

*End of Specification — Approved for Beta Deployment Staging.*
