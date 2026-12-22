import { Empty } from "../../components/states";
import { useText } from "../../lib/prefs";

export default function Evaluation() {
  const t = useText();
  return (
    <article className="mx-auto max-w-5xl px-5 pb-20 pt-8">
      <h1 className="mb-8 text-5xl">{t("Evaluation", "मूल्यांकन")}</h1>
      <Empty title={t("Not run yet", "अभी नहीं चलाया गया")}>{t("Results appear here only after the evaluation has actually been run.", "नतीजे यहाँ तभी दिखेंगे जब मूल्यांकन सच में चलाया जाएगा।")}</Empty>
    </article>
  );
}
