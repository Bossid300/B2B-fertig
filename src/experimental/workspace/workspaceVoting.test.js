import { after, before, test } from 'node:test';
import { deepEqual, doesNotMatch, match, strictEqual } from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

let server;
let WorkspaceTabContainer;
let WorkspaceVoting;
let WorkspaceVotingContent;
let WorkspaceProfilePicker;

before(async () => {
  globalThis.window = { location: { hostname: 'example.com' } };
  server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
  ({ default: WorkspaceTabContainer } = await server.ssrLoadModule('/src/experimental/workspace/WorkspaceTabContainer.jsx'));
  ({ default: WorkspaceVoting, WorkspaceVotingContent } = await server.ssrLoadModule('/src/experimental/workspace/components/WorkspaceVoting.jsx'));
  ({ default: WorkspaceProfilePicker } = await server.ssrLoadModule('/src/experimental/workspace/components/WorkspaceProfilePicker.jsx'));
});

after(async () => {
  await server?.close();
  delete globalThis.window;
});

test('Voting tab appears only when enabled for the selected event', () => {
  for (const [showVotingTab, expected] of [[true, true], [false, false]]) {
    const markup = renderToStaticMarkup(React.createElement(WorkspaceTabContainer, {
      showVotingTab, activeTab: 'events',
    }));
    if (expected) match(markup, />Voting<\/span>/);
    else doesNotMatch(markup, />Voting<\/span>/);
  }
});

test('draft voting keeps the existing management surface available beside the voting card', () => {
  const props = { profileId: 'owner', onRefresh: () => {}, onBack: () => {}, onLogin: () => {} };
  const draft = renderToStaticMarkup(React.createElement(WorkspaceVoting, {
    ...props, event: { id: 'draft-1', title: 'Entwurf', status: 'draft' },
  }));
  match(draft, /aria-label="Voting-Details"/);
  match(draft, /Entwurf · nicht öffentlich/);
  match(draft, /aria-label="Entwurfs-Kandidaten"/);
  match(draft, /Freien Kandidaten-Slot auswählen/);
  match(draft, /Entwurf bearbeiten/);
  match(draft, /Veröffentlichen/);
  match(draft, /aria-label="Voting-Einladungen"/);
  doesNotMatch(draft, /Voting wird geladen/);

  const sidebar = renderToStaticMarkup(React.createElement(WorkspaceVotingContent, {
    voting: { status: 'draft' },
    activeTab: 'search',
    profiles: [{ id: 'artist-1', name: 'Band', role: 'Künstler' }],
    canArrange: true,
  }));
  match(sidebar, /aria-label="Profile durchsuchen"/);
  match(sidebar, /draggable="true"/);

  const live = renderToStaticMarkup(React.createElement(WorkspaceVoting, {
    ...props, event: { id: 'voting-1', title: 'Live', status: 'voting_live' },
  }));
  match(live, /aria-label="Voting-Details"/);
  match(live, /Voting-Phasen/);
  match(live, /aria-label="Voting-Arbeitsfläche"/);
  match(live, /Voting wird geladen/);
});

test('voting profile actions stay hidden until a profile is selected', () => {
  const markup = renderToStaticMarkup(React.createElement(WorkspaceVoting, {
    event: { id: 'draft-1', title: 'Entwurf', status: 'draft' },
    profileId: 'owner',
  }));
  doesNotMatch(markup, /aria-label="Profilaktionen"/);
});

test('workspace shows applications during the application phase and winners in results', () => {
  const application = { id: 'a', applicant_profile_id: 'p', applicant_name: 'Band', genre: 'Rock', pitch: 'Hallo', created_at: '2026-12-01T10:00:00Z' };
  const details = { applications: [application], voteCountsByCandidate: { p: 7 }, ownVoteCandidateProfileId: null };
  const props = { details, onEdit: () => {}, onPortfolioOpen: () => {}, onVote: () => {}, onLogin: () => {} };
  const applications = renderToStaticMarkup(React.createElement(WorkspaceVotingContent, {
    ...props, voting: { status: 'application_open', applicationEndsAt: '2999-01-01T00:00:00Z' },
  }));
  match(applications, /Bewerbungen/);
  match(applications, /Band/);
  match(applications, /Voting bearbeiten/);

  const result = renderToStaticMarkup(React.createElement(WorkspaceVotingContent, {
    ...props, voting: { status: 'finished', winnerCandidateId: 'p' },
  }));
  match(result, /Ergebnis/);
  match(result, /Gewinner/);
  match(result, /7 Stimmen/);
  doesNotMatch(result, /Stimme abgeben|Voting bearbeiten/);
});

test('voting sidebar filters the crew profile search and favorites', () => {
  const application = { id: 'a', applicant_profile_id: 'p', applicant_name: 'Band', genre: 'Rock', pitch: 'Hallo' };
  const profiles = [
    { id: '1', name: 'Alpha', role: 'Künstler', city: 'Berlin' },
    { id: '2', name: 'Beta', role: 'Techniker', ort: 'Wien' },
    { id: '3', name: 'Gamma', type: 'artist', ort: 'Wien' },
    { id: '4', name: 'Delta', role: 'Verleiher' },
  ];
  const props = {
    voting: { status: 'voting_live' },
    details: { applications: [application], voteCountsByCandidate: {} },
    profiles,
    favoriteIds: ['1', '2', '4'],
    profileStatuses: new Map([['2', 'Bestätigt']]),
  };
  let selectedTab;
  const tree = WorkspaceVotingContent({ ...props, onTabChange: (tab) => { selectedTab = tab; } });
  const nav = React.Children.toArray(tree.props.children).find((child) => child.type === 'nav');
  const search = React.Children.toArray(nav.props.children).find((button) =>
    React.Children.toArray(button.props.children).some((child) => child.props?.children === 'Suche')
  );
  search.props.onClick();
  strictEqual(selectedTab, 'search');

  const applicants = renderToStaticMarkup(tree);
  match(applicants, /Favoriten/);
  match(applicants, /Suche/);
  match(applicants, /Bewerber/);
  match(applicants, /Band/);
  match(applicants, /draggable="true"/);
  match(applicants, /workspace-source-card__drag-handle/);

  const searchView = renderToStaticMarkup(React.createElement(WorkspaceVotingContent, { ...props, activeTab: 'search', search: 'wIeN' }));
  match(searchView, /aria-label="Profile durchsuchen"/);
  match(searchView, /Gamma/);
  doesNotMatch(searchView, /Alpha|Beta|Delta|disabled=""|draggable="true"/);

  const allSearchResults = renderToStaticMarkup(React.createElement(WorkspaceVotingContent, { ...props, activeTab: 'search' }));
  match(allSearchResults, /Alpha/);
  match(allSearchResults, /Gamma/);
  doesNotMatch(allSearchResults, /Beta|Delta/);

  const noResults = renderToStaticMarkup(React.createElement(WorkspaceVotingContent, { ...props, activeTab: 'search', search: 'unbekannt' }));
  match(noResults, /Keine passenden Profile gefunden/);

  const favorites = renderToStaticMarkup(React.createElement(WorkspaceVotingContent, { ...props, activeTab: 'favorites' }));
  match(favorites, /Alpha/);
  match(favorites, /Delta/);
  doesNotMatch(favorites, /Beta|Gamma|draggable="true"/);
  const emptyFavorites = renderToStaticMarkup(React.createElement(WorkspaceVotingContent, { ...props, favoriteIds: [], activeTab: 'favorites' }));
  match(emptyFavorites, /Keine Favoriten gefunden/);
});

test('shared profile picker keeps crew drag behavior and opens voting profiles without dragging', () => {
  const profile = { id: '1', name: 'Alpha' };
  let selectedProfile;
  const picker = WorkspaceProfilePicker({
    activeTab: 'favorites', profiles: [profile], favoriteIds: ['1'],
    search: '', draggable: false, onProfileSelect: (selected) => { selectedProfile = selected; },
  });
  const list = React.Children.toArray(picker.props.children).find((child) => child.props?.className === 'workspace-profile-list');
  const card = React.Children.toArray(list.props.children.props.children)[0];
  strictEqual(card.props.draggable, false);
  strictEqual(card.props.onDragStart, undefined);
  card.props.onClick();
  deepEqual(selectedProfile, profile);

  const crew = renderToStaticMarkup(React.createElement(WorkspaceProfilePicker, {
    activeTab: 'favorites', profiles: [profile], favoriteIds: ['1'], search: '',
  }));
  match(crew, /draggable="true"/);
});

test('voting profiles can be selected or dragged to a slot', () => {
  const profile = { id: '1', name: 'Alpha', role: 'Künstler' };
  let selected;
  const props = {
    voting: { status: 'application_open', applicationEndsAt: '2999-01-01T00:00:00Z' },
    activeTab: 'search', profiles: [profile], canArrange: true,
    selectedProfileId: '1', onProfileSelect: (candidate) => { selected = candidate; },
    onProfileOpen: () => { throw new Error('Portfolio must not open'); },
  };
  const tree = WorkspaceVotingContent(props);
  const picker = React.Children.toArray(tree.props.children).find((child) => child.type === WorkspaceProfilePicker);
  strictEqual(picker.props.draggable, false);
  strictEqual(picker.props.dragEnabled, true);
  const markup = renderToStaticMarkup(tree);
  match(markup, /draggable="true"/);
  match(markup, /aria-pressed="true"/);
  match(markup, /workspace-source-card__drag-handle/);

  const dragTree = WorkspaceProfilePicker(picker.props);
  const list = React.Children.toArray(dragTree.props.children).find((child) => child.props?.className === 'workspace-profile-list');
  const card = React.Children.toArray(list.props.children.props.children)[0];
  card.props.onClick();
  deepEqual(selected, profile);
  const data = {};
  card.props.onDragStart({ dataTransfer: { setData: (type, value) => { data[type] = value; } } });
  deepEqual(JSON.parse(data['application/x-gigsda-workspace']), { type: 'profile', profile });
});

test('candidate management opens the portfolio without offering public voting', () => {
  const application = { id: 'a', applicant_profile_id: 'p', applicant_name: 'Band', genre: 'Rock', pitch: 'Hallo' };
  let portfolio;
  let selectedApplication;
  const tree = WorkspaceVotingContent({
    voting: { status: 'voting_live' },
    details: { applications: [application], voteCountsByCandidate: { p: 2 }, ownVoteCandidateProfileId: null },
    onPortfolioOpen: (profile) => { portfolio = profile; },
    onApplicantSelect: (selected) => { selectedApplication = selected; },
  });
  const findButton = (node, predicate) => {
    if (!node || typeof node !== 'object') return null;
    if (node.type === 'button' && predicate(node)) return node;
    return React.Children.toArray(node.props?.children).map((child) => findButton(child, predicate)).find(Boolean) || null;
  };
  const applicantButton = findButton(tree, (node) => node.props.className === 'workspace-source-card__wrapper cursor-pointer text-left');
  applicantButton.props.onClick();
  deepEqual(selectedApplication, application);
  const button = findButton(tree, (node) => node.props['aria-label'] === 'Portfolio von Band öffnen');
  strictEqual(typeof button.props.onClick, 'function');
  button.props.onClick();
  deepEqual(portfolio, { id: 'p' });
  doesNotMatch(renderToStaticMarkup(tree), /Stimme abgeben/);
});

test('applicant card uses the compact crew layout and supplies its drag identity', () => {
  const application = { id: 'a', applicant_profile_id: 'p', applicant_name: 'Band', genre: 'Rock', pitch: 'Hallo' };
  const tree = WorkspaceVotingContent({
    voting: { status: 'finished', winnerCandidateId: 'p' },
    details: { applications: [application], voteCountsByCandidate: { p: 2 } },
    profiles: [{ id: 'p', avatarUrl: '/avatar.png' }],
  });
  const markup = renderToStaticMarkup(tree);
  match(markup, /workspace-source-card__avatar/);
  match(markup, /workspace-source-card__drag-handle/);
  match(markup, /Gewinner/);
  match(markup, /2 Stimmen/);
  match(markup, /Hallo/);
  const findArticle = (node) => {
    if (!node || typeof node !== 'object') return null;
    if (node.type === 'article') return node;
    return React.Children.toArray(node.props?.children).map(findArticle).find(Boolean) || null;
  };
  const article = findArticle(tree);
  strictEqual(article.props.draggable, true);
  const data = {};
  article.props.onDragStart({ dataTransfer: { setData: (type, value) => { data[type] = value; } } });
  deepEqual(data, { 'application/x-gigsda-voting-applicant': 'a' });
});

test('favorites and search select profiles for inspection regardless of voting phase', () => {
  const profile = { id: '1', name: 'Alpha', role: 'Techniker' };
  for (const activeTab of ['favorites', 'search']) {
    for (const status of ['draft', 'application_open', 'voting_live', 'finished']) {
      let selected;
      const tree = WorkspaceVotingContent({
        voting: { status }, activeTab, profiles: [profile], favoriteIds: ['1'],
        onProfileSelect: (value) => { selected = value; },
      });
      const picker = React.Children.toArray(tree.props.children).find((child) => child.type === WorkspaceProfilePicker);
      const pickerTree = WorkspaceProfilePicker(picker.props);
      const list = React.Children.toArray(pickerTree.props.children).find((child) => child.props?.className === 'workspace-profile-list');
      const card = React.Children.toArray(list.props.children.props.children)[0];
      card.props.onClick();
      deepEqual(selected, profile);
    }
  }
});
