import { useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { errorMessage } from '../api/client.js';
import toast from 'react-hot-toast';
import { Field } from '../components/ui.jsx';
import { AuthShell } from './Login.jsx';

export default function Register() {
  const { user, register: signUp } = useAuth();
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: { role: 'Customer' } });
  const role = watch('role');

  if (user) return <Navigate to="/" replace />;

  const onSubmit = async (values) => {
    try {
      await signUp(values);
      toast.success('Account created. Welcome to Sahulat!');
      navigate('/');
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <AuthShell title="Create your account">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <fieldset>
          <legend className="label">I want to</legend>
          <div className="grid grid-cols-3 gap-2 text-sm">
            {[
              ['Customer', 'Book services'],
              ['Provider', 'Offer services'],
              ['Admin', 'Run the platform'],
            ].map(([value, text]) => (
              <label key={value} className="cursor-pointer rounded-md border border-line bg-white px-2 py-2 text-center has-[:checked]:border-brand has-[:checked]:bg-brand-soft">
                <input type="radio" value={value} className="sr-only" {...register('role')} />
                <span className="block font-semibold">{value}</span>
                <span className="block text-xs text-ink/60">{text}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <Field label="Full name" htmlFor="name" error={errors.name?.message}>
          <input id="name" className="input" autoComplete="name" {...register('name', { required: 'Enter your name', minLength: { value: 2, message: 'Name is too short' } })} />
        </Field>
        <Field label="Email" htmlFor="email" error={errors.email?.message}>
          <input id="email" type="email" className="input" autoComplete="email" {...register('email', { required: 'Enter your email' })} />
        </Field>
        <Field label="Phone" htmlFor="phone">
          <input id="phone" className="input" placeholder="0300-1234567" autoComplete="tel" {...register('phone')} />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password?.message}>
          <input
            id="password"
            type="password"
            className="input"
            autoComplete="new-password"
            {...register('password', {
              required: 'Choose a password',
              minLength: { value: 8, message: 'Use at least 8 characters' },
              validate: (v) => (/[A-Za-z]/.test(v) && /\d/.test(v)) || 'Include a letter and a number',
            })}
          />
        </Field>
        {role === 'Admin' && (
          <Field label="Admin invite code" htmlFor="inviteCode" error={errors.inviteCode?.message}>
            <input id="inviteCode" className="input" autoComplete="off" {...register('inviteCode', { required: 'Admins need an invite code' })} />
          </Field>
        )}
        <button className="btn btn-primary w-full" disabled={isSubmitting}>
          {isSubmitting ? 'Creating account…' : 'Create account'}
        </button>
      </form>
      <p className="mt-4 text-sm text-ink/70">
        Already registered?{' '}
        <Link to="/login" className="font-semibold text-brand underline">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
