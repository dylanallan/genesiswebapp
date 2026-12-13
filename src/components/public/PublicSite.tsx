import { useState, type FormEvent, type ReactNode } from 'react';
import { Privacy, Terms } from './Legal';

export const BUSINESS = {
  email: 'konkreteinvestments@gmail.com',
  address: '119 Secord Ave, Kitchener, ON N2B 2L3',
};
const BOOKLET_PRICE = 'C$149';
const PRO_MONTHLY = import.meta.env.VITE_PRICE_MONTHLY_LABEL ?? '$19 / month';
const FREE_DAILY = Number(import.meta.env.VITE_FREE_DAILY_MESSAGES ?? 10);

export function PublicFrame({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <header className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4">
        <a href="/" className="font-serif text-xl font-bold">Genesis Heritage</a>
        <a href="/login" className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm">Sign in</a>
      </header>
      <main className="mx-auto max-w-4xl px-4 pb-16">{children}</main>
      <footer className="border-t border-stone-200 px-4 py-6 text-center text-sm text-stone-600">
        <p>Genesis Heritage · {BUSINESS.address} · <a className="underline" href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a></p>
        <p className="mt-1"><a className="underline" href="/privacy">Privacy</a> · <a className="underline" href="/terms">Terms</a></p>
      </footer>
    </div>
  );
}

// Posted to Netlify Forms (the matching hidden form is in index.html).
function RequestForm() {
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle');
  const [draft, setDraft] = useState('');

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    // Netlify removes data-netlify from index.html once it captures the form. If it is still there, a POST
    // would be thrown away, so hand the visitor a ready-made email and do not claim anything was received.
    if (document.querySelector('form[name="booklet-request"][data-netlify]')) {
      const body = `Name: ${data.get('name')}\nEmail: ${data.get('email')}\n\n${data.get('story')}`;
      setDraft(`mailto:${BUSINESS.email}?subject=${encodeURIComponent('Family booklet request')}&body=${encodeURIComponent(body)}`);
      return;
    }
    setStatus('sending');
    const fields = new URLSearchParams();
    data.forEach((value, key) => fields.append(key, String(value)));
    try {
      const response = await fetch('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: fields.toString(),
      });
      setStatus(response.ok ? 'sent' : 'failed');
    } catch {
      setStatus('failed');
    }
  };

  if (status === 'sent') {
    return <p role="status" className="rounded-lg bg-green-50 p-4 text-green-900">Thank you. We have your request and will reply by email. You have not been charged.</p>;
  }
  const field = 'mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2';
  return (
    <form name="booklet-request" onSubmit={submit} className="space-y-4">
      <input type="hidden" name="form-name" value="booklet-request" />
      <p className="hidden"><label>Leave this empty <input name="bot-field" tabIndex={-1} autoComplete="off" /></label></p>
      <label className="block text-sm font-medium">Your name<input className={field} name="name" autoComplete="name" required /></label>
      <label className="block text-sm font-medium">Email<input className={field} name="email" type="email" autoComplete="email" required /></label>
      <label className="block text-sm font-medium">Which family, and what would you like to keep?<textarea className={field} name="story" rows={4} required /></label>
      <button disabled={status === 'sending'} className="rounded-lg bg-stone-900 px-5 py-3 text-white disabled:opacity-60">
        {status === 'sending' ? 'Sending…' : 'Ask about a family booklet'}
      </button>
      {draft && (
        <p role="status" className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">
          One more step: <a className="font-semibold underline" href={draft}>send this as an email</a> to {BUSINESS.email}. We have not received it yet.
        </p>
      )}
      <p className="text-sm text-stone-600">No payment now. We use these details only to answer you.</p>
      {status === 'failed' && (
        <p role="alert" className="text-sm text-red-700">That did not send. Please email <a className="underline" href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a> instead.</p>
      )}
    </form>
  );
}

function Landing() {
  return (
    <>
      <section className="py-10 text-center">
        <h1 className="font-serif text-4xl font-bold sm:text-5xl">Keep your family&rsquo;s stories before they are lost</h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-stone-700">
          Records can give you names and dates. Only your family can tell you the recipes, the sayings and why they moved. We help you write it down.
        </p>
        <a href="#booklet" className="mt-6 inline-block rounded-lg bg-stone-900 px-5 py-3 text-white">Have one made for you</a>
      </section>

      <section id="booklet" className="grid gap-8 rounded-xl border border-stone-200 bg-white p-6 md:grid-cols-2">
        <div>
          <h2 className="font-serif text-2xl font-bold">The family booklet, {BOOKLET_PRICE}</h2>
          <p className="mt-2 text-stone-700">A short booklet about one family, put together with you.</p>
          <ol className="mt-4 list-decimal space-y-2 pl-5 text-stone-700">
            <li>You tell us what you know and share the photos you want included.</li>
            <li>We talk with you, or a relative who agrees, about the stories.</li>
            <li>We write it up as a PDF, marking where each fact came from.</li>
            <li>You check it and ask for one round of changes.</li>
          </ol>
          <p className="mt-4 text-sm text-stone-600">Price in Canadian dollars. Timing and what is included are agreed by email before you pay. We cannot promise that any record exists or will be found.</p>
        </div>
        <RequestForm />
      </section>

      <section className="mt-10 grid gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-stone-200 bg-white p-6">
          <h2 className="font-serif text-xl font-bold">Do it yourself, free</h2>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-stone-700">
            <li>Build a family tree</li>
            <li>Save stories, recipes and traditions</li>
            <li>Search open historical archives</li>
            <li>{FREE_DAILY} AI assistant messages a day</li>
          </ul>
          <a href="/signup" className="mt-4 inline-block rounded-lg border border-stone-900 px-4 py-2">Create a free account</a>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-6">
          <h2 className="font-serif text-xl font-bold">Pro, {PRO_MONTHLY}</h2>
          <p className="mt-3 text-stone-700">For people who want to ask the AI assistant more each day. Upgrade inside your account and cancel when you like.</p>
          <p className="mt-3 text-sm text-stone-600">Genesis does not include the large paid birth, marriage and census collections.</p>
        </div>
      </section>
    </>
  );
}

export default function PublicSite({ path }: { path: string }) {
  return <PublicFrame>{path === '/privacy' ? <Privacy /> : path === '/terms' ? <Terms /> : <Landing />}</PublicFrame>;
}
