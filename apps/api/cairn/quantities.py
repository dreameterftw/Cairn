"""Deterministic parser for spoken quantities in English, Hindi and Hinglish.

Handles digits (ASCII and Devanagari), number words, colloquial fractions
(dedh, dhai, saade teen, paune do, sawa) and units. It never guesses: anything
it cannot read is simply not returned.
"""

from dataclasses import dataclass

from cairn.text import Token, tokenize, word_key

_HINDI = """
0 शून्य जीरो shunya zero ज़ीरो
1 एक ek one वन
2 दो do two टू
3 तीन teen three थ्री
4 चार char four फोर फ़ोर
5 पांच पाँच paanch panch five फाइव फ़ाइव
6 छह छः छे छ chhah chhe cheh six सिक्स
7 सात saat seven सेवन
8 आठ aath eight एट
9 नौ nau nine नाइन
10 दस das dus ten टेन
11 ग्यारह gyarah gyaarah eleven इलेवन ग्यारा
12 बारह barah twelve ट्वेल्व बारा
13 तेरह terah thirteen थर्टीन
14 चौदह chaudah fourteen फोर्टीन चौदा
15 पंद्रह पन्द्रह pandrah fifteen फिफ्टीन पंदरह पन्दरह पंद्रा पन्द्रा
16 सोलह solah sixteen सिक्सटीन सोला
17 सत्रह satrah seventeen सेवनटीन सत्रा
18 अठारह atharah atthara eighteen एटीन अठारा
19 उन्नीस unnis nineteen नाइनटीन
20 बीस bees twenty ट्वेंटी
21 इक्कीस ikkis ikees ikis
22 बाईस बाइस bais baees
23 तेईस तेइस teis teyis
24 चौबीस chaubis
25 पच्चीस pachis pachchis
26 छब्बीस chhabbis
27 सत्ताईस सत्ताइस sattais satais sattaees
28 अट्ठाईस अठ्ठाईस अट्ठाइस atthais athais atthaees
29 उनतीस untis unatis untees unnatis unattis
30 तीस tees thirty थर्टी
31 इकतीस ikattis iktis ikatis ikkatis
32 बत्तीस battis batis
33 तैंतीस taintis tentis tetis taitis
34 चौंतीस chautis chauntis chountis
35 पैंतीस paintis paintees pentis
36 छत्तीस chhattis chattis
37 सैंतीस saintis saintees sentis
38 अड़तीस adtis artis adtees
39 उनतालीस untalis unchalis untaalees
40 चालीस chalis forty फोर्टी
41 इकतालीस iktalis iktalees
42 बयालीस bayalis bayaalis
43 तैंतालीस taintalis tentalis
44 चवालीस chavalis chauvalis chaualis
45 पैंतालीस paintalis pentalis
46 छियालीस chhiyalis
47 सैंतालीस saintalis sentalis
48 अड़तालीस adtalis artalis
49 उनचास unchas unanchas
50 पचास pachas fifty फिफ्टी
51 इक्यावन ikyavan ikyawan ikkavan
52 बावन bavan
53 तिरपन tirpan tirepan
54 चौवन chauvan
55 पचपन pachpan
56 छप्पन chhappan
57 सत्तावन sattavan
58 अट्ठावन atthavan athavan atthawan
59 उनसठ unsath unsaath
60 साठ saath sath sixty सिक्सटी
61 इकसठ iksath iksaath
62 बासठ basath
63 तिरसठ tirsath
64 चौंसठ chausath chaunsath chausaath
65 पैंसठ painsath
66 छियासठ chhiyasath chiyasath
67 सड़सठ sadsath sarsath satsath
68 अड़सठ adsath arsath
69 उनहत्तर unhattar unhatar
70 सत्तर sattar seventy सेवेंटी
71 इकहत्तर ikhattar
72 बहत्तर bahattar bahatar
73 तिहत्तर tihattar
74 चौहत्तर chauhattar chauhatar
75 पचहत्तर pachhattar pichattar pachattar
76 छिहत्तर chhihattar
77 सतहत्तर satahattar satattar sathattar
78 अठहत्तर athahattar athattar
79 उन्यासी unyasi unasi unnasi uniyasi
80 अस्सी assi eighty एटी
81 इक्यासी ikyasi
82 बयासी bayasi bayassi
83 तिरासी tirasi
84 चौरासी chaurasi chaurassi
85 पचासी pachasi
86 छियासी chhiyasi
87 सत्तासी satasi sattasi
88 अट्ठासी athasi atthasi
89 नवासी navasi
90 नब्बे nabbe navve ninety नाइनटी नाइंटी
91 इक्यानवे ikyanve ikyanave ikyanbe
92 बानवे banve
93 तिरानवे tiranve
94 चौरानवे chauranve
95 पचानवे pachanve panchanve pachyanve
96 छियानवे chhiyanve
97 सत्तानवे sattanve
98 अट्ठानवे atthanve athanve
99 निन्यानवे ninyanve
"""


def _load_words() -> dict[str, int]:
    words: dict[str, int] = {}
    for line in _HINDI.strip().splitlines():
        value, *names = line.split()
        words.update({word_key(name): int(value) for name in names})
    return words


def _keys(names: str) -> set[str]:
    return {word_key(n) for n in names.split()}


WORDS = _load_words()
ENGLISH_TENS = _keys(
    "twenty thirty forty fifty sixty seventy eighty ninety"
    " ट्वेंटी थर्टी फोर्टी फिफ्टी सिक्सटी सेवेंटी एटी नाइनटी"
)
ENGLISH_UNDER_TEN = _keys(
    "one two three four five six seven eight nine वन टू थ्री फोर फाइव सिक्स सेवन एट नाइन"
)
SCALES = {
    **dict.fromkeys(_keys("sau सौ hundred हंड्रेड"), 100),
    **dict.fromkeys(_keys("hazaar hazar हज़ार हजार thousand थाउज़ेंड"), 1000),
    **dict.fromkeys(_keys("lakh laakh लाख"), 100_000),
    **dict.fromkeys(_keys("crore karod करोड़"), 10_000_000),
}
STANDALONE = {
    **dict.fromkeys(_keys("dedh derh डेढ़ डेढ"), 1.5),
    **dict.fromkeys(_keys("dhai dhaai adhai ढाई ढाइ अढ़ाई"), 2.5),
}
OFFSETS = {
    **dict.fromkeys(_keys("saade sadhe saadhe sade साढ़े साढे"), 0.5),
    **dict.fromkeys(_keys("sawa sava सवा"), 0.25),
    **dict.fromkeys(_keys("paune pone पौने"), -0.25),
}
SAWA = _keys("sawa sava सवा")
PARTS = {
    **dict.fromkeys(_keys("half aadha adha aadhi आधा आधी हाफ"), 0.5),
    **dict.fromkeys(_keys("quarter pav paav पाव"), 0.25),
    **dict.fromkeys(_keys("paun pauna पौन पौना"), 0.75),
}
QUARTERS = _keys("quarters chauthai चौथाई")
POINT = _keys("point dashamlav dashamlava पॉइंट प्वाइंट पॉइन्ट दशमलव")
AND = _keys("and aur और")

# "do" is also the English verb and the Hindi request form ("kar do" = "please do it").
DO = _keys("do दो")
VERB_STEMS = _keys(
    "kar de bata bhej likh laga hata chhod rakh daal dal ho kara karva dikha bana jod dila"
    " कर दे बता भेज लिख लगा हटा छोड़ रख डाल हो करा करवा दिखा बना जोड़ दिला"
)
ENGLISH_BEFORE_DO = _keys("to i we you they please can should")
ENGLISH_AFTER_DO = _keys("not it you we i they the this that")
BEFORE_SAATH = _keys("ke mere uske iske unke")

UNITS: dict[str, tuple[str, str, float]] = {}
"""key -> (canonical unit, dimension, factor to the dimension's base unit)"""


def _unit(names: str, canonical: str, dimension: str, factor: float) -> None:
    UNITS.update(
        {
            word_key(n) if n.isalpha() or n >= "\u0900" else n: (canonical, dimension, factor)
            for n in names.split()
        }
    )


_unit("m meter meters metre metres mitr mtr मीटर मी", "m", "length", 1.0)
_unit("एमएम", "mm", "length", 0.001)
_unit("सीएम", "cm", "length", 0.01)
_unit("cm centimeter centimeters centimetre centimetres सेंटीमीटर सेमी", "cm", "length", 0.01)
_unit("mil mils", "mm", "length", 0.001)
_unit("mm millimeter millimeters millimetre millimetres मिलीमीटर मिमी", "mm", "length", 0.001)
_unit("ft feet foot fit fut phut फुट फीट फ़ीट फिट", "ft", "length", 0.3048)
_unit("inch inches इंच", "in", "length", 0.0254)
_unit("m3 m^3 m³ cum", "m3", "volume", 1.0)
_unit("litre litres liter liters लीटर", "L", "volume", 0.001)
_unit("kg kilo kilos kgs kilogram kilograms किलो किलोग्राम", "kg", "mass", 1.0)
_unit("°F fahrenheit फ़ारेनहाइट फारेनहाइट", "°F", "temperature", 1.0)
_unit("celsius degree degrees digri डिग्री °", "°C", "temperature", 1.0)
_unit("psi पीएसआई पीएसाई", "psi", "pressure", 1.0)
_unit("bar", "bar", "pressure", 14.5037738)
_unit("volt volts वोल्ट v", "V", "voltage", 1.0)
_unit("amp amps ampere amperes एम्पियर एंपियर", "A", "current", 1.0)
_unit("percent pratishat fisdi प्रतिशत फीसदी फ़ीसदी %", "%", "ratio", 1.0)
_unit("minute minutes मिनट", "min", "time", 1.0)
_unit("hour hours ghanta ghante घंटा घंटे", "h", "time", 60.0)
DEGREES = _keys("degree degrees digri डिग्री °")
FAHRENHEIT_HI = _keys("फ़ारेनहाइट")
CUBIC = _keys("cubic ghan क्यूबिक घन")
CANONICAL = {canonical: (dim, factor) for canonical, dim, factor in UNITS.values()}

SOUND_ALIKE: dict[int, tuple[int, ...]] = {}


def _confusable(*group: int) -> None:
    for n in group:
        SOUND_ALIKE[n] = (*SOUND_ALIKE.get(n, ()), *(m for m in group if m != n))


for _teen in range(13, 20):
    _confusable(_teen, (_teen - 10) * 10)
for _pair in [(7, 60), (50, 55), (15, 50), (23, 30), (24, 26), (22, 32), (39, 49), (19, 29)]:
    if _pair[1] not in SOUND_ALIKE.get(_pair[0], ()):
        _confusable(*_pair)


@dataclass(frozen=True)
class Quantity:
    value: float
    unit: str | None
    start: int
    end: int
    weak: bool = False
    """True for a bare "ek"/"one", which is often an article and not a count."""


def tidy(value: float) -> float:
    return round(value, 6)


def dimension_of(unit: str | None) -> str | None:
    return CANONICAL[unit][0] if unit in CANONICAL else None


def convert(value: float, unit: str | None, target: str | None) -> float | None:
    """Converts between units of one dimension. None means they are not comparable."""
    if unit is None or unit == target:
        return tidy(value)
    if (unit, target) == ("°F", "°C"):
        return tidy((value - 32) * 5 / 9)
    if unit not in CANONICAL or target not in CANONICAL or "°F" in (unit, target):
        return None
    (from_dim, from_factor), (to_dim, to_factor) = CANONICAL[unit], CANONICAL[target]
    return tidy(value * from_factor / to_factor) if from_dim == to_dim else None


class _Reader:
    def __init__(self, tokens: list[Token]):
        self.tokens = tokens

    def key(self, i: int) -> str:
        return self.tokens[i].key if 0 <= i < len(self.tokens) else ""

    def kind(self, i: int) -> str:
        return self.tokens[i].kind if 0 <= i < len(self.tokens) else ""

    def small(self, i: int) -> float | None:
        """A single number token: digits, or one number word below 100."""
        if self.kind(i) == "num":
            return float(self.tokens[i].text.replace(",", ""))
        key = self.key(i)
        if self.kind(i) != "word" or key not in WORDS or self._is_homograph(i):
            return None
        return float(WORDS[key])

    def _is_homograph(self, i: int) -> bool:
        key, before, after = self.key(i), self.key(i - 1), self.key(i + 1)
        if key in DO:
            return before in VERB_STEMS or before in ENGLISH_BEFORE_DO or after in ENGLISH_AFTER_DO
        if self.tokens[i].text == "tin":
            return True
        return key == word_key("saath") and before in BEFORE_SAATH

    def number(self, i: int) -> tuple[float, int] | None:
        """Reads the longest number starting at token i. Returns (value, next index)."""
        key = self.key(i)
        if key in STANDALONE:
            return self._scaled(STANDALONE[key], i + 1)
        if key in OFFSETS:
            return self._offset(i)
        if key in PARTS:
            return PARTS[key], i + 1
        if key in POINT:
            return self._decimal(0.0, i)
        slash = self._slash_fraction(i)
        if slash:
            return slash
        whole = self._whole(i)
        return self._suffix(*whole) if whole else None

    def _scaled(self, value: float, i: int) -> tuple[float, int]:
        while self.key(i) in SCALES:
            value *= SCALES[self.key(i)]
            i += 1
        return value, i

    def _offset(self, i: int) -> tuple[float, int] | None:
        base = self.small(i + 1)
        if base is not None:
            return self._scaled(base + OFFSETS[self.key(i)], i + 2)
        return self._scaled(1.25, i + 1) if self.key(i) in SAWA else None

    def _slash_fraction(self, i: int) -> tuple[float, int] | None:
        if self.kind(i) != "num" or self.key(i + 1) != "/" or self.kind(i + 2) != "num":
            return None
        top, bottom = float(self.tokens[i].text), float(self.tokens[i + 2].text)
        return (top / bottom, i + 3) if 0 < top < bottom <= 16 else None

    def _spoken_hundreds(self, i: int) -> tuple[float, int] | None:
        """ "one twenty five" is 125 in everyday English."""
        if self.key(i) not in ENGLISH_UNDER_TEN or self.key(i + 1) not in ENGLISH_TENS:
            return None
        hundreds, tens, unit = WORDS[self.key(i)], WORDS[self.key(i + 1)], 0
        if self.key(i + 2) in ENGLISH_UNDER_TEN:
            unit = WORDS[self.key(i + 2)]
        return float(hundreds * 100 + tens + unit), i + (3 if unit else 2)

    def _whole(self, i: int) -> tuple[float, int] | None:
        if spoken := self._spoken_hundreds(i):
            return spoken
        total, current, seen, after_scale = 0.0, 0.0, False, False
        previous = ""
        while i < len(self.tokens):
            key = self.key(i)
            value = self.small(i)
            if value is not None:
                tens_then_unit = previous in ENGLISH_TENS and 0 < value < 10
                if seen and not (after_scale and value < 100) and not tens_then_unit:
                    break
                current += value
                after_scale = False
            elif key in SCALES:
                if SCALES[key] == 100:
                    current = (current or 1) * 100
                else:
                    total += (current or 1) * SCALES[key]
                    current = 0.0
                after_scale = True
            elif after_scale and key in AND and self.small(i + 1) is not None:
                i += 1
                continue
            else:
                break
            seen, previous = True, key
            i += 1
        return (total + current, i) if seen else None

    def _suffix(self, value: float, i: int) -> tuple[float, int] | None:
        if self.key(i) in POINT:
            # "seven point ..." with nothing readable after it is not seven.
            return self._decimal(value, i)
        if self.key(i) in QUARTERS and value in (1, 3):
            return value / 4, i + 1
        slash = self._slash_fraction(i)
        if slash and value == int(value):
            return value + slash[0], slash[1]
        j = i + 1 if self.key(i) in AND else i
        j = j + 1 if j > i and self.key(j) == "a" else j
        if j > i and self.key(j) in PARTS:
            return value + PARTS[self.key(j)], j + 1
        return value, i

    def _decimal(self, whole: float, i: int) -> tuple[float, int] | None:
        digits, j = "", i + 1
        while (value := self.small(j)) is not None and value == int(value):
            tens_then_unit = self.key(j - 1) in ENGLISH_TENS and digits and value < 10
            if tens_then_unit:
                digits = digits[:-1]
            digits += self.tokens[j].text if self.kind(j) == "num" else str(int(value))
            j += 1
        return (float(f"{int(whole)}.{digits}"), j) if digits else None

    def unit(self, i: int) -> tuple[str, int] | None:
        if self.key(i) == "of" and self.key(i + 1) in ("a", "an"):
            i += 2  # "three quarters of a metre"
        if self.key(i) in DEGREES and self.key(i + 1) in {"f", "fahrenheit", *FAHRENHEIT_HI}:
            return "°F", i + 2
        if self.key(i) in CUBIC and UNITS.get(self.key(i + 1), ("",))[0] == "m":
            return "m3", i + 2
        if self.key(i) in UNITS:
            canonical = UNITS[self.key(i)][0]
            skip = 2 if canonical == "°C" and self.key(i + 1) in {"c", "celsius", "सेल्सियस"} else 1
            return canonical, i + skip
        return None


def _date_tokens(tokens: list[Token]) -> set[int]:
    """Indexes of tokens inside d/m/y or y-m-d dates, which are not quantities."""
    used: set[int] = set()
    for i in range(len(tokens) - 4):
        window = tokens[i : i + 5]
        shape = [t.kind for t in window] == ["num", "sym", "num", "sym", "num"]
        if shape and window[1].text == window[3].text and window[1].text in "/-":
            used.update(range(i, i + 5))
    return used


def _without_joining_hyphens(tokens: list[Token]) -> list[Token]:
    """ "seventy-five" is one number, not seventy and then five."""

    def joins(i: int) -> bool:
        if tokens[i].text != "-" or not 0 < i < len(tokens) - 1:
            return False
        before, after = tokens[i - 1], tokens[i + 1]
        touching = before.end == tokens[i].start and tokens[i].end == after.start
        return touching and before.kind == after.kind == "word"

    return [t for i, t in enumerate(tokens) if not joins(i)]


def parse_quantities(text: str) -> list[Quantity]:
    tokens = _without_joining_hyphens(tokenize(text))
    reader, dates = _Reader(tokens), _date_tokens(tokens)
    found: list[Quantity] = []
    i = 0
    while i < len(tokens):
        read = None if i in dates else reader.number(i)
        if read is None:
            i += 1
            continue
        value, j = read
        unit = reader.unit(j)
        weak = j == i + 1 and unit is None and tokens[i].key in {"ek", "एक", "one"}
        end = unit[1] if unit else j
        quantity = Quantity(
            tidy(value), unit[0] if unit else None, tokens[i].start, tokens[end - 1].end, weak
        )
        found = _join_smaller_unit(found, quantity, text)
        i = end
    return found


# Larger unit, smaller unit, how many smaller ones make a larger one
COMPOUND = {("ft", "in"): 12, ("m", "cm"): 100, ("m", "mm"): 1000, ("h", "min"): 60}


def _join_smaller_unit(found: list[Quantity], new: Quantity, text: str) -> list[Quantity]:
    """ "do meter chalis centimeter" is one length, 2.4 m."""
    last = found[-1] if found else None
    size = COMPOUND.get((last.unit or "", new.unit or "")) if last else None
    if last is None or size is None or new.value >= size or last.value != int(last.value):
        return [*found, new]
    between = tokenize(text[last.end : new.start])
    if any(t.key not in AND for t in between):
        return [*found, new]
    total = tidy(last.value + new.value / size)
    return [*found[:-1], Quantity(total, last.unit, last.start, new.end)]
