import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import api, { errorMessage } from '../api/client.js';
import toast from 'react-hot-toast';
import { successDialog } from '../lib/alert.js';
import { ErrorBox, Field, Spinner, StatusBadge } from '../components/ui.jsx';

const MAX_MB = 1.5; // the API host (Vercel) rejects request bodies over about 4.5 MB

function openDocument(providerId, doc) {
  return api.get(`/providers/${providerId}/documents/${doc._id}`, { responseType: 'blob' }).then((res) => {
    window.open(URL.createObjectURL(res.data), '_blank', 'noopener');
  });
}

export default function ProviderApply() {
  const navigate = useNavigate();
  const [services, setServices] = useState([]);
  const [existing, setExisting] = useState(undefined);
  const [error, setError] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm();

  useEffect(() => {
    Promise.all([api.get('/services'), api.get('/providers/me')])
      .then(([s, p]) => {
        setServices(s.data.services);
        setExisting(p.data.provider);
      })
      .catch((e) => setError(errorMessage(e)));
  }, []);

  const onSubmit = async (v) => {
    // The server accepts a list of files plus a parallel list of their types.
    const files = [
      ['cnic', v.cnic?.[0]],
      ['certificate', v.certificate?.[0]],
      ['photo', v.photo?.[0]],
    ].filter(([, f]) => f);
    if (files.length === 0) return toast.error('Upload at least your CNIC');
    const tooBig = files.find(([, f]) => f.size > MAX_MB * 1024 * 1024);
    if (tooBig) return toast.error(`${tooBig[1].name} is larger than ${MAX_MB} MB`);

    const form = new FormData();
    form.append('serviceId', v.serviceId);
    form.append('areasServed', v.areasServed);
    form.append('yearsExperience', v.yearsExperience || '0');
    form.append('bio', v.bio || '');
    form.append('documentKinds', files.map(([k]) => k).join(','));
    files.forEach(([, f]) => form.append('documents', f));
    try {
      await api.post('/providers/apply', form);
      await successDialog({ title: 'Application sent', text: 'An admin will review your documents. You will get a notification as soon as a decision is made.' });
      navigate('/');
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  if (existing === undefined) return error ? <ErrorBox>{error}</ErrorBox> : <Spinner />;

  if (existing && existing.status !== 'rejected') {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <h1 className="text-2xl font-bold">Verification</h1>
        <div className="card space-y-3">
          <StatusBadge status={existing.status} />
          <p className="text-sm">
            {existing.status === 'verified' ? 'You are verified. Customers see the Verified badge on your profile.' : 'Your documents are with an admin for review.'}
          </p>
          <p className="text-sm text-ink/70">Documents you submitted:</p>
          <ul className="space-y-1 text-sm">
            {existing.documents.map((d) => (
              <li key={d._id}>
                <button className="text-brand underline" onClick={() => openDocument(existing._id, d).catch((e) => toast.error(errorMessage(e)))}>
                  {d.kind}: {d.originalName}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <h1 className="text-2xl font-bold">{existing ? 'Apply again' : 'Become a provider'}</h1>
      {existing?.status === 'rejected' && <ErrorBox>Your last application was not approved: {existing.rejectionReason}</ErrorBox>}
      <form onSubmit={handleSubmit(onSubmit)} className="card space-y-4" noValidate>
        <Field label="Service you offer" htmlFor="serviceId" error={errors.serviceId?.message}>
          <select id="serviceId" className="input" defaultValue="" {...register('serviceId', { required: 'Choose a service' })}>
            <option value="" disabled>Select a service</option>
            {services.map((s) => (
              <option key={s._id} value={s._id}>{s.category}: {s.name}</option>
            ))}
          </select>
        </Field>
        <Field label="Areas you serve (comma separated)" htmlFor="areasServed" error={errors.areasServed?.message}>
          <input id="areasServed" className="input" placeholder="DHA, Clifton, Gulshan-e-Iqbal" {...register('areasServed', { required: 'Enter at least one area' })} />
        </Field>
        <Field label="Years of experience" htmlFor="yearsExperience" error={errors.yearsExperience?.message}>
          <input id="yearsExperience" type="number" min="0" max="60" className="input" {...register('yearsExperience', { min: { value: 0, message: 'Cannot be negative' }, max: { value: 60, message: 'Too high' } })} />
        </Field>
        <Field label="About you (optional)" htmlFor="bio">
          <textarea id="bio" rows={3} maxLength={500} className="input" {...register('bio')} />
        </Field>
        <fieldset className="space-y-3">
          <legend className="label">Documents (PDF, JPG or PNG, up to {MAX_MB} MB each)</legend>
          <Field label="CNIC (required)" htmlFor="cnic">
            <input id="cnic" type="file" accept="application/pdf,image/jpeg,image/png" className="input" {...register('cnic')} />
          </Field>
          <Field label="Skill certificate (optional)" htmlFor="certificate">
            <input id="certificate" type="file" accept="application/pdf,image/jpeg,image/png" className="input" {...register('certificate')} />
          </Field>
          <Field label="Profile photo (optional)" htmlFor="photo">
            <input id="photo" type="file" accept="image/jpeg,image/png" className="input" {...register('photo')} />
          </Field>
        </fieldset>
        <button className="btn btn-primary w-full" disabled={isSubmitting}>{isSubmitting ? 'Uploading…' : 'Submit for verification'}</button>
      </form>
    </div>
  );
}
