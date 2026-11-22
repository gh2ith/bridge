/* Shared account security block. Passwords are changed on the server page, never in this script. */
(() => {
  'use strict';
  window.BridgewayAccountSecurity = (section) => {
    const prefix = 'security-' + document.body.dataset.portalRole;
    section.classList.add('account-security');
    section.replaceChildren();

    const heading = document.createElement('header');
    heading.className = 'account-security-heading';
    const title = document.createElement('h2');
    title.id = prefix + '-title';
    title.textContent = 'Account security';
    const intro = document.createElement('p');
    intro.textContent = 'Change password';
    heading.append(title, intro);
    section.setAttribute('aria-labelledby', title.id);

    const note = document.createElement('p');
    note.id = prefix + '-note';
    note.className = 'account-security-note';
    note.textContent = 'Choose a password of at least 12 characters that is different from your current one. It is stored only as a hash on the server.';

    const change = document.createElement('a');
    change.href = '/Account/ChangePassword';
    change.className = 'cycle-button is-primary';
    change.textContent = 'Change password';

    section.append(heading, note, change);
    return section;
  };
})();
