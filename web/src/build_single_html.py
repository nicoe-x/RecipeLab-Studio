#!/usr/bin/env python3
"""Bundle web/src/* into standalone single-file web/RecipeLab-Studio.html."""
import os
import re

SRC_DIR = os.path.dirname(os.path.abspath(__file__))
OUT_HTML = os.path.abspath(os.path.join(SRC_DIR, '..', 'RecipeLab-Studio.html'))

with open(os.path.join(SRC_DIR, 'index.template.html'), 'r', encoding='utf-8') as f:
    tpl = f.read()

def repl(m):
    fname = m.group(1)
    with open(os.path.join(SRC_DIR, fname), 'r', encoding='utf-8') as sf:
        return sf.read()

out = re.sub(r'/\* __INLINE_SCRIPT:([^\s*]+)__ \*/', repl, tpl)
with open(OUT_HTML, 'w', encoding='utf-8') as f:
    f.write(out)

print(f'Bundled {OUT_HTML} ({os.path.getsize(OUT_HTML):,} bytes)')
