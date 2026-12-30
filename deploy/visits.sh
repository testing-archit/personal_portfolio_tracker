#!/usr/bin/env bash
# Counts visits to the public site in the last 30 days. Caddy writes the log without IP addresses.
# Usage, from a computer: ssh tiffin-relay bash -s < deploy/visits.sh
set -euo pipefail
cd /srv/mp098/deploy
sudo docker compose exec -T caddy sh -c 'cat /data/poonji/visits*.log; zcat /data/poonji/*.gz 2>/dev/null || true' </dev/null | python3 -c '
import collections, json, sys, time
AI = ("GPTBot", "OAI-SearchBot", "ChatGPT", "ClaudeBot", "Claude-", "PerplexityBot", "Google-Extended", "Applebot")
since = time.time() - 30 * 86400
pages, sources, robots = (collections.Counter() for _ in range(3))
for line in sys.stdin:
    try: row = json.loads(line)
    except ValueError: continue
    request = row["request"]; path = request["uri"].split("?")[0]
    if row["ts"] < since or row["status"] != 200 or "." in path or path.startswith("/_next") or "_rsc" in request["uri"]: continue
    headers = request.get("headers", {}); agent = headers.get("User-Agent", [""])[0]
    robot = next((name for name in (*AI, "Googlebot", "bingbot") if name.lower() in agent.lower()), "Other robots" if any(w in agent.lower() for w in ("bot", "crawl", "spider", "curl", "python")) or not agent else None)
    if robot: robots[robot] += 1; continue
    pages[path] += 1
    source = headers.get("Referer", ["-"])[0].split("/")[2:3]
    if source and "poonji" not in source[0]: sources[source[0]] += 1
for title, counts in (("Pages people opened", pages), ("Where they came from", sources), ("Search engines and assistants", robots)):
    print(f"\n{title}"); [print(f"{n:6} {name}") for name, n in counts.most_common(15)] or print("  none")
'
