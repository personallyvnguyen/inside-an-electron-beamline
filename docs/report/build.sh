#!/bin/sh
# build.sh: numbers, figures, report.pdf and the page /report/ from data/
set -e; cd "$(dirname "$0")"; python3 make_numbers.py > /dev/null; [ "$1" = text ] || python3 make_figures.py
for i in 1 2 3; do pdflatex -interaction=nonstopmode -halt-on-error report.tex > build.log || { tail -30 build.log; exit 1; }; done; grep -E "Overfull|undefined|Output written" build.log || true
python3 make_web.py
