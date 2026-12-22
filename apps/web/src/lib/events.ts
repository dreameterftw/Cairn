import { useText } from "./prefs";

/** Plain names for the audit event types. */
export function useEventNames(): Record<string, string> {
  const t = useText();
  return {
    session_started: t("Job started", "काम शुरू हुआ"), turn: t("Worker spoke or typed", "वर्कर ने बोला या लिखा"),
    form_value: t("Form value copied", "फ़ॉर्म का आँकड़ा लिखा"), value_captured: t("Value recorded", "आँकड़ा दर्ज"),
    value_corrected: t("Worker corrected a value", "वर्कर ने आँकड़ा सुधारा"), needs_question: t("Unclear, asked again", "साफ़ नहीं, फिर पूछा"),
    quote_rejected: t("Value rejected, words not found", "आँकड़ा हटाया, शब्द नहीं मिले"), confirmed: t("Worker confirmed", "वर्कर ने पुष्टि की"),
    chosen: t("Worker chose a value", "वर्कर ने आँकड़ा चुना"), rejected_by_worker: t("Worker said it was wrong", "वर्कर ने ग़लत बताया"),
    photo: t("Photo checked", "फ़ोटो जाँची"), faces_blurred: t("Face blurred", "चेहरा धुंधला किया"), audio_unusable: t("Recording not usable", "रिकॉर्डिंग काम की नहीं"),
    cannot_provide: t("Worker could not get an item", "वर्कर कुछ नहीं दे सका"), refused_and_escalated: t("Refused and sent to an expert", "मना किया और विशेषज्ञ को भेजा"),
    submitted: t("Sent for review", "समीक्षा के लिए भेजा"), returned: t("Returned to worker", "वर्कर को लौटाया"), comment: t("Reviewer commented", "रिव्यूअर की टिप्पणी"),
    escalation_resolved: t("Expert answered", "विशेषज्ञ ने जवाब दिया"), accepted_for_record: t("Accepted for record", "रिकॉर्ड के लिए स्वीकारा"),
  };
}
