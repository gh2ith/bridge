/* Shared read-only training and completion views for supervisors and colleges. */
(() => {
  'use strict';
  const C = window.BridgewayCycle;
  const api = window.BridgewayApi;
  const {E, A, B, status} = C;
  const placementPath = id => '/api/placements/' + encodeURIComponent(id);
  const date = value => value ? C.date(value.slice(0, 10)) : '—';
  const standing = value => ({Left: 'Ended early', Submitted: 'Awaiting review'})[value] || value;
  const errorText = error => E('p', error.message, 'cycle-form-error');
  const matches = (row, query) => [row.studentName, row.companyName, row.roleTitle, row.listingTitle]
    .some(value => value?.toLowerCase().includes(query.trim().toLowerCase()));

  function facts(entries, className = 'placement-facts') {
    return A(E('dl', null, className), ...entries.map(([label, value]) =>
      A(E('div'), E('dt', label), E('dd', String(value ?? '—')))));
  }

  function mountTab(id, label, icon) {
    const panel = document.getElementById(id);
    const nav = document.querySelector('.bw-masar-nav');
    if (!nav.querySelector('[data-tab="' + id + '"]')) {
      const button = B('', () => {
        document.querySelectorAll('.bw-tab-panel').forEach(view => view.classList.toggle('is-active', view === panel));
        nav.querySelectorAll('[data-tab]').forEach(item => {
          item.classList.toggle('is-active', item === button);
          if (item === button) item.setAttribute('aria-current', 'page');
          else item.removeAttribute('aria-current');
        });
        history.replaceState(null, '', '#' + id);
      });
      button.className = 'bw-masar-item bw-tab-btn';
      button.dataset.tab = id;
      const glyph = E('i', null, 'bi bi-' + icon);
      glyph.setAttribute('aria-hidden', 'true');
      button.append(glyph, E('span', label));
      nav.append(button);
    }
    return panel;
  }

  function placementHeading(placement) {
    return A(E('header', null, 'cycle-heading'), A(E('div'),
      E('h2', placement.studentName), E('p', placement.roleTitle + ' · ' + placement.companyName, 'cycle-muted')),
      status(standing(placement.status)));
  }

  function placementFacts(placement) {
    return facts([
      ['College', placement.collegeName], ['Academic supervisor', placement.supervisorName || 'Unassigned'],
      ['Started', date(placement.startDate)], ['Ended', placement.endDate ? date(placement.endDate) : 'Ongoing'],
      ['Agreed schedule', placement.totalWeeks + ' weeks · ' + placement.agreedHours + ' h'],
      ['Verified training', placement.verifiedWeeks + ' / ' + placement.totalWeeks + ' weeks · ' +
        placement.verifiedHours + ' / ' + placement.requiredHours + ' required h']
    ]);
  }

  function objectives(items, outcomes) {
    return A(E('ul'), ...items.map(item => {
      const label = outcomes ? (item.isComplete ? 'Completed' : 'Incomplete') + ' · ' : '';
      return A(E('li', label + item.text), item.evidence && outcomes ? E('p', item.evidence) : null);
    }));
  }

  function reportView(report) {
    const body = A(E('section', null, 'supervisor-submission'), E('h4', 'Company report ' + report.submissionNumber),
      E('p', report.reportedHours + ' reported h · Submitted ' + date(report.submittedAt), 'cycle-muted'),
      E('h5', 'Company feedback'), E('p', report.companyFeedback || 'No company feedback entered.'),
      E('h5', 'Reported objective results'), objectives(report.objectives, true));
    if (report.decision) body.append(status(report.decision));
    if (report.notes) body.append(E('h5', 'Supervisor notes'), E('p', report.notes));
    return body;
  }

  function safeLink(value) {
    try {
      const url = new URL(value);
      if (!['https:', 'http:'].includes(url.protocol)) return null;
      const link = E('a', 'Open submitted work');
      link.href = url.href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      return link;
    } catch {
      return null;
    }
  }

  function taskView(task) {
    const body = A(E('details', null, 'cycle-section'), E('summary', task.title + ' · ' + (task.latestOutcome || 'Awaiting review')),
      task.instructions ? E('p', task.instructions) : null);
    if (task.dueDate) body.append(E('p', 'Due ' + date(task.dueDate)));
    task.files.forEach(file => body.append(E('p', 'Attached · ' + file.fileName)));
    for (const submission of [...task.submissions].reverse()) {
      const entry = A(E('section'), E('h5', 'Submission ' + submission.versionNumber + ' · ' + date(submission.submittedAt)),
        submission.description ? E('p', submission.description) : null, safeLink(submission.workUrl),
        submission.outcome ? status(submission.outcome) : null, submission.feedback ? E('p', submission.feedback) : null);
      submission.files.forEach(file => entry.append(E('p', 'Attached · ' + file.fileName)));
      body.append(entry);
    }
    return body;
  }

  function weeklyView(root, placement, {weekId, onReview, drafts} = {}) {
    const selected = placement.weeks.find(week => week.weekId === weekId) ||
      placement.weeks.find(week => week.status === 'Submitted') || placement.weeks[0];
    root.replaceChildren(placementHeading(placement), placementFacts(placement));
    if (placement.endReason) root.append(E('p', placement.endReason, 'cycle-callout'));
    if (!selected) {
      root.append(E('p', 'No agreed weeks are recorded.'));
      return;
    }
    const rail = E('div', null, 'cycle-weeks');
    rail.setAttribute('aria-label', 'Training weeks');
    for (const week of placement.weeks) {
      const button = B('', () => {
        weeklyView(root, placement, {weekId: week.weekId, onReview, drafts});
        root.querySelector('[aria-pressed="true"]')?.focus();
      });
      button.setAttribute('aria-pressed', String(week === selected));
      button.append(E('span', 'Week ' + week.weekNumber), E('small', week.unlocked ? standing(week.status) : 'Locked'));
      rail.append(button);
    }
    root.append(rail, E('h3', 'Week ' + selected.weekNumber + ' · ' + selected.workTitle),
      E('p', selected.allocatedHours + ' agreed h', 'cycle-muted'));
    const latest = selected.reports.at(-1);
    if (latest) root.append(reportView(latest));
    else root.append(E('p', selected.unlocked ? 'The company has not submitted this report.' : 'Work opens after the previous report is submitted.'));
    if (selected.reports.length > 1) {
      root.append(A(E('details'), E('summary', 'Earlier report submissions'),
        ...selected.reports.slice(0, -1).reverse().map(reportView)));
    }
    root.append(E('h4', 'Weekly plan objectives'), objectives(selected.objectives, false), E('h4', 'Tasks and submitted work'));
    if (!selected.tasks.length) root.append(E('p', 'No tasks recorded for this week.', 'cycle-muted'));
    root.append(...selected.tasks.map(taskView));
    if (onReview && placement.status === 'Active' && selected.status === 'Submitted' && latest && !latest.decision) {
      onReview(root, selected, latest, drafts);
    }
  }

  const scoreLabels = {
    performance: 'Performance', responsibility: 'Responsibility', accuracy: 'Accuracy', attendance: 'Attendance and punctuality',
    teamwork: 'Teamwork', adaptability: 'Adaptability', learning: 'Learning', curriculum: 'Curriculum completion'
  };
  const academicLabels = {learning: 'Learning outcomes', engagement: 'Academic engagement', evidence: 'Training evidence'};

  function evaluationView(completion) {
    const panel = C.section('Company evaluation');
    const evaluation = completion.companyEvaluation;
    if (!evaluation) return A(panel, E('p', 'Awaiting the company evaluation.', 'cycle-muted'));
    const scores = Object.entries(scoreLabels).map(([key, label]) => [label, evaluation.scores[key]]);
    const scoresView = facts(scores.map(([label, score]) => [label, score + ' / 5']), 'evaluation-metadata');
    const radar = window.BridgewayRadar ? E('div') : null;
    if (radar) window.BridgewayRadar.mount(radar).update(scores.map(([, score]) => score), {submitted: true});
    return A(panel, E('p', 'Submitted ' + date(evaluation.submittedAt) + ' · Read only', 'cycle-muted'),
      radar ? A(E('div', null, 'evaluation-radar-workspace'), radar, scoresView) : scoresView,
      E('h3', 'Company comments'), E('p', evaluation.comments || 'No comments entered.', 'evaluation-comments'));
  }

  function academicView(assessment) {
    const panel = C.section('Academic assessment');
    if (!assessment) return A(panel, E('p', 'Awaiting the academic assessment.', 'cycle-muted'));
    return A(panel, E('p', 'Forwarded ' + date(assessment.submittedAt), 'cycle-muted'),
      facts(Object.entries(academicLabels).map(([key, label]) => [label, assessment[key]]), 'evaluation-metadata'),
      E('h3', 'Assessment notes'), E('p', assessment.notes, 'evaluation-comments'));
  }

  function checklistView(completion) {
    const labels = {
      allWeeksVerified: 'All agreed weekly reports verified',
      requiredHoursMet: 'Required hours met (' + completion.verifiedHours + ' / ' + completion.requiredHours + ' h)',
      allTasksCompleted: 'All active tasks completed',
      companyEvaluationSubmitted: 'Company evaluation submitted',
      academicAssessmentSubmitted: 'Academic assessment forwarded',
      assessmentMatchesEvaluation: 'Academic assessment addresses the latest company evaluation',
      allOutcomesMet: 'All academic outcomes meet requirements'
    };
    const checks = Object.entries(labels).map(([key, label]) => [label, completion.checklist[key]]);
    checks.push(['College confirmation', !!completion.certificate || completion.status === 'Completed']);
    return A(C.section('Completion checklist'), A(E('ul', null, 'server-completion-checklist'),
      ...checks.map(([label, complete]) => A(E('li'), E('span', label), status(complete ? 'Completed' : 'Pending')))));
  }

  function confirmAction(title, message, action) {
    return window.BridgewayUX.confirmAction({title, message, action});
  }

  async function showPlacement(id) {
    const root = E('div', null, 'cycle-training');
    const dialog = C.dialog('Training progress', A(root, E('p', 'Loading training…')));
    try {
      const placement = await api.get(placementPath(id));
      if (dialog.open) weeklyView(root, placement);
    } catch (error) {
      root.replaceChildren(errorText(error));
    }
  }

  window.BridgewayTrainingReview = {
    placementPath, date, standing, errorText, facts, matches, mountTab, placementHeading, placementFacts, weeklyView,
    evaluationView, academicView, academicLabels, checklistView, confirmAction, showPlacement
  };
})();
