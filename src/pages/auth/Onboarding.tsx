import { useRef, useState, type ChangeEvent, type FocusEvent, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Check, Loader2, Camera, User as UserIcon } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { ChipGroup, LabeledField, inputClass } from '../../components/ui/FormControls';
import { Reveal } from '../../components/Reveal';
import { ApiError } from '../../lib/api';
import { useProfile } from '../../lib/useProfile';
import { updateMyProfile, uploadBuyerAvatar } from '../../services/auth';
import type { Gender } from '../../types';

const GENDER_LABELS: Record<Gender, string> = { MALE: 'Male', FEMALE: 'Female', OTHER: 'Other' };
const GENDER_OPTIONS = Object.values(GENDER_LABELS);

function genderFromLabel(label: string): Gender | undefined {
  const entry = (Object.entries(GENDER_LABELS) as [Gender, string][]).find(([, l]) => l === label);
  return entry?.[0];
}

// Same photo AuthLayout uses behind Login/Verify — picking it up again here
// rather than dropping to a plain page keeps this screen reading as the same
// flow's third step, not a break in it.
const ONBOARDING_IMAGE = 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=70';

/**
 * The screen a first-time buyer lands on straight out of `/verify`, and that
 * `BuyerLayout` bounces an incomplete profile back to on every direct visit
 * to `/buyer/*` — the actual buyer app surface (inquiries, favorites,
 * account). Only `name` is required — everything else can be filled in later
 * from the account page. Not mandatory site-wide, though: `PublicLayout`
 * lets a signed-in buyer with no name yet browse Home/Projects freely —
 * reaching those from here means navigating away directly (the browser back
 * button, or the URL bar), same as leaving any other in-progress form.
 *
 * Standalone rather than nested in `AuthLayout`: that layout's narrow two-column
 * card is sized for a phone-number form, and the photo picker here needs more room.
 * It reuses `AuthLayout`'s full-bleed blurred-photo backdrop directly, though, so
 * arriving here from Login/Verify doesn't feel like landing on a different page.
 */
export function Onboarding() {
  const user = useProfile();
  const navigate = useNavigate();

  // Captured once at mount, not re-read on every render: `handleNameBlur`
  // autosaves the name field the moment it loses focus (e.g. by clicking into
  // Email next), and that PATCH response's `isProfileComplete` flips to true
  // as soon as the backend sees a non-blank name — before email/gender/
  // location/photo are ever touched. `useProfile()` is reactive, so reading
  // `user.isProfileComplete` fresh on every render bounced the user to
  // `/buyer` mid-edit the instant that autosave landed. This gate exists to
  // catch someone who *arrives* here with an already-complete profile
  // (bookmark, back button), not to react to a flag flipping live underneath
  // an in-progress form — only the explicit "Continue" submit should navigate
  // away once the rest of the form is actually done.
  const [wasAlreadyComplete] = useState(() => user?.isProfileComplete === true);

  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [location, setLocation] = useState(user?.location ?? '');
  const [genderLabel, setGenderLabel] = useState(user?.gender ? GENDER_LABELS[user.gender] : '');
  const [photoUrl, setPhotoUrl] = useState(user?.avatarUrl ?? '');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [nameSaveError, setNameSaveError] = useState('');
  const savedNameRef = useRef(user?.name ?? '');

  if (!user || user.role !== 'buyer') return <Navigate to="/login" replace />;
  // Reached directly (bookmark, back button) after the profile was already
  // completed elsewhere — nothing left to gate on.
  if (wasAlreadyComplete) return <Navigate to="/buyer" replace />;

  async function handlePhotoPick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError('');
    setUploadingPhoto(true);
    try {
      setPhotoUrl(await uploadBuyerAvatar(file));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not upload photo');
    } finally {
      setUploadingPhoto(false);
    }
  }

  // Persists the one required field as soon as it's entered, so a buyer who
  // navigates away before hitting "Continue" (closed tab, back button) doesn't
  // lose it and land back on a blank form — see BuyerLayout's isProfileComplete
  // gate, which this also flips to true immediately via updateMyProfile's setUser.
  async function handleNameBlur(e: FocusEvent<HTMLInputElement>) {
    const trimmedName = e.target.value.trim();
    if (!trimmedName || trimmedName === savedNameRef.current) return;

    setNameSaveError('');
    try {
      await updateMyProfile({ name: trimmedName });
      savedNameRef.current = trimmedName;
    } catch (err) {
      setNameSaveError(err instanceof ApiError ? err.message : 'Could not save your name');
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy || uploadingPhoto) return;

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Your name is required');
      return;
    }

    setError('');
    setBusy(true);
    try {
      await updateMyProfile({
        name: trimmedName,
        email: email.trim() || undefined,
        location: location.trim() || undefined,
        gender: genderFromLabel(genderLabel),
        avatarUrl: photoUrl || undefined,
      });
      savedNameRef.current = trimmedName;
      navigate('/buyer', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save your profile');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative min-h-screen flex items-center justify-center px-4 py-10 overflow-hidden">
      <div
        className="absolute inset-0 scale-110 bg-cover bg-center blur-2xl"
        style={{ backgroundImage: `url(${ONBOARDING_IMAGE})` }}
      />
      <div className="absolute inset-0 bg-black/50" />

      <div className="relative w-full max-w-2xl rounded-[28px] overflow-hidden shadow-2xl border border-white/20 bg-white/95 backdrop-blur-xl p-8 sm:p-10">
        <Reveal>
          <div className="flex justify-center mb-6">
            <img src="/crem-mark.png" alt="CREM" className="h-8 w-auto" />
          </div>
          <h1 className="text-3xl font-bold tracking-tighter text-dark text-center">Welcome to CREM</h1>
          <p className="text-secondary text-sm text-center mt-1.5">
            Tell us a bit about yourself before you get started.
          </p>
        </Reveal>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-9">
          <Reveal delay={0.08}>
            <div className="flex flex-col items-center mb-8">
              <div className="relative">
                <div className="w-28 h-28 rounded-full bg-black/[0.04] overflow-hidden flex items-center justify-center border border-black/[0.06]">
                  {photoUrl ? (
                    <img src={photoUrl} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <UserIcon size={36} className="text-label" />
                  )}
                </div>
                <label
                  className={`absolute bottom-0 right-0 w-9 h-9 rounded-full bg-dark flex items-center justify-center border-2 border-white shadow-lg transition ${
                    uploadingPhoto ? 'cursor-wait' : 'cursor-pointer hover:bg-dark/90'
                  }`}
                >
                  {uploadingPhoto ? (
                    <Loader2 size={15} className="animate-spin text-white" />
                  ) : (
                    <Camera size={15} className="text-white" />
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={uploadingPhoto}
                    onChange={(e) => void handlePhotoPick(e)}
                  />
                </label>
              </div>
              <p className="text-xs text-label mt-2.5">
                {uploadingPhoto ? 'Uploading...' : photoUrl ? 'Tap to change photo' : 'Add a profile photo'}
              </p>
            </div>
          </Reveal>

          <Reveal delay={0.14}>
            <div className="grid sm:grid-cols-2 gap-x-5">
              <LabeledField label="Full name" required>
                <input
                  className={inputClass}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onBlur={(e) => void handleNameBlur(e)}
                  placeholder="Your name"
                  autoFocus
                />
                {nameSaveError && <p className="text-xs text-red-600 mt-1.5">{nameSaveError}</p>}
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

              <LabeledField label="Gender">
                <ChipGroup options={GENDER_OPTIONS} value={genderLabel} onChange={setGenderLabel} />
              </LabeledField>

              <LabeledField label="Location">
                <input
                  className={inputClass}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="City"
                />
              </LabeledField>
            </div>

            {error && <p className="text-sm text-red-600 mb-3">{error}</p>}

            <Button type="submit" variant="dark" className="w-full gap-2 mt-2" disabled={busy || uploadingPhoto}>
              {busy ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
              {busy ? 'Saving…' : 'Continue'}
            </Button>
          </Reveal>
        </form>
      </div>
    </div>
  );
}
