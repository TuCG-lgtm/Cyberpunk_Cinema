import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { X } from "lucide-react";
import { PopupAPI } from "../../api/client";
import { useLanguage } from "../../context/LanguageContext";

// Shown once each time the website is opened. A new image counts as a new popup.
const SEEN_KEY = "cc_popup_seen";

export default function HomePopup() {
  const { t } = useLanguage();
  const [popup, setPopup] = useState(null);

  useEffect(() => {
    let alive = true;
    PopupAPI.get()
      .then((data) => {
        if (!data.enabled || !data.image || sessionStorage.getItem(SEEN_KEY) === data.image) return;
        // only open once the picture has loaded, so a dead link shows nothing
        const img = new Image();
        img.onload = () => alive && setPopup(data);
        img.src = data.image;
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!popup) return undefined;
    sessionStorage.setItem(SEEN_KEY, popup.image);
    const onKey = (event) => event.key === "Escape" && setPopup(null);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [popup]);

  if (!popup) return null;
  const close = () => setPopup(null);
  const picture = (
    <img
      src={popup.image}
      alt={t("Announcement", "សេចក្តីជូនដំណឹង")}
      className="block max-h-[80vh] max-w-full"
      style={{ borderRadius: 14 }}
    />
  );

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("Announcement", "សេចក្តីជូនដំណឹង")}
      className="home-popup fixed inset-0 flex items-center justify-center p-4"
      onClick={(event) => event.target === event.currentTarget && close()}
    >
      <div className="home-popup-box relative">
        {!popup.link ? (
          picture
        ) : popup.link.startsWith("/") ? (
          <Link to={popup.link} onClick={close}>{picture}</Link>
        ) : (
          <a href={popup.link} target="_blank" rel="noopener noreferrer" onClick={close}>{picture}</a>
        )}
        <button type="button" autoFocus onClick={close} aria-label={t("Close", "បិទ")} className="home-popup-close">
          <X size={20} />
        </button>
      </div>
    </div>,
    document.body
  );
}
