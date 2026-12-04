(() => {
  'use strict';

  const $ = id => document.getElementById('bridgeway-auth-' + id);
  const form = $('form');
  const fields = [...form.querySelectorAll('[data-auth-field]')];
  const actions = [...form.querySelectorAll('[data-auth-action]')];
  const title = $('title');
  const description = $('description');
  const error = $('error');
  const status = $('status');
  const submit = $('submit');
  const password = $('password');
  const showPassword = $('show');
  const signOut = $('sign-out');
  const account = $('account');
  const altGroup = form.querySelector('[data-auth-group="email"]');
  const actionRow = form.querySelector('.lb-clerk-actions');
  const signInPath = '/Account/Login';
  // The new-password page only accepts a reset from a session that was just confirmed by the email link.
  const resetPath = '/Account/ChangePassword?reset=true';
  const emailCode = 'email_code';
  const emailLink = 'email_link';
  const query = new URLSearchParams(location.search);
  const openedFromLink = query.get('recovery') === 'link' || query.has('__clerk_status');
  let passwordJustChanged = query.get('password') === 'updated';

  // [heading, intro, submit label (null hides the button), visible fields, visible actions]
  const steps = {
    identify: ['Sign in to Bridgeway', 'Use the account provided by your administrator.', 'Continue', ['email'], ['email']],
    credentials: ['Enter your password', '', 'Sign in', ['password'], ['change', 'recover']],
    email: ['Sign in with an email code', 'Enter the email address on your Bridgeway account.', 'Send code', ['email'], ['back']],
    recover: ['Reset your password', 'Enter your sign-in email. We’ll send you a link to choose a new password.', 'Send reset link', ['email'], ['back']],
    sent: ['Check your email', '', null, [], ['back', 'resend']],
    linking: ['Opening your reset link', 'Checking your link…', null, [], []],
    verify: ['Check your email', 'Enter the verification code sent to your email address.', 'Verify and sign in', ['code'], ['back', 'resend']]
  };

  let clerk;
  let attempt;
  let step = 'identify';
  let delivery;
  let busy = false;
  let nextResend = 0;
  let resendTimer;
  let loadFailed = false;
  let linkWatch = 0;

  function setError(message, focus = true) {
    error.textContent = message;
    error.hidden = !message;
    if (message && focus) error.focus();
  }

  // The email step works before Clerk finishes loading, so the page is usable at once.
  // Only steps that talk to Clerk wait for it.
  function syncControls() {
    const waiting = !clerk && step !== 'identify' && step !== 'linking';
    for (const field of fields) field.querySelector('input').disabled = busy || field.hidden;
    for (const action of actions) {
      action.disabled = busy || action.hidden ||
        (action.dataset.authAction === 'resend' && Date.now() < nextResend);
    }
    showPassword.disabled = password.disabled;
    submit.disabled = busy || waiting;
    form.setAttribute('aria-busy', String(busy));
    if (!busy) {
      if (loadFailed) status.textContent = 'Sign-in couldn’t load. Reload this page to try again.';
      else if (waiting) status.textContent = 'Loading sign-in…';
      status.hidden = !(waiting || loadFailed);
    }
  }

  function describeWithEmail(before, after) {
    const account = document.createElement('strong');
    account.textContent = $('email').value.trim();
    description.replaceChildren(before, account, after);
  }

  // The account chip on the password step: the same initials the badge shows, and the email being used.
  function showAccount() {
    const email = $('email').value.trim();
    // Same rule as the badge (login.js), so the chip and the card always show the same letters.
    const words = email.split('@')[0].replace(/[._]/g, ' ').split(' ');
    $('account-email').textContent = email;
    $('account-initials').textContent = words.map(word => word[0] || '').join('').slice(0, 2).toUpperCase() || '?';
  }

  function render(next, focus = true) {
    step = next;
    linkWatch++;
    const [heading, intro, label, visibleFields, visibleActions] = steps[step];
    title.textContent = heading;
    if (step === 'sent') describeWithEmail('We sent a reset link to ', '. Open it in this browser to choose a new password. The link expires after a short time.');
    else if (step === 'identify' && passwordJustChanged) description.textContent = 'Your password was changed. Sign in with your new password.';
    else description.textContent = intro;
    submit.hidden = !label;
    submit.textContent = label || '';
    for (const field of fields) field.hidden = !visibleFields.includes(field.dataset.authField);
    for (const action of actions) action.hidden = !visibleActions.includes(action.dataset.authAction);
    altGroup.hidden = !visibleActions.includes('email');
    actionRow.hidden = !actions.some(action => actionRow.contains(action) && !action.hidden);
    description.hidden = !description.textContent;
    account.hidden = step !== 'credentials';
    if (step === 'credentials') showAccount();
    actions.find(action => action.dataset.authAction === 'resend').textContent = step === 'sent' ? 'Send a new link' : 'Resend code';
    if (step === 'identify' || step === 'credentials') {
      attempt = null;
      delivery = null;
      password.value = $('code').value = '';
      setPasswordVisible(false);
    }
    setError('', false);
    syncControls();
    if (focus) title.focus();
  }

  function startCooldown() {
    nextResend = Date.now() + 30000;
    clearTimeout(resendTimer);
    resendTimer = setTimeout(syncControls, 30000);
  }

  function messageFor(failure) {
    const code = failure?.errors?.[0]?.code;
    if (failure?.status === 429 || code === 'too_many_requests')
      return 'Too many attempts. Wait a moment and try again.';
    if (failure?.message === 'no_link')
      return 'Password reset by email isn’t turned on for this sign-in service. Contact your administrator.';
    if (code === 'form_identifier_not_found' || code === 'form_password_incorrect') {
      if (step === 'credentials') return 'Check your email address and password.';
      if (step === 'recover' || step === 'sent') return 'We couldn’t send a reset link. Check your account email or contact your administrator.';
      return 'We couldn’t send a code. Check your account email or contact your administrator.';
    }
    if (code === 'form_code_incorrect' || code === 'verification_expired' || code === 'form_code_expired')
      return 'That code is incorrect or expired. Try again or request a new code.';
    return failure?.message === 'unsupported'
      ? 'This account needs a different verification method. Contact your administrator.'
      : 'We couldn’t complete that step. Try again.';
  }

  function linkMessage(failure) {
    if (failure?.code === 'expired') return 'That reset link has expired. Send a new one below.';
    if (failure?.code === 'client_mismatch') return 'Open the reset link in the same browser where you asked for it, or send a new one below.';
    return 'That reset link didn’t work. Send a new one below.';
  }

  async function run(text, operation) {
    if (!clerk || busy) return;
    busy = true;
    setError('', false);
    status.textContent = text;
    status.hidden = false;
    syncControls();
    try { await operation(); }
    catch (failure) { setError(messageFor(failure)); }
    finally {
      busy = false;
      syncControls();
    }
  }

  async function requestCode() {
    const { strategy, addressId, second } = delivery;
    if (second) attempt = await attempt.prepareSecondFactor({ strategy, emailAddressId: addressId });
    else attempt = await attempt.prepareFirstFactor({ strategy, emailAddressId: addressId });
    startCooldown();
  }

  // Sends Clerk's sign-in link. Opening it signs the person in, and they go straight to choose a new password.
  async function sendResetLink() {
    attempt = await clerk.client.signIn.create({ identifier: $('email').value.trim() });
    const factor = attempt.supportedFirstFactors?.find(item => item.strategy === emailLink);
    if (!factor) throw new Error('no_link');
    attempt = await attempt.prepareFirstFactor({
      strategy: emailLink,
      emailAddressId: factor.emailAddressId,
      redirectUrl: location.origin + signInPath + '?recovery=link'
    });
    startCooldown();
    render('sent');
    watchForLink();
  }

  // While this tab shows "Check your email", notice when the link is opened in another tab.
  function watchForLink() {
    const watch = linkWatch;
    const check = async () => {
      if (watch !== linkWatch || step !== 'sent') return;
      try {
        attempt = await attempt.reload();
        if (attempt.status === 'complete' && attempt.createdSessionId) {
          await clerk.setActive({ session: attempt.createdSessionId });
          location.replace(resetPath);
          return;
        }
        if (attempt.firstFactorVerification?.status === 'expired') {
          render('recover');
          setError('That reset link has expired. Send a new one.');
          return;
        }
      } catch { /* A network blip: keep checking. */ }
      setTimeout(check, 3000);
    };
    setTimeout(check, 3000);
  }

  async function finish() {
    if (attempt.status === 'complete' && attempt.createdSessionId) {
      await clerk.setActive({ session: attempt.createdSessionId });
      location.replace(signInPath);
      return;
    }
    if (attempt.status === 'needs_client_trust' || attempt.status === 'needs_second_factor') {
      const factor = attempt.supportedSecondFactors?.find(item => item.strategy === emailCode);
      if (!factor) throw new Error('unsupported');
      delivery = { strategy: emailCode, addressId: factor.emailAddressId, second: true };
      await requestCode();
      password.value = '';
      $('code').value = '';
      render('verify');
      return;
    }
    throw new Error('unsupported');
  }

  function setPasswordVisible(visible) {
    password.type = visible ? 'text' : 'password';
    showPassword.setAttribute('aria-label', visible ? 'Hide password' : 'Show password');
    showPassword.setAttribute('aria-pressed', String(visible));
    showPassword.firstElementChild.className = visible ? 'bi bi-eye-slash' : 'bi bi-eye';
  }

  showPassword.addEventListener('click', () => setPasswordVisible(password.type === 'password'));

  form.addEventListener('submit', event => {
    event.preventDefault();
    const identifier = $('email').value.trim();
    const code = $('code').value.trim();
    if (step === 'identify') {
      passwordJustChanged = false;
      render('credentials', false);
      password.focus();
      return;
    }
    run('Working…', async () => {
      if (step === 'credentials') {
        attempt = await clerk.client.signIn.create({ identifier, password: password.value });
        await finish();
      } else if (step === 'recover') {
        await sendResetLink();
      } else if (step === 'email') {
        attempt = await clerk.client.signIn.create({ identifier });
        const factor = attempt.supportedFirstFactors?.find(item => item.strategy === emailCode);
        if (!factor) throw new Error('unsupported');
        delivery = { strategy: emailCode, addressId: factor.emailAddressId };
        await requestCode();
        password.value = '';
        render('verify');
      } else if (step === 'verify') {
        const params = { strategy: delivery.strategy, code };
        attempt = delivery.second ? await attempt.attemptSecondFactor(params) : await attempt.attemptFirstFactor(params);
        await finish();
      }
    });
  });

  for (const action of actions) {
    action.addEventListener('click', () => {
      const next = action.dataset.authAction;
      if (next === 'resend' && step === 'sent') {
        run('Sending a new link…', sendResetLink);
      } else if (next === 'resend') {
        run('Requesting a new code…', async () => {
          await requestCode();
          $('code').value = '';
          description.textContent = 'A new code was sent. Use the most recent email.';
        });
      } else render(next === 'back' || next === 'change' ? 'identify' : next);
    });
  }

  signOut.addEventListener('click', async () => {
    signOut.disabled = true;
    try { await window.BridgewayClerk.signOut(); }
    catch {
      description.textContent = 'Could not sign out. Try again.';
      signOut.disabled = false;
    }
  });

  // This page was opened from the reset email: confirm the link, then go to the new-password page.
  async function completeLink(client) {
    if (client.isSignedIn) {
      location.replace(resetPath);
      return;
    }
    try {
      await client.handleEmailLinkVerification({ redirectUrlComplete: resetPath, redirectUrl: signInPath });
    } catch (failure) {
      try { history.replaceState(null, '', signInPath); } catch { /* Keep the current address. */ }
      clerk = client;
      render('recover', false);
      setError(linkMessage(failure));
    }
  }

  window.BridgewayClerk.ready.then(async client => {
    if (openedFromLink) {
      await completeLink(client);
      return;
    }
    if (client.isSignedIn) {
      const response = await fetch(signInPath + '?handler=Session', { cache: 'no-store' });
      if (response.ok) {
        location.replace(signInPath);
        return;
      }
      form.hidden = true;
      title.textContent = 'Bridgeway access unavailable';
      description.textContent = 'Contact your administrator or sign in with another account.';
      signOut.hidden = false;
    } else {
      clerk = client;
      syncControls();
    }
  }).catch(() => {
    loadFailed = true;
    syncControls();
  });

  render(openedFromLink ? 'linking' : 'identify', false);
})();
