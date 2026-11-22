document.addEventListener('DOMContentLoaded', () => {
  const api = window.BridgewayApi;
  const user = api.user();
  const find = id => document.getElementById(id);
  const workspaces = {
    Student: ['Student', '/Student/Dashboard', '/Student/Profile', [
      ['Opportunities', 'briefcase', 'tab-opportunities'], ['Applications', 'send', 'tab-applications'],
      ['My training', 'journal-text', 'tab-progress'], ['Courses', 'book', 'tab-courses'],
      ['Support', 'chat-square-text', 'tab-tickets']
    ]],
    Supervisor: ['Academic supervisor', '/Supervisor/Dashboard', '/Account/Settings', [
      ['Assigned students', 'people', 'tab-roster'], ['Weekly reports', 'calendar3', 'tab-reports'],
      ['Evaluations', 'check2-square', 'tab-endorsement'], ['Support', 'chat-square-text', 'tab-tickets'],
      ['Progress monitor', 'clipboard-check', 'tab-progress-monitor']
    ]],
    CompanyAdmin: ['Company administrator', '/Company/Dashboard', '/Company/Profile', [
      ['Dashboard', 'grid', 'tab-posts'], ['Applications', 'people', 'tab-candidates'],
      ['Interns', 'person-check', 'tab-accepted-students'], ['Weekly training', 'calendar3', 'tab-weekly-reports'],
      ['Evaluations', 'check2-square', 'tab-final-evaluation'], ['Partner colleges', 'link-45deg', 'tab-partners'],
      ['Support', 'chat-square-text', 'tab-tickets'], ['Progress monitor', 'clipboard-check', 'tab-progress-monitor']
    ]],
    CollegeAdmin: ['College administrator', '/College/Dashboard', '/Account/Settings', [
      ['Overview', 'grid', 'tab-overview'], ['College users', 'people', 'tab-users'],
      ['Students', 'mortarboard', 'tab-students'], ['Supervisors', 'person-workspace', 'tab-supervisors'],
      ['Internship listings', 'briefcase', 'tab-posts'], ['Student internships', 'check-circle', 'tab-approved'],
      ['Partner companies', 'buildings', 'tab-companies'], ['Support', 'chat-square-text', 'tab-tickets'],
      ['Progress monitor', 'clipboard-check', 'tab-progress-monitor'], ['Completion review', 'clipboard-check', 'tab-completion']
    ]],
    PlatformAdmin: ['Platform administrator', '/Platform/Dashboard', '/Account/Settings', [
      ['Overview', 'grid', 'platform-overview'], ['Companies', 'buildings', 'platform-companies'],
      ['Colleges', 'buildings', 'platform-colleges'], ['Support', 'chat-square-text', 'platform-issues'],
      ['Partnerships', 'link-45deg', 'platform-partnerships'], ['Student register', 'people', 'platform-students'],
      ['Listing review', 'clipboard-check', 'platform-publications']
    ]]
  };
  const [role, dashboard, profilePage, links] = workspaces[user.role];
  const sidebar = document.querySelector('.bw-masar-sidebar');
  const nav = sidebar.querySelector('.bw-masar-nav');
  const name = user.name;
  find('settingsName').textContent = find('portalAccountName').textContent = name;
  find('settingsRole').textContent = find('portalRoleLabel').textContent = role;
  find('portalInitials').textContent = name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();
  find('settingsDashboardLink').href = dashboard;
  sidebar.setAttribute('aria-label', role + ' navigation');
  sidebar.querySelector('.portal-role-label').textContent = role;
  sidebar.querySelector('.bw-masar-bottom a[href="/Student/Profile"]').href = profilePage;
  nav.replaceChildren(...links.map(([label, icon, section]) => {
    const link = document.createElement('a');
    const glyph = document.createElement('i');
    const caption = document.createElement('span');
    link.className = 'bw-masar-item';
    link.href = dashboard + '#' + section;
    link.dataset.tab = section;
    glyph.className = 'bi bi-' + icon;
    glyph.setAttribute('aria-hidden', 'true');
    caption.textContent = label;
    link.append(glyph, caption);
    return link;
  }));
  window.BridgewayPortalNavigation(sidebar, find('bwSidebarToggle'), find('portalMain'));

  const account = find('portalAccountToggle');
  const menu = find('portalAccountDropdown');
  function setAccount(open) {
    menu.hidden = !open;
    account.setAttribute('aria-expanded', String(open));
  }
  account.addEventListener('click', () => setAccount(menu.hidden));
  account.addEventListener('keydown', event => {
    if (event.key !== 'ArrowDown') return;
    event.preventDefault();
    setAccount(true);
    menu.querySelector('a').focus();
  });
  for (const type of ['click', 'focusin']) {
    document.addEventListener(type, event => {
      if (!account.parentElement.contains(event.target)) setAccount(false);
    });
  }
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || menu.hidden) return;
    setAccount(false);
    account.focus();
  });

  const endpoint = '/api/preferences';
  const form = find('settingsPreferencesForm');
  const fields = [...form.querySelectorAll('[data-preference]')];
  const status = find('settingsPreferenceStatus');
  const retry = find('retrySettingsPreferences');
  const themeToggle = find('bwThemeToggle');
  const save = form.querySelector('[type="submit"]');
  const defaults = Object.fromEntries(fields.map(field => [field.dataset.preference, field.defaultChecked]));
  let saved;
  let busy = false;
  let theme = 'light';

  function setTheme(value) {
    theme = value;
    document.documentElement.dataset.theme = theme;
    const dark = theme === 'dark';
    find('bwThemeIcon').className = dark ? 'bi bi-sun' : 'bi bi-moon-stars';
    find('bwThemeText').textContent = dark ? 'Light mode' : 'Dark mode';
    themeToggle.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
  }

  function render(preferences) {
    saved = {...defaults, theme: 'light', ...preferences};
    fields.forEach(field => {
      const key = field.dataset.preference;
      if (typeof saved[key] !== 'boolean') saved[key] = defaults[key];
      field.checked = saved[key];
    });
    saved.theme = saved.theme === 'dark' ? 'dark' : 'light';
    setTheme(saved.theme);
  }

  function draft() {
    return {...Object.fromEntries(fields.map(field => [field.dataset.preference, field.checked])), theme};
  }

  function changes() {
    return Object.fromEntries(Object.entries(draft()).filter(([key, value]) => saved[key] !== value));
  }

  function controls() {
    fields.forEach(field => field.disabled = busy || !saved);
    themeToggle.disabled = busy || !saved;
    save.disabled = busy || !saved || Object.keys(changes()).length === 0;
    retry.disabled = busy;
    retry.hidden = !!saved || busy;
  }

  async function run(action) {
    busy = true;
    controls();
    try {
      await action();
      return true;
    } catch (error) {
      status.textContent = error.message;
      return false;
    } finally {
      busy = false;
      controls();
    }
  }

  async function load() {
    if (busy) return;
    status.textContent = 'Loading preferences…';
    const loaded = await run(async () => {
      render(await api.get(endpoint));
      status.textContent = '';
    });
    if (loaded) window.BridgewayUX?.remember(form);
  }
  retry.addEventListener('click', load);
  themeToggle.addEventListener('click', () => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
    if (theme === saved.theme) {
      controls();
      status.textContent = '';
      return;
    }
    status.textContent = 'Saving theme…';
    run(async () => {
      const preferences = await api.put(endpoint, {theme});
      saved.theme = preferences.theme;
      setTheme(saved.theme);
      status.textContent = 'Theme saved.';
    });
  });
  form.addEventListener('change', () => {
    status.textContent = '';
    controls();
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (save.disabled) return;
    const values = changes();
    status.textContent = 'Saving preferences…';
    const updated = await run(async () => {
      render(await api.put(endpoint, values));
      status.textContent = 'Preferences saved.';
    });
    if (updated) window.BridgewayUX?.remember(form);
  });
  load();
});
