import React, { useEffect, useState } from "react";
import { ImagePlus, Plus, Trash2 } from "lucide-react";
import { HomeLocationsAPI } from "../../api/client";
import { Field, Spin } from "./ManagerTheme";
import { DEFAULT_HOME_LOCATIONS } from "./homeLocationDefaults";

const MAX_CARDS = 6;
const BLANK = { nameEn: "", nameKm: "", address: "", hours: "", map: "", photo: "" };

// shrink a chosen photo in the browser so it is small enough to keep in the database
async function shrink(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 900 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.8);
}

export default function HomeLocationsManager({ t }) {
  const [cards, setCards] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null); // { ok, text }
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    HomeLocationsAPI.get()
      .then((r) => setCards((r.cards || DEFAULT_HOME_LOCATIONS).map((card, key) => ({ ...card, key }))))
      .catch((error) => setLoadError(error.message));
  }, []);

  if (loadError) return <p role="alert" className="text-sm text-red-300">{t(loadError, loadError)}</p>;
  if (!cards) return <Spin />;

  const change = (next) => {
    setCards(next);
    setMessage(null);
  };
  const patch = (key, values) => change((current) => current.map((c) => (c.key === key ? { ...c, ...values } : c)));
  const add = () => change([...cards, { ...BLANK, key: Math.max(0, ...cards.map((c) => c.key)) + 1 }]);

  const choose = async (key, input) => {
    const file = input.files?.[0];
    input.value = ""; // so the same file can be picked again
    if (!file) return;
    try {
      patch(key, { photo: await shrink(file) });
    } catch {
      setMessage({ ok: false, text: t("That file is not a picture this browser can read.", "ឯកសារនេះមិនមែនជារូបភាពដែលអាចអានបានទេ។") });
    }
  };

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await HomeLocationsAPI.save(cards.map(({ key, ...card }) => card));
      setMessage({ ok: true, text: t("Saved. The homepage is updated.", "បានរក្សាទុក។ ទំព័រដើមត្រូវបានធ្វើបច្ចុប្បន្នភាព។") });
    } catch (error) {
      setMessage({ ok: false, text: t(error.message, error.message) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-4">
      <div>
        <p className="font-mono text-[10px] tracking-[0.25em] text-cyan-300">{t("// HOMEPAGE LOCATIONS", "// ទីតាំងលើទំព័រដើម")}</p>
        <h2 className="mt-1 text-lg font-extrabold">{t("Our Cinema Locations", "ទីតាំងរោងកុនរបស់យើង")}</h2>
        <p className="mt-1 text-xs text-gray-400">
          {t("These cards are only on the homepage. The Locations page is edited in the Locations tab.", "កាតទាំងនេះមានតែលើទំព័រដើម។ ទំព័រទីតាំងកែក្នុងផ្ទាំងទីតាំង។")}
        </p>
      </div>

      {cards.map((card, index) => (
        <section key={card.key} className="cp-frame p-[1px]">
          <div className="space-y-3 bg-gray-900 p-4">
            <div className="flex items-center justify-between">
              <b className="font-mono text-xs text-cyan-200">{t(`CARD ${index + 1}`, `កាត ${index + 1}`)}</b>
              <button
                type="button"
                disabled={cards.length === 1}
                onClick={() => change(cards.filter((c) => c.key !== card.key))}
                aria-label={t("Remove card", "លុបកាត")}
                className="bg-gray-800 px-2.5 py-1.5 text-red-300 disabled:opacity-30"
              >
                <Trash2 size={14} />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t("Name", "ឈ្មោះ")} value={card.nameEn} onChange={(e) => patch(card.key, { nameEn: e.target.value })} />
              <Field label={t("Name in Khmer", "ឈ្មោះជាភាសាខ្មែរ")} value={card.nameKm} onChange={(e) => patch(card.key, { nameKm: e.target.value })} />
              <Field label={t("Address", "អាសយដ្ឋាន")} value={card.address} onChange={(e) => patch(card.key, { address: e.target.value })} />
              <Field label={t("Opening hours", "ម៉ោងបើក")} value={card.hours} onChange={(e) => patch(card.key, { hours: e.target.value })} />
              <Field label={t("Google Maps link", "តំណ Google Maps")} value={card.map} onChange={(e) => patch(card.key, { map: e.target.value })} />
              <Field
                label={t("Photo link (or choose a file)", "តំណរូបថត (ឬជ្រើសឯកសារ)")}
                value={card.photo.startsWith("data:") ? "" : card.photo}
                placeholder={card.photo.startsWith("data:") ? t("Using the chosen file", "កំពុងប្រើឯកសារដែលបានជ្រើស") : "https://…"}
                onChange={(e) => patch(card.key, { photo: e.target.value })}
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {card.photo && <img src={card.photo} alt="" className="h-24 w-40 border border-gray-700 object-cover" />}
              <label className="inline-flex cursor-pointer items-center gap-2 bg-gray-800 px-3 py-2 text-xs">
                <ImagePlus size={14} />
                {t("Choose photo", "ជ្រើសរូបថត")}
                <input type="file" accept="image/*" className="sr-only" onChange={(e) => choose(card.key, e.target)} />
              </label>
              {card.photo && (
                <button type="button" className="text-xs text-red-300 underline" onClick={() => patch(card.key, { photo: "" })}>
                  {t("Remove photo", "ដករូបថត")}
                </button>
              )}
            </div>
          </div>
        </section>
      ))}

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={add} disabled={cards.length >= MAX_CARDS} className="bg-gray-800 px-3 py-2.5 text-xs disabled:opacity-40">
          <Plus size={14} className="mr-1 inline" />
          {t("Add card", "បន្ថែមកាត")}
        </button>
        <button type="submit" disabled={saving} className="bg-red-600 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50">
          {saving ? t("Saving…", "កំពុងរក្សាទុក…") : t("Save", "រក្សាទុក")}
        </button>
        {message && <span role="status" className={`text-xs ${message.ok ? "text-green-300" : "text-red-300"}`}>{message.text}</span>}
      </div>
    </form>
  );
}
