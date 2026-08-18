import { useState } from 'react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Building2, Check, Info, Phone, Search, Upload, X } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { LabeledField, inputClass } from '../../components/ui/FormControls';
import { ApiError } from '../../lib/api';
import {
  searchPublicCompanies, type ApiCompanyOption,
} from '../../services/companiesApi';
import {
  COMPANY_DOCUMENT_LABELS, COMPANY_TYPE_LABELS,
  registerBuilder, sendRegistrationOtp, uploadRegistrationFile, verifyRegistrationOtp,
  type CompanyDocumentPurpose, type CompanyType, type IdProofType,
  type NewCompanyInput, type RegisterBuilderResult, type UploadedDocument,
} from '../../services/builderRegistrationApi';

/**
 * Builder self-registration, shown as a modal-style popup rather than a full page.
 *
 * Five steps, in this order for a reason: the phone number is verified *before*
 * any of the long form is filled in, because the resulting registration ticket
 * is what authorises everything after it — including the file uploads, since the
 * registrant has no session yet. Doing it the other way round would mean asking
 * for twenty fields and a set of documents before finding out the number was
 * already taken.
 *
 * The company step is the fork the whole flow exists for. Picking an existing
 * company makes this a join request, decided by that company's own account
 * owner — that path goes straight to Finalization. Registering a new one makes
 * the registrant its founder, decided by CREM, and opens as a "4a" sub-step
 * (its own horizontal mini-stepper across Basics/Contact/Tax/Social/Documents)
 * branching off the Company step, before rejoining at Finalization.
 */

type Step = 'phone' | 'otp' | 'builder' | 'company' | 'companyForm' | 'done';

const STEP_META = [
  { title: 'Mobile number', hint: 'Confirm your phone number' },
  { title: 'Verify code', hint: 'Enter the 6-digit code' },
  { title: 'Your details', hint: 'Basic info about you' },
  { title: 'Company', hint: 'Find or add your company' },
  { title: 'Finalization', hint: 'Review & submit' },
] as const;

/** Same photo `AuthLayout` uses behind Login/Verify, so this popup reads as the same auth surface. */
const BACKDROP_IMAGE = 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1600&q=70';

/** Only the documents worth blocking a registration on are offered up front; the rest can follow. */
const DOCUMENT_SLOTS: CompanyDocumentPurpose[] = [
  'REGISTRATION_CERTIFICATE',
  'GST_CERTIFICATE',
  'PAN_CARD',
  'RERA_CERTIFICATE',
  'AUTHORIZED_SIGNATORY_PROOF',
];

/** Sub-steps within the "4a" new-company form — one section at a time, horizontal stepper. */
const COMPANY_FORM_SECTIONS = [
  { label: 'Basics', hint: 'Name, type & logo' },
  { label: 'Contact', hint: 'City, phone & address' },
  { label: 'Tax identifiers', hint: 'GST & PAN' },
  { label: 'Social', hint: 'Social profiles' },
  { label: 'Documents', hint: 'For verification' },
] as const;
const LAST_COMPANY_FORM_SECTION = COMPANY_FORM_SECTIONS.length - 1;

/**
 * Mirrors builder-service's Bean Validation patterns exactly (`NewCompanyRequest`,
 * `BuilderRegistrationRequest`) so a bad format is caught on the page that has
 * the field, instead of surfacing as a wall of "company.gstNumber: ..." errors
 * only after the final submit.
 */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CONTACT_NUMBER_RE = /^[+0-9][0-9 ()-]{5,19}$/;
const GST_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]{3}$/;
const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const AADHAAR_RE = /^[2-9]\d{11}$/;

/** Single-select pill, used in place of a `<select>` for short enum choices. */
function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm transition-colors ${
        active ? 'bg-primary text-white border-primary' : 'bg-white text-dark border-black/[0.08] hover:border-black/20'
      }`}
    >
      {children}
    </button>
  );
}

/** Blurred photo + dark scrim behind the popup card, matching `AuthLayout`'s Login/Verify backdrop. */
function Backdrop({ children }: { children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8 overflow-hidden">
      <div
        className="absolute inset-0 scale-110 bg-cover bg-center blur-2xl"
        style={{ backgroundImage: `url(${BACKDROP_IMAGE})` }}
      />
      <div className="absolute inset-0 bg-dark/50" />
      {children}
    </div>
  );
}

/** Short, real, contextual tip shown near the bottom of each step's content. */
function QuickTip({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl bg-light/70 border border-black/[0.05] px-5 py-4 mt-8">
      <Info size={17} className="text-primary shrink-0 mt-0.5" />
      <p className="text-sm text-secondary">
        <span className="font-semibold text-dark">Quick tip: </span>
        {children}
      </p>
    </div>
  );
}

export function BuilderRegister() {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>('phone');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Step 1-2: the number and its proof.
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [token, setToken] = useState('');

  // Step 3: the person.
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [designation, setDesignation] = useState('');
  const [department, setDepartment] = useState('');
  const [experience, setExperience] = useState('');
  const [idProofType, setIdProofType] = useState<IdProofType>('PAN');
  const [idProofNumber, setIdProofNumber] = useState('');
  const [photo, setPhoto] = useState<{ key: string; url: string } | null>(null);

  // Step 4: which company.
  const [companySearch, setCompanySearch] = useState('');
  const [companyResults, setCompanyResults] = useState<ApiCompanyOption[]>([]);
  const [searched, setSearched] = useState(false);
  const [picked, setPicked] = useState<ApiCompanyOption | null>(null);

  // Step 4a: a new company's details.
  const [company, setCompany] = useState<NewCompanyInput>({ name: '' });
  const [logo, setLogo] = useState<{ key: string; url: string } | null>(null);
  const [documents, setDocuments] = useState<UploadedDocument[]>([]);
  const [companySubStep, setCompanySubStep] = useState(0);

  const [result, setResult] = useState<RegisterBuilderResult | null>(null);

  const setField = <K extends keyof NewCompanyInput>(key: K, value: NewCompanyInput[K]) =>
    setCompany((c) => ({ ...c, [key]: value }));

  /** Wraps a step transition so every failure surfaces the server's own message. */
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again');
    } finally {
      setBusy(false);
    }
  }

  const submitPhone = () =>
    run(async () => {
      // Matches the backend's rule exactly, so an obvious typo costs no round trip.
      if (!/^[6-9]\d{9}$/.test(phone)) {
        throw new ApiError('Enter a valid 10-digit mobile number', 400);
      }
      await sendRegistrationOtp(phone);
      setStep('otp');
    });

  const submitOtp = () =>
    run(async () => {
      const ticket = await verifyRegistrationOtp(phone, otp);
      setToken(ticket.registrationToken);
      setStep('builder');
    });

  const submitBuilder = () =>
    run(async () => {
      if (name.trim().length < 2) throw new ApiError('Enter your full name', 400);
      if (!EMAIL_RE.test(email.trim())) throw new ApiError('Enter a valid email address', 400);
      const idRe = idProofType === 'PAN' ? PAN_RE : AADHAAR_RE;
      if (!idRe.test(idProofNumber.trim().toUpperCase())) {
        throw new ApiError('The ID number does not match the selected ID type', 400);
      }
      setStep('company');
    });

  const doSearch = () =>
    run(async () => {
      const { data } = await searchPublicCompanies(companySearch);
      setCompanyResults(data);
      setSearched(true);
    });

  /** Shared tail of both company paths — the only call that spends the ticket. */
  const submit = (companyPart: Pick<Parameters<typeof registerBuilder>[0], 'companyId' | 'company'>) =>
    run(async () => {
      const res = await registerBuilder({
        registrationToken: token,
        name: name.trim(),
        email: email.trim(),
        profilePhoto: photo?.key,
        designation: designation.trim() || undefined,
        department: department.trim() || undefined,
        yearsOfExperience: experience ? Number(experience) : undefined,
        idProofType,
        idProofNumber: idProofNumber.trim().toUpperCase(),
        ...companyPart,
      });
      setResult(res);
      setStep('done');
    });

  async function uploadFile(file: File, purpose: 'BUILDER_PROFILE_PHOTO' | 'COMPANY_LOGO') {
    return run(async () => {
      const up = await uploadRegistrationFile(token, file, purpose);
      const value = { key: up.key, url: up.publicUrl };
      if (purpose === 'BUILDER_PROFILE_PHOTO') setPhoto(value);
      else setLogo(value);
    });
  }

  async function uploadDocument(file: File, purpose: CompanyDocumentPurpose) {
    return run(async () => {
      const up = await uploadRegistrationFile(token, file, 'COMPANY_DOCUMENT');
      // One document per purpose — a re-upload replaces, matching the server's
      // unique index rather than accumulating rows it would reject.
      setDocuments((docs) => [
        ...docs.filter((d) => d.purpose !== purpose),
        { purpose, key: up.key, fileName: file.name, mimeType: file.type, size: file.size },
      ]);
    });
  }

  // Same idea for "Your details": format-check before Continue is enabled, rather than only on
  // final submit.
  const builderEmailValid = EMAIL_RE.test(email.trim());
  const builderIdValid = (idProofType === 'PAN' ? PAN_RE : AADHAAR_RE).test(idProofNumber.trim().toUpperCase());
  const builderStepValid = name.trim().length >= 2 && builderEmailValid && builderIdValid;

  // Whether each "4a" section's fields are both filled AND correctly formatted — gates that
  // section's Next/Submit button, so a malformed GSTIN/PAN/contact number is caught on its own
  // page rather than surfacing as a wall of "company.gstNumber: ..." errors after final submit.
  const reraProvided = !!company.reraRegistrationNumber?.trim();
  const requiredDocuments = reraProvided
    ? DOCUMENT_SLOTS
    : DOCUMENT_SLOTS.filter((purpose) => purpose !== 'RERA_CERTIFICATE');

  const companyEmailValid = EMAIL_RE.test(company.email?.trim() ?? '');
  const companyContactNumberValid = CONTACT_NUMBER_RE.test(company.contactNumber?.trim() ?? '');
  const companySupportEmailValid = EMAIL_RE.test(company.supportEmail?.trim() ?? '');
  const companyGstValid = GST_RE.test((company.gstNumber ?? '').trim().toUpperCase());
  const companyPanValid = PAN_RE.test((company.panNumber ?? '').trim().toUpperCase());

  const companyFormSectionValid = [
    company.name.trim().length >= 2 && companyEmailValid && !!company.companyType,
    !!company.city?.trim() &&
      !!company.state?.trim() &&
      companyContactNumberValid &&
      companySupportEmailValid &&
      !!company.officeAddress?.trim(),
    companyGstValid && companyPanValid,
    true,
    requiredDocuments.every((purpose) => documents.some((d) => d.purpose === purpose)),
  ];

  const isCompanyForm = step === 'companyForm';
  const activeStepIndex =
    step === 'phone' ? 0 : step === 'otp' ? 1 : step === 'builder' ? 2 : step === 'done' ? 4 : 3;
  const meta = STEP_META[activeStepIndex];
  const stepBadge = isCompanyForm ? '4a' : `${activeStepIndex + 1}/${STEP_META.length}`;
  const title = isCompanyForm ? 'Register your company' : meta.title;
  const progressPct = step === 'done' ? 100 : ((activeStepIndex + (isCompanyForm ? 0.5 : 0) + 1) / STEP_META.length) * 100;

  return (
    <Backdrop>
      <div className="relative w-full max-w-5xl h-[88vh] max-h-[760px] bg-white rounded-[28px] shadow-2xl overflow-hidden flex">
        <button
          type="button"
          aria-label="Close"
          onClick={() => navigate('/login')}
          className="absolute top-4 right-4 z-10 w-8 h-8 rounded-full bg-black/[0.05] hover:bg-black/[0.1] flex items-center justify-center"
        >
          <X size={16} className="text-secondary" />
        </button>

        <aside className="w-64 shrink-0 bg-light border-r border-black/[0.06] flex flex-col h-full overflow-y-auto px-6 py-8">
          <img src="/crem-mark.png" alt="CREM" className="h-14 w-auto mb-1" />
          <p className="text-[11px] text-label mb-8">Partner portal</p>

          <h1 className="text-lg font-bold text-dark mb-1.5">Register as a builder</h1>
          <p className="text-sm text-secondary mb-8">
            Complete these {STEP_META.length} steps to list your projects on CREM.
          </p>

          <div>
            {STEP_META.map((s, i) => (
              <div key={s.title}>
                <div className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-[12px] shrink-0 transition-colors ${
                        i < activeStepIndex
                          ? 'bg-green text-white'
                          : i === activeStepIndex
                            ? 'bg-primary text-white shadow-sm shadow-primary/40'
                            : 'bg-white border border-black/[0.1] text-label'
                      }`}
                    >
                      {i < activeStepIndex ? <Check size={13} /> : i + 1}
                    </span>
                    {i < STEP_META.length - 1 && <div className="w-px flex-1 bg-black/[0.08]" style={{ minHeight: 24 }} />}
                  </div>
                  <div className="pb-5">
                    <p className={`text-sm font-semibold ${i === activeStepIndex && !isCompanyForm ? 'text-primary' : i < activeStepIndex ? 'text-dark' : 'text-label'}`}>
                      {s.title}
                    </p>
                    <p className="text-xs text-label mt-0.5">{s.hint}</p>
                  </div>
                </div>

                {i === 3 && isCompanyForm && (
                  <div className="flex gap-3 -mt-2 mb-1 ml-1">
                    <div className="flex flex-col items-center">
                      <span className="w-6 h-6 rounded-full bg-primary text-white text-[9px] font-bold flex items-center justify-center shrink-0 shadow-sm shadow-primary/40">
                        4a
                      </span>
                      <div className="w-px flex-1 bg-black/[0.08]" style={{ minHeight: 18 }} />
                    </div>
                    <div className="pb-5">
                      <p className="text-sm font-semibold text-primary">Register new company</p>
                      <p className="text-xs text-label mt-0.5">Add your company&apos;s details</p>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </aside>

        <div className="flex-1 min-w-0 flex flex-col h-full overflow-hidden">
          <div className="h-1.5 bg-black/[0.06] shrink-0">
            <div
              className="h-full bg-primary rounded-r-full transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {isCompanyForm ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (companySubStep < LAST_COMPANY_FORM_SECTION) {
                  setCompanySubStep((s) => s + 1);
                  return;
                }
                submit({ company: { ...company, logo: logo?.key, documents } });
              }}
              className="flex-1 min-h-0 flex flex-col overflow-hidden"
            >
              <div className="flex-1 overflow-y-auto px-8 sm:px-12 py-9">
                <div className="max-w-3xl">
                  <p className="text-xs font-semibold text-primary mb-2">Step {stepBadge}</p>
                  <h2 className="text-2xl font-bold text-dark mb-6">{title}</h2>

                  {error && (
                    <div className="mb-5 rounded-xl bg-red-50 border border-red-100 px-4 py-3 text-sm text-red-700">
                      {error}
                    </div>
                  )}

                  <p className="text-sm text-secondary mb-5">
                    Fields marked <span className="text-primary">*</span> must be completed before moving
                    on. Social links are optional and can be skipped. Our team reviews new companies before
                    they go live.
                  </p>

                  <div className="flex items-center gap-2 mb-7 bg-light/60 rounded-2xl border border-black/[0.06] px-5 py-4">
                    {COMPANY_FORM_SECTIONS.map((s, i) => (
                      <div key={s.label} className="flex items-center gap-2 flex-1 last:flex-none">
                        <div className="flex items-center gap-2 text-xs font-medium">
                          <span
                            className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] shrink-0 transition-colors ${
                              i < companySubStep
                                ? 'bg-green text-white'
                                : i === companySubStep
                                  ? 'bg-primary text-white shadow-sm shadow-primary/40'
                                  : 'bg-white border border-black/[0.1] text-label'
                            }`}
                          >
                            {i < companySubStep ? <Check size={11} /> : i + 1}
                          </span>
                          <span
                            className={
                              i === companySubStep ? 'text-primary font-semibold' : i < companySubStep ? 'text-dark' : 'text-label'
                            }
                          >
                            {s.label}
                          </span>
                        </div>
                        {i < LAST_COMPANY_FORM_SECTION && <div className="h-px flex-1 bg-black/[0.08]" />}
                      </div>
                    ))}
                  </div>

                  {companySubStep === 0 && (
                    <div>
                      <div className="flex items-center gap-4 mb-6">
                        <div className="w-16 h-16 rounded-xl bg-black/[0.04] overflow-hidden flex items-center justify-center shrink-0">
                          {logo ? (
                            <img src={logo.url} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <Building2 size={18} className="text-label" />
                          )}
                        </div>
                        <label className="inline-flex items-center gap-2 text-sm text-primary cursor-pointer hover:underline">
                          <Upload size={14} />
                          {logo ? 'Replace logo' : 'Upload logo'}
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) uploadFile(f, 'COMPANY_LOGO');
                              e.target.value = '';
                            }}
                          />
                        </label>
                      </div>

                      <div className="grid sm:grid-cols-2 gap-x-5">
                        <LabeledField label="Company name" required>
                          <input
                            className={inputClass}
                            value={company.name}
                            onChange={(e) => setField('name', e.target.value)}
                          />
                        </LabeledField>
                        <LabeledField
                          label="Company email"
                          required
                          error={company.email?.trim() && !companyEmailValid ? 'Enter a valid email address' : undefined}
                        >
                          <input
                            type="email"
                            className={inputClass}
                            value={company.email ?? ''}
                            onChange={(e) => setField('email', e.target.value)}
                          />
                        </LabeledField>
                        <LabeledField label="Website">
                          <input
                            className={inputClass}
                            placeholder="https://"
                            value={company.website ?? ''}
                            onChange={(e) => setField('website', e.target.value)}
                          />
                        </LabeledField>
                        <LabeledField label="Year established">
                          <input
                            inputMode="numeric"
                            className={inputClass}
                            value={company.yearEstablished ?? ''}
                            onChange={(e) =>
                              setField('yearEstablished', e.target.value ? Number(e.target.value.replace(/\D/g, '')) : undefined)
                            }
                          />
                        </LabeledField>
                        <LabeledField label="RERA registration number">
                          <input
                            className={inputClass}
                            placeholder="e.g. TN/01/1234/2020"
                            value={company.reraRegistrationNumber ?? ''}
                            onChange={(e) => setField('reraRegistrationNumber', e.target.value)}
                          />
                        </LabeledField>
                        <LabeledField label="Company type" required>
                          <select
                            className={inputClass}
                            value={company.companyType ?? ''}
                            onChange={(e) => setField('companyType', (e.target.value || undefined) as CompanyType)}
                          >
                            <option value="">Select</option>
                            {Object.entries(COMPANY_TYPE_LABELS).map(([k, label]) => (
                              <option key={k} value={k}>
                                {label}
                              </option>
                            ))}
                          </select>
                        </LabeledField>
                      </div>
                    </div>
                  )}

                  {companySubStep === 1 && (
                    <div>
                      <div className="grid sm:grid-cols-2 gap-x-5">
                        <LabeledField label="Headquarters city" required>
                          <input
                            className={inputClass}
                            value={company.city ?? ''}
                            onChange={(e) => setField('city', e.target.value)}
                          />
                        </LabeledField>
                        <LabeledField label="State" required>
                          <input
                            className={inputClass}
                            value={company.state ?? ''}
                            onChange={(e) => setField('state', e.target.value)}
                          />
                        </LabeledField>
                        <LabeledField
                          label="Contact number"
                          required
                          hint="e.g. +91 98765 43210"
                          error={
                            company.contactNumber?.trim() && !companyContactNumberValid
                              ? 'Enter a valid contact number'
                              : undefined
                          }
                        >
                          <input
                            className={inputClass}
                            value={company.contactNumber ?? ''}
                            onChange={(e) => setField('contactNumber', e.target.value)}
                          />
                        </LabeledField>
                        <LabeledField
                          label="Support email"
                          required
                          error={
                            company.supportEmail?.trim() && !companySupportEmailValid
                              ? 'Enter a valid email address'
                              : undefined
                          }
                        >
                          <input
                            type="email"
                            className={inputClass}
                            value={company.supportEmail ?? ''}
                            onChange={(e) => setField('supportEmail', e.target.value)}
                          />
                        </LabeledField>
                      </div>
                      <LabeledField label="Office address" required>
                        <textarea
                          className={`${inputClass} resize-none`}
                          rows={2}
                          value={company.officeAddress ?? ''}
                          onChange={(e) => setField('officeAddress', e.target.value)}
                        />
                      </LabeledField>
                    </div>
                  )}

                  {companySubStep === 2 && (
                    <div className="grid sm:grid-cols-2 gap-x-5">
                      <LabeledField
                        label="GST number"
                        required
                        hint="15 characters, e.g. 22AAAAA0000A1Z5"
                        error={company.gstNumber?.trim() && !companyGstValid ? 'Enter a valid 15-character GSTIN' : undefined}
                      >
                        <input
                          className={`${inputClass} uppercase`}
                          value={company.gstNumber ?? ''}
                          onChange={(e) => setField('gstNumber', e.target.value.trim().toUpperCase())}
                        />
                      </LabeledField>
                      <LabeledField
                        label="Company PAN"
                        required
                        hint="10 characters, e.g. ABCDE1234F"
                        error={company.panNumber?.trim() && !companyPanValid ? 'Enter a valid 10-character PAN' : undefined}
                      >
                        <input
                          className={`${inputClass} uppercase`}
                          value={company.panNumber ?? ''}
                          onChange={(e) => setField('panNumber', e.target.value.trim().toUpperCase())}
                        />
                      </LabeledField>
                    </div>
                  )}

                  {companySubStep === 3 && (
                    <div className="grid sm:grid-cols-2 gap-x-5">
                      <LabeledField label="Facebook">
                        <input className={inputClass} value={company.facebookUrl ?? ''} onChange={(e) => setField('facebookUrl', e.target.value)} />
                      </LabeledField>
                      <LabeledField label="Instagram">
                        <input className={inputClass} value={company.instagramUrl ?? ''} onChange={(e) => setField('instagramUrl', e.target.value)} />
                      </LabeledField>
                      <LabeledField label="LinkedIn">
                        <input className={inputClass} value={company.linkedinUrl ?? ''} onChange={(e) => setField('linkedinUrl', e.target.value)} />
                      </LabeledField>
                      <LabeledField label="YouTube">
                        <input className={inputClass} value={company.youtubeUrl ?? ''} onChange={(e) => setField('youtubeUrl', e.target.value)} />
                      </LabeledField>
                      <LabeledField label="X (Twitter)">
                        <input className={inputClass} value={company.xUrl ?? ''} onChange={(e) => setField('xUrl', e.target.value)} />
                      </LabeledField>
                    </div>
                  )}

                  {companySubStep === 4 && (
                    <div>
                      <p className="text-xs text-secondary mb-3">
                        For verification. PDFs or images, optional now — our team may ask for them before
                        approving.
                      </p>
                      <div className="space-y-2">
                        {DOCUMENT_SLOTS.map((purpose) => {
                          const doc = documents.find((d) => d.purpose === purpose);
                          return (
                            <div
                              key={purpose}
                              className="flex items-center gap-3 rounded-xl border border-black/[0.06] px-3.5 py-2.5"
                            >
                              <span className="text-sm text-dark flex-1 min-w-0 truncate">
                                {COMPANY_DOCUMENT_LABELS[purpose]}
                              </span>
                              {doc ? (
                                <>
                                  <span className="text-xs text-green truncate max-w-[40%]">{doc.fileName}</span>
                                  <button
                                    type="button"
                                    aria-label="Remove"
                                    className="text-label hover:text-dark"
                                    onClick={() => setDocuments((ds) => ds.filter((d) => d.purpose !== purpose))}
                                  >
                                    <X size={14} />
                                  </button>
                                </>
                              ) : (
                                <label className="inline-flex items-center gap-1.5 text-xs text-primary cursor-pointer hover:underline">
                                  <Upload size={13} /> Upload
                                  <input
                                    type="file"
                                    accept="application/pdf,image/*"
                                    className="hidden"
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      if (f) uploadDocument(f, purpose);
                                      e.target.value = '';
                                    }}
                                  />
                                </label>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {!companyFormSectionValid[companySubStep] && (
                    <p className="text-xs text-secondary mt-4">
                      Fill in every required field on this section before continuing.
                    </p>
                  )}

                  <QuickTip>
                    {companySubStep === LAST_COMPANY_FORM_SECTION
                      ? 'The RERA certificate is only required if you gave a RERA number in Basics.'
                      : 'Fields marked with * are required to move to the next section.'}
                  </QuickTip>
                </div>
              </div>

              <div className="shrink-0 border-t border-black/[0.06] px-8 sm:px-12 py-4">
                <div className="max-w-3xl flex items-center justify-between gap-3">
                  <button
                    type="button"
                    className="text-sm text-secondary hover:text-dark"
                    onClick={() =>
                      companySubStep > 0 ? setCompanySubStep((s) => s - 1) : setStep('company')
                    }
                  >
                    Back
                  </button>
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={busy || !companyFormSectionValid[companySubStep]}
                    className="gap-1.5"
                  >
                    {companySubStep < LAST_COMPANY_FORM_SECTION
                      ? 'Next'
                      : busy
                        ? 'Submitting...'
                        : 'Submit registration'}
                    <ArrowRight size={15} />
                  </Button>
                </div>
              </div>
            </form>
          ) : (
            <div className="flex-1 overflow-y-auto px-8 sm:px-12 py-9">
              <div className="max-w-3xl">
                <p className="text-xs font-semibold text-primary mb-2">Step {stepBadge}</p>
                <h2 className="text-2xl font-bold text-dark mb-6">{title}</h2>

                {error && (
                  <div className="mb-5 rounded-xl bg-red-50 border border-red-100 px-4 py-3 text-sm text-red-700">
                    {error}
                  </div>
                )}

                {step === 'phone' && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      submitPhone();
                    }}
                  >
                    <p className="text-sm text-secondary mb-5">
                      We will send a 6-digit code to confirm it. This becomes how you sign in.
                    </p>
                    <div className="flex items-center gap-3 bg-white rounded-xl border border-black/[0.08] px-4 py-3 max-w-sm">
                      <Phone size={16} className="text-label shrink-0" />
                      <span className="text-secondary text-sm shrink-0">+91</span>
                      <input
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel"
                        autoFocus
                        placeholder="Mobile number"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                        className="bg-transparent outline-none text-dark placeholder:text-label w-full"
                      />
                    </div>

                    <QuickTip>
                      We&apos;ll text a 6-digit code to this number — it also becomes how you sign in afterwards.
                    </QuickTip>

                    <div className="flex justify-end mt-8">
                      <Button type="submit" variant="primary" disabled={busy} className="gap-1.5">
                        {busy ? 'Sending...' : 'Send code'} <ArrowRight size={15} />
                      </Button>
                    </div>
                  </form>
                )}

                {step === 'otp' && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      submitOtp();
                    }}
                  >
                    <p className="text-sm text-secondary mb-5">
                      Sent to +91 {phone}.{' '}
                      <button
                        type="button"
                        className="text-primary hover:underline"
                        onClick={() => {
                          setOtp('');
                          setStep('phone');
                        }}
                      >
                        Change number
                      </button>
                    </p>
                    <input
                      inputMode="numeric"
                      autoFocus
                      placeholder="6-digit code"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      className={`${inputClass} max-w-[180px] tracking-[0.3em] text-center`}
                    />

                    <QuickTip>
                      Check your messages for the code. It expires after a few minutes, so request a new one if
                      it&apos;s late.
                    </QuickTip>

                    <div className="flex justify-end mt-8">
                      <Button type="submit" variant="primary" disabled={busy || otp.length < 6} className="gap-1.5">
                        {busy ? 'Verifying...' : 'Verify'} <ArrowRight size={15} />
                      </Button>
                    </div>
                  </form>
                )}

                {step === 'builder' && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      submitBuilder();
                    }}
                  >
                    <div className="flex items-center gap-4 mb-6">
                      <div className="w-16 h-16 rounded-full bg-black/[0.04] overflow-hidden flex items-center justify-center shrink-0">
                        {photo ? (
                          <img src={photo.url} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-label text-xs">Photo</span>
                        )}
                      </div>
                      <label className="inline-flex items-center gap-2 text-sm text-primary cursor-pointer hover:underline">
                        <Upload size={14} />
                        {photo ? 'Replace photo' : 'Upload photo'}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) uploadFile(f, 'BUILDER_PROFILE_PHOTO');
                            e.target.value = '';
                          }}
                        />
                      </label>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-x-5">
                      <LabeledField label="Full name" required>
                        <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
                      </LabeledField>
                      <LabeledField
                        label="Email"
                        required
                        error={email.trim() && !builderEmailValid ? 'Enter a valid email address' : undefined}
                      >
                        <input type="email" className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} />
                      </LabeledField>
                      <LabeledField label="Designation">
                        <input
                          className={inputClass}
                          placeholder="e.g. Sales Manager"
                          value={designation}
                          onChange={(e) => setDesignation(e.target.value)}
                        />
                      </LabeledField>
                      <LabeledField label="Department">
                        <input
                          className={inputClass}
                          placeholder="e.g. Sales"
                          value={department}
                          onChange={(e) => setDepartment(e.target.value)}
                        />
                      </LabeledField>
                      <LabeledField label="Years of experience">
                        <input
                          inputMode="numeric"
                          className={inputClass}
                          value={experience}
                          onChange={(e) => setExperience(e.target.value.replace(/\D/g, '').slice(0, 2))}
                        />
                      </LabeledField>
                    </div>

                    <LabeledField label="ID type" required>
                      <div className="flex gap-2">
                        {(['PAN', 'AADHAAR'] as IdProofType[]).map((t) => (
                          <Chip key={t} active={idProofType === t} onClick={() => setIdProofType(t)}>
                            {t === 'PAN' ? 'PAN' : 'Aadhaar'}
                          </Chip>
                        ))}
                      </div>
                    </LabeledField>
                    <LabeledField
                      label={idProofType === 'PAN' ? 'PAN number' : 'Aadhaar number'}
                      required
                      hint={idProofType === 'PAN' ? 'e.g. ABCDE1234F' : '12 digits, starts 2-9'}
                      error={idProofNumber.trim() && !builderIdValid ? 'The ID number does not match the selected ID type' : undefined}
                    >
                      <input
                        className={`${inputClass} uppercase max-w-sm`}
                        value={idProofNumber}
                        onChange={(e) => setIdProofNumber(e.target.value.trim())}
                      />
                    </LabeledField>

                    <QuickTip>
                      A profile photo and your designation help teammates recognise you once you&apos;re both
                      inside a company.
                    </QuickTip>

                    <div className="flex justify-end mt-8">
                      <Button type="submit" variant="primary" disabled={busy || !builderStepValid} className="gap-1.5">
                        Continue <ArrowRight size={15} />
                      </Button>
                    </div>
                  </form>
                )}

                {step === 'company' && (
                  <div>
                    <p className="text-sm text-secondary mb-5">
                      Find your company below. If it is not on CREM yet, register it — you will become its
                      account owner.
                    </p>

                    <div className="flex gap-2 mb-4">
                      <div className="flex items-center gap-2 flex-1 bg-white rounded-xl border border-black/[0.08] px-3.5 py-2.5">
                        <Search size={15} className="text-label shrink-0" />
                        <input
                          autoFocus
                          placeholder="Search company name"
                          value={companySearch}
                          onChange={(e) => setCompanySearch(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              doSearch();
                            }
                          }}
                          className="bg-transparent outline-none text-sm text-dark placeholder:text-label w-full"
                        />
                      </div>
                      <Button type="button" variant="ghost" className="px-5 py-2.5" onClick={doSearch} disabled={busy}>
                        Search
                      </Button>
                    </div>

                    {companyResults.length > 0 && (
                      <div className="border border-black/[0.06] rounded-xl divide-y divide-black/[0.05] mb-4 overflow-hidden">
                        {companyResults.map((c) => (
                          <button
                            key={c._id}
                            type="button"
                            onClick={() => setPicked(c)}
                            className={`w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-black/[0.02] ${
                              picked?._id === c._id ? 'bg-primary/[0.04]' : ''
                            }`}
                          >
                            <div className="w-9 h-9 rounded-lg bg-black/[0.04] flex items-center justify-center overflow-hidden shrink-0">
                              {c.logo ? (
                                <img src={c.logo} alt="" className="w-full h-full object-cover" />
                              ) : (
                                <Building2 size={16} className="text-label" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm text-dark truncate">{c.name}</p>
                              {c.city && <p className="text-xs text-label">{c.city}</p>}
                            </div>
                            {picked?._id === c._id && <Check size={16} className="text-primary ml-auto shrink-0" />}
                          </button>
                        ))}
                      </div>
                    )}

                    {searched && companyResults.length === 0 && (
                      <p className="text-sm text-secondary mb-4">
                        No company matched that name.
                      </p>
                    )}

                    <p className="text-sm text-secondary mb-2">
                      Don&apos;t see your company? You can{' '}
                    </p>
                    <button
                      type="button"
                      className="text-sm text-primary hover:underline"
                      onClick={() => {
                        setPicked(null);
                        setField('name', companySearch.trim());
                        setCompanySubStep(0);
                        setStep('companyForm');
                      }}
                    >
                      register here
                    </button>

                    <QuickTip>
                      Search first — most builders already have a company on CREM. Only register a new one if
                      yours truly isn&apos;t listed.
                    </QuickTip>

                    <div className="flex justify-end mt-8">
                      <Button
                        type="button"
                        variant="primary"
                        disabled={busy || !picked}
                        onClick={() => picked && submit({ companyId: picked._id })}
                        className="gap-1.5"
                      >
                        {busy ? 'Submitting...' : 'Request to join'} <ArrowRight size={15} />
                      </Button>
                    </div>
                  </div>
                )}

                {step === 'done' && result && (
                  <div className="py-2">
                    <div className="w-14 h-14 rounded-full bg-green/10 flex items-center justify-center mb-4">
                      <Check size={24} className="text-green" />
                    </div>
                    <p className="text-base font-semibold text-dark mb-2">Registration submitted</p>
                    <p className="text-sm text-secondary max-w-md mb-6">
                      {result.approvedBy === 'CREM_ADMIN' ? (
                        <>
                          Our team will verify <strong className="text-dark">{result.companyName}</strong> and
                          activate your account. You will be able to sign in with{' '}
                          <strong className="text-dark">+91 {phone}</strong> once it is approved.
                        </>
                      ) : (
                        <>
                          Your request to join <strong className="text-dark">{result.companyName}</strong> has
                          been sent to their account owner. You will be able to sign in with{' '}
                          <strong className="text-dark">+91 {phone}</strong> once they approve it.
                        </>
                      )}
                    </p>
                    <Button variant="primary" onClick={() => navigate('/login')} className="gap-1.5">
                      Back to sign in <ArrowRight size={15} />
                    </Button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </Backdrop>
  );
}
