// Measuring What Matters – clickable prototype behaviour.
// Prototype only: nothing is saved. Answers reset when the page reloads.

// Choice buttons (response options, decision options): one selected per group.
function setupChoiceGroups(root) {
  root.querySelectorAll('[role="radiogroup"]').forEach(function (group) {
    group.addEventListener('click', function (event) {
      var btn = event.target.closest('[role="radio"]');
      if (!btn || !group.contains(btn)) return;
      group.querySelectorAll('[role="radio"]').forEach(function (b) {
        b.setAttribute('aria-checked', b === btn ? 'true' : 'false');
      });
      group.dispatchEvent(new CustomEvent('choicechange', { bubbles: true, detail: btn.dataset.value }));
    });
  });
}

// Assessment page: five domains with three guided questions each (from BRIEF.md).
var DOMAINS = [
  { title: 'Sustained outcomes', questions: [
    ['Is there evidence that the programme achieves its intended outcomes?', 'Outcome indicators, evaluations or follow-up data, not only activity numbers.'],
    ['Are programme benefits and continuity of care sustained over time?', 'Follow-up, referral completion or trends across several years.'],
    ['Is the programme reaching its intended population equitably?', 'Reach broken down by area, age, sex or income group.']] },
  { title: 'Financial sustainability', questions: [
    ['Are programme costs affordable within available resources?', 'Budget against expenditure, and cost trends.'],
    ['Is there evidence that programme expenditure delivers intended value?', 'Cost per outcome, value-for-money reviews or audits.'],
    ['Can the programme be supported financially over the longer term?', 'Committed future funding, financing plans or risks.']] },
  { title: 'Service delivery and capacity', questions: [
    ['Can existing service delivery arrangements support intended outcomes?', 'Provider network, referral pathways and service standards.'],
    ['Is workforce and operational capacity sufficient?', 'Staffing, workload, systems and claims processing.'],
    ['Can service delivery be sustained or expanded without compromising quality?', 'Quality indicators, audits and capacity to grow.']] },
  { title: 'Institutional and stakeholder support', questions: [
    ['Are programme ownership and accountability clearly defined?', 'Mandates, roles and responsible officers.'],
    ['Are governance and coordination arrangements adequate?', 'Committees, meeting records and coordination across agencies.'],
    ['Is there sufficient stakeholder commitment to sustain the programme?', 'Policy backing, partner support and community acceptance.']] },
  { title: 'Data, learning and adaptation', questions: [
    ['Is existing data sufficient to assess programme outcomes?', 'Data completeness, linkage and timeliness.'],
    ['Are monitoring and evaluation findings used to inform decisions?', 'Examples of decisions changed by M&E findings.'],
    ['Can the programme adapt to emerging evidence and changing needs?', 'Past changes made to design or delivery.']] }
];

var RESPONSES = [
  ['supported', 'Supported by evidence'],
  ['partially', 'Partially supported'],
  ['not_supported', 'Not supported by evidence'],
  ['insufficient', 'Insufficient evidence'],
  ['na', 'Not applicable']
];

// Illustrative starting answers so the demo shows progress.
var answers = { '1-1': 'partially', '1-2': 'not_supported', '1-3': 'insufficient',
  '2-1': 'supported', '2-2': 'supported', '2-3': 'not_supported', '3-1': 'supported' };
var current = 0;

function el(tag, attrs, text) {
  var node = document.createElement(tag);
  Object.keys(attrs || {}).forEach(function (k) { node.setAttribute(k, attrs[k]); });
  if (text) node.textContent = text;
  return node;
}

function countAnswered(i) {
  var n = 0;
  for (var q = 1; q <= 3; q++) if (answers[(i + 1) + '-' + q]) n++;
  return n;
}

function renderSide() {
  var side = document.getElementById('domain-list');
  side.querySelectorAll('.domain-link').forEach(function (b) { b.remove(); });
  DOMAINS.forEach(function (d, i) {
    var n = countAnswered(i);
    var btn = el('button', { type: 'button', 'class': 'domain-link', 'aria-current': i === current ? 'true' : 'false' });
    btn.appendChild(el('span', {}, (i + 1) + '. ' + d.title));
    btn.appendChild(el('span', { 'class': 'count' }, (n === 3 ? '✓ ' : '') + n + '/3'));
    btn.addEventListener('click', function () { show(i); });
    side.appendChild(btn);
  });
}

function renderDomain() {
  var d = DOMAINS[current];
  document.getElementById('domain-eyebrow').textContent = 'Domain ' + (current + 1) + ' of 5';
  document.getElementById('domain-title').textContent = d.title;
  var box = document.getElementById('questions');
  box.innerHTML = '';
  d.questions.forEach(function (q, j) {
    var key = (current + 1) + '-' + (j + 1);
    var card = el('section', { 'class': 'card', 'aria-labelledby': 'q-' + key });
    card.appendChild(el('h2', { id: 'q-' + key }, 'Q' + (j + 1) + '. ' + q[0]));
    card.appendChild(el('p', { 'class': 'small' }, 'Good evidence might include: ' + q[1]));
    var group = el('div', { role: 'radiogroup', 'class': 'choices', 'aria-labelledby': 'q-' + key });
    RESPONSES.forEach(function (r) {
      var b = el('button', { type: 'button', role: 'radio', 'class': 'choice', 'data-value': r[0],
        'aria-checked': answers[key] === r[0] ? 'true' : 'false' }, r[1]);
      group.appendChild(b);
    });
    group.addEventListener('choicechange', function (e) { answers[key] = e.detail; renderSide(); });
    card.appendChild(group);
    var ev = el('label', { 'class': 'field' }, 'Supporting evidence');
    ev.appendChild(el('textarea', { rows: '2', placeholder: 'What data or documents show this?' }));
    card.appendChild(ev);
    var rm = el('label', { 'class': 'field' }, 'Interpretation and remarks');
    rm.appendChild(el('textarea', { rows: '2', placeholder: 'What does the team conclude from this evidence?' }));
    card.appendChild(rm);
    box.appendChild(card);
  });
  setupChoiceGroups(box);
  document.querySelectorAll('.domain-note').forEach(function (n) { n.value = ''; });

  var back = document.getElementById('btn-back');
  var next = document.getElementById('btn-next');
  if (current === 0) { back.textContent = 'Back to profile'; back.setAttribute('href', 'profile.html'); }
  else { back.textContent = 'Back: Domain ' + current; back.setAttribute('href', '#domain-' + current); }
  if (current === 4) { next.textContent = 'Next: Summary'; next.setAttribute('href', 'summary.html'); }
  else { next.textContent = 'Next: Domain ' + (current + 2); next.setAttribute('href', '#domain-' + (current + 2)); }
}

function show(i) {
  current = i;
  if (location.hash !== '#domain-' + (i + 1)) history.replaceState(null, '', '#domain-' + (i + 1));
  renderSide();
  renderDomain();
  window.scrollTo(0, 0);
}

function setupAssessment() {
  if (!document.getElementById('questions')) return;
  function fromHash() {
    var m = /^#domain-([1-5])$/.exec(location.hash);
    show(m ? Number(m[1]) - 1 : 0);
  }
  window.addEventListener('hashchange', fromHash);
  fromHash();
}

document.addEventListener('DOMContentLoaded', function () {
  setupChoiceGroups(document);
  setupAssessment();
  var print = document.getElementById('btn-print');
  if (print) print.addEventListener('click', function () { window.print(); });
});
