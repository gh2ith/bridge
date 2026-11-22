/* Server-backed editor shared by the profile page and the student workspace. */
(() => {
  'use strict';
  const endpoint = '/api/profile';
  const cvEndpoint = '/api/profile/cv';
  const initials = name => name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();

  function profileTabs(editor, details, skills) {
    if (!details || !skills) return;
    const tabs = document.createElement('div');
    tabs.className = 'profile-section-tabs';
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-label', 'Profile sections');
    const panels = [details, skills];
    const buttons = ['Personal details', 'My skills'].map((label, index) => {
      const panel = panels[index];
      const button = document.createElement('button');
      button.type = 'button';
      button.id = panel.id + 'Tab';
      button.textContent = label;
      button.setAttribute('role', 'tab');
      button.setAttribute('aria-controls', panel.id);
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', button.id);
      button.addEventListener('click', () => select(index));
      button.addEventListener('keydown', event => {
        const target = {ArrowLeft: 1 - index, ArrowRight: 1 - index, Home: 0, End: 1}[event.key];
        if (target === undefined) return;
        event.preventDefault();
        select(target);
        buttons[target].focus();
      });
      return button;
    });
    function select(index) {
      panels.forEach((panel, i) => {
        panel.hidden = i !== index;
        buttons[i].tabIndex = i === index ? 0 : -1;
        buttons[i].setAttribute('aria-selected', String(i === index));
      });
    }
    tabs.append(...buttons);
    editor.prepend(tabs);
    select(0);
  }

  window.BridgewayMountStudentProfile = (root, {embedded = false} = {}) => {
    if (root.dataset.profileMounted) return;
    root.dataset.profileMounted = 'true';
    const api = window.BridgewayApi;
    const find = selector => root.querySelector(selector);
    const form = find('#studentProfileForm');
    const fields = {
      displayName: find('#profileDisplayName'),
      profilePhone: find('#profilePhone'),
      bio: find('#profileBio'),
      skills: find('#profileSkills')
    };
    const identity = find('.profile-identity');
    const academic = find('[aria-labelledby="profileAcademicTitle"]');
    const cv = find('#student-cv');
    const zone = find('.cv-upload-area');
    const cvInput = find('#studentCvFile');
    const removeCv = find('#removeStudentCv');
    const retryCv = find('#retryStudentCv');
    const cvFeedback = find('#studentCvFeedback');
    const status = find('#studentProfileStatus');
    const reload = find('#reloadStudentProfile');
    const save = form.querySelector('[type="submit"]');
    let profile;
    let busy = false;
    let needsReload = false;
    let pendingCv;

    root.classList.add('student-profile-studio');
    root.classList.toggle('student-profile-embedded', embedded);
    const layout = find('.student-profile-layout');
    const personal = find('.profile-personal');
    const edits = document.createElement('div');
    edits.className = 'profile-edit-main';
    form.before(edits);
    edits.append(form);
    const details = document.createElement('div');
    details.id = 'profileDetailsPanel';
    details.append(personal.querySelector('header'), find('.profile-fields'), find('.profile-bio'));
    form.prepend(details);
    profileTabs(form, details, find('#profileSkillsPanel'));
    const aside = document.createElement('aside');
    aside.className = 'internal-profile-aside';
    aside.setAttribute('aria-label', 'Profile and CV');
    aside.append(identity, cv);
    layout.replaceChildren(aside, personal, academic);
    layout.dataset.internalLayout = 'true';
    academic.classList.add('profile-academic-disclosure');
    const security = document.createElement('section');
    security.className = 'profile-security-section';
    window.BridgewayAccountSecurity?.(security);
    if (security.hasChildNodes()) layout.append(security);

    const compact = matchMedia('(max-width: 760px)');
    function placeCv() {
      if (compact.matches) form.parentElement.after(cv);
      else aside.append(cv);
    }
    compact.addEventListener('change', placeCv);
    placeCv();

    function values(record) {
      return {
        displayName: record.displayName ?? '',
        profilePhone: record.profilePhone ?? record.phone ?? '',
        bio: record.bio ?? '',
        skills: (record.skills ?? []).join('\n')
      };
    }

    function renderCv(file) {
      find('#studentCvStatus').textContent = file
        ? `${file.fileName} · ${file.byteSize.toLocaleString()} bytes`
        : 'No CV selected.';
      removeCv.hidden = !file;
      window.BridgewayKinetic?.cvState(zone, file);
    }

    function render(record, keepDraft = false) {
      const previous = profile && values(profile);
      const next = values(record);
      Object.entries(fields).forEach(([key, field]) => {
        if (!keepDraft || field.value === previous[key]) field.value = next[key];
      });
      profile = record;
      const name = record.fullName ?? '';
      identity.querySelector('h2').textContent = name;
      find('.profile-avatar').textContent = initials(name);
      find('.profile-identity-copy p').textContent = [record.department, record.faculty].filter(Boolean).join(' · ');
      const studentNumber = find('.profile-identity-meta');
      studentNumber.hidden = !record.studentNumber;
      studentNumber.querySelector('span').textContent = record.studentNumber ? 'Student ID ' + record.studentNumber : '';
      find('#profileFullName').value = name;
      find('#profileEmail').value = record.email ?? '';
      const academicFields = {
        profileFaculty: record.faculty,
        profileDept: record.department,
        profileGpa: record.gpa,
        profileStudyYear: record.studyYear
      };
      for (const [id, value] of Object.entries(academicFields)) {
        const detail = find('#' + id);
        detail.textContent = value ?? '';
        detail.parentElement.hidden = detail.textContent === '';
      }
      academic.hidden = Object.values(academicFields).every(value => value == null || value === '');
      renderCv(record.cv);
    }

    function controls() {
      Object.values(fields).forEach(field => field.disabled = busy || !profile);
      save.disabled = cvInput.disabled = removeCv.disabled = retryCv.disabled = busy || !profile || needsReload;
      retryCv.hidden = !pendingCv;
      reload.disabled = busy;
      reload.hidden = !!profile && !needsReload;
      reload.textContent = profile ? 'Load latest profile' : 'Try again';
    }

    function conflict(message = '') {
      needsReload = true;
      status.textContent = message + 'Another change was saved. Load the latest profile to continue with your draft.';
    }

    async function run(action, feedback = status) {
      busy = true;
      controls();
      try {
        await action();
        return true;
      } catch (error) {
        feedback.textContent = error.message;
        if (error.status === 409) conflict(feedback === status ? error.message + ' ' : '');
        return false;
      } finally {
        busy = false;
        controls();
      }
    }

    async function load() {
      if (busy) return;
      const refreshing = !!profile;
      status.textContent = 'Loading your profile…';
      const loaded = await run(async () => {
        render(await api.get(endpoint), refreshing);
        needsReload = false;
        status.textContent = refreshing ? 'Latest profile loaded. Review your draft before saving.' : '';
      });
      if (loaded && !refreshing) window.BridgewayUX?.remember(form);
      if (!profile) find('#studentCvStatus').textContent = 'CV details unavailable.';
    }
    reload.addEventListener('click', load);

    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (busy || !profile || needsReload) return;
      const draft = Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, field.value]));
      if (draft.profilePhone === values(profile).profilePhone) draft.profilePhone = profile.profilePhone ?? '';
      draft.skills = draft.skills.split(/\r?\n/).map(skill => skill.trim()).filter(Boolean);
      status.textContent = 'Saving profile…';
      const saved = await run(async () => {
        render(await api.put(endpoint, {...draft, rowVersion: profile.rowVersion}));
        status.textContent = 'Profile saved.';
      });
      if (saved) window.BridgewayUX?.remember(form);
    });

    async function changeCv(metadata) {
      if (busy || !profile || needsReload) return;
      cvFeedback.textContent = metadata ? 'Saving CV selection…' : 'Removing CV…';
      pendingCv = metadata;
      await run(async () => {
        const record = metadata ? await api.put(cvEndpoint, metadata) : await api.request('DELETE', cvEndpoint);
        pendingCv = null;
        if (JSON.stringify(values(record)) === JSON.stringify(values(profile))) {
          render(record, true);
        } else {
          // The CV write also advances the profile version. Keep the editor's
          // base version if another session changed the editable profile.
          renderCv(record.cv);
          conflict();
        }
        cvFeedback.textContent = metadata ? 'CV selection saved.' : 'CV removed.';
      }, cvFeedback);
    }

    function selectCv(file) {
      if (!file || busy || !profile || needsReload) return;
      const metadata = {fileName: file.name, byteSize: file.size, mediaType: file.type};
      cvInput.value = '';
      changeCv(metadata);
    }
    cvInput.addEventListener('change', () => selectCv(cvInput.files[0]));
    window.BridgewayKinetic?.cvDrop(zone, cvInput, selectCv);
    retryCv.addEventListener('click', () => changeCv(pendingCv));
    removeCv.addEventListener('click', async () => {
      if (await window.BridgewayUX.confirmAction({
        title: 'Remove CV selection?',
        message: 'This clears the CV file details from your profile.',
        action: 'Remove CV'
      })) changeCv(null);
    });
    load();
  };

  document.addEventListener('DOMContentLoaded', () => {
    if (document.documentElement.dataset.page !== 'student-profile') return;
    const main = document.querySelector('.bw-main-content');
    const name = window.BridgewayApi.user()?.name || 'Student';
    document.getElementById('portalAccountName').textContent = name;
    document.getElementById('portalInitials').textContent = initials(name);
    main.querySelector('.portal-notifications')?.remove();
    main.querySelector('.bw-page-header')?.remove();
    window.BridgewayStudentChrome(main, 'profile', id => location.assign('/Student/Dashboard#' + id));
    window.BridgewayMountStudentProfile(main);
    queueMicrotask(() => {
      document.querySelectorAll('a[href*="/Student/"]').forEach(link => {
        const url = new URL(link.href);
        url.searchParams.delete('student');
        link.href = url.href;
      });
    });
    const route = () => {
      if (location.hash === '#my-applications') location.replace('/Student/Dashboard#tab-applications');
      if (location.hash === '#student-cv') document.getElementById('student-cv').scrollIntoView({block: 'center'});
    };
    route();
    window.addEventListener('hashchange', route);
  });
})();
