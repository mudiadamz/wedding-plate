"""Cuts the eight portraits out of the sheet (4 x 2 on paper, 1536 x 1024) into guests/*.webp: python tools/cut_guests.py <sheet.jpg>"""
import sys
from pathlib import Path
from PIL import Image, ImageStat

SIDE, ABOVE, SAVED = 340, 22, 320  # pixels of the sheet, air over the hair, pixels of a file (104 on the page at 3x)
# file: (the middle of the head, the top of the hair)
GUESTS = {'cowok': (212, 5), 'cowok-ikal': (600, 5), 'cowok-peci': (962, 5), 'cowok-gondrong': (1345, 9),
          'cewek': (197, 487), 'hijab': (585, 497), 'cewek-sanggul': (955, 485), 'cewek-kuncir': (1345, 500)}
PAPER_FROM, PAPER_TO, PAPER_RUN = 476, 492, 4  # rows between which the shirts of the upper row end in paper

sheet = Image.open(sys.argv[1]).convert('RGB')
paper = tuple(round(value) for value in ImageStat.Stat(sheet.crop((390, 0, 470, 28))).mean)

lower = sheet.copy()  # the lower row without the shirts above it
pixel = sheet.load()
for x in range(sheet.width):
    ends = [y for y in range(PAPER_FROM, PAPER_TO) if all(min(pixel[x, y + i]) > 150 for i in range(PAPER_RUN))]
    lower.paste(paper, (x, 0, x + 1, ends[0] + 2 if ends else PAPER_FROM))

folder = Path(__file__).resolve().parent.parent / 'guests'
for name, (middle, hair) in GUESTS.items():
    source, top, left = lower if hair > 400 else sheet, hair - ABOVE, middle - SIDE // 2
    cut = Image.new('RGB', (SIDE, SIDE), paper)
    first = max(0, -top)
    cut.paste(source.crop((left, top + first, left + SIDE, top + SIDE)), (0, first))
    cut.resize((SAVED, SAVED), Image.LANCZOS).save(folder / f'{name}.webp', quality=80, method=6)
