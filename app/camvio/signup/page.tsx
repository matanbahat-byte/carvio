import { CamvioSignupForm } from '@/components/camvio-signup-form';

export const metadata = {
  title: 'Create your CAMVIO account | CAMVIO',
  description: 'Sign in to CAMVIO to save searches and get alerts when new student roles match.',
  robots: { index: false, follow: false },
};

export default function CamvioSignup() {
  return (
    <main className="mx-auto max-w-xl px-4 py-12">
      <h1 className="text-3xl font-black tracking-tight">Save your search</h1>
      <p className="mt-3 text-slate-700">
        An account keeps your search and sends you an alert when new roles match. No
        password: we email you a sign-in link.
      </p>
      <CamvioSignupForm />
    </main>
  );
}
