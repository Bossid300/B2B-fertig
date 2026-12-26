import { useState } from "react";
import { ArrowUpRight, MapPin, Music } from "lucide-react";
import ReportContentLink from "../ReportContentLink";
import { getRolePlaceholder } from "../../utils/profilePlaceholders";

const ROLE_CONFIG = {
  Veranstalter: {
    bar: "bg-pink-500",
    badge: "bg-pink-500/15 border-pink-500/40 text-pink-300",
    idText: "text-pink-400",
  },
  Künstler: {
    bar: "bg-cyan-400",
    badge: "bg-cyan-500/15 border-cyan-500/40 text-cyan-300",
    idText: "text-cyan-400",
  },
  Techniker: {
    bar: "bg-purple-400",
    badge: "bg-purple-500/15 border-purple-500/40 text-purple-300",
    idText: "text-purple-400",
  },
  Location: {
    bar: "bg-orange-400",
    badge: "bg-orange-500/15 border-orange-500/40 text-orange-300",
    idText: "text-orange-400",
  },
  Material: {
    bar: "bg-sky-400",
    badge: "bg-sky-500/15 border-sky-500/40 text-sky-300",
    idText: "text-sky-400",
  },
  Verleiher: {
    bar: "bg-sky-400",
    badge: "bg-sky-500/15 border-sky-500/40 text-sky-300",
    idText: "text-sky-400",
  },
  Catering: {
    bar: "bg-emerald-400",
    badge: "bg-emerald-500/15 border-emerald-500/40 text-emerald-300",
    idText: "text-emerald-400",
  },
  Logistik: {
    bar: "bg-blue-400",
    badge: "bg-blue-500/15 border-blue-500/40 text-blue-300",
    idText: "text-blue-400",
  },
  Security: {
    bar: "bg-indigo-400",
    badge: "bg-indigo-500/15 border-indigo-500/40 text-indigo-300",
    idText: "text-indigo-400",
  },
  Design: {
    bar: "bg-violet-400",
    badge: "bg-violet-500/15 border-violet-500/40 text-violet-300",
    idText: "text-violet-400",
  },
  Fan: {
    bar: "bg-slate-400",
    badge: "bg-slate-500/15 border-slate-500/40 text-slate-300",
    idText: "text-slate-300",
  },
};

export default function ProfileCard({
  user,
  onProfile,
  onPortfolio,
  isGuest = false,
}) {
  const [failedAvatarSrc, setFailedAvatarSrc] = useState("");
  if (!user) return null;

  const role = user.role || user.type || "Künstler";
  const style = ROLE_CONFIG[role] || {
    bar: "bg-cyan-400",
    badge: "bg-slate-800 border-slate-700 text-slate-300",
    idText: "text-cyan-400",
  };

  const bannerSrc = user.slide1_url || user.bannerUrl || "";
  const isPlaceholder = !bannerSrc;
  const activeBannerSrc = bannerSrc || getRolePlaceholder(role);

  const avatarSrc = user.avatarMediaUrl || user.avatarUrl || "";
  const showAvatarImage = Boolean(avatarSrc && failedAvatarSrc !== avatarSrc);
  const displayName = user.Klarname || user.name || "Profil";
  const subName =
    user.Klarname && user.name && user.Klarname !== user.name ? user.name : "";

  const handleCardClick = () => {
    if (onPortfolio) {
      onPortfolio();
    } else {
      onProfile?.();
    }
  };

  return (
    <article
      onClick={handleCardClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleCardClick();
        }
      }}
      className="
        bg-[#081120] border border-slate-800/90 hover:border-cyan-400/70
        rounded-xl relative overflow-hidden flex flex-col
        group cursor-pointer select-none transition-all duration-200
        shadow-lg hover:shadow-cyan-500/10
      "
    >
      {/* FARBBALKEN OBEN NACH ROLLE */}
      <div className={`h-[3px] w-full ${style.bar}`} />

      {/* BANNER-BILD */}
      <div className="h-40 w-full relative overflow-hidden bg-slate-900 border-b border-slate-800/80">
        <img
          src={activeBannerSrc}
          alt={displayName}
          loading="lazy"
          decoding="async"
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.dataset.fallbackLogo = "1";
            e.currentTarget.src = "/logos/gigsda-logo-1.svg";
          }}
          className={`w-full transition-all duration-500 ${
            isPlaceholder
              ? "h-full object-contain p-3 opacity-35 saturate-50 group-hover:scale-105"
              : "absolute top-1/2 -translate-y-1/2 h-auto opacity-85 group-hover:opacity-100"
          }`}
        />

        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/85 via-transparent to-slate-950/35" />

        {isPlaceholder && (
          <span
            title="Kein eigenes Slider-/Banner-Bild hinterlegt – Rollen-Platzhalter aktiv"
            className="absolute top-2.5 left-2.5 z-10 inline-flex items-center rounded-md border border-cyan-400/30 bg-slate-950/85 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-cyan-200/95 backdrop-blur-sm"
          >
            Slider-Bild fehlt
          </span>
        )}

        <span
          className={`absolute top-2.5 right-2.5 z-10 text-[10px] font-mono font-bold px-2 py-0.5 rounded border tracking-wider uppercase backdrop-blur-sm ${style.badge}`}
        >
          {role}
        </span>
      </div>

      {/* INHALT */}
      <div className="p-4 pt-1 flex-1 flex flex-col justify-between gap-3">
        <div>
          {/* NUR DER AVATAR ÜBERLAPPT DAS BANNER, DER NAME BLEIBT SAUBER DARUNTER */}
          <div className="flex items-start gap-3">
            <div className="-mt-6 w-16 h-16 rounded-xl border-2 border-[#081120] overflow-hidden bg-slate-900 shadow-xl shrink-0 relative z-20">
              {showAvatarImage ? (
                <img
                  src={avatarSrc}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  onError={(event) => {
                    event.currentTarget.onerror = null;
                    setFailedAvatarSrc(avatarSrc);
                  }}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-sm font-mono font-black text-slate-400 bg-slate-900">
                  {displayName.trim().split(/\s+/).length > 1
                    ? displayName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()
                    : displayName.trim().slice(0, 2).toUpperCase()}
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1 pt-0.5">
              <h3 className="text-sm font-black uppercase text-white tracking-tight truncate group-hover:text-cyan-300 transition-colors">
                {displayName}
              </h3>
              {subName && (
                <p className="text-[11px] text-slate-400 truncate mt-0.5">
                  {subName}
                </p>
              )}
              <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500 mt-1">
                ID:{" "}
                <span className={`font-bold ${style.idText}`}>
                  {user.id || "N/A"}
                </span>
              </p>
            </div>
          </div>

          {/* STADT & GENRE KOMPAKT */}
          <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center justify-between gap-2 text-xs text-slate-300">
            <span className="inline-flex items-center gap-1 min-w-0 truncate">
              <MapPin className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span className="truncate">{user.city || "Kein Ort"}</span>
            </span>

            <span className="inline-flex items-center gap-1 min-w-0 truncate text-slate-400">
              <Music className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span className="truncate">{user.genre || "Allround"}</span>
            </span>
          </div>
        </div>

        {/* FOOTER WIE BEI EVENTCARD: REPORT DEZENT + PORTFOLIO-CTA */}
        <div
          className="pt-2.5 border-t border-slate-800/80 flex items-center justify-between gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          <ReportContentLink
            contentType="Profil"
            contentId={user.id}
            title={displayName}
            className="text-[10px] font-mono uppercase tracking-wider text-slate-500 hover:text-slate-300 transition-colors"
          />

          {!isGuest && (
            <button
              type="button"
              onClick={() => (onPortfolio ? onPortfolio() : onProfile?.())}
              className="
                inline-flex items-center gap-1
                bg-cyan-500/15 hover:bg-cyan-500/25
                border border-cyan-500/40 hover:border-cyan-400
                text-cyan-300 hover:text-white font-bold text-[11px] font-mono uppercase tracking-wider
                px-3 py-1.5 rounded-lg transition-all cursor-pointer
              "
            >
              <span>Portfolio</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}