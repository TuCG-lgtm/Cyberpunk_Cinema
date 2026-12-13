import React, { useEffect, useState } from "react";
import { PopupAPI } from "../../api/client";
import { Field, Spin } from "./ManagerTheme";

// Instagram / Facebook image links stop working after a few days
const EXPIRING = /(cdninstagram|fbcdn|instagram\.|scontent)/i;

export default function PopupManager({ t }) {
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null); // { ok, text }
  const [broken, setBroken] = useState(false);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    PopupAPI.get()
      .then(setForm)
      .catch((error) => setLoadError(error.message));
  }, []);

  if (loadError) return <p role="alert" className="text-sm text-red-300">{t(loadError, loadError)}</p>;
  if (!form) return <Spin />;

  const change = (patch) => {
    setForm((current) => ({ ...current, ...patch }));
    setMessage(null);
    if ("image" in patch) setBroken(false);
  };

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await PopupAPI.save(form);
      setMessage({
        ok: true,
        text: form.enabled
          ? t("Saved. The popup is now on the homepage.", "បានរក្សាទុក។ ផ្ទាំងលោតបង្ហាញនៅទំព័រដើមហើយ។")
          : t("Saved. The popup is turned off.", "បានរក្សាទុក។ ផ្ទាំងលោតត្រូវបានបិទ។"),
      });
    } catch (error) {
      setMessage({ ok: false, text: t(error.message, error.message) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="cp-frame p-[1px]">
      <form onSubmit={save} className="space-y-4 bg-gray-900 p-4 sm:p-6">
        <div>
          <p className="font-mono text-[10px] tracking-[0.25em] text-cyan-300">{t("// HOMEPAGE POPUP", "// ផ្ទាំងលោតទំព័រដើម")}</p>
          <h2 className="mt-1 text-lg font-extrabold">{t("Popup shown when the site opens", "ផ្ទាំងលោតពេលបើកគេហទំព័រ")}</h2>
          <p className="mt-1 text-xs text-gray-400">
            {t("Visitors see it once each time they open the website. A new image shows again.", "អ្នកទស្សនាឃើញវាម្តងរាល់ពេលបើកគេហទំព័រ។ រូបថ្មីនឹងបង្ហាញម្តងទៀត។")}
          </p>
        </div>

        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.enabled} onChange={(event) => change({ enabled: event.target.checked })} />
          {t("Show the popup", "បង្ហាញផ្ទាំងលោត")}
        </label>

        <Field
          label={t("Image link", "តំណរូបភាព")}
          value={form.image}
          onChange={(event) => change({ image: event.target.value })}
          placeholder="https://…"
        />
        {EXPIRING.test(form.image) && (
          <p className="text-xs text-yellow-200">
            {t("Instagram and Facebook image links expire after a while, so the popup will stop appearing.", "តំណរូបភាពពី Instagram និង Facebook នឹងផុតកំណត់ ហើយផ្ទាំងលោតនឹងលែងបង្ហាញ។")}
          </p>
        )}
        <Field
          label={t("Opens when clicked (optional)", "បើកពេលចុច (មិនចាំបាច់)")}
          value={form.link}
          onChange={(event) => change({ link: event.target.value })}
          placeholder="/offers  •  https://…"
        />

        {form.image && (
          <div>
            <p className="mb-2 text-xs text-gray-400">{t("Preview", "មើលជាមុន")}</p>
            {broken ? (
              <p role="alert" className="text-xs text-red-300">
                {t("This link does not load as an image. Visitors will not see a popup.", "តំណនេះមិនអាចបង្ហាញជារូបភាពទេ។ អ្នកទស្សនានឹងមិនឃើញផ្ទាំងលោត។")}
              </p>
            ) : (
              <img src={form.image} alt="" onError={() => setBroken(true)} className="max-h-72 max-w-full border border-gray-700" />
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={saving} className="bg-red-600 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50">
            {saving ? t("Saving…", "កំពុងរក្សាទុក…") : t("Save", "រក្សាទុក")}
          </button>
          {message && (
            <span role="status" className={`text-xs ${message.ok ? "text-green-300" : "text-red-300"}`}>{message.text}</span>
          )}
        </div>
      </form>
    </section>
  );
}
