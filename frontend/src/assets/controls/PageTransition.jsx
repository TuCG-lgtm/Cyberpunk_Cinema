// Fades the current page out, swaps to the new one, then fades it in.
import React, { useEffect, useRef, useState } from "react";
import { Routes, useLocation, useNavigationType } from "react-router-dom";
import useReveal from "../Page/useReveal";

const FADE_OUT_MS = 220; // keep in step with .pf-out in index.css

export default function PageTransition({ children }) {
  const location = useLocation();
  const navType = useNavigationType();
  const [shown, setShown] = useState(location); // the page currently on screen
  const leaving = location.pathname !== shown.pathname;

  // blocks fade in on every page; Home does its own, after the loading screen
  const pageRef = useRef(null);
  useReveal(pageRef, null, "footer.cpf", shown.pathname !== "/", shown.pathname);

  useEffect(() => {
    if (!leaving) {
      setShown(location);
      return;
    }
    const id = setTimeout(() => {
      setShown(location);
      if (navType !== "POP") window.scrollTo(0, 0); // back/forward keeps its place
    }, FADE_OUT_MS);
    return () => clearTimeout(id);
  }, [location]);

  return (
    <div ref={pageRef} key={shown.pathname} className={`min-h-screen ${leaving ? "pf-out" : "pf-in"}`}>
      <Routes location={shown}>{children}</Routes>
    </div>
  );
}
