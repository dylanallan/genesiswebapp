import type { ReactNode } from 'react';
import { BUSINESS } from './PublicSite';

const UPDATED = 'December 12, 2026';

function Page({ title, children }: { title: string; children: ReactNode }) {
  return (
    <article className="space-y-4 py-6 leading-relaxed [&_h2]:mt-6 [&_h2]:font-serif [&_h2]:text-xl [&_h2]:font-bold [&_ul]:list-disc [&_ul]:pl-6">
      <h1 className="font-serif text-3xl font-bold">{title}</h1>
      <p className="text-sm text-stone-600">Last updated {UPDATED}</p>
      {children}
    </article>
  );
}

const Contact = () => <a className="underline" href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a>;

export function Privacy() {
  return (
    <Page title="Privacy policy">
      <p>Genesis Heritage is run from {BUSINESS.address}. Questions and privacy requests go to <Contact />.</p>
      <h2>What we collect</h2>
      <ul>
        <li>Your email address and sign-in details.</li>
        <li>What you add: family members (including living relatives), stories, recipes, traditions, contacts, photos, voice recordings and saved records.</li>
        <li>Messages you send the AI assistant and its replies.</li>
        <li>Details you put in a request form.</li>
        <li>Payment status and references. Card details are entered with PayPal, not with us.</li>
      </ul>
      <h2>DNA files</h2>
      <p>A raw DNA file you open is read on your own device and is not uploaded. Summary numbers about the file are saved to your account.</p>
      <h2>Services that process data for us</h2>
      <ul>
        <li>Supabase (database, sign-in and file storage, hosted in the United States) and Netlify (website and request forms).</li>
        <li>AI providers, which receive the text you send the assistant. Depending on configuration these can include Google, Groq, OpenRouter, Mistral, NVIDIA, Anthropic or OpenAI. Some free services may keep or learn from what is sent, so do not put sensitive details in a message.</li>
        <li>When you use those features: ElevenLabs or Google (voice), Google Cloud Vision (photo analysis), and public archives (your search words).</li>
        <li>Google, if you sign in with Google, and PayPal or your bank when you pay.</li>
      </ul>
      <p>These services may store or process data outside Canada. We do not sell your information.</p>
      <h2>Other people</h2>
      <p>Only add information, photos or recordings of a living person if you have their permission. Recreating a person&rsquo;s voice needs their recorded consent.</p>
      <h2>Keeping and deleting</h2>
      <p>We keep your information while your account is open. Email <Contact /> to get a copy, correct it, or delete your account and its contents. We may need to keep payment records that the law requires.</p>
      <p>If you are not satisfied with our answer, you can complain to the Office of the Privacy Commissioner of Canada.</p>
    </Page>
  );
}

export function Terms() {
  return (
    <Page title="Terms of service">
      <p>By using Genesis Heritage you agree to these terms. Contact: <Contact />, {BUSINESS.address}.</p>
      <h2>Your content</h2>
      <p>What you add stays yours. You allow us to store and process it to provide the service. Only add material you have the right to use.</p>
      <h2>Results are not guaranteed</h2>
      <p>AI answers can be wrong. Historical records can be incomplete or mistaken. Check important facts against the original source. Nothing here is medical, genetic or legal advice.</p>
      <h2>Pro plan</h2>
      <p>Prices are shown before you pay. A PayPal subscription renews until you cancel it on the Plans page, and Pro stays on to the end of the period you paid for. An Interac e-Transfer or PayPal link payment does not renew by itself.</p>
      <h2>Family booklet</h2>
      <p>What is included, the price and the timing are agreed by email before you pay. If we cannot deliver what was agreed, we refund what you paid for the booklet.</p>
      <h2>Acceptable use</h2>
      <p>Do not use the service to harass anyone, publish private information about others, imitate a person&rsquo;s voice without consent, or break the law. We may close accounts that do.</p>
      <h2>Your legal rights</h2>
      <p>Nothing in these terms removes rights you have under Ontario or Canadian consumer law. Ontario law applies.</p>
    </Page>
  );
}
