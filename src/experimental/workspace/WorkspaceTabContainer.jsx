import EventsTab from './tabs/EventsTab.jsx';
import CrewTab from './tabs/CrewTab.jsx';
import CommunicationTab from './tabs/CommunicationTab.jsx';
import BudgetTab from './tabs/BudgetTab.jsx';
import DocumentsTab from './tabs/DocumentsTab.jsx';

export default function WorkspaceTabContainer({
  events = [],
  loading,
  loadError,
  onEventSelect,
  onProfileSelect,
  activeEvent,
  profiles = [],
  favoriteIds = [],
  profileStatuses = {},
  requests = [],
  onCreateEvent,
  activeTab,
  onTabChange,
  promotionCheckRef,
  votingContentRef,
  selectedDocument,
  setSelectedDocument,
  hasCommunicationUnread = false,
  collapsed = false,
  onToggleCollapse,
  showVotingTab = false,
  showChecklistTab = false,
}) {
  // Tabs sind immer sichtbar, aber nur Events sind vor der Eventöffnung aktiv
  const availableTabs = [
    { id: 'events', label: 'Meine Events', alwaysVisible: true },
    { id: 'checklist', label: 'Checkliste', alwaysVisible: showChecklistTab },
    { id: 'voting', label: 'Voting', alwaysVisible: showVotingTab },
    { id: 'promotion', label: 'Promotion', alwaysVisible: activeEvent },
    { id: 'crew', label: 'Crew', alwaysVisible: activeEvent },
    { id: 'communication', label: 'Kommunikation', alwaysVisible: activeEvent },
    { id: 'budget', label: 'Budget', alwaysVisible: activeEvent },
    { id: 'documents', label: 'Dokumente', alwaysVisible: activeEvent }
  ];

  const visibleTabs = availableTabs.filter(tab => tab.alwaysVisible);

  const crewProfiles = profiles.filter(profile => {
      const status = profileStatuses instanceof Map
          ? profileStatuses.get(String(profile.id))
          : profileStatuses[String(profile.id)];

      return ['Angefragt', 'Verhandlung', 'Zusage'].includes(status);
  });

  const crewIndicator =
      crewProfiles.length > 0
          ? 'yellow'
          : 'green';

  return (
    <div className="workspace-tab-container">
      <button
        type="button"
        className="workspace-collapse-toggle workspace-collapse-toggle--left"
        aria-expanded={!collapsed}
        aria-label={collapsed ? 'Menü einblenden' : 'Menü ausblenden'}
        title={collapsed ? 'Menü einblenden' : 'Menü ausblenden'}
        onClick={onToggleCollapse}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d={collapsed ? 'M9 6l6 6-6 6' : 'M15 6l-6 6 6 6'} />
        </svg>
      </button>
      <div className="workspace-tabs-header">
        {visibleTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`workspace-tab ${activeTab === tab.id ? 'is-active' : ''}`}
            onClick={() => onTabChange(tab.id)}
          >
            <span>{tab.label}</span>
            {tab.id === 'crew' && (
                <span
                    className={`workspace-tab-indicator workspace-tab-indicator--${crewIndicator}`}
                />
            )}
            {tab.id === 'communication' && hasCommunicationUnread && (
                <span className="workspace-tab-indicator workspace-tab-indicator--unread" />
            )}
          </button>
        ))}
      </div>

      <div className="workspace-tabs-content">
        <div ref={promotionCheckRef} style={{ display: activeTab === 'promotion' ? undefined : 'none' }} />
        <div ref={votingContentRef} style={{ display: activeTab === 'voting' ? undefined : 'none' }} />
        {activeTab === 'events' && (
          <EventsTab
            events={events}
            loading={loading}
            loadError={loadError}
            onEventSelect={onEventSelect}
            onCreateEvent={onCreateEvent}
          />
        )}

        {activeTab === 'crew' && activeEvent && (
          <CrewTab
            activeEvent={activeEvent}
            profiles={profiles}
            requests={requests}
            favoriteIds={favoriteIds}
            profileStatuses={profileStatuses}
            onProfileSelect={onProfileSelect}
          />
        )}

        {activeTab === 'communication' && activeEvent && (
          <CommunicationTab />
        )}

        {activeTab === 'budget' && activeEvent && (
          <BudgetTab />
        )}

        {activeTab === 'documents' && activeEvent && (
          <DocumentsTab
              selectedDocument={selectedDocument}
              setSelectedDocument={setSelectedDocument}
          />
        )}
      </div>
    </div>
  );
}
