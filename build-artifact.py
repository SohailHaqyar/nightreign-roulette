#!/usr/bin/env python3
"""Turn nightreign-roulette.html into a publishable Claude artifact fragment.

Two things stand between the local file and a working artifact:

  1. The artifact host supplies <!doctype>/<html>/<head>/<body> itself, so the
     source must ship as a fragment — <style> + markup + <script>, nothing else.
  2. A strict CSP blocks every external host, so the Google Fonts @import dies
     silently and Cinzel/Spectral/Plex Mono fall back to the default serif.
     Fix: download the woff2 files and inline them as @font-face data URIs.

Run this after editing nightreign-roulette.html, then republish the output at
the SAME artifact URL to keep the link your friends already have.
"""

import base64
import re
import urllib.request
from collections import OrderedDict
from pathlib import Path

HERE = Path(__file__).parent
SRC = HERE / "nightreign-roulette.html"
DST = HERE / "nightreign-roulette-artifact.html"

GOOGLE_FONTS_CSS = (
    "https://fonts.googleapis.com/css2"
    "?family=Cinzel:wght@500;600;700"
    "&family=Spectral:ital,wght@0,400;0,500;0,600;1,400"
    "&family=IBM+Plex+Mono:wght@400;500"
    "&display=swap"
)

# Google serves woff2 only to modern UAs; the default urllib UA gets ttf.
MODERN_UA = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/120.0 Safari/537.36"
)

# Player names are latin; the cyrillic/greek/vietnamese subsets are dead weight.
WANTED_SUBSETS = ("latin", "latin-ext")


def fetch(url):
    return urllib.request.urlopen(
        urllib.request.Request(url, headers={"User-Agent": MODERN_UA})
    ).read()


def field(block, name):
    m = re.search(name + r"\s*:\s*([^;]+);", block)
    return m.group(1).strip() if m else None


def build_font_css():
    css = fetch(GOOGLE_FONTS_CSS).decode()
    blocks = re.findall(r"/\*\s*([\w-]+)\s*\*/\s*(@font-face\s*\{.*?\})", css, re.S)
    wanted = [b for subset, b in blocks if subset in WANTED_SUBSETS]

    # Variable fonts serve several weights from one file, so group by URL and
    # emit a weight *range* — otherwise the same binary is base64'd 3x over.
    groups = OrderedDict()
    for block in wanted:
        url = re.search(r"url\((https://[^)]+)\)", block).group(1)
        g = groups.setdefault(
            url,
            {
                "family": field(block, "font-family"),
                "style": field(block, "font-style"),
                "range": field(block, "unicode-range"),
                "weights": set(),
            },
        )
        g["weights"].add(int(field(block, "font-weight")))

    faces, raw = [], 0
    for url, g in groups.items():
        data = fetch(url)
        raw += len(data)
        w = sorted(g["weights"])
        weight = str(w[0]) if len(w) == 1 else f"{w[0]} {w[-1]}"
        faces.append(
            "@font-face{{font-family:{family};font-style:{style};font-weight:{weight};"
            "font-display:swap;src:url(data:font/woff2;base64,{b64}) format('woff2');"
            "unicode-range:{range};}}".format(
                family=g["family"],
                style=g["style"],
                weight=weight,
                b64=base64.b64encode(data).decode(),
                range=g["range"],
            )
        )

    print(f"fonts: {len(blocks)} faces -> {len(groups)} blocks, {raw:,} B of woff2")
    return "\n".join(faces) + "\n"


def main():
    html = SRC.read_text()
    style = re.search(r"<style>(.*?)</style>", html, re.S).group(1)
    body = re.search(r"<body>(.*?)</body>", html, re.S).group(1)

    if "@import" not in style:
        raise SystemExit("expected a Google Fonts @import in the source <style>")
    style = re.sub(r"\s*@import url\([^)]*\);\s*", "\n", style, count=1)

    out = (
        "<title>Deep of Night Roulette</title>\n"
        "<style>\n" + build_font_css() + style + "</style>\n" + body.strip() + "\n"
    )

    # The CSP failure mode is silent, so fail loudly here instead.
    for forbidden in ("googleapis", "gstatic", "<html", "<body", "DOCTYPE"):
        if forbidden in out:
            raise SystemExit(f"artifact still contains {forbidden!r}")

    DST.write_text(out)
    print(f"wrote {DST.name}: {len(out):,} B (cap is 16 MB)")


if __name__ == "__main__":
    main()
