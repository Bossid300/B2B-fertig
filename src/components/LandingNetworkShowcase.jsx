import { useLayoutEffect, useRef, useState } from "react";
import { landingNetwork } from "../config/landingNetwork";
import "./LandingNetworkShowcase.css";

// Keep in sync with card width and right margin in the stylesheet.
const CARD_STEP = 224;
const PIXELS_PER_SECOND = 35;

function getProfileUrl(value) {
  const url = typeof value === "string" ? value.trim() : "";
  const match = url.match(/^\/portfolio\/([^/?#\s\\]+)\/?$/);
  if (!match) return null;

  try {
    return decodeURIComponent(match[1]).trim() ? url : null;
  } catch {
    return null;
  }
}

function NetworkCard({ member, duplicate }) {
  const content = (
    <>
      <div className="landing-network__logo">
        <img src={member.logo} alt="" />
      </div>
      <div className="landing-network__name">{member.name}</div>
      <div className="landing-network__category">{member.category}</div>
    </>
  );
  const profileUrl = getProfileUrl(member.profileUrl);

  return profileUrl ? (
    <a className="landing-network__card landing-network__card--link" href={profileUrl} tabIndex={duplicate ? -1 : undefined}>
      {content}
    </a>
  ) : (
    <div className="landing-network__card">{content}</div>
  );
}

export default function LandingNetworkShowcase() {
  const members = landingNetwork.filter((member) => member.active === true);
  const viewportRef = useRef(null);
  const [copies, setCopies] = useState(1);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || !members.length) return;

    const updateCopies = () => {
      setCopies(Math.max(1, Math.ceil(viewport.clientWidth / (members.length * CARD_STEP))));
    };
    updateCopies();

    const observer = new ResizeObserver(updateCopies);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [members.length]);

  if (!members.length) return null;

  const duration = (members.length * copies * CARD_STEP) / PIXELS_PER_SECOND;

  return (
    <section className="landing-network" aria-labelledby="landing-network-heading">
      <div className="landing-network__heading">
        <h2 id="landing-network-heading">// AUS UNSEREM NETZWERK</h2>
        <p>Entdecke Unternehmen und Locations, die Teil des GIGSDA-Netzwerks sind.</p>
      </div>
      <div className="landing-network__viewport" ref={viewportRef} tabIndex={0} role="region" aria-label="Mitglieder des GIGSDA-Netzwerks">
        <div className="landing-network__track" style={{ animationDuration: `${duration}s` }}>
          {[0, 1].map((group) => (
            <div className="landing-network__group" key={group} aria-hidden={group === 1 ? true : undefined}>
              {Array.from({ length: copies }, (_, copy) => (
                <div className="landing-network__set" key={copy} aria-hidden={copy > 0 ? true : undefined}>
                  {members.map((member) => <NetworkCard key={member.id} member={member} duplicate={group === 1 || copy > 0} />)}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
