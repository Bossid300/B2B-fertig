import React, { useState, useEffect } from 'react';
import { ShieldAlert, Plus, X, Save, Eye, EyeOff, Award } from 'lucide-react';
import { saveProfile, getProfilesDb } from '../services/apiService';

export default function ProfileSkillBox({ currentProfileId, isOwner }) {
  const [isEditing, setIsEditing] = useState(false);
  const [profile, setProfile] = useState(null);
  const [profileData, setProfileData] = useState(null);
  const [skills, setSkills] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [skillVisibility, setSkillVisibility] = useState([]);
  const [certificateVisibility, setCertificateVisibility] = useState([]);
  const [showSkills, setShowSkills] = useState(true);
  const [showCertificates, setShowCertificates] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const canEdit =
    isOwner || currentProfileId === localStorage.getItem('gigsda_profile_id');

  useEffect(() => {
    if (isEditing) return;
    let active = true;
    getProfilesDb(currentProfileId)
      .then((profiles) => {
        if (!active) return;
        const found = profiles.find((p) => p?.id === currentProfileId);
        if (!found) return;

        const loadedProfile = found.profile_json
          ? JSON.parse(found.profile_json)
          : found;

        const loadedSkills = Array.isArray(loadedProfile.skills)
          ? loadedProfile.skills
          : [];
        const loadedCerts = Array.isArray(loadedProfile.certificates)
          ? loadedProfile.certificates
          : [];

        setProfile(loadedProfile);
        setProfileData(loadedProfile);
        setSkills(loadedSkills);
        setCertificates(loadedCerts);
        setSkillVisibility(
          loadedSkills.map((_, index) =>
            loadedProfile.skills_visibility?.[index] !== false
          )
        );
        setCertificateVisibility(
          loadedCerts.map((_, index) =>
            loadedProfile.certificate_visibility?.[index] !== false
          )
        );
        setShowSkills(loadedProfile.show_skills !== false);
        setShowCertificates(loadedProfile.show_certificates !== false);
      })
      .catch(console.error);
    return () => {
      active = false;
    };
  }, [currentProfileId, isEditing]);

  const startEditing = () => {
    setSaveError('');
    if (skills.length === 0) {
      setSkills(['']);
      setSkillVisibility([true]);
    }
    if (certificates.length === 0) {
      setCertificates(['']);
      setCertificateVisibility([true]);
    }
    setIsEditing(true);
  };

  const addSkillRow = () => {
    setSkills((prev) => [...prev, '']);
    setSkillVisibility((prev) => [...prev, true]);
  };

  const addCertRow = () => {
    setCertificates((prev) => [...prev, '']);
    setCertificateVisibility((prev) => [...prev, true]);
  };

  const updateSkillRow = (index, value) => {
    setSkills((prev) => prev.map((item, idx) => (idx === index ? value : item)));
  };

  const updateCertRow = (index, value) => {
    setCertificates((prev) =>
      prev.map((item, idx) => (idx === index ? value : item))
    );
  };

  const removeSkill = (indexToRemove) => {
    setSkills((prev) => prev.filter((_, idx) => idx !== indexToRemove));
    setSkillVisibility((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const removeCert = (indexToRemove) => {
    setCertificates((prev) => prev.filter((_, idx) => idx !== indexToRemove));
    setCertificateVisibility((prev) =>
      prev.filter((_, idx) => idx !== indexToRemove)
    );
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving) return;

    try {
      setSaving(true);
      setSaveError('');

      const cleanSkills = [];
      const cleanSkillVis = [];
      skills.forEach((item, idx) => {
        const trimmed = item.trim();
        if (trimmed) {
          cleanSkills.push(trimmed);
          cleanSkillVis.push(skillVisibility[idx] !== false);
        }
      });

      const cleanCerts = [];
      const cleanCertVis = [];
      certificates.forEach((item, idx) => {
        const trimmed = item.trim();
        if (trimmed) {
          cleanCerts.push(trimmed);
          cleanCertVis.push(certificateVisibility[idx] !== false);
        }
      });

      const profilePatch = {
        skills: cleanSkills,
        certificates: cleanCerts,
        skills_visibility: cleanSkillVis,
        certificate_visibility: cleanCertVis,
        show_skills: showSkills,
        show_certificates: showCertificates,
      };

      const saveProfileId =
        profileData.id || profileData.profileId || currentProfileId;

      const result = await saveProfile({
        profileId: saveProfileId,
        profile: profilePatch,
      });
      if (result?.success !== true) {
        throw new Error(result?.error || 'Kompetenzen konnten nicht gespeichert werden.');
      }

      const updatedProfile = { ...profileData, ...profilePatch };
      setProfile(updatedProfile);
      setProfileData(updatedProfile);
      setSkills(cleanSkills);
      setCertificates(cleanCerts);
      setSkillVisibility(cleanSkillVis);
      setCertificateVisibility(cleanCertVis);
      setIsEditing(false);
    } catch (err) {
      console.error('Fehler beim Speichern der Skills:', err);
      setSaveError(err.message || 'Kompetenzen konnten nicht gespeichert werden.');
    } finally {
      setSaving(false);
    }
  };

  if (!profile) {
    return (
      <div className="mt-4 w-full rounded-xl border border-slate-800/90 bg-[#081120] p-4 font-mono text-xs text-cyan-400 animate-pulse">
        // QUALIFIKATIONS-REGISTRY STARTET...
      </div>
    );
  }

  const showPublicSkills = showSkills || canEdit;
  const showPublicCertificates = showCertificates || canEdit;
  const visibleSkills = skills.filter(
    (_, index) => canEdit || (showSkills && skillVisibility[index] !== false)
  );
  const visibleCertificates = certificates.filter(
    (_, index) =>
      canEdit || (showCertificates && certificateVisibility[index] !== false)
  );

  if (
    !canEdit &&
    visibleSkills.length === 0 &&
    visibleCertificates.length === 0
  ) {
    return null;
  }

  return (
    <section className="mt-4 w-full overflow-hidden rounded-xl border border-slate-800/90 bg-[#081120] font-mono text-white shadow-lg select-none">
      <div className="h-[3px] w-full bg-gradient-to-r from-cyan-400 via-cyan-300 to-sky-500" />

      <div className="p-4 sm:p-5">
        {/* HEADER */}
        <div className="mb-4 flex items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
          <div className="flex items-center gap-2">
            <Award size={15} className="text-cyan-400 shrink-0" />
            <span className="text-xs font-black uppercase tracking-widest text-white">
              // Kompetenz &amp; Zertifizierung
            </span>
          </div>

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

        {/* ANSICHT ODER BEARBEITEN */}
        {!isEditing ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {/* LINKE SPALTE: KOMPETENZEN */}
            {showPublicSkills && visibleSkills.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between border-b border-slate-800/70 pb-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    // Kompetenzen
                  </span>
                  {canEdit &&
                    (showSkills ? (
                      <Eye size={12} className="text-cyan-400/70" />
                    ) : (
                      <EyeOff size={12} className="text-slate-600" />
                    ))}
                </div>
                <div className="flex flex-col gap-1.5 pt-1">
                  {visibleSkills.map((s, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-slate-800 bg-[#030816] px-3 py-2 text-xs font-bold uppercase tracking-wide text-slate-200"
                    >
                      {s}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* RECHTE SPALTE: NACHWEISE */}
            {showPublicCertificates && visibleCertificates.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between border-b border-slate-800/70 pb-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    // Nachweise
                  </span>
                  {canEdit &&
                    (showCertificates ? (
                      <Eye size={12} className="text-cyan-400/70" />
                    ) : (
                      <EyeOff size={12} className="text-slate-600" />
                    ))}
                </div>
                <div className="flex flex-col gap-1.5 pt-1">
                  {visibleCertificates.map((c, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-2 rounded-lg border border-slate-800 bg-[#030816] px-3 py-2 text-xs text-cyan-300"
                    >
                      <ShieldAlert size={13} className="text-cyan-400 shrink-0" />
                      <span className="font-bold uppercase tracking-wide">
                        {c}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-5">
            {saveError && <p role="alert" className="text-sm text-rose-400">{saveError}</p>}
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {/* LINKE SPALTE: KOMPETENZEN LISTE */}
              <div className="flex flex-col justify-between space-y-2">
                <div className="space-y-2">
                  <div className="flex items-center justify-between border-b border-slate-800/70 pb-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      // Kernkompetenzen
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowSkills(!showSkills)}
                      aria-label="Kompetenzen insgesamt ein- oder ausblenden"
                      className={`cursor-pointer rounded border p-1 transition ${
                        showSkills
                          ? 'border-cyan-500/35 text-cyan-400'
                          : 'border-slate-800 text-slate-600'
                      }`}
                    >
                      {showSkills ? <Eye size={12} /> : <EyeOff size={12} />}
                    </button>
                  </div>

                  <div className="flex flex-col gap-2 pt-1">
                    {skills.map((s, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={s}
                          onChange={(e) => updateSkillRow(idx, e.target.value)}
                          placeholder="z. B. Lichtmischpult / FOH / Ersthelfer"
                          className="w-full rounded-lg border border-slate-800 bg-[#030816] px-3 py-2 text-xs text-white placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setSkillVisibility((prev) =>
                              prev.map((visible, itemIndex) =>
                                itemIndex === idx ? !visible : visible
                              )
                            )
                          }
                          aria-label="Sichtbarkeit Kompetenz umschalten"
                          title={
                            skillVisibility[idx] === false
                              ? 'Für andere ausgeblendet'
                              : 'Für andere sichtbar'
                          }
                          className="cursor-pointer rounded-lg border border-slate-800 bg-[#030816] p-2 text-slate-400 transition hover:border-slate-700 hover:text-white"
                        >
                          {skillVisibility[idx] === false ? (
                            <EyeOff size={13} />
                          ) : (
                            <Eye size={13} className="text-cyan-400" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => removeSkill(idx)}
                          aria-label="Kompetenz entfernen"
                          className="cursor-pointer rounded-lg border border-slate-800 bg-[#030816] p-2 text-slate-500 transition hover:border-rose-500/40 hover:text-rose-400"
                        >
                          <X size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* GANZ UNTEN: + FÜR WEITERE KOMPETENZEN */}
                <button
                  type="button"
                  onClick={addSkillRow}
                  className="mt-2 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-700 bg-[#030816] py-2 text-xs font-bold uppercase tracking-wider text-cyan-300 transition hover:border-cyan-400 hover:bg-cyan-500/10 hover:text-white"
                >
                  <Plus size={14} /> Weiterer Eintrag
                </button>
              </div>

              {/* RECHTE SPALTE: NACHWEISE LISTE */}
              <div className="flex flex-col justify-between space-y-2">
                <div className="space-y-2">
                  <div className="flex items-center justify-between border-b border-slate-800/70 pb-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      // Nachweise
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowCertificates(!showCertificates)}
                      aria-label="Nachweise insgesamt ein- oder ausblenden"
                      className={`cursor-pointer rounded border p-1 transition ${
                        showCertificates
                          ? 'border-cyan-500/35 text-cyan-400'
                          : 'border-slate-800 text-slate-600'
                      }`}
                    >
                      {showCertificates ? (
                        <Eye size={12} />
                      ) : (
                        <EyeOff size={12} />
                      )}
                    </button>
                  </div>

                  <div className="flex flex-col gap-2 pt-1">
                    {certificates.map((c, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={c}
                          onChange={(e) => updateCertRow(idx, e.target.value)}
                          placeholder="z. B. Staplerschein / BGV-C1 / IPAF"
                          className="w-full rounded-lg border border-slate-800 bg-[#030816] px-3 py-2 text-xs text-white placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setCertificateVisibility((prev) =>
                              prev.map((visible, itemIndex) =>
                                itemIndex === idx ? !visible : visible
                              )
                            )
                          }
                          aria-label="Sichtbarkeit Nachweis umschalten"
                          title={
                            certificateVisibility[idx] === false
                              ? 'Für andere ausgeblendet'
                              : 'Für andere sichtbar'
                          }
                          className="cursor-pointer rounded-lg border border-slate-800 bg-[#030816] p-2 text-slate-400 transition hover:border-slate-700 hover:text-white"
                        >
                          {certificateVisibility[idx] === false ? (
                            <EyeOff size={13} />
                          ) : (
                            <Eye size={13} className="text-cyan-400" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => removeCert(idx)}
                          aria-label="Nachweis entfernen"
                          className="cursor-pointer rounded-lg border border-slate-800 bg-[#030816] p-2 text-slate-500 transition hover:border-rose-500/40 hover:text-rose-400"
                        >
                          <X size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* GANZ UNTEN: + FÜR WEITERE NACHWEISE */}
                <button
                  type="button"
                  onClick={addCertRow}
                  className="mt-2 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-700 bg-[#030816] py-2 text-xs font-bold uppercase tracking-wider text-cyan-300 transition hover:border-cyan-400 hover:bg-cyan-500/10 hover:text-white"
                >
                  <Plus size={14} /> Weiterer Eintrag
                </button>
              </div>
            </div>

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