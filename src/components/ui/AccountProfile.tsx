import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { Mail, MapPin, Phone, CalendarDays, Pencil, Loader2, Check, X, Upload, User, Briefcase, Building, BadgeCheck } from 'lucide-react';
import type { Gender, UserProfile } from '../../types';
import { ApiError } from '../../lib/api';
import {
  refreshProfile, updateMyProfile, uploadBuyerAvatar, uploadBuilderAvatar,
  fetchBuilderProfile, type ApiBuilder,
} from '../../services/auth';
import { Card } from './Card';
import { ChipGroup, LabeledField, inputClass } from './FormControls';
import { Button } from './Button';

const ROLE_LABELS: Record<UserProfile['role'], string> = {
  buyer: 'Buyer',
  builder: 'Builder',
  admin: 'Admin',
};

const GENDER_LABELS: Record<Gender, string> = { MALE: 'Male', FEMALE: 'Female', OTHER: 'Other' };
const GENDER_OPTIONS = Object.values(GENDER_LABELS);

const ID_PROOF_LABELS: Record<NonNullable<ApiBuilder['idProofType']>, string> = {
  AADHAAR: 'Aadhaar',
  PAN: 'PAN',
};

function genderFromLabel(label: string): Gender | undefined {
  const entry = (Object.entries(GENDER_LABELS) as [Gender, string][]).find(([, l]) => l === label);
  return entry?.[0];
}

/**
 * The signed-in user's own profile, editable in place.
 *
 * Name, email, location and photo are common to both a buyer and a builder
 * login. Gender is buyer-only (no equivalent field on a builder login).
 * Designation, department and years of experience are builder-only — not
 * part of the shared `UserProfile` (see its own comment: builder-only fields
 * deliberately have nowhere to live there), so they're fetched here directly
 * via `fetchBuilderProfile()` rather than added to that shared type.
 *
 * Phone is shown but not editable: it is the credential the OTP sign-in
 * authenticates against, so moving it is an admin action — the hint says so
 * rather than leaving a field that silently does nothing. ID proof type is
 * shown read-only for the same reason `UpdateBuilderRequest` doesn't accept
 * it server-side: changing it without resubmitting the document would make
 * the registration-time identity check meaningless.
 *
 * Admins get the read-only view. There is no self-service admin profile
 * endpoint, and a form whose save could only ever fail is worse than no form.
 */
export function AccountProfile({ user, children }: { user: UserProfile; children?: ReactNode }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [location, setLocation] = useState(user.location);
  const [genderLabel, setGenderLabel] = useState(user.gender ? GENDER_LABELS[user.gender] : '');
  const [photoUrl, setPhotoUrl] = useState(user.avatarUrl ?? '');
  // Builder-only: what actually gets saved. See uploadBuilderAvatar's comment —
  // the backend re-derives profilePhoto's public URL from a bare key on every
  // read, the same way it already does for a company logo, so the key (not
  // `photoUrl`, which is only for the preview below) is what `handleSave` sends.
  const [photoKey, setPhotoKey] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  const [designation, setDesignation] = useState('');
  const [department, setDepartment] = useState('');
  const [yearsOfExperience, setYearsOfExperience] = useState('');
  const [idProofType, setIdProofType] = useState<ApiBuilder['idProofType']>(null);
  // What the builder-only fields were the last time they were loaded from the
  // server — `handleSave` diffs against this, the same way the rest of the
  // form diffs against `user`, since these fields have no home on `user`.
  const builderBaseline = useRef({ designation: '', department: '', yearsOfExperience: '' });

  const canEdit = user.role !== 'admin';
  const isBuyer = user.role === 'buyer';
  const isBuilder = user.role === 'builder';

  // The stored copy is a snapshot from sign-in. Re-read once on mount so the
  // one page that presents these values as authoritative is not showing
  // something another device changed hours ago.
  useEffect(() => {
    if (!canEdit) return;
    let cancelled = false;
    refreshProfile()
      .then((fresh) => {
        if (cancelled || !fresh) return;
        setName(fresh.name);
        setEmail(fresh.email);
        setLocation(fresh.location);
        setGenderLabel(fresh.gender ? GENDER_LABELS[fresh.gender] : '');
        setPhotoUrl(fresh.avatarUrl ?? '');
      })
      .catch(() => {
        // Falls back to the stored snapshot, which is already on screen.
      });
    return () => {
      cancelled = true;
    };
  }, [canEdit]);

  useEffect(() => {
    if (!isBuilder) return;
    let cancelled = false;
    fetchBuilderProfile()
      .then((b) => {
        if (cancelled) return;
        const next = {
          designation: b.designation ?? '',
          department: b.department ?? '',
          yearsOfExperience: b.yearsOfExperience != null ? String(b.yearsOfExperience) : '',
        };
        builderBaseline.current = next;
        setDesignation(next.designation);
        setDepartment(next.department);
        setYearsOfExperience(next.yearsOfExperience);
        setIdProofType(b.idProofType);
      })
      .catch(() => {
        // Falls back to whatever was already on screen (nothing, on first load).
      });
    return () => {
      cancelled = true;
    };
  }, [isBuilder]);

  function startEditing() {
    setName(user.name);
    setEmail(user.email);
    setLocation(user.location);
    setGenderLabel(user.gender ? GENDER_LABELS[user.gender] : '');
    setPhotoUrl(user.avatarUrl ?? '');
    setPhotoKey('');
    // designation/department/yearsOfExperience are not reset here — they live
    // entirely in this component's state (fetched above), not on `user`.
    setError('');
    setSaved(false);
    setEditing(true);
  }

  async function handlePhotoPick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError('');
    setUploadingPhoto(true);
    try {
      if (isBuilder) {
        const { key, publicUrl } = await uploadBuilderAvatar(file);
        setPhotoKey(key);
        setPhotoUrl(publicUrl);
      } else {
        setPhotoUrl(await uploadBuyerAvatar(file));
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not upload photo');
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleSave() {
    setSaving(true);
    setError('');
    try {
      // Only what actually changed. Re-sending an unchanged email would trip
      // the server's uniqueness check against the user's own address, and an
      // empty name fails @Size(min = 1) rather than clearing anything.
      const patch: {
        name?: string; email?: string; location?: string; gender?: Gender; avatarUrl?: string;
        designation?: string; department?: string; yearsOfExperience?: number;
      } = {};
      if (name.trim() && name.trim() !== user.name) patch.name = name.trim();
      if (email.trim() && email.trim() !== user.email) patch.email = email.trim();
      if (location.trim() !== user.location) patch.location = location.trim();
      if (isBuilder) {
        // A freshly-picked photo always means "save this" — photoKey is only
        // ever set by handlePhotoPick, never seeded from `user`, so its mere
        // presence is the diff (unlike photoUrl, it can't be compared against
        // user.avatarUrl: that's a derived public URL, this is a bare key).
        if (photoKey) patch.avatarUrl = photoKey;
      } else if (photoUrl && photoUrl !== (user.avatarUrl ?? '')) {
        patch.avatarUrl = photoUrl;
      }
      if (isBuyer) {
        const gender = genderFromLabel(genderLabel);
        if (gender && gender !== user.gender) patch.gender = gender;
      }
      if (isBuilder) {
        const base = builderBaseline.current;
        if (designation.trim() !== base.designation) patch.designation = designation.trim();
        if (department.trim() !== base.department) patch.department = department.trim();
        const trimmedYears = yearsOfExperience.trim();
        const years = trimmedYears === '' ? NaN : Number(trimmedYears);
        if (trimmedYears !== base.yearsOfExperience && !Number.isNaN(years)) {
          patch.yearsOfExperience = years;
        }
      }

      if (Object.keys(patch).length === 0) {
        setEditing(false);
        return;
      }

      await updateMyProfile(patch);
      if (isBuilder) {
        builderBaseline.current = {
          designation: patch.designation ?? builderBaseline.current.designation,
          department: patch.department ?? builderBaseline.current.department,
          yearsOfExperience:
            patch.yearsOfExperience !== undefined
              ? String(patch.yearsOfExperience)
              : builderBaseline.current.yearsOfExperience,
        };
      }
      setEditing(false);
      setSaved(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save your profile');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 pt-10">
      <h1 className="text-2xl font-semibold tracking-heading text-dark text-center">Profile</h1>

      <Card className="p-6 max-w-lg mx-auto">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt=""
                className="w-16 h-16 shrink-0 rounded-full object-cover"
              />
            ) : (
              <span className="w-16 h-16 shrink-0 rounded-full bg-dark text-white flex items-center justify-center text-xl font-semibold">
                {(user.name || user.email || user.phone || '?').charAt(0).toUpperCase()}
              </span>
            )}
            <div className="min-w-0">
              <p className="text-lg font-semibold text-dark truncate">{user.name || 'Add your name'}</p>
              <span className="inline-block mt-1 text-xs font-medium rounded-full px-3 py-1 bg-primary/10 text-primary">
                {ROLE_LABELS[user.role]}
              </span>
            </div>
          </div>
          {canEdit && !editing && (
            <button
              onClick={startEditing}
              className="shrink-0 inline-flex items-center gap-1.5 text-sm font-medium text-secondary hover:text-dark"
            >
              <Pencil size={14} /> Edit
            </button>
          )}
        </div>

        {saved && !editing && (
          <p className="mt-4 text-sm text-green flex items-center gap-1.5">
            <Check size={14} /> Profile updated
          </p>
        )}

        {editing ? (
          <div className="mt-6 pt-6 border-t border-black/[0.06]">
            <div className="flex items-center gap-4 mb-5">
              <div className="w-14 h-14 rounded-full bg-black/[0.04] overflow-hidden flex items-center justify-center shrink-0">
                {photoUrl ? (
                  <img src={photoUrl} alt="" className="w-full h-full object-cover" />
                ) : (
                  <span className="text-label text-xs">Photo</span>
                )}
              </div>
              <label className="inline-flex items-center gap-2 text-sm text-primary cursor-pointer hover:underline">
                {uploadingPhoto ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                {uploadingPhoto ? 'Uploading…' : photoUrl ? 'Replace photo' : 'Add a photo'}
                <input type="file" accept="image/*" className="hidden" disabled={uploadingPhoto} onChange={(e) => void handlePhotoPick(e)} />
              </label>
            </div>
            <LabeledField label="Full name">
              <input
                className={inputClass}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
              />
            </LabeledField>
            <LabeledField label="Email">
              <input
                className={inputClass}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </LabeledField>
            <LabeledField
              label="Location"
              hint={
                user.role === 'builder'
                  ? 'Your company city — shared by every login under the company.'
                  : undefined
              }
            >
              <input
                className={inputClass}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="City"
              />
            </LabeledField>
            {isBuyer && (
              <LabeledField label="Gender">
                <ChipGroup options={GENDER_OPTIONS} value={genderLabel} onChange={setGenderLabel} />
              </LabeledField>
            )}
            {isBuilder && (
              <>
                <LabeledField label="Designation">
                  <input
                    className={inputClass}
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    placeholder="e.g. Sales Manager"
                  />
                </LabeledField>
                <LabeledField label="Department">
                  <input
                    className={inputClass}
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="e.g. Sales"
                  />
                </LabeledField>
                <LabeledField label="Years of experience">
                  <input
                    className={inputClass}
                    type="number"
                    min={0}
                    max={80}
                    value={yearsOfExperience}
                    onChange={(e) => setYearsOfExperience(e.target.value)}
                    placeholder="e.g. 5"
                  />
                </LabeledField>
                <LabeledField label="ID proof" hint="On file from registration. Contact CREM support to change it.">
                  <input
                    className={inputClass}
                    value={idProofType ? `${ID_PROOF_LABELS[idProofType]} on file` : 'Not set'}
                    disabled
                    readOnly
                  />
                </LabeledField>
              </>
            )}
            <LabeledField label="Phone" hint="Used to sign in. Contact CREM support to change it.">
              <input className={inputClass} value={user.phone} disabled readOnly />
            </LabeledField>

            {error && <p className="text-sm text-red-600 mb-3">{error}</p>}

            <div className="flex items-center gap-3">
              <Button onClick={() => void handleSave()} disabled={saving || uploadingPhoto} className="gap-2">
                {saving ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
                {saving ? 'Saving…' : 'Save changes'}
              </Button>
              <Button variant="ghost" onClick={() => setEditing(false)} disabled={saving} className="gap-2">
                <X size={15} /> Cancel
              </Button>
            </div>
          </div>
        ) : (
          <div className="mt-6 pt-6 border-t border-black/[0.06] space-y-4">
            <InfoRow icon={Phone} label="Phone" value={user.phone} />
            <InfoRow icon={Mail} label="Email" value={user.email} />
            <InfoRow icon={MapPin} label="Location" value={user.location} />
            {isBuyer && (
              <InfoRow icon={User} label="Gender" value={user.gender ? GENDER_LABELS[user.gender] : ''} />
            )}
            {isBuilder && (
              <>
                <InfoRow icon={Briefcase} label="Designation" value={designation} />
                <InfoRow icon={Building} label="Department" value={department} />
                <InfoRow
                  icon={CalendarDays}
                  label="Years of experience"
                  value={yearsOfExperience ? `${yearsOfExperience} years` : ''}
                />
                <InfoRow
                  icon={BadgeCheck}
                  label="ID proof"
                  value={idProofType ? ID_PROOF_LABELS[idProofType] : ''}
                />
              </>
            )}
            <InfoRow icon={CalendarDays} label="Member since" value={user.joinedDate} />
          </div>
        )}

        {children}
      </Card>
    </div>
  );
}

function InfoRow({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Phone;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-9 h-9 shrink-0 rounded-full bg-black/[0.03] flex items-center justify-center">
        <Icon size={16} className="text-secondary" />
      </span>
      <div className="min-w-0">
        <p className="text-xs text-label">{label}</p>
        <p className={`text-sm font-medium truncate ${value ? 'text-dark' : 'text-label'}`}>
          {value || 'Not set'}
        </p>
      </div>
    </div>
  );
}
