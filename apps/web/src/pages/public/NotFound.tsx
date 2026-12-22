import { Link } from "react-router-dom";
import { Empty } from "../../components/states";
import { useText } from "../../lib/prefs";

export default function NotFound() {
  const t = useText();
  return (
    <div className="mx-auto max-w-2xl px-5 py-16">
      <Empty title={t("This page is not here", "यह पेज यहाँ नहीं है")}>
        <Link className="btn btn-dark mt-4" to="/">{t("Go to the home page", "होम पेज पर जाएँ")}</Link>
      </Empty>
    </div>
  );
}
