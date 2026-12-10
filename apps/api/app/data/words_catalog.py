"""Combined N5-N1 vocabulary catalog."""

from __future__ import annotations

from app.data.words_n2_n1 import N1_WORDS, N2_WORDS
from app.data.words_n5_n4_n3 import N3_WORDS, N4_WORDS, N5_WORDS, WordSeedItem

WORDS_CATALOG: list[WordSeedItem] = [
    *N3_WORDS,
    *N5_WORDS,
    *N4_WORDS,
    *N2_WORDS,
    *N1_WORDS,
]
