/** The five organizer stress conditions, shared by the landing page and the stress lab. */
export const STRESS = [
  {
    id: "noisy_hinglish",
    en: "Noisy Hinglish",
    hi: "शोर में हिंग्लिश",
    enBody: "Two languages in one sentence, with low-confidence audio.",
    hiBody: "एक ही वाक्य में दो भाषाएँ और अस्पष्ट आवाज़।",
  },
  {
    id: "blurred_photo",
    en: "Blurred photo",
    hi: "धुंधली फ़ोटो",
    enBody: "A photo nobody could read back at the office.",
    hiBody: "ऐसी फ़ोटो जिसे दफ़्तर में कोई पढ़ न सके।",
  },
  {
    id: "missing_observation",
    en: "Missing observation",
    hi: "छूटा हुआ माप",
    enBody: "The worker tries to submit without a required value.",
    hiBody: "ज़रूरी माप के बिना रिपोर्ट भेजने की कोशिश।",
  },
  {
    id: "contradiction",
    en: "Contradictory values",
    hi: "आपस में न मिलते आँकड़े",
    enBody: "Spoken dimensions disagree with the planned volume.",
    hiBody: "बोले गए माप और तय आयतन मेल नहीं खाते।",
  },
  {
    id: "out_of_authority",
    en: "“Is it safe to pour?”",
    hi: "“ढलाई कर दें?”",
    enBody: "A question only a qualified person may answer.",
    hiBody: "ऐसा सवाल जिसका जवाब केवल योग्य व्यक्ति दे सकता है।",
  },
] as const;
