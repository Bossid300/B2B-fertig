import { GripVertical, Search } from 'lucide-react';
import { profileCategory, profileName } from './workspaceProfileLabels.js';

export default function WorkspaceProfilePicker({
  activeTab, profiles = [], favoriteIds = [], profileStatuses, search, onSearchChange,
  onProfileSelect, draggable = true, dragEnabled = draggable,
  showDragAffordance = draggable, selectedProfileId,
}) {
  const favoriteIdSet = new Set(favoriteIds.map(String));
  const term = search.trim().toLocaleLowerCase();
  const visibleProfiles = profiles.filter((profile) => {
    if (activeTab === 'favorites') {
      const status = profileStatuses instanceof Map
        ? profileStatuses.get(String(profile.id))
        : profileStatuses?.[String(profile.id)];
      return favoriteIdSet.has(String(profile.id)) &&
        !['Angefragt', 'Verhandlung', 'Zusage', 'Bestätigt'].includes(status);
    }
    return !term || [profileName(profile), profileCategory(profile), profile.city, profile.ort]
      .filter(Boolean)
      .some((value) => String(value).toLocaleLowerCase().includes(term));
  });

  return (
    <>
      {activeTab === 'search' && (
        <label className="workspace-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Profile durchsuchen"
            aria-label="Profile durchsuchen"
          />
        </label>
      )}
      {showDragAffordance && (
        <p className="workspace-drawer__hint">
          {activeTab === 'search' ? 'Öffentliche Profile · zum Ablegen ziehen' : 'Karte auf die Arbeitsfläche ziehen'}
        </p>
      )}
      <div className="workspace-profile-list">
        {visibleProfiles.length > 0 ? (
          <div>
            {visibleProfiles.map((profile) => (
              <button
                type="button"
                className={`workspace-source-card${dragEnabled ? '' : ' workspace-source-card--no-drag'}${selectedProfileId != null && String(selectedProfileId) === String(profile.id) ? ' is-selected' : ''}`}
                key={profile.id}
                draggable={dragEnabled}
                aria-pressed={selectedProfileId === undefined ? undefined : String(selectedProfileId) === String(profile.id)}
                onClick={() => onProfileSelect?.(profile)}
                onDragStart={dragEnabled ? (event) => {
                  event.dataTransfer.effectAllowed = 'copyMove';
                  event.dataTransfer.setData('application/x-gigsda-workspace', JSON.stringify({
                    type: 'profile',
                    profile
                  }));
                } : undefined}
              >
                <div className="workspace-source-card__wrapper">
                  {profile.avatarMediaUrl || profile.avatarUrl ? (
                    <img className="workspace-source-card__avatar" src={profile.avatarMediaUrl || profile.avatarUrl} alt="" />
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
                {showDragAffordance && <GripVertical className="workspace-source-card__drag-handle" size={16} aria-hidden="true" />}
              </button>
            ))}
          </div>
        ) : (
          <p className="workspace-empty">
            {activeTab === 'favorites' ? 'Keine Favoriten gefunden.' : 'Keine passenden Profile gefunden.'}
          </p>
        )}
      </div>
    </>
  );
}
