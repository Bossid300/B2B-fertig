import React, { useState, useEffect } from 'react';
import { Truck, Plus, X, Save, Eye, EyeOff, Wrench } from 'lucide-react';
import { saveProfile, getProfilesDb } from '../services/apiService';

export default function ProfileEquipmentBox({ currentProfileId, isOwner }) {
  const [isEditing, setIsEditing] = useState(false);
  const [profile, setProfile] = useState(null);
  const [profileData, setProfileData] = useState(null);
  const [showEquipment, setShowEquipment] = useState(true);
  const [equipmentList, setEquipmentList] = useState([]);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const canEdit =
    isOwner || currentProfileId === localStorage.getItem('gigsda_profile_id');

  useEffect(() => {
    if (isEditing) return;
    let active = true;
    getProfilesDb(currentProfileId)
      .then((allProfiles) => {
        if (!active) return;
        const found = allProfiles.find((p) => p?.id === currentProfileId);
        if (!found) return;
        const loadedProfile = found.profile_json
          ? JSON.parse(found.profile_json)
          : found;
        setProfile(loadedProfile);
        setProfileData(loadedProfile);
        setShowEquipment(loadedProfile.show_equipment !== false);
        setEquipmentList(
          Array.isArray(loadedProfile.equipment) ? loadedProfile.equipment : []
        );
      })
      .catch((e) => {
        console.error('Fehler in der Gigsda Equipment-Pipeline:', e);
      });
    return () => {
      active = false;
    };
  }, [currentProfileId, isEditing]);

  const startEditing = () => {
    setSaveError('');
    if (equipmentList.length === 0) {
      setEquipmentList([
        { item: '', detail: '', rental: false, visible: true },
      ]);
    }
    setIsEditing(true);
  };

  const addRow = () => {
    setEquipmentList((prev) => [
      ...prev,
      { item: '', detail: '', rental: false, visible: true },
    ]);
  };

  const updateRow = (index, field, value) => {
    setEquipmentList((prev) =>
      prev.map((entry, idx) =>
        idx === index ? { ...entry, [field]: value } : entry
      )
    );
  };

  const removeItem = (indexToRemove) => {
    setEquipmentList((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving) return;

    try {
      setSaving(true);
      setSaveError('');

      const cleanEquipment = equipmentList
        .filter((entry) => entry.item && entry.item.trim())
        .map((entry) => ({
          item: entry.item.trim(),
          detail: entry.detail?.trim() || 'Vorhanden',
          rental: Boolean(entry.rental),
          visible: entry.visible !== false,
        }));

      const profilePatch = {
        equipment: cleanEquipment,
        show_equipment: showEquipment,
      };
      const saveProfileId =
        profileData.id || profileData.profileId || currentProfileId;

      const result = await saveProfile({
        profileId: saveProfileId,
        profile: profilePatch,
      });
      if (result?.success !== true) {
        throw new Error(result?.error || 'Equipment konnte nicht gespeichert werden.');
      }

      const updatedProfile = { ...profileData, ...profilePatch };
      setProfile(updatedProfile);
      setProfileData(updatedProfile);
      setEquipmentList(cleanEquipment);
      setIsEditing(false);
    } catch (err) {
      console.error('Fehler beim Speichern des Equipments:', err);
      setSaveError(err.message || 'Equipment konnte nicht gespeichert werden.');
    } finally {
      setSaving(false);
    }
  };

  if (!profile) {
    return (
      <div className="mt-4 w-full rounded-xl border border-slate-800/90 bg-[#081120] p-4 font-mono text-xs text-cyan-400 animate-pulse">
        // INVENTAR EQUIPMENT ENGINE DATENSTREAM INITIALISIERT...
      </div>
    );
  }

  const isVisible = showEquipment || canEdit;
  const visibleEquipment = equipmentList.filter(
    (item) => canEdit || item.visible !== false
  );
  if (!canEdit && (!showEquipment || visibleEquipment.length === 0)) return null;

  return (
    <section className="mt-4 w-full overflow-hidden rounded-xl border border-slate-800/90 bg-[#081120] font-mono text-white shadow-lg select-none">
      <div className="h-[3px] w-full bg-gradient-to-r from-cyan-400 via-cyan-300 to-sky-500" />

      <div className="p-4 sm:p-5">
        {/* HEADER */}
        <div className="mb-4 flex items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
          <div className="flex items-center gap-2">
            <Truck size={15} className="text-cyan-400 shrink-0" />
            <span className="text-xs font-black uppercase tracking-widest text-white">
              // Equipment, Material &amp; Inventar
            </span>
          </div>

          <div className="flex items-center gap-2">
            {canEdit && isEditing && (
              <button
                type="button"
                onClick={() => setShowEquipment(!showEquipment)}
                aria-label="Equipment insgesamt ein- oder ausblenden"
                className={`cursor-pointer rounded-lg border p-1.5 transition ${
                  showEquipment
                    ? 'border-cyan-500/35 text-cyan-400'
                    : 'border-slate-800 text-slate-600'
                }`}
              >
                {showEquipment ? <Eye size={13} /> : <EyeOff size={13} />}
              </button>
            )}
            {canEdit && !isEditing && (
              <button
                type="button"
                data-profile-edit-trigger
                onClick={startEditing}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-cyan-200 transition hover:border-cyan-400 hover:bg-cyan-500/25 hover:text-white"
              >
                Bearbeiten
              </button>
            )}
          </div>
        </div>

        {/* ANSICHT ODER BEARBEITEN */}
        {!isEditing ? (
          <div className="space-y-2">
            {isVisible && (
              <div className="flex flex-col gap-1.5">
                {visibleEquipment.length > 0 ? (
                  visibleEquipment.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#030816] px-3 py-2 text-xs transition hover:border-slate-700"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Wrench size={13} className="text-cyan-400/80 shrink-0" />
                        <span className="truncate font-bold uppercase tracking-wide text-white">
                          {item.item}
                        </span>
                        <span className="shrink-0 text-[11px] text-slate-400">
                          // {item.detail}
                        </span>
                      </div>
                      {item.rental && (
                        <span className="shrink-0 rounded border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-cyan-300">
                          Dry-Hire
                        </span>
                      )}
                    </div>
                  ))
                ) : (
                  <div className="rounded-lg border border-slate-800/70 bg-[#030816]/60 p-4 text-center text-xs text-slate-500">
                    // Aktuell kein spezifisches Equipment registriert
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-4">
            {saveError && <p role="alert" className="text-sm text-rose-400">{saveError}</p>}
            {/* SPALTENKÖPFE (DESKTOP) */}
            <div className="hidden grid-cols-[1fr_1fr_170px_auto] gap-2 border-b border-slate-800/70 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 md:grid">
              <span>// Bezeichnung</span>
              <span>// Menge / Detail</span>
              <span>// Nutzung</span>
              <span className="w-[74px]" />
            </div>

            {/* LISTE DER EINTRÄGE */}
            <div className="flex flex-col gap-2">
              {equipmentList.map((entry, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 gap-2 rounded-lg border border-slate-800/70 bg-[#030816]/50 p-2 md:grid-cols-[1fr_1fr_170px_auto] md:border-0 md:bg-transparent md:p-0"
                >
                  <input
                    type="text"
                    value={entry.item}
                    onChange={(e) => updateRow(idx, 'item', e.target.value)}
                    placeholder="Bezeichnung (z. B. Tonpult Vi3000)"
                    className="w-full rounded-lg border border-slate-800 bg-[#030816] px-3 py-2 text-xs text-white placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                  />

                  <input
                    type="text"
                    value={entry.detail}
                    onChange={(e) => updateRow(idx, 'detail', e.target.value)}
                    placeholder="Menge / Detail (z. B. 1x Case)"
                    className="w-full rounded-lg border border-slate-800 bg-[#030816] px-3 py-2 text-xs text-white placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                  />

                  <select
                    value={entry.rental ? 'true' : 'false'}
                    onChange={(e) =>
                      updateRow(idx, 'rental', e.target.value === 'true')
                    }
                    className="w-full cursor-pointer rounded-lg border border-slate-800 bg-[#030816] px-2.5 py-2 text-xs text-slate-200 focus:border-cyan-400 focus:outline-none"
                  >
                    <option value="false">Eigenbedarf</option>
                    <option value="true">Dry-Hire Verleih</option>
                  </select>

                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        updateRow(idx, 'visible', entry.visible === false)
                      }
                      aria-label="Sichtbarkeit dieses Ausrüstungsgegenstands umschalten"
                      title={
                        entry.visible === false
                          ? 'Für andere ausgeblendet'
                          : 'Für andere sichtbar'
                      }
                      className="cursor-pointer rounded-lg border border-slate-800 bg-[#030816] p-2 text-slate-400 transition hover:border-slate-700 hover:text-white"
                    >
                      {entry.visible === false ? (
                        <EyeOff size={13} />
                      ) : (
                        <Eye size={13} className="text-cyan-400" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => removeItem(idx)}
                      aria-label="Eintrag entfernen"
                      className="cursor-pointer rounded-lg border border-slate-800 bg-[#030816] p-2 text-slate-500 transition hover:border-rose-500/40 hover:text-rose-400"
                    >
                      <X size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* GANZ UNTEN: + FÜR WEITERE EINTRÄGE */}
            <button
              type="button"
              onClick={addRow}
              className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-700 bg-[#030816] py-2 text-xs font-bold uppercase tracking-wider text-cyan-300 transition hover:border-cyan-400 hover:bg-cyan-500/10 hover:text-white"
            >
              <Plus size={14} /> Weiterer Eintrag
            </button>

            {/* FOOTER */}
            <div className="flex justify-end gap-2 border-t border-slate-800/80 pt-3">
              <button
                type="button"
                data-profile-action="cancel"
                onClick={() => setIsEditing(false)}
                className="cursor-pointer rounded-lg border border-slate-800 bg-[#030816] px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-300 transition hover:border-slate-700 hover:text-white"
              >
                Abbrechen
              </button>
              <button
                type="submit"
                disabled={saving}
                data-profile-action="save"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-5 py-2 text-[10px] font-bold uppercase tracking-wider text-cyan-200 transition hover:border-cyan-400 hover:bg-cyan-500/25 hover:text-white disabled:opacity-50"
              >
                <Save size={12} /> {saving ? 'Speichert…' : 'Speichern'}
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}