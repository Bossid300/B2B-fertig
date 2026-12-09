import { useState } from 'react';
import { GripVertical, Heart, Search, Users } from 'lucide-react';
import WorkspaceProfilePicker from '../components/WorkspaceProfilePicker.jsx';
import { profileCategory, profileName } from '../components/workspaceProfileLabels.js';

const CREW_TABS = [
  { id: 'favorites', label: 'Favoriten', Icon: Heart },
  { id: 'search', label: 'Suche', Icon: Search },
  { id: 'crew', label: 'Crew', Icon: Users }
];

function getStatusIndicator(profile, profileStatuses) {
  const statusMap = profileStatuses || new Map();
  const status = statusMap instanceof Map 
    ? statusMap.get(String(profile.id))
    : statusMap[String(profile.id)];
  
  const normalizedStatus = status || 'Nicht zugeordnet';
  // ROT: Offene Einträge
  if (['Nicht zugeordnet', 'Favorit', 'Interessant'].includes(normalizedStatus)) return 'red';
  // GELB: Laufende Vorgänge
  if (['Angefragt', 'In Verhandlung', 'Gegenangebot', 'Pending'].includes(normalizedStatus)) return 'yellow';

  if (['Zusage'].includes(normalizedStatus)) return 'yellow';
  
  // GRÜN: Bestätigt
  if (['Bestätigt', 'Gebucht'].includes(normalizedStatus)) return 'green';
  return 'gray';
}

function getCrewStatusGroup(profile, profileStatuses) {
  const statusMap = profileStatuses || new Map();
  const status = statusMap instanceof Map
    ? statusMap.get(String(profile.id))
    : statusMap[String(profile.id)];
  
  const normalizedStatus = status || 'Nicht zugeordnet';
  if (['Zusage'].includes(normalizedStatus)) return 'Zusage';
  if (['Bestätigt', 'Gebucht'].includes(normalizedStatus)) return 'Bestätigt';
  if (['In Verhandlung', 'Gegenangebot'].includes(normalizedStatus)) return 'Verhandlung';
  if (['Angefragt', 'Pending'].includes(normalizedStatus)) return 'Angefragt';
  if (['Nicht benötigt', 'Removed'].includes(normalizedStatus)) return 'Nicht benötigt';
  return 'Interessant';
}

export default function CrewTab({
  activeEvent,
  profiles = [],
  requests = [],
  favoriteIds = [],
  profileStatuses = {},
  onProfileSelect
}) {
  const [activeTabLocal, setActiveTabLocal] = useState('crew');
  const [search, setSearch] = useState('');

  if (!activeEvent) return null;

  // Hole Crew aus Profilen
  const crew = (activeEvent.crew || [])
      .map(crewMember => {
          const profile = profiles.find(
              p => String(p.id) === String(crewMember.id)
          );

          return profile || crewMember;
      })
      .filter(Boolean);

  const eventRequests = requests.filter(
      r => String(r.eventId) === String(activeEvent?.id)
  );

  const requestProfiles = eventRequests
      .map(request =>
          profiles.find(
              p => String(p.id) === String(request.requestedProfileId)
          )
      )
      .filter(Boolean);

  const uniqueRequestProfiles = Array.from(
    new Map(
        requestProfiles.map(profile => [
            String(profile.id),
            profile
        ])
    ).values()
  );

  const crewIds = new Set(
      crew.map(profile => String(profile.id))
  );

  const combinedCrew = [
      ...crew,
      ...uniqueRequestProfiles.filter(
          profile => !crewIds.has(String(profile.id))
      )
  ];       

  return (
    <div className="workspace-tab-panel workspace-crew-panel">
      <nav className="workspace-tabs" aria-label="Crew Bereiche">
        {CREW_TABS.map(({ id, label, Icon }) => (
          <button
            type="button"
            key={id}
            className={`workspace-tab${activeTabLocal === id ? ' is-active' : ''}`}
            onClick={() => setActiveTabLocal(id)}
          >
            <Icon size={16} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {activeTabLocal !== 'crew' ? (
        <WorkspaceProfilePicker
          activeTab={activeTabLocal}
          profiles={profiles}
          favoriteIds={favoriteIds}
          profileStatuses={profileStatuses}
          search={search}
          onSearchChange={setSearch}
          onProfileSelect={onProfileSelect}
        />
      ) : (
      <>
      <p className="workspace-drawer__hint">Karte auf die Arbeitsfläche ziehen</p>
      <div className="workspace-profile-list">
        {/* CREW TAB: Mit Gruppierung */}
        {combinedCrew.length > 0 && (
          <div className="workspace-profile-groups">
            {['Interessant', 'Angefragt', 'Verhandlung', 'Zusage', 'Bestätigt', 'Nicht benötigt'].map((groupName) => {
              const groupProfiles = combinedCrew.filter(p => getCrewStatusGroup(p, profileStatuses) === groupName);
              if (groupProfiles.length === 0) return null;

              return (
                <div key={groupName} className="workspace-profile-group">
                  <h4 className="workspace-profile-group__title">{groupName}</h4>
                  {groupProfiles.map((profile) => (
                    <button
                      type="button"
                      className="workspace-source-card"
                      key={profile.id}
                      draggable
                      onClick={() => onProfileSelect?.(profile)}
                      onDragStart={(event) => {
                        event.dataTransfer.effectAllowed = 'copyMove';
                        event.dataTransfer.setData('application/x-gigsda-workspace', JSON.stringify({
                          type: 'profile',
                          profile
                        }));
                      }}
                    >
                      <div className="workspace-source-card__wrapper">
                        {profile.avatarMediaUrl || profile.avatarUrl ? (
                          <img
                            className="workspace-source-card__avatar"
                            src={profile.avatarMediaUrl || profile.avatarUrl}
                            alt=""
                          />
                        ) : (
                          <span className="workspace-source-card__avatar workspace-source-card__avatar--empty">
                            {profileName(profile).slice(0, 1).toUpperCase()}
                          </span>
                        )}
                        <span className="workspace-source-card__text">
                          <strong>{profileName(profile)}</strong>
                          <span>{profileCategory(profile)}</span>
                        </span>
                      </div>
                      <span 
                        className={`workspace-source-card__status workspace-source-card__status--${getStatusIndicator(profile, profileStatuses)}`} 
                      />
                      <GripVertical className="workspace-source-card__drag-handle" size={16} aria-hidden="true" />
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
        )}

        {combinedCrew.length === 0 && (
          <p className="workspace-empty">Für dieses Event ist keine Crew hinterlegt.</p>
        )}
      </div>
      </>
      )}
    </div>
  );
}

