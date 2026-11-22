/* College placement administration, training requirements, and completion review. */
(() => {
  'use strict';
  document.addEventListener('DOMContentLoaded', () => {
    const api = window.BridgewayApi;
    const user = api.user();
    if (user?.role !== 'CollegeAdmin') return;

    const C = window.BridgewayCycle;
    const R = window.BridgewayTrainingReview;
    const {E, A, B, field, select, status, say} = C;
    const programPath = '/api/colleges/' + encodeURIComponent(user.organizationId) + '/program';
    const root = document.getElementById('tab-approved');
    root.classList.add('college-placements');

    const monitor = R.mountTab('tab-progress-monitor', 'Progress monitor', 'clipboard-check');
    const completion = R.mountTab('tab-completion', 'Completion review', 'patch-check');
    const program = R.mountTab('tab-training-program', 'Training requirements', 'calendar-check');
    const summary = E('div', null, 'placements-summary');
    const table = E('div', null, 'placements-table-wrap');
    const listState = E('p', 'Loading placements…', 'placements-results');
    listState.setAttribute('role', 'status');
    const search = field('Search student internships', '', 'search');
    search.input.placeholder = 'Student, company, or internship';
    const filter = select('Placement status', [['', 'All statuses'], ['Active', 'Active training'], ['Completed', 'Completed'], ['Left', 'Ended early']], '');
    const controls = A(E('div', null, 'placements-toolbar'), search.wrap, filter.wrap);
    const pending = E('div', null, 'placements-table-wrap');
    root.append(E('p', 'Activate training after company acceptance and manage your college’s placements.', 'placements-intro'),
      A(C.section('Awaiting training activation'), pending),
      summary, A(E('section', null, 'placements-panel'), controls, listState, table));

    const monitorRows = E('div', null, 'placements-table-wrap');
    const completionRows = E('div', null, 'placements-table-wrap');
    const completionSearch = field('Find a student', '', 'search');
    monitor.append(A(C.section('Progress monitor', 'View agreed weeks, verified hours, and submitted work.'), monitorRows));
    completion.append(A(C.section('Completion review', 'Review the training checklist and both evaluations before confirming completion.'),
      completionSearch.wrap, completionRows));
    search.input.addEventListener('input', renderPlacements);
    filter.input.addEventListener('change', renderPlacements);
    completionSearch.input.addEventListener('input', renderPlacements);

    let placements = [], accepted = [];
    let placementError = '', applicationError = '', loading = true, version = 0;
    const activeRequests = new Set();

    function makeTable(labels, rows) {
      const header = A(E('tr'), ...labels.map(label => {
        const th = E('th', label);
        th.scope = 'col';
        return th;
      }));
      const body = A(E('tbody'), ...rows.map(items => A(E('tr'), ...items.map(item => A(E('td'), item)))));
      return A(E('table', null, 'placements-table'), A(E('thead'), header), body);
    }

    function identity(row) {
      return A(E('div', null, 'placement-role'), E('strong', row.roleTitle || row.listingTitle), E('small', row.companyName));
    }

    function training(row) {
      return A(E('div', null, 'placement-training'), E('strong', row.verifiedHours + ' / ' + row.requiredHours + ' h'),
        E('small', row.verifiedWeeks + ' / ' + row.totalWeeks + ' weeks verified'));
    }

    function updateOverview() {
      const metric = document.querySelector('[data-onclick="querySelector--6"] .bw-kpi-value');
      if (metric) {
        const active = placements.filter(row => row.status === 'Active').length;
        metric.textContent = loading || placementError ? '—' : active;
        metric.closest('[data-onclick]').removeAttribute('title');
      }
      document.querySelectorAll('.bw-masar-nav [data-tab="tab-approved"] .bw-tab-badge').forEach(badge => badge.remove());
    }

    function renderPlacements() {
      updateOverview();
      const visible = placements.filter(row => (!filter.input.value || row.status === filter.input.value) && R.matches(row, search.input.value));
      const counts = [['Active', 'Active training', 'briefcase'], ['Completed', 'Completed', 'patch-check'], ['Left', 'Ended early', 'sign-stop']];
      summary.replaceChildren(...(!loading && !placementError ? counts.map(([stage, label, icon]) => {
        const button = B('', () => {
          filter.input.value = filter.input.value === stage ? '' : stage;
          renderPlacements();
          summary.querySelector('[data-status="' + stage + '"]').focus();
        });
        button.className = 'placement-summary';
        button.dataset.status = stage;
        button.setAttribute('aria-pressed', String(filter.input.value === stage));
        button.append(E('i', null, 'bi bi-' + icon), A(E('div'), E('span', label),
          E('strong', String(placements.filter(row => row.status === stage).length))));
        return button;
      }) : []));
      listState.textContent = placementError || (loading ? 'Loading placements…' : visible.length + ' of ' + placements.length + ' placements');
      table.replaceChildren();
      if (placementError) table.append(B('Retry', reload));
      else if (visible.length) {
        table.append(makeTable(['Student', 'Internship / Company', 'Verified training', 'Status', 'Action'], visible.map(row =>
          [E('strong', row.studentName), identity(row), training(row), status(R.standing(row.status)),
            B('View placement', () => viewPlacement(row))])));
      } else if (!loading) table.append(E('p', placements.length ? 'No placements match your filters.' : 'No placements yet.', 'placements-empty'));
      const activity = E('p', placementError || (loading ? 'Loading placements…' : 'No placements yet.'), 'cycle-muted');
      const columns = ['Student', 'Internship / Company', 'Verified training', 'Status', 'Action'];
      monitorRows.replaceChildren(placements.length ? makeTable(columns, placements.map(row =>
        [E('strong', row.studentName), identity(row), training(row), status(R.standing(row.status)),
          B('View training', () => R.showPlacement(row.placementId))])) : activity);
      const matches = placements.filter(row => R.matches(row, completionSearch.input.value));
      completionRows.replaceChildren(matches.length ? makeTable(columns, matches.map(row =>
        [E('strong', row.studentName), identity(row), training(row), status(R.standing(row.status)),
          B(row.status === 'Completed' ? 'View completion record' : 'Review completion', () => viewCompletion(row))])) :
        placements.length ? E('p', 'No matching placements.') : activity.cloneNode(true));
    }

    function renderAccepted() {
      pending.replaceChildren();
      if (applicationError) {
        pending.append(E('p', applicationError, 'cycle-form-error'), B('Retry', reload));
        return;
      }
      if (!accepted.length) {
        pending.append(E('p', loading ? 'Loading accepted applications…' : 'No accepted applications awaiting activation.', 'cycle-muted'));
        return;
      }
      pending.append(makeTable(['Student', 'Internship / Company', 'Agreed schedule', 'Action'], accepted.map(row => {
        const error = E('p', '', 'cycle-form-error');
        error.setAttribute('role', 'alert');
        const key = row.applicationId;
        const activate = B('Activate training', async () => {
          if (!activate.isConnected || activeRequests.has(key)) return;
          activeRequests.add(key);
          activate.disabled = true;
          error.textContent = '';
          try {
            if (!await R.confirmAction('Activate training?', 'Start ' + row.studentName + '’s agreed schedule at ' + row.companyName + '?',
              'Activate training')) return;
            await api.post('/api/applications/' + encodeURIComponent(key) + '/activate');
            say('Training activated.');
            await reload();
          } catch (failure) {
            if (failure.code === 'conflict') await reload();
            const current = [...pending.querySelectorAll('[data-activation-error]')].find(node => node.dataset.activationError === key);
            (current || listState).textContent = failure.message;
          } finally {
            activeRequests.delete(key);
            activate.disabled = false;
            pending.querySelectorAll('button[data-activate]').forEach(button => {
              if (button.dataset.activate === key) button.disabled = false;
            });
          }
        }, true);
        activate.dataset.confirmation = 'custom';
        activate.dataset.activate = key;
        activate.disabled = activeRequests.has(key);
        error.dataset.activationError = key;
        return [E('strong', row.studentName), identity(row), E('span', row.schedule.length + ' weeks · ' + row.totalHours + ' h'),
          A(E('div'), activate, error)];
      })));
    }

    async function reload() {
      const request = ++version;
      const [records, applications] = await Promise.allSettled([
        api.get('/api/placements'), api.get('/api/college/applications?status=Accepted')
      ]);
      if (request !== version) return;
      loading = false;
      placementError = records.status === 'rejected' ? records.reason.message : '';
      applicationError = applications.status === 'rejected' ? applications.reason.message : '';
      if (!placementError) placements = records.value;
      if (!applicationError) accepted = applications.value.filter(row => row.status === 'Accepted');
      renderPlacements();
      renderAccepted();
    }

    async function viewPlacement(row) {
      const content = A(E('div', null, 'placement-detail'), E('p', 'Loading placement…'));
      const dialog = C.dialog('Placement record', content);
      try {
        const placement = await api.get(R.placementPath(row.placementId));
        if (!dialog.open) return;
        const actions = E('div', null, 'placement-detail-actions');
        actions.append(B('View training progress', () => R.showPlacement(placement.placementId)),
          B(placement.status === 'Completed' ? 'View certificate' : 'Review completion', () => viewCompletion(placement)));
        if (placement.status === 'Active') {
          const end = B('End placement', () => endPlacement(placement, dialog));
          end.dataset.confirmation = 'custom';
          actions.append(end);
        }
        content.replaceChildren(R.placementHeading(placement), R.placementFacts(placement), actions);
        if (placement.endReason) content.insertBefore(E('p', placement.endReason, 'cycle-callout'), actions);
      } catch (failure) {
        content.replaceChildren(R.errorText(failure));
      }
    }

    function endPlacement(placement, parent) {
      const reason = field('Reason for ending the placement', '', 'textarea');
      reason.input.required = true;
      reason.input.maxLength = 1500;
      const error = E('p', '', 'cycle-form-error');
      error.setAttribute('role', 'alert');
      const save = E('button', 'Confirm end placement', 'cycle-button is-danger');
      save.type = 'submit';
      save.dataset.confirmation = 'custom';
      const form = A(E('form', null, 'cycle-form'), reason.wrap, error, save);
      let endedElsewhere = false;
      const dialog = C.dialog('End placement', form);
      form.addEventListener('submit', async event => {
        event.preventDefault();
        if (save.disabled) return;
        save.disabled = true;
        reason.input.readOnly = true;
        error.textContent = '';
        try {
          if (!await R.confirmAction('End this placement?', 'End ' + placement.studentName + '’s placement at ' + placement.companyName +
            '? The training record and verified hours will be retained.', 'End placement')) return;
          await api.put(R.placementPath(placement.placementId) + '/end', {reason: reason.input.value, rowVersion: placement.rowVersion});
          form.dataset.committed = 'true';
          dialog.close();
          parent.close();
          say('Placement ended.');
          await reload();
        } catch (failure) {
          error.textContent = failure.message;
          if (failure.code === 'conflict') {
            await reload();
            try {
              const latest = await api.get(R.placementPath(placement.placementId));
              if (latest.status !== 'Active') {
                endedElsewhere = true;
                form.append(E('p', 'Current placement status: ' + R.standing(latest.status), 'cycle-muted'));
                return;
              }
            } catch (refreshError) {
              form.append(R.errorText(refreshError));
            }
          }
        } finally {
          reason.input.readOnly = false;
          save.disabled = endedElsewhere;
        }
      });
    }

    async function viewCompletion(row) {
      const content = A(E('div', null, 'placement-completion'), E('p', 'Loading completion review…'));
      const dialog = C.dialog('Completion review', content);

      function render(record, checked = false) {
        content.replaceChildren(E('h3', row.studentName), E('p', row.roleTitle + ' · ' + row.companyName, 'cycle-muted'),
          R.checklistView(record), R.evaluationView(record), R.academicView(record.academicAssessment));
        if (record.certificate) {
          content.append(B('View certificate', () => showCertificate(record.certificate), true));
          return;
        }
        if (record.status !== 'Active') {
          content.append(E('p', 'Placement status: ' + R.standing(record.status) + '.', 'cycle-muted'));
          return;
        }
        if (!record.checklist.canConfirm) {
          content.append(E('p', 'Complete the pending checklist requirements before confirming.', 'cycle-muted'));
          return;
        }
        const confirm = E('input');
        confirm.type = 'checkbox';
        confirm.required = true;
        confirm.checked = checked;
        const error = E('p', '', 'cycle-form-error');
        error.setAttribute('role', 'alert');
        const issue = E('button', 'Confirm completion and issue certificate', 'cycle-button is-primary');
        issue.type = 'submit';
        issue.dataset.confirmation = 'custom';
        const label = A(E('label', null, 'cycle-check'), confirm, E('span', 'I reviewed the checklist and both evaluations.'));
        const form = A(E('form', null, 'cycle-form'), label, error, issue);
        content.append(form);
        form.addEventListener('submit', async event => {
          event.preventDefault();
          if (issue.disabled) return;
          issue.disabled = confirm.disabled = true;
          error.textContent = '';
          try {
            if (!await R.confirmAction('Confirm internship completion?', 'Issue the Bridgeway certificate for ' + row.studentName + '?',
              'Confirm and issue')) return;
            const saved = await api.post(R.placementPath(row.placementId) + '/confirm-completion', {confirmed: true});
            if (dialog.open) render(saved);
            say('Completion confirmed. Certificate issued.');
            await reload();
          } catch (failure) {
            error.textContent = failure.message;
            if (failure.code === 'conflict' || failure.code === 'invalid') {
              await reload();
              try {
                const current = await api.get(R.placementPath(row.placementId) + '/completion');
                if (!dialog.open) return;
                render(current, confirm.checked);
                const refreshedError = content.querySelector('.cycle-form-error') || E('p', '', 'cycle-form-error');
                refreshedError.textContent = failure.message;
                if (!refreshedError.isConnected) content.append(refreshedError);
              } catch (refreshError) {
                content.append(R.errorText(refreshError));
              }
            }
          } finally {
            issue.disabled = confirm.disabled = false;
          }
        });
      }

      try {
        const record = await api.get(R.placementPath(row.placementId) + '/completion');
        if (dialog.open) render(record);
      } catch (failure) {
        content.replaceChildren(R.errorText(failure));
      }
    }

    function showCertificate(certificate) {
      const paper = A(E('section', null, 'bridgeway-certificate-paper'),
        E('p', 'Bridgeway', 'bridgeway-certificate-brand'), E('h3', 'Internship completion certificate'),
        E('p', 'Awarded to'), E('strong', certificate.studentName), E('p', 'Student ID ' + certificate.studentNumber),
        E('p', certificate.roleTitle + ' · ' + certificate.companyName), E('p', certificate.verifiedHours + ' verified training hours'),
        E('p', certificate.startDate + ' – ' + certificate.endDate), E('p', certificate.collegeName),
        E('p', certificate.serialNumber + ' · Issued ' + certificate.issuedAt.slice(0, 10)));
      const content = A(E('div'), paper, B('Print certificate', () => window.print(), true));
      C.dialog('Completion certificate', content).classList.add('bridgeway-certificate-dialog');
    }

    function mountProgram() {
      const hours = field('Required training hours', '', 'number');
      const weeks = field('Minimum training weeks', '', 'number');
      const maximum = field('Maximum hours per week (optional)', '', 'number');
      for (const [control, max, required] of [[hours, 8736, true], [weeks, 52, true], [maximum, 168, false]]) {
        control.input.min = 1;
        control.input.max = max;
        control.input.step = 1;
        control.input.required = required;
      }
      const fields = E('fieldset');
      const save = E('button', 'Save requirements', 'cycle-button is-primary');
      save.type = 'submit';
      fields.append(hours.wrap, weeks.wrap, maximum.wrap, save);
      const current = E('p', 'Loading training requirements…', 'cycle-muted');
      current.setAttribute('role', 'status');
      const error = E('p', '', 'cycle-form-error');
      error.setAttribute('role', 'alert');
      const retry = B('Reload requirements', () => load(!!rowVersion));
      retry.hidden = true;
      const form = A(E('form', null, 'cycle-form'), fields, current, error, retry);
      program.append(A(C.section('College training requirements',
        'One program applies to all students at your college. Existing applications and placements keep their agreed requirements.'), form));
      let rowVersion = '';
      function display(record, keepDraft) {
        rowVersion = record.rowVersion;
        current.textContent = 'Current requirements · ' + record.requiredHours + ' h · At least ' + record.minimumWeeks +
          ' weeks · ' + (record.maximumWeeklyHours == null ? 'No weekly limit' : record.maximumWeeklyHours + ' h weekly limit');
        if (keepDraft) return;
        hours.input.value = record.requiredHours;
        weeks.input.value = record.minimumWeeks;
        maximum.input.value = record.maximumWeeklyHours ?? '';
      }
      async function load(keepDraft = false) {
        fields.disabled = retry.disabled = true;
        retry.hidden = true;
        if (!keepDraft) error.textContent = '';
        try {
          display(await api.get(programPath), keepDraft);
        } catch (failure) {
          if (keepDraft) current.textContent = failure.message;
          else error.textContent = failure.message;
          retry.hidden = false;
        } finally {
          fields.disabled = !rowVersion || !retry.hidden;
          retry.disabled = false;
          if (!keepDraft && !fields.disabled) window.BridgewayUX?.remember(form);
        }
      }

      form.addEventListener('submit', async event => {
        event.preventDefault();
        if (fields.disabled || !rowVersion) return;
        fields.disabled = true;
        error.textContent = '';
        try {
          const record = await api.put(programPath, {
            rowVersion, requiredHours: hours.input.valueAsNumber, minimumWeeks: weeks.input.valueAsNumber,
            maximumWeeklyHours: maximum.input.value === '' ? null : maximum.input.valueAsNumber
          });
          display(record, false);
          say('Training requirements saved.');
        } catch (failure) {
          error.textContent = failure.message;
          if (failure.code === 'conflict') await load(true);
        } finally {
          fields.disabled = !retry.hidden;
          if (!error.textContent) window.BridgewayUX?.remember(form);
        }
      });
      load();
    }

    mountProgram();
    queueMicrotask(() => {
      document.addEventListener('bridgeway:cycle-change', updateOverview);
      updateOverview();
    });
    if (['#tab-progress-monitor', '#tab-completion', '#tab-training-program'].includes(location.hash)) {
      window.switchTab(location.hash.slice(1));
    }
    renderPlacements();
    renderAccepted();
    reload();
  });
})();
