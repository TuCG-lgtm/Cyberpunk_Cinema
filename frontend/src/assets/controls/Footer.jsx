// src/assets/controls/Footer.jsx
import React, { useState } from "react";
import { Link } from "react-router-dom";
import { FaFacebookF, FaTwitter, FaInstagram, FaYoutube } from "react-icons/fa";
import { useLanguage } from "../../context/LanguageContext";

function Footer() {
  const { t } = useLanguage();
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = (e) => {
    e.preventDefault();
    setSubscribed(true);
  };

  const quickLinks = [
    { to: "/", label: t("Home", "ទំព័រដើម") },
    { to: "/products", label: t("Foods & Beverages", "អាហារ និងភេសជ្ជៈ") },
    { to: "/offers", label: t("Offers", "ប្រូម៉ូសិន") },
    { to: "/locations", label: t("Locations", "ទីតាំង") },
    { to: "/contact", label: t("Contact", "ទាក់ទង") },
  ];

  // These pages don't exist yet, so every genre sends people to the home page.
  const categories = [
    { label: t("Action", "សកម្មភាព") },
    { label: t("Comedy", "កំប្លែង") },
    { label: t("Romance", "រ៉ូមែនទិក") },
    { label: t("Sci-Fi", "វិទ្យាសាស្ត្រប្រឌិត") },
  ];

  const socials = [
    { Icon: FaFacebookF, href: "https://www.facebook.com/profile.php?id=100088013036387", name: "Facebook" },
    { Icon: FaTwitter, href: "#", name: "Twitter" },
    { Icon: FaInstagram, href: "#", name: "Instagram" },
    { Icon: FaYoutube, href: "#", name: "YouTube" },
  ];

  const heading =
    "mb-4 flex items-center gap-2 font-['Mulish'] text-base font-bold text-white";
  const link =
    "inline-block text-sm text-gray-400 transition duration-200 hover:translate-x-1 hover:text-cyan-300";

  return (
    <footer className="cpf relative overflow-hidden bg-[#05060a] font-['Mulish'] text-gray-300">
      {/* Footer-only styles and animations */}
      <style>{`
        /* Everything that moves uses transform/opacity only, so it stays smooth. */
        .cpf-gridwrap {
          overflow: hidden;
          -webkit-mask-image: linear-gradient(to bottom, transparent, #000 30%, #000 80%, transparent);
          mask-image: linear-gradient(to bottom, transparent, #000 30%, #000 80%, transparent);
        }
        .cpf-grid {
          position: absolute; top: -44px; left: -44px; right: 0; bottom: 0;
          background-image:
            linear-gradient(rgba(34, 211, 238, 0.10) 1px, transparent 1px),
            linear-gradient(90deg, rgba(239, 68, 68, 0.10) 1px, transparent 1px);
          background-size: 44px 44px;
          will-change: transform;
          animation: cpf-drift 18s linear infinite;
        }
        @keyframes cpf-drift { to { transform: translate3d(44px, 44px, 0); } }

        .cpf-beam { will-change: transform; animation: cpf-beam 6s ease-in-out infinite; }
        @keyframes cpf-beam {
          0%   { transform: translate3d(-100%, 0, 0); }
          100% { transform: translate3d(400%, 0, 0); }
        }

        .cpf-scan {
          top: 0; height: 100%;
          background: linear-gradient(to bottom, transparent, rgba(239, 68, 68, 0.09), transparent) 0 0 / 100% 90px no-repeat;
          will-change: transform;
          animation: cpf-scan 9s linear infinite;
        }
        @keyframes cpf-scan {
          0%   { transform: translate3d(0, -90px, 0); }
          100% { transform: translate3d(0, 100%, 0); }
        }

        .cpf-clip {
          clip-path: polygon(0 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%);
        }

        @media (prefers-reduced-motion: reduce) {
          .cpf-grid, .cpf-beam { animation: none; }
          .cpf-scan { display: none; }
        }
      `}</style>

      {/* ===== Animated background ===== */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="cpf-gridwrap absolute inset-0"><div className="cpf-grid" /></div>
        <div className="absolute -bottom-32 -left-24 h-72 w-72 rounded-full bg-red-600/20 blur-3xl" />
        <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-cyan-400/10 blur-3xl" />
        <div className="cpf-scan absolute left-0 w-full" />
      </div>

      {/* Neon top edge with a light that travels along it */}
      <div aria-hidden="true" className="absolute left-0 top-0 h-px w-full overflow-hidden bg-gradient-to-r from-red-600/60 via-cyan-400/40 to-red-600/60">
        <div className="cpf-beam h-full w-1/4 bg-gradient-to-r from-transparent via-white to-transparent" />
      </div>

      {/* ===== Content ===== */}
      <div className="relative z-10 mx-auto grid max-w-7xl grid-cols-1 gap-10 px-6 py-14 md:grid-cols-4">
        {/* Brand */}
        <div>
          <Link to="/" className="flex items-center gap-2 text-white">
            <img src="/videos/Cyberpunk_Arasaka.png" alt="Logo" className="h-9 w-9 object-contain" />
            <span className="text-2xl font-extrabold">
              Cyberpunk<span className="text-red-500">Cinema</span>
            </span>
          </Link>
          <p className="mt-4 text-sm leading-relaxed text-gray-400">
            {t(
              "Your gateway to movies. Stream, discover, and enjoy!",
              "ផ្លូវរបស់អ្នកទៅកាន់ភាពយន្ត។ មើល រកឃើញ និងរីករាយ!"
            )}
          </p>

          <div className="mt-5 flex gap-3">
            {socials.map(({ Icon, href, name }) => (
              <a
                key={name}
                href={href}
                aria-label={name}
                target={href.startsWith("http") ? "_blank" : undefined}
                rel="noreferrer"
                className="cpf-clip flex h-10 w-10 items-center justify-center border border-white/15 bg-white/5 text-lg text-gray-300 transition duration-200 hover:border-red-500 hover:bg-red-600/20 hover:text-red-400"
              >
                <Icon />
              </a>
            ))}
          </div>
        </div>

        {/* Quick Links */}
        <div>
          <h3 className={heading}>
            <span className="h-2 w-2 bg-red-600" />
            {t("Quick Links", "តំណភ្ជាប់រហ័ស")}
          </h3>
          <ul className="space-y-2.5">
            {quickLinks.map(({ to, label }) => (
              <li key={to}>
                <Link to={to} className={link}>
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Categories */}
        <div>
          <h3 className={heading}>
            <span className="h-2 w-2 bg-cyan-400" />
            {t("Categories", "ប្រភេទ")}
          </h3>
          <ul className="space-y-2.5">
            {categories.map(({ label }) => (
              <li key={label}>
                <Link to="/" className={link}>
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Newsletter */}
        <div>
          <h3 className={heading}>
            <span className="h-2 w-2 bg-red-600" />
            {t("Stay Updated", "ទទួលបានព័ត៌មានថ្មីៗ")}
          </h3>
          <p className="mb-4 text-sm text-gray-400">
            {t(
              "Subscribe to get the latest movies & offers.",
              "ជាវដើម្បីទទួលបានភាពយន្តថ្មីៗ និងការផ្តល់ជូន។"
            )}
          </p>

          {subscribed ? (
            <p className="cpf-clip border border-cyan-400/40 bg-cyan-400/10 px-4 py-3 text-sm font-semibold text-cyan-300">
              {t("Thanks! You're subscribed.", "អរគុណ! អ្នកបានជាវហើយ។")}
            </p>
          ) : (
            <form onSubmit={handleSubscribe} className="flex">
              <input
                type="email"
                required
                placeholder={t("Your email", "អ៊ីមែលរបស់អ្នក")}
                className="w-full min-w-0 border border-white/15 bg-white/5 px-3 py-2.5 text-sm text-gray-100 placeholder-gray-500 outline-none transition focus:border-cyan-400/70"
              />
              <button
                type="submit"
                className="cpf-clip whitespace-nowrap bg-gradient-to-r from-red-600 to-red-800 px-4 py-2.5 text-sm font-semibold text-white transition hover:from-red-500 hover:to-red-700"
              >
                {t("Subscribe", "ជាវ")}
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Bottom bar */}
      <div className="relative z-10 border-t border-white/10">
        <div className="mx-auto max-w-7xl px-6 py-5 text-center text-sm text-gray-500">
          © {new Date().getFullYear()}{" "}
          {t("CyberpunkCinema. All rights reserved.", "CyberpunkCinema។ រក្សាសិទ្ធិគ្រប់យ៉ាង។")}
        </div>
      </div>
    </footer>
  );
}

export default Footer;