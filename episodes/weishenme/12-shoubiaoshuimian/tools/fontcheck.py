#!/usr/bin/env python3
"""Every character the film draws must be in the font that draws it — no silent fallback (user 12-05:
「同一句话、甚至同一个词里混用了两套字体」; the old subsets were cut from EP.11's text and lacked 55 of EP.12's characters).
Reads the strings by role from timeline.js and checks them against the cmap of the exact .woff2 the page loads
(a browser uses a face's glyph if and only if the face's cmap has it).
  python3 tools/fontcheck.py      → PASS / FAIL with the missing characters"""
import json, pathlib, subprocess, sys
from fontTools.ttLib import TTFont
ROOT = pathlib.Path(__file__).resolve().parent.parent
js = r'''const TL=require("./timeline.js"),C=TL.COPY,p=s=>s.replace(/[\[\]]/g,"");
console.log(JSON.stringify({
 smiley:[...TL.SUBS.flatMap(s=>s.lines),...C.end,C.epNum,"?"].map(p),
 medium:[C.rowMotion,C.rowHeart,...C.stages,"醒着","睡着","浅睡","深睡","快速眼动","?","✓",C.epName],
 regular:[C.eegNote,C.accel,C.ledNote,C.spike,C.swell,C.stillAwake,C.oftenLight,C.demo,C.tipTag]}))'''
roles = json.loads(subprocess.run(["node", "-e", js], cwd=ROOT, capture_output=True, text=True, check=True).stdout)
files = {"smiley": "smiley.woff2", "medium": "noto-sc-medium.woff2", "regular": "noto-sc-regular.woff2"}
bad = total = 0
for role, strs in roles.items():
    cmap = TTFont(str(ROOT / "assets/fonts" / files[role])).getBestCmap()
    chars = sorted(set("".join(strs)) - set(" "))
    miss = [c for c in chars if ord(c) not in cmap]
    total += len(chars); bad += len(miss)
    print(f"{files[role]:24s} {len(chars):3d} chars  " + ("MISSING " + "".join(miss) if miss else "all present"))
print(f"FAIL: {bad} of {total} would fall back" if bad else f"PASS: {total} characters, 0 fallback")
sys.exit(1 if bad else 0)
