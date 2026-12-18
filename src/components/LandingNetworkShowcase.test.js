import { after, before, test } from "node:test";
import { doesNotMatch, match, strictEqual } from "node:assert";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

let server;
let LandingNetworkShowcase;
let landingNetwork;
let originalMembers;

before(async () => {
  server = await createServer({
    server: { middlewareMode: true },
    appType: "custom",
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  ({ default: LandingNetworkShowcase } = await server.ssrLoadModule("/src/components/LandingNetworkShowcase.jsx"));
  ({ landingNetwork } = await server.ssrLoadModule("/src/config/landingNetwork.js"));
  originalMembers = [...landingNetwork];
});

after(async () => {
  landingNetwork.splice(0, landingNetwork.length, ...originalMembers);
  await server?.close();
});

function render(members) {
  landingNetwork.splice(0, landingNetwork.length, ...members);
  return renderToStaticMarkup(React.createElement(LandingNetworkShowcase));
}

test("hides the entire section when no members are active", () => {
  strictEqual(render([{ id: "inactive", active: false }]), "");
});

test("renders active members and links only valid existing profile routes", () => {
  const member = { category: "location", logo: "/logos/network/test.png", active: true };
  const markup = render([
    { ...member, id: "linked", name: "Linked", profileUrl: "/portfolio/123" },
    { ...member, id: "empty", name: "No Link", profileUrl: "" },
    { ...member, id: "invalid", name: "Invalid", profileUrl: "/portfolio/%ZZ" },
    { ...member, id: "inactive", name: "Hidden", active: false },
  ]);
  match(markup, /AUS UNSEREM NETZWERK/);
  match(markup, /href="\/portfolio\/123"/);
  match(markup, />location</);
  match(markup, /aria-hidden="true"/);
  match(markup, /href="\/portfolio\/123" tabindex="-1"/);
  doesNotMatch(markup, /href="\/portfolio\/%ZZ"|>Hidden</);
  strictEqual((markup.match(/<a /g) || []).length, 2);
});
