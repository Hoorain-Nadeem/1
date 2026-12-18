import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { errorMessage } from '../api/client.js';
import toast from 'react-hot-toast';
import { ErrorBox, Field, Spinner, VerifiedBadge } from '../components/ui.jsx';
import { formatPKR } from '../utils.js';

// datetime-local wants "YYYY-MM-DDTHH:mm" in local time.
const localInput = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

export default function BookProvider() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [provider, setProvider] = useState(null);
  const [error, setError] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm();

  useEffect(() => {
    api.get(`/providers/${id}`).then((r) => setProvider(r.data.provider)).catch((e) => setError(errorMessage(e)));
  }, [id]);

  const onSubmit = async (values) => {
    try {
      const { data } = await api.post('/bookings', {
        providerId: id,
        area: values.area,
        address: values.address,
        notes: values.notes,
        scheduledFor: new Date(values.scheduledFor).toISOString(),
      });
      toast.success(`Request sent. Tracking number ${data.booking.trackingNumber}`);
      navigate(`/bookings/${data.booking._id}`);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  if (!provider) return error ? <ErrorBox>{error}</ErrorBox> : <Spinner />;
  const earliest = localInput(new Date(Date.now() + 60 * 60 * 1000));

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <Link to="/" className="text-sm text-brand underline">Back to providers</Link>
      <div className="card">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h1 className="text-xl font-bold">Book {provider.name}</h1>
            <p className="text-sm text-ink/70">{provider.service?.name}</p>
          </div>
          {provider.verified && <VerifiedBadge />}
        </div>
        <p className="mt-3 rounded-md bg-marigold-soft px-3 py-2 text-sm">
          Estimated price {formatPKR(provider.service?.minPrice)} to {formatPKR(provider.service?.maxPrice)}. The provider confirms the final quote when they accept. You pay after that.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="card space-y-4" noValidate>
        <Field label="Area" htmlFor="area" error={errors.area?.message}>
          <select id="area" className="input" defaultValue="" {...register('area', { required: 'Choose your area' })}>
            <option value="" disabled>Select an area this provider serves</option>
            {provider.areasServed.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </Field>
        <Field label="Full address" htmlFor="address" error={errors.address?.message}>
          <input id="address" className="input" placeholder="House, street, landmark" {...register('address', { required: 'Enter your address', minLength: { value: 5, message: 'Address is too short' } })} />
        </Field>
        <Field label="Date and time" htmlFor="scheduledFor" error={errors.scheduledFor?.message}>
          <input id="scheduledFor" type="datetime-local" min={earliest} className="input" {...register('scheduledFor', { required: 'Choose a date and time' })} />
        </Field>
        <Field label="Notes for the provider (optional)" htmlFor="notes">
          <textarea id="notes" rows={3} maxLength={500} className="input" {...register('notes')} />
        </Field>
        <button className="btn btn-primary w-full" disabled={isSubmitting}>
          {isSubmitting ? 'Sending request…' : 'Send booking request'}
        </button>
      </form>
    </div>
  );
}
