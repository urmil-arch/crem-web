import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, HardHat, Loader2, Star } from 'lucide-react';
import { Reveal } from '../../components/Reveal';
import { Card } from '../../components/ui/Card';
import { LabeledField, TextField } from '../../components/ui/FormControls';
import { ApiError } from '../../lib/api';
import { getUser } from '../../lib/session';
import {
  getCompany, updateCompany,
  COMPANY_STATUS_LABELS, type ApiCompanyDetail, type CompanyStatus,
} from '../../services/companiesApi';

/**
 * Full detail page for one company — company fields and moderation only.
 * Builder-login management lives on the Builders page now (filtered to this
 * company via the "View builders" link below), not here, so there is a
 * single place to add/edit/delete a login instead of duplicating that UI
 * on every company's detail page too.
 */

const STATUS_BADGE: Record<CompanyStatus, string> = {
  PENDING_APPROVAL: 'bg-amber-50 text-amber-700',
  ACTIVE: 'bg-green/10 text-green',
  REJECTED: 'bg-red-50 text-red-700',
  SUSPENDED: 'bg-black/[0.06] text-secondary',
};

function formatDate(iso: string | null) {
  return iso ? new Date(iso).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) : null;
}

export function AdminCompanyDetail() {
  const { companyId } = useParams<{ companyId: string }>();
  const canWriteTrustScore = Boolean(getUser()?.permissions?.includes('BUILDERS_TRUST_SCORE_WRITE'));

  const [company, setCompany] = useState<ApiCompanyDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [companyForm, setCompanyForm] = useState({ name: '', city: '', yearsInBusiness: '', certifications: '', trustScore: '' });
  const [companySaving, setCompanySaving] = useState(false);
  const [companySaveError, setCompanySaveError] = useState('');

  const load = useCallback(async () => {
    if (!companyId) return;
    setLoading(true);
    setLoadError('');
    try {
      const detail = await getCompany(companyId);
      setCompany(detail);
      setCompanyForm({
        name: detail.name,
        city: detail.city ?? '',
        yearsInBusiness: detail.yearsInBusiness != null ? String(detail.yearsInBusiness) : '',
        certifications: detail.certifications.join(', '),
        trustScore: detail.trustScore.toFixed(1),
      });
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : 'Could not load this company');
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  useEffect(() => { void load(); }, [load]);

  const trustScoreNumber = Number(companyForm.trustScore.trim());
  const trustScoreValid =
    !canWriteTrustScore ||
    (companyForm.trustScore.trim() !== '' && Number.isFinite(trustScoreNumber) && trustScoreNumber >= 0 && trustScoreNumber <= 10);
  const canSaveCompany = companyForm.name.trim().length >= 2 && trustScoreValid;

  async function saveCompany() {
    if (!company || !canSaveCompany || companySaving) return;
    setCompanySaveError('');
    try {
      setCompanySaving(true);
      const updated = await updateCompany(company._id, {
        name: companyForm.name.trim(),
        city: companyForm.city.trim() || undefined,
        yearsInBusiness: companyForm.yearsInBusiness.trim() ? Number(companyForm.yearsInBusiness) : undefined,
        certifications: companyForm.certifications.trim()
          ? companyForm.certifications.split(',').map((s) => s.trim()).filter(Boolean)
          : undefined,
        trustScore: canWriteTrustScore ? trustScoreNumber : undefined,
      });
      setCompany((prev) => (prev ? { ...prev, ...updated } : prev));
    } catch (err) {
      setCompanySaveError(err instanceof ApiError ? err.message : 'Could not update this company');
    } finally {
      setCompanySaving(false);
    }
  }

  return (
    <div className="pb-8">
      <Reveal className="mb-6">
        <Link to="/admin/companies" className="inline-flex items-center gap-1.5 text-sm text-secondary hover:text-dark mb-4">
          <ArrowLeft size={15} /> Back to companies
        </Link>
        {!loading && loadError && <p className="text-sm text-red-600">{loadError}</p>}
        {!loading && company && (
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-4xl font-bold tracking-tight text-dark">{company.name}</h1>
            <span className={`text-xs font-medium rounded-full px-3 py-1 ${STATUS_BADGE[company.status]}`}>
              {COMPANY_STATUS_LABELS[company.status]}
            </span>
          </div>
        )}
      </Reveal>

      {loading && (
        <div className="flex items-center gap-2 text-secondary text-sm py-16">
          <Loader2 size={16} className="animate-spin" /> Loading company…
        </div>
      )}

      {!loading && company && (
        <>
          <Reveal delay={0.05}>
            <Card className="p-6 mb-6 grid grid-cols-2 md:grid-cols-4 gap-5">
              <div>
                <p className="text-xs text-label uppercase tracking-wide">Rating</p>
                <p className="font-semibold text-dark mt-1 flex items-center gap-1">
                  <Star size={13} className="text-star" fill="currentColor" />
                  {company.rating.average || '—'}
                  {company.rating.count > 0 && <span className="text-xs text-label font-normal">({company.rating.count})</span>}
                </p>
              </div>
              <div>
                <p className="text-xs text-label uppercase tracking-wide">Trust score</p>
                <p className="font-semibold text-dark mt-1">{company.trustScore || '—'}</p>
              </div>
              <div>
                <p className="text-xs text-label uppercase tracking-wide">Years in business</p>
                <p className="font-semibold text-dark mt-1">{company.yearsInBusiness ?? '—'}</p>
              </div>
              <div>
                <p className="text-xs text-label uppercase tracking-wide">Created</p>
                <p className="font-semibold text-dark mt-1">{formatDate(company.createdAt) ?? '—'}</p>
              </div>
              {company.statusReason && (
                <div className="col-span-2 md:col-span-4">
                  <p className="text-xs text-label uppercase tracking-wide">Status reason</p>
                  <p className="text-sm text-dark mt-1">{company.statusReason}</p>
                </div>
              )}
            </Card>
          </Reveal>

          <Reveal delay={0.1}>
            <Card className="p-6 mb-6 max-w-xl">
              <p className="text-sm font-semibold text-dark mb-3">Company details</p>
              <LabeledField label="Name" required>
                <TextField value={companyForm.name} onChange={(v) => setCompanyForm((f) => ({ ...f, name: v }))} />
              </LabeledField>
              <LabeledField label="City" hint="Optional">
                <TextField value={companyForm.city} onChange={(v) => setCompanyForm((f) => ({ ...f, city: v }))} />
              </LabeledField>
              <LabeledField label="Years in business" hint="Optional">
                <TextField
                  value={companyForm.yearsInBusiness}
                  onChange={(v) => setCompanyForm((f) => ({ ...f, yearsInBusiness: v }))}
                  placeholder="e.g. 8"
                />
              </LabeledField>
              <LabeledField label="Certifications" hint="Comma-separated, optional">
                <TextField
                  value={companyForm.certifications}
                  onChange={(v) => setCompanyForm((f) => ({ ...f, certifications: v }))}
                  placeholder="e.g. ISO 9001, IGBC Gold"
                />
              </LabeledField>
              {canWriteTrustScore && (
                <LabeledField label="Trust score" required hint="0–10, one decimal place. SUPER_ADMIN only.">
                  <TextField
                    type="number"
                    value={companyForm.trustScore}
                    onChange={(v) => setCompanyForm((f) => ({ ...f, trustScore: v }))}
                    placeholder="e.g. 7.5"
                  />
                </LabeledField>
              )}
              {companySaveError && <p className="text-sm text-red-600 mb-2">{companySaveError}</p>}
              <button
                onClick={() => void saveCompany()}
                disabled={!canSaveCompany || companySaving}
                className="text-sm font-medium px-4 py-2 rounded-full bg-dark text-white hover:bg-dark/90 disabled:opacity-40 disabled:hover:bg-dark transition"
              >
                {companySaving ? 'Saving…' : 'Save changes'}
              </button>
            </Card>
          </Reveal>

          <Reveal delay={0.15}>
            <Card className="p-6 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-dark">Builder logins</p>
                <p className="text-xs text-secondary mt-1">
                  {company.builders.length} login{company.builders.length === 1 ? '' : 's'} under this company.
                </p>
              </div>
              <Link
                to={`/admin/builders?companyId=${company._id}`}
                className="inline-flex items-center gap-2 text-sm font-medium px-4 py-2 rounded-full border border-black/10 text-dark hover:bg-black/[0.03] transition shrink-0"
              >
                <HardHat size={15} /> View builders
              </Link>
            </Card>
          </Reveal>
        </>
      )}
    </div>
  );
}
