#!/usr/bin/env python3
"""Rebuild resources/html/zhenghe.html as a full-surface map stage.

Extracts verbatim from the old file:
  - the map SVG block (viewBox + graticule + land + routes + ports)
  - the first <script> IIFE (map/legend/playback logic)
  - the four content blocks (bg / log / route / meaning), re-parented into panels
Everything else is rewritten around the new composition.
"""
import re

PATH = "resources/html/zhenghe.html"
old = open(PATH, encoding="utf-8").read()

# --- map svg (open tag .. first </svg>) ---
m = re.search(r'^\s*<svg class="map-svg.*?</svg>', old, re.M | re.S)
assert m and 'id="mapSvg"' in m.group(0) and 'id="routes"' in m.group(0)
svg = m.group(0)

# --- first script IIFE (map logic), up to the nav-IIFE comment ---
m = re.search(r"<script>\n\(function\(\)\{\n  var svg=document\.getElementById\('mapSvg'\);.*?\n\}\)\(\);\n", old, re.S)
assert m, "script1 not found"
script1 = m.group(0)[len("<script>\n"):]
assert "showAll();" in script1 and "getElementById('pgs')" in script1

# --- content blocks: grab each section, then its card-inner block ---
def section(sid):
    m = re.search(r'<section id="%s"[^>]*>(.*?)</section>' % sid, old, re.S)
    assert m, "section not found: " + sid
    return m.group(1)

bg_inner = section("bg")
m = re.search(r'<div class="card">\s*(.*?)\s*</div>\s*$', bg_inner, re.S)
assert m, "bg card inner"
bg = m.group(1).strip()
assert bg.count("<p>") == 3, "bg paragraphs: %d" % bg.count("<p>")

tl_inner = section("timeline")
m = re.search(r'(<div class="log" role="list".*?)</div>\s*</div>\s*$', tl_inner, re.S)
assert m, "log block"
log = m.group(1).strip()
assert log.count('class="row"') == 7, "log rows: %d" % log.count('class="row"')

rt_inner = section("route")
m = re.search(
    r'(<p style="max-width:none;">郑和船队.*?</p>)\s*'
    r'(<div class="segs" role="list".*?)</div>\s*'
    r'(<div class="path">.*?</div>\s*</div>)\s*$',
    rt_inner, re.S)
assert m, "route blocks"
route_intro, segs, path = (g.strip() for g in m.groups())
assert segs.count('class="seg"') == 6
route = route_intro + "\n" + segs + "\n" + path

mg_inner = section("meaning")
m = re.search(r'(<div class="sig" role="list".*?)</div>\s*</div>\s*$', mg_inner, re.S)
assert m, "meaning block"
meaning = m.group(1).strip()
assert meaning.count('class="it"') == 6, "meaning items: %d" % meaning.count('class="it"')

new = open("resources/html/zhenghe-template.html", encoding="utf-8").read()

out = (new
       .replace("__SVG__", svg)
       .replace("__BG__", bg)
       .replace("__LOG__", log)
       .replace("__ROUTE__", route)
       .replace("__MEANING__", meaning)
       .replace("__SCRIPT1__", script1))

# sanity: no placeholder left
for tok in ("__SVG__", "__BG__", "__LOG__", "__ROUTE__", "__MEANING__",
            "__SCRIPT1__"):
    assert tok not in out, tok + " left"

open(PATH, "w", encoding="utf-8").write(out)
import os
os.remove("resources/html/zhenghe-template.html")
print("ok:", len(out.splitlines()), "lines;",
      "ids ok:", all(x in out for x in [
          'id="mapSvg"', 'id="routes"', 'id="legend"', 'id="playBtn"', 'id="prevBtn"',
          'id="nextBtn"', 'id="allBtn"', 'id="pgs"', 'id="mapInfo"', 'id="infoNo"',
          'id="infoYr"', 'id="infoPath"', 'id="sideNav"', 'id="bg"', 'id="timeline"',
          'id="route"', 'id="meaning"', 'id="map"']))
