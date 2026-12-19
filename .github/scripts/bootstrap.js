'use strict';

/**
 * Khởi tạo hệ thống quản lý yêu cầu TMS trên GitHub (chạy MỘT LẦN từ workflow "Bootstrap TMS").
 *
 *   0. Điền username GitHub vào README.md và .github/ISSUE_TEMPLATE/config.yml (thay OWNER)
 *   1. Tạo / cập nhật labels
 *   2. Tạo milestones (3 phase)
 *   3. Tạo issues NEED -> FEAT -> UC -> SUPL từ .github/seed/requirements.json
 *   4. Ghi lại nội dung đầy đủ (số issue thật #n) vào mỗi issue vừa tạo
 *   5. Gắn quan hệ cha-con bằng sub-issues: NEED -> FEAT -> UC
 *
 * An toàn khi chạy lại: issue nào đã có (nhận diện theo tiêu đề "[ID] ...") sẽ được bỏ qua.
 */

const fs = require('fs');
const path = require('path');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const ID_RE = /^\[([A-Z]+(?:-[A-Z0-9]+)+)\]/;

const bullets = (arr) => arr.map((t) => `- ${t}`).join('\n');
const checks = (arr) => arr.map((t) => `- [ ] ${t}`).join('\n');
const numbered = (arr) => arr.map((t, i) => `${i + 1}. ${t}`).join('\n');

function loadSeed() {
  const file = path.join(__dirname, '..', 'seed', 'requirements.json');
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function buildModel(seed) {
  const needs = new Map(seed.needs.map((x) => [x.id, { ...x, type: 'NEED' }]));
  const feats = new Map(seed.feats.map((x) => [x.id, { ...x, type: 'FEAT', parent: x.need }]));
  const ucs = new Map(seed.ucs.map((x) => [x.id, { ...x, type: 'UC', parent: x.feat }]));
  const supls = new Map(seed.supls.map((x) => [x.id, { ...x, type: 'SUPL' }]));
  const byId = new Map([...needs, ...feats, ...ucs, ...supls]);
  const needOf = (item) => {
    if (item.type === 'NEED') return item.id;
    if (item.type === 'FEAT') return item.need;
    if (item.type === 'UC') return feats.get(item.feat).need;
    return feats.get(item.feats[0]).need;
  };
  return {
    needs, feats, ucs, supls, byId, needOf,
    ordered: [...needs.values(), ...feats.values(), ...ucs.values(), ...supls.values()],
  };
}

function validateSeed(seed, model) {
  const errors = [];
  const seen = new Set();
  for (const it of model.ordered) {
    if (seen.has(it.id)) errors.push(`Trùng ID: ${it.id}`);
    seen.add(it.id);
  }
  const labelNames = new Set(seed.labels.map((l) => l.name));
  const milestoneKeys = new Set(seed.milestones.map((m) => m.key));
  for (const it of model.ordered) {
    if (!milestoneKeys.has(it.milestone)) errors.push(`${it.id}: milestone không tồn tại (${it.milestone})`);
    if (!labelNames.has(it.priority)) errors.push(`${it.id}: label ưu tiên không tồn tại (${it.priority})`);
    if (!labelNames.has(model.needOf(it))) errors.push(`${it.id}: thiếu label ${model.needOf(it)}`);
    if (it.status && !labelNames.has(it.status)) errors.push(`${it.id}: label trạng thái không tồn tại (${it.status})`);
  }
  for (const f of model.feats.values()) {
    if (!model.needs.has(f.need)) errors.push(`${f.id}: NEED không tồn tại (${f.need})`);
    for (const d of f.deps) if (!model.feats.has(d)) errors.push(`${f.id}: dependency không tồn tại (${d})`);
  }
  for (const u of model.ucs.values()) {
    if (!model.feats.has(u.feat)) errors.push(`${u.id}: FEAT không tồn tại (${u.feat})`);
    for (const s of u.supl || []) if (!model.supls.has(s)) errors.push(`${u.id}: SUPL không tồn tại (${s})`);
  }
  for (const s of model.supls.values()) {
    if (!labelNames.has(`FURPS-${s.furps}`)) errors.push(`${s.id}: thiếu label FURPS-${s.furps}`);
    for (const f of s.feats) if (!model.feats.has(f)) errors.push(`${s.id}: FEAT không tồn tại (${f})`);
  }
  if (errors.length) throw new Error('Seed không hợp lệ:\n' + errors.join('\n'));
}

function labelsFor(item, model) {
  const labels = [];
  if (item.type === 'FEAT') labels.push('feature');
  if (item.type === 'UC') labels.push('use-case');
  if (item.type === 'SUPL') labels.push('non-functional', `FURPS-${item.furps}`);
  labels.push(model.needOf(item), item.priority, item.status || 'needs-analysis');
  return [...new Set(labels)];
}

/** Tạo nội dung issue. numbers: Map(ID -> số issue) dùng để chèn #n khi đã biết. */
function buildBody(item, model, numbers) {
  const ref = (id) => (numbers.has(id) ? `${id} (#${numbers.get(id)})` : id);
  const taskLine = (id) => `${numbers.has(id) ? `#${numbers.get(id)} ` : ''}${id}: ${model.byId.get(id).title}`;

  if (item.type === 'NEED') {
    const children = [...model.feats.values()].filter((f) => f.need === item.id);
    return [
      '## Mô tả NEED',
      item.description,
      '',
      '## Stakeholder',
      bullets(item.stakeholders),
      '',
      '## Các FEAT thuộc NEED này',
      checks(children.map((f) => taskLine(f.id))),
    ].join('\n');
  }

  if (item.type === 'FEAT') {
    const need = model.needs.get(item.need);
    const children = [...model.ucs.values()].filter((u) => u.feat === item.id);
    const relatedSupl = [...model.supls.values()].filter((s) => s.feats.includes(item.id));
    const lines = [
      '## NEED liên quan',
      `- NEED ID: ${ref(need.id)}`,
      `- Mô tả NEED: ${need.title}`,
      '',
      '## Mô tả FEAT',
      item.description,
      '',
      '## Stakeholder được hưởng lợi',
      bullets(item.stakeholders),
      '',
      '## Các UC liên quan (Task List)',
      children.length ? checks(children.map((u) => taskLine(u.id))) : '_Chưa có UC._',
      '',
      '## Tiêu chí chấp nhận (Acceptance Criteria)',
      checks(item.ac),
      '',
      '## Phân loại Kano',
      `${item.kano} — ${item.kanoWhy}`,
      '',
      '## Phụ thuộc (Dependencies)',
      item.deps.length
        ? bullets(item.deps.map((id) => `Phụ thuộc vào ${ref(id)}: ${model.byId.get(id).title}`))
        : '- Không có',
    ];
    if (relatedSupl.length) {
      lines.push('', '## Yêu cầu phi chức năng liên quan', bullets(relatedSupl.map((s) => taskLine(s.id))));
    }
    return lines.join('\n');
  }

  if (item.type === 'UC') {
    const feat = model.feats.get(item.feat);
    return [
      '## User Story',
      `**Là một** ${item.actor},`,
      `**tôi muốn** ${item.want},`,
      `**để** ${item.goal}.`,
      '',
      '## FEAT liên quan',
      `- FEAT ID: ${ref(feat.id)} — ${feat.title}`,
      '',
      '## Acceptance Criteria',
      checks(item.ac),
      '',
      '## Main Flow (Happy Path)',
      numbered(item.flow),
      '',
      '## Exception Flows',
      numbered(item.exceptions.map(([name, desc]) => `**${name}:** ${desc}`)),
      '',
      '## Pre-conditions',
      bullets(item.pre),
      '',
      '## Post-conditions',
      bullets(item.post),
      '',
      '## Special Requirements (FURPS+)',
      item.supl && item.supl.length ? bullets(item.supl.map(taskLine)) : '- Không có',
    ].join('\n');
  }

  // SUPL
  return [
    '## Loại SUPL',
    `${item.furpsName} (FURPS-${item.furps})`,
    '',
    '## FEAT liên quan',
    bullets(item.feats.map((id) => `${ref(id)}: ${model.byId.get(id).title}`)),
    '',
    '## Mô tả',
    item.description,
    '',
    '## Acceptance Criteria',
    checks(item.ac),
    '',
    '## Cách kiểm thử',
    bullets(item.test),
  ].join('\n');
}

module.exports = async function bootstrap({ github, context, core, dryRun = false, delayMs = 1000 }) {
  const { owner, repo } = context.repo;
  const seed = loadSeed();
  const model = buildModel(seed);
  validateSeed(seed, model);

  const log = (msg) => core.info(dryRun ? `[DRY-RUN] ${msg}` : msg);
  const pause = () => sleep(delayMs);
  const stats = { labels: 0, milestones: 0, issues: 0, skipped: 0, linked: 0 };

  // ---- 0. Điền OWNER trong README.md và config.yml ----
  for (const file of ['README.md', '.github/ISSUE_TEMPLATE/config.yml']) {
    try {
      const { data } = await github.rest.repos.getContent({ owner, repo, path: file });
      const current = Buffer.from(data.content, 'base64').toString('utf8');
      const next = current.replace(/OWNER\/tms-requirements/g, `${owner}/${repo}`).replace(/OWNER/g, owner);
      if (next === current) continue;
      log(`Cập nhật ${file}: thay OWNER bằng ${owner}`);
      if (!dryRun) {
        await github.rest.repos.createOrUpdateFileContents({
          owner, repo, path: file,
          message: `chore: điền username GitHub vào ${file}`,
          content: Buffer.from(next, 'utf8').toString('base64'),
          sha: data.sha,
        });
        await pause();
      }
    } catch (err) {
      core.warning(`Không cập nhật được ${file}: ${err.message}`);
    }
  }

  // ---- 1. Labels ----
  for (const label of seed.labels) {
    log(`Label: ${label.name}`);
    if (dryRun) continue;
    try {
      await github.rest.issues.createLabel({ owner, repo, ...label });
    } catch (err) {
      if (err.status !== 422) throw err;
      await github.rest.issues.updateLabel({ owner, repo, ...label }); // đã tồn tại (vd "bug") -> cập nhật
    }
    stats.labels += 1;
    await pause();
  }

  // ---- 2. Milestones ----
  const existingMilestones = await github.paginate(github.rest.issues.listMilestones, {
    owner, repo, state: 'all', per_page: 100,
  });
  const milestoneNumber = new Map();
  for (const m of seed.milestones) {
    const found = existingMilestones.find((x) => x.title === m.title);
    if (found) {
      milestoneNumber.set(m.key, found.number);
      log(`Milestone đã có: ${m.title}`);
      continue;
    }
    log(`Tạo milestone: ${m.title}`);
    if (dryRun) continue;
    const { data } = await github.rest.issues.createMilestone({ owner, repo, title: m.title, description: m.description });
    milestoneNumber.set(m.key, data.number);
    stats.milestones += 1;
    await pause();
  }

  // ---- 3. Issues ----
  const existingIssues = (await github.paginate(github.rest.issues.listForRepo, {
    owner, repo, state: 'all', per_page: 100,
  })).filter((i) => !i.pull_request);

  const numbers = new Map(); // ID -> số issue
  const dbIds = new Map();   // ID -> id nội bộ (dùng cho sub-issues API)
  for (const issue of existingIssues) {
    const m = ID_RE.exec(issue.title);
    if (m && model.byId.has(m[1])) {
      numbers.set(m[1], issue.number);
      dbIds.set(m[1], issue.id);
    }
  }

  const created = [];
  for (const item of model.ordered) {
    if (numbers.has(item.id)) {
      log(`Bỏ qua (đã có): ${item.id} -> #${numbers.get(item.id)}`);
      stats.skipped += 1;
      continue;
    }
    const params = {
      owner, repo,
      title: `[${item.id}] ${item.title}`,
      body: buildBody(item, model, numbers),
      labels: labelsFor(item, model),
      milestone: milestoneNumber.get(item.milestone),
    };
    log(`Tạo issue: ${params.title}  [${params.labels.join(', ')}]`);
    if (dryRun) continue;
    const { data } = await github.rest.issues.create(params);
    numbers.set(item.id, data.number);
    dbIds.set(item.id, data.id);
    created.push(item);
    stats.issues += 1;
    await pause();
  }

  // ---- 4. Ghi lại nội dung đầy đủ (đã biết số issue của mọi mục) ----
  for (const item of created) {
    await github.rest.issues.update({
      owner, repo, issue_number: numbers.get(item.id), body: buildBody(item, model, numbers),
    });
    await pause();
  }

  // ---- 5. Sub-issues: NEED -> FEAT -> UC ----
  let subIssuesAvailable = true;
  for (const item of created) {
    if (!item.parent || !subIssuesAvailable) continue;
    try {
      await github.request('POST /repos/{owner}/{repo}/issues/{issue_number}/sub_issues', {
        owner, repo,
        issue_number: numbers.get(item.parent),
        sub_issue_id: dbIds.get(item.id),
        headers: { 'X-GitHub-Api-Version': '2022-11-28' },
      });
      stats.linked += 1;
    } catch (err) {
      if (err.status === 404 || err.status === 410) {
        core.warning('Repo này chưa dùng được sub-issues; quan hệ cha-con vẫn có trong task list của mỗi issue.');
        subIssuesAvailable = false;
      } else {
        core.warning(`Không gắn được ${item.id} vào ${item.parent}: ${err.message}`);
      }
    }
    await pause();
  }

  // ---- Tổng kết ----
  const repoUrl = `https://github.com/${owner}/${repo}`;
  const rows = model.ordered
    .filter((it) => numbers.has(it.id))
    .map((it) => [it.id, `<a href="${repoUrl}/issues/${numbers.get(it.id)}">#${numbers.get(it.id)}</a>`, it.title]);
  core.summary.addHeading(dryRun ? 'Bootstrap TMS (chạy thử)' : 'Bootstrap TMS — hoàn tất', 2);
  core.summary.addRaw(
    `Labels: ${stats.labels} · Milestones mới: ${stats.milestones} · Issues mới: ${stats.issues} · ` +
      `Bỏ qua (đã có): ${stats.skipped} · Sub-issues đã gắn: ${stats.linked}`,
    true,
  );
  if (rows.length) {
    core.summary.addTable([
      [{ data: 'ID', header: true }, { data: 'Issue', header: true }, { data: 'Tiêu đề', header: true }],
      ...rows,
    ]);
  }
  await core.summary.write();
  return stats;
};

module.exports.buildModel = buildModel;
module.exports.buildBody = buildBody;
module.exports.validateSeed = validateSeed;
module.exports.loadSeed = loadSeed;
