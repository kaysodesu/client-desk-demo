(() => {
'use strict';
const __modules = {};
__modules["js/core/feedback.js"] = (() => {
/** Feedback form: questions, validation and the payload sent to the form service (Formspree). */

const INDUSTRIES = [
  'Business / operations consulting', 'Marketing or creative agency', 'Coaching', 'Bookkeeping or accounting',
  'IT / tech services', 'Health and wellness', 'Real estate', 'Home services / trades', 'Freelance (design, writing, dev)',
  'Nonprofit', 'Retail or e-commerce', 'Other',
];

const REASONS = [
  'Keeping track of clients and follow-ups', 'Sending the right email at the right time', 'Making invoices',
  'Putting projects in writing (scope & terms)', 'Getting off spreadsheets / sticky notes', 'Something that works on my phone',
  'No subscription', 'Saw it on social media', 'Someone recommended it', 'Other',
];

const RATING_LABELS = ['', 'Frustrating', 'Needs work', 'Okay', 'Good', 'Loved it'];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const clip = (v, n) => String(v ?? '').trim().slice(0, n);

/** Returns a list of human-readable problems; empty when the answers can be sent. */
function validateFeedback(a = {}) {
  const errors = [];
  const rating = Number(a.rating);
  if (!(rating >= 1 && rating <= 5)) errors.push('Pick a rating for your experience.');
  if (!clip(a.industry, 100)) errors.push('Choose your industry.');
  if (a.industry === 'Other' && !clip(a.industryOther, 100)) errors.push('Tell us your industry.');
  if (!(a.reasons || []).length && !clip(a.reasonOther, 500)) errors.push('Tell us what made you try Client Desk.');
  if (!clip(a.experience, 2000) && !clip(a.improve, 2000)) errors.push('Share your experience or an idea to improve it.');
  if (a.email && !EMAIL_RE.test(a.email.trim())) errors.push('That email address looks incomplete.');
  return errors;
}

/** Flat object for the form service. Field names read well in the email the owner receives. */
function feedbackPayload(a = {}, { source = 'site', version = '' } = {}) {
  const rating = Number(a.rating);
  const industry = a.industry === 'Other' ? `Other: ${clip(a.industryOther, 100)}` : clip(a.industry, 100);
  const reasons = (a.reasons || []).filter((r) => REASONS.includes(r) && r !== 'Other');
  if (clip(a.reasonOther, 500)) reasons.push(`Other: ${clip(a.reasonOther, 500)}`);
  const out = {
    _subject: `Client Desk feedback: ${rating}/5 from ${industry}`,
    Rating: `${rating}/5 (${RATING_LABELS[rating] || ''})`,
    Industry: industry,
    'Why they tried it': reasons.join('; '),
    'Their experience': clip(a.experience, 2000),
    'How to improve it': clip(a.improve, 2000),
    'Where they sent it from': source,
    'App version': version,
  };
  const email = clip(a.email, 200);
  if (email) { out.email = email; out['OK to follow up'] = a.followUp ? 'Yes' : 'No'; }
  return out;
}

/** Formspree endpoints look like https://formspree.io/f/abcdwxyz */
function isFormspreeEndpoint(url) {
  return /^https:\/\/formspree\.io\/f\/[A-Za-z0-9]{6,12}$/.test(String(url ?? ''));
}

async function sendFeedback(endpoint, payload, fetchFn = globalThis.fetch) {
  const res = await fetchFn(endpoint, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Feedback could not be sent (${res.status}).`);
  return true;
}

return { INDUSTRIES, REASONS, RATING_LABELS, validateFeedback, feedbackPayload, isFormspreeEndpoint, sendFeedback };
})();

__modules["js/ui/feedback-form.js"] = (() => {
/** Renders the feedback form into a container. Used on the project site and in the demo app. */
const { INDUSTRIES, REASONS, RATING_LABELS, validateFeedback, feedbackPayload, sendFeedback } = __modules["js/core/feedback.js"];

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let uid = 0;

function mountFeedbackForm(container, { endpoint, source = 'site', version = '', onDone = () => {} } = {}) {
  const id = `fb${++uid}`;
  container.innerHTML = `
  <form class="fb-form form" novalidate>
    <fieldset class="fb-rating"><legend>How was your experience with Client Desk? *</legend>
      <div class="fb-stars">${[1, 2, 3, 4, 5].map((n) => `<label><input type="radio" name="rating" value="${n}"><span>${n}</span><small>${esc(RATING_LABELS[n])}</small></label>`).join('')}</div>
    </fieldset>
    <div class="two">
      <div><label for="${id}-ind">What industry are you in? *</label>
        <select id="${id}-ind" name="industry"><option value="">Choose one…</option>${INDUSTRIES.map((x) => `<option>${esc(x)}</option>`).join('')}</select></div>
      <div class="fb-other" hidden><label for="${id}-indo">Your industry</label><input id="${id}-indo" name="industryOther" maxlength="100"></div>
    </div>
    <fieldset><legend>What made you decide to try it? * <span class="muted small">(pick any)</span></legend>
      <div class="fb-reasons">${REASONS.map((x) => `<label class="fb-check"><input type="checkbox" name="reasons" value="${esc(x)}">${esc(x)}</label>`).join('')}</div>
      <input name="reasonOther" maxlength="500" placeholder="Anything else? (optional)" aria-label="Other reason">
    </fieldset>
    <div><label for="${id}-exp">What was it like using it?</label><textarea id="${id}-exp" name="experience" maxlength="2000" placeholder="What did you like? What was confusing?"></textarea></div>
    <div><label for="${id}-imp">What would make it better for you?</label><textarea id="${id}-imp" name="improve" maxlength="2000" placeholder="A feature, a template, a fix…"></textarea></div>
    <div class="two">
      <div><label for="${id}-em">Email (optional)</label><input id="${id}-em" name="email" type="email" maxlength="200" autocomplete="email"></div>
      <label class="fb-check fb-follow"><input type="checkbox" name="followUp">It's OK to follow up with me about my feedback</label>
    </div>
    <p class="fb-msg notready" role="alert"></p>
    <div class="row"><button class="btn" type="submit">Send feedback</button><span class="muted small">Please don't include client names or private details.</span></div>
  </form>`;
  const form = container.querySelector('form');
  const msg = form.querySelector('.fb-msg');
  const other = form.querySelector('.fb-other');
  form.industry.addEventListener('change', () => { other.hidden = form.industry.value !== 'Other'; });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const answers = {
      rating: fd.get('rating'), industry: fd.get('industry'), industryOther: fd.get('industryOther'),
      reasons: fd.getAll('reasons'), reasonOther: fd.get('reasonOther'), experience: fd.get('experience'),
      improve: fd.get('improve'), email: fd.get('email'), followUp: fd.get('followUp') === 'on',
    };
    const errors = validateFeedback(answers);
    if (errors.length) { msg.textContent = errors.join(' '); return; }
    if (!endpoint) { msg.textContent = 'Feedback isn’t connected yet. Please try again soon.'; return; }
    const btn = form.querySelector('[type="submit"]');
    btn.disabled = true; btn.textContent = 'Sending…'; msg.textContent = '';
    try {
      await sendFeedback(endpoint, feedbackPayload(answers, { source, version }));
      container.innerHTML = '<div class="fb-thanks"><h3>Thank you! 💚</h3><p>Your feedback was sent. It goes straight into making Client Desk better.</p></div>';
      onDone();
    } catch {
      btn.disabled = false; btn.textContent = 'Send feedback';
      msg.textContent = 'That didn’t send. Check your connection and try again.';
    }
  });
  return form;
}

return { mountFeedbackForm };
})();

__modules["js/core/waitlist.js"] = (() => {
/** Launch waitlist: validation and the payload sent to the form service (same Formspree form as feedback). */
const { INDUSTRIES } = __modules["js/core/feedback.js"];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const clip = (v, n) => String(v ?? '').trim().slice(0, n);

function validateWaitlist(a = {}) {
  const errors = [];
  if (!EMAIL_RE.test(clip(a.email, 200))) errors.push('Enter your email so we can tell you when it launches.');
  if (a.industry && !INDUSTRIES.includes(a.industry)) errors.push('Choose an industry from the list.');
  if (a.industry === 'Other' && !clip(a.industryOther, 100)) errors.push('Tell us your industry.');
  return errors;
}

function waitlistPayload(a = {}, { source = 'site' } = {}) {
  const industry = a.industry === 'Other' ? `Other: ${clip(a.industryOther, 100)}` : clip(a.industry, 100);
  return {
    _subject: `Client Desk waitlist: ${industry || 'industry not given'}`,
    Type: 'Launch waitlist sign-up',
    email: clip(a.email, 200),
    'First name': clip(a.name, 80),
    Industry: industry,
    'Where they signed up': source,
  };
}

return { validateWaitlist, waitlistPayload };
})();

__modules["js/ui/waitlist-form.js"] = (() => {
/** Launch waitlist form. Used on the project site and in the demo while the full version isn't on sale yet. */
const { INDUSTRIES, sendFeedback } = __modules["js/core/feedback.js"];
const { validateWaitlist, waitlistPayload } = __modules["js/core/waitlist.js"];

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let uid = 0;

function mountWaitlistForm(container, { endpoint, source = 'site' } = {}) {
  const id = `wl${++uid}`;
  container.innerHTML = `
  <form class="wl-form form" novalidate>
    <div class="two">
      <div><label for="${id}-em">Email *</label><input id="${id}-em" name="email" type="email" autocomplete="email" maxlength="200" required></div>
      <div><label for="${id}-nm">First name</label><input id="${id}-nm" name="firstName" autocomplete="given-name" maxlength="80"></div>
    </div>
    <div class="two">
      <div><label for="${id}-ind">Your industry</label><select id="${id}-ind" name="industry"><option value="">Choose one (optional)…</option>${INDUSTRIES.map((x) => `<option>${esc(x)}</option>`).join('')}</select></div>
      <div class="wl-other" hidden><label for="${id}-io">Your industry</label><input id="${id}-io" name="industryOther" maxlength="100"></div>
    </div>
    <p class="wl-msg notready" role="alert"></p>
    <div class="row"><button class="btn" type="submit">Notify me at launch</button><span class="muted small">One email when it launches. No spam, and we never share your address.</span></div>
  </form>`;
  const form = container.querySelector('form');
  const msg = form.querySelector('.wl-msg');
  const other = form.querySelector('.wl-other');
  const ind = form.elements.namedItem('industry');
  ind.addEventListener('change', () => { other.hidden = ind.value !== 'Other'; });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    // Read via FormData: a field called "name" would collide with the form's own .name property.
    const fd = new FormData(form);
    const answers = { email: fd.get('email') || '', name: fd.get('firstName') || '', industry: fd.get('industry') || '', industryOther: fd.get('industryOther') || '' };
    const errors = validateWaitlist(answers);
    if (errors.length) { msg.textContent = errors.join(' '); return; }
    if (!endpoint) { msg.textContent = 'The launch list isn’t connected yet. Please try again soon.'; return; }
    const btn = form.querySelector('[type="submit"]');
    btn.disabled = true; btn.textContent = 'Adding you…'; msg.textContent = '';
    try {
      await sendFeedback(endpoint, waitlistPayload(answers, { source }));
      container.innerHTML = `<div class="fb-thanks"><h3>You're on the list! 🎉</h3><p>We'll email ${esc(answers.email.trim())} as soon as Client Desk launches. Until then, keep exploring the demo.</p></div>`;
    } catch {
      btn.disabled = false; btn.textContent = 'Notify me at launch';
      msg.textContent = 'That didn’t go through. Check your connection and try again.';
    }
  });
  return form;
}

return { mountWaitlistForm };
})();

__modules["site/site.js"] = (() => {
// Project-site behaviour: the feedback form and "watch this part" links that jump the video to a chapter.
const { mountFeedbackForm } = __modules["js/ui/feedback-form.js"];
const { mountWaitlistForm } = __modules["js/ui/waitlist-form.js"];

const cfg = window.CLIENT_DESK_SITE || {};

const host = document.getElementById('feedback-form');
if (host) mountFeedbackForm(host, { endpoint: cfg.feedbackEndpoint || '', source: 'Project site', version: cfg.version || '' });

const wl = document.getElementById('waitlist-form');
if (wl) mountWaitlistForm(wl, { endpoint: cfg.feedbackEndpoint || '', source: 'Project site' });

function playFrom(seconds) {
  const video = document.getElementById('tour-video');
  if (!video) return false;
  const go = () => { video.currentTime = seconds; video.play().catch(() => {}); };
  if (video.readyState >= 1) go(); else video.addEventListener('loadedmetadata', go, { once: true });
  video.scrollIntoView({ behavior: 'smooth', block: 'center' });
  return true;
}

document.addEventListener('click', (e) => {
  const link = e.target.closest('[data-seek]');
  if (link && playFrom(Number(link.dataset.seek))) e.preventDefault();
});

// Links from the guide arrive as index.html#watch-46.1
const m = location.hash.match(/^#watch-([\d.]+)$/);
if (m) playFrom(Number(m[1]));

return {  };
})();
})();