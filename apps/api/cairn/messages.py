"""Fixed worker-facing wording. Task-specific wording comes from packs."""

from cairn.models import Value
from cairn.pack import Bilingual, FieldSpec


def bi(en: str, hi: str) -> Bilingual:
    return Bilingual(en=en, hi=hi)


UNIT_HI = {
    "m": "मीटर",
    "cm": "सेमी",
    "mm": "मिमी",
    "ft": "फुट",
    "in": "इंच",
    "m3": "घन मीटर",
    "kg": "किलो",
    "min": "मिनट",
    "h": "घंटे",
}
UNIT_EN = {"m3": "m³", "in": "inches"}


def show_number(value: float) -> str:
    return f"{value:.4f}".rstrip("0").rstrip(".")


def show(spec: FieldSpec, value: Value) -> Bilingual:
    """A value the way a person reads it."""
    if spec.type == "photo":
        return bi("Photo added", "फ़ोटो जुड़ी है")
    if isinstance(value, bool):
        return bi("Yes", "हाँ") if value else bi("No", "नहीं")
    if spec.type == "enum":
        option = next((o for o in spec.options if o.value == value), None)
        return option.label if option else bi(str(value), str(value))
    if isinstance(value, int | float):
        number = show_number(float(value))
        unit = spec.unit or ""
        return bi(
            f"{number} {UNIT_EN.get(unit, unit)}".strip(),
            f"{number} {UNIT_HI.get(unit, unit)}".strip(),
        )
    return bi(str(value), str(value))


PHOTO_PROBLEMS: dict[str, Bilingual] = {
    "blurred": bi(
        "This photo is blurred. Hold the phone still and take it again.",
        "फ़ोटो धुंधली है। फ़ोन स्थिर रखकर दोबारा लें।",
    ),
    "too_dark": bi(
        "This photo is too dark. Turn on the flash or move to more light.",
        "फ़ोटो बहुत अंधेरी है। फ़्लैश चालू करें या रोशनी में लें।",
    ),
    "too_bright": bi(
        "This photo is washed out. Turn away from the light and take it again.",
        "फ़ोटो में रोशनी बहुत ज़्यादा है। दिशा बदलकर दोबारा लें।",
    ),
    "too_small": bi(
        "This photo is too small to read. Use the camera, not a screenshot or thumbnail.",
        "फ़ोटो बहुत छोटी है। कैमरे से नई फ़ोटो लें।",
    ),
    "duplicate": bi(
        "This photo is already used for another item. Take a separate photo.",
        "यह फ़ोटो किसी और चीज़ के लिए लग चुकी है। अलग फ़ोटो लें।",
    ),
    "used_in_other_record": bi(
        "This photo also appears in another record. Take a new one if it is not from this job.",
        "यह फ़ोटो किसी दूसरे रिकॉर्ड में भी है। अगर इस काम की नहीं है तो नई लें।",
    ),
    "old": bi(
        "The photo's own date is earlier than this job allows. Take a new one if you can.",
        "फ़ोटो पुरानी लगती है। हो सके तो नई फ़ोटो लें।",
    ),
    "far_away": bi(
        "This photo's location is far from the other photos in this record.",
        "इस फ़ोटो की जगह बाकी फ़ोटो से बहुत दूर है।",
    ),
    "face_visible": bi(
        "There may be a face in this photo. Blur it or take the photo again.",
        "फ़ोटो में शायद किसी का चेहरा है। उसे धुंधला करें या दोबारा फ़ोटो लें।",
    ),
}
REJECTING = {"blurred", "too_dark", "too_bright", "too_small"}

REASONS: dict[str, Bilingual] = {
    "missing": bi("Not provided yet", "अभी नहीं बताया गया"),
    "cannot_provide": bi("The worker could not get this", "वर्कर यह नहीं दे सका"),
    "conflict": bi("Two different values were given", "दो अलग-अलग आँकड़े मिले"),
    "rule_failed": bi("Does not fit with another value", "दूसरे आँकड़े से मेल नहीं खाता"),
    "photo_missing": bi("The photo proof is missing", "फ़ोटो का सबूत नहीं है"),
    "voice_missing": bi("The spoken proof is missing", "बोला हुआ सबूत नहीं है"),
    "not_confirmed": bi("Waiting for the worker's yes", "वर्कर की हाँ बाकी है"),
    "low_confidence": bi("The audio was hard to hear", "आवाज़ साफ़ नहीं थी"),
    "noisy": bi("Recorded in a noisy place", "शोर वाली जगह पर रिकॉर्ड हुआ"),
    "hedged": bi("The worker sounded unsure", "वर्कर को पक्का नहीं था"),
    "unit_assumed": bi("No unit was spoken", "इकाई नहीं बोली गई"),
    "readings_differ": bi("Two readings of the words disagree", "शब्दों के दो मतलब निकले"),
    "model_only": bi("Found only by the language model", "केवल AI मॉडल ने पढ़ा"),
    "ocr": bi("Read from a photo by software", "फ़ोटो से सॉफ़्टवेयर ने पढ़ा"),
    "sounds_alike": bi("Sounds like another number", "दूसरे नंबर जैसा सुनाई देता है"),
    "confirmed": bi("The worker confirmed it", "वर्कर ने पुष्टि की"),
    "evidence_linked": bi("Linked to its proof", "सबूत से जुड़ा है"),
    "photo_ok": bi("Photo passed the quality checks", "फ़ोटो की गुणवत्ता जाँच पूरी"),
    "photo_flagged": bi("The photo needs a look", "फ़ोटो देखने की ज़रूरत है"),
}

QUESTIONS: dict[str, Bilingual] = {
    "ambiguous": bi(
        "I heard more than one answer for {en}. Which is right?",
        "{hi} के लिए एक से ज़्यादा जवाब सुने। सही कौन सा है?",
    ),
    "unit_mismatch": bi(
        "I heard a number for {en}, but the unit does not fit. Please say it again.",
        "{hi} का नंबर सुना, पर इकाई सही नहीं लगी। फिर से बोलें।",
    ),
    "negated": bi(
        "You said that value for {en} is wrong. What is the right one?",
        "आपने कहा {hi} का वह आँकड़ा ग़लत है। सही क्या है?",
    ),
    "not_exact": bi(
        "You said more or less than a number for {en}. What is the exact reading?",
        "आपने {hi} किसी नंबर से कम या ज़्यादा बताया। सही रीडिंग क्या है?",
    ),
    "say_full_date": bi(
        "Please say the full date for {en}, with day, month and year.",
        "{hi} की पूरी तारीख़ बोलें, दिन, महीना और साल।",
    ),
    "quote_missing": bi(
        "I could not match {en} to your words. Please say it again.",
        "{hi} आपके शब्दों से मेल नहीं खाया। फिर से बोलें।",
    ),
}


def about(template: Bilingual, spec: FieldSpec) -> Bilingual:
    return bi(template.en.format(en=spec.label.en.lower()), template.hi.format(hi=spec.label.hi))


REPEAT = {
    "low_confidence": bi(
        "I could not hear that clearly. Please say it again.",
        "साफ़ सुनाई नहीं दिया। फिर से बोलें।",
    ),
    "noisy": bi(
        "It is too noisy. Hold the phone closer and say it again.",
        "शोर बहुत है। फ़ोन पास लाकर फिर से बोलें।",
    ),
    "clipped": bi(
        "The sound was too loud and broke up. Hold the phone a little further away.",
        "आवाज़ बहुत तेज़ थी और फट गई। फ़ोन थोड़ा दूर रखें।",
    ),
    "quiet": bi(
        "I could barely hear you. Speak closer to the phone.",
        "आवाज़ बहुत धीमी थी। फ़ोन के पास बोलें।",
    ),
    "short": bi(
        "That recording was too short. Hold the button and speak.",
        "रिकॉर्डिंग बहुत छोटी थी। बटन दबाकर बोलें।",
    ),
    "nothing_found": bi(
        "I did not find an answer in that. Please try again.",
        "इसमें जवाब नहीं मिला। फिर से कोशिश करें।",
    ),
    "unknown_value": bi(
        "That is fine. If you cannot get it, tap “I can't get this” and pick a reason.",
        "कोई बात नहीं। अगर यह नहीं मिल सकता तो “यह नहीं मिल सकता” दबाकर कारण चुनें।",
    ),
}


LISTENING = bi("Go ahead. Here is the question again.", "बोलिए। सवाल फिर से यह है।")
