const path = require('path');
const sharp = require('sharp');

const OUT = path.resolve(__dirname, '..', 'docs', 'images');
const W = 1920;
const H = 1080;

const C = {
  bg: '#F3F1EB',
  paper: '#FBFAF6',
  ink: '#17233A',
  muted: '#667085',
  faint: '#D8D7D1',
  grid: '#E5E3DC',
  green: '#23856D',
  greenSoft: '#DCEDE7',
  teal: '#247F91',
  tealSoft: '#DCECF0',
  amber: '#D99B33',
  amberSoft: '#F4E8CF',
  coral: '#D75D57',
  coralSoft: '#F3DEDB',
  violet: '#6E62A5',
  violetSoft: '#E6E2F2',
  white: '#FFFFFF',
};

function esc(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function text(x, y, value, size = 28, weight = 400, color = C.ink, anchor = 'start', family = 'ui', letter = 0) {
  return `<text x="${x}" y="${y}" class="${family}" font-size="${size}" font-weight="${weight}" fill="${color}" text-anchor="${anchor}" letter-spacing="${letter}">${esc(value)}</text>`;
}

function multiline(x, y, lines, size = 28, weight = 400, color = C.ink, gap = 1.35, anchor = 'start', family = 'ui') {
  const spans = lines.map((line, i) => `<tspan x="${x}" dy="${i === 0 ? 0 : size * gap}">${esc(line)}</tspan>`).join('');
  return `<text x="${x}" y="${y}" class="${family}" font-size="${size}" font-weight="${weight}" fill="${color}" text-anchor="${anchor}">${spans}</text>`;
}

function rect(x, y, w, h, fill, stroke = 'none', sw = 0, rx = 22) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
}

function line(x1, y1, x2, y2, color = C.ink, sw = 4, dashed = false, marker = true) {
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${sw}" stroke-linecap="round"${dashed ? ' stroke-dasharray="10 12"' : ''}${marker ? ' marker-end="url(#arrow)"' : ''}/>`;
}

function pathLine(d, color = C.ink, sw = 4, dashed = false, marker = true) {
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"${dashed ? ' stroke-dasharray="10 12"' : ''}${marker ? ' marker-end="url(#arrow)"' : ''}/>`;
}

function pill(x, y, label, fill = C.ink, color = C.white, w = null) {
  const width = w || Math.max(90, label.length * 16 + 34);
  return `${rect(x, y, width, 38, fill, 'none', 0, 19)}${text(x + width / 2, y + 26, label, 17, 700, color, 'middle', 'mono', 0.3)}`;
}

function node(x, y, w, title, branch, tone = 'work', number = '') {
  const themes = {
    main: [C.ink, C.white, C.white, C.white],
    develop: [C.greenSoft, C.green, C.green, C.ink],
    story: [C.amberSoft, C.amber, C.amber, C.ink],
    work: [C.white, C.faint, C.teal, C.ink],
    coral: [C.coralSoft, C.coral, C.coral, C.ink],
    violet: [C.violetSoft, C.violet, C.violet, C.ink],
  };
  const [fill, stroke, accent, titleColor] = themes[tone];
  const h = 126;
  const numberMark = number ? `${text(x + w - 22, y + 31, number, 17, 700, accent, 'end', 'mono')}` : '';
  return {
    x, y, w, h,
    svg: `${rect(x, y, w, h, fill, stroke, 2, 20)}<rect x="${x}" y="${y}" width="8" height="${h}" rx="4" fill="${accent}"/>${text(x + 26, y + 45, title, 25, 700, titleColor)}${text(x + 26, y + 84, branch, 15, 400, tone === 'main' ? C.white : C.muted, 'start', 'mono')}${numberMark}`,
  };
}

function arrowBetween(source, target, label, yOffset = 0, color = C.ink) {
  const y = source.y + source.h / 2 + yOffset;
  const x1 = source.x - 16;
  const x2 = target.x + target.w + 16;
  const mid = (x1 + x2) / 2;
  return `${line(x1, y, x2, y, color, 4, false, true)}${pill(mid - 48, y - 53, label, color, C.white, 96)}`;
}

function card(x, y, w, index, title, detail, tone = C.teal) {
  const badgeWidth = index.length <= 2 ? 48 : index.length <= 3 ? 70 : 96;
  const contentX = x + 18 + badgeWidth + 24;
  return `${rect(x, y, w, 118, C.paper, C.faint, 1.5, 18)}${pill(x + 18, y + 18, index, tone, C.white, badgeWidth)}${text(contentX, y + 47, title, 22, 700)}${text(contentX, y + 80, detail, 17, 400, C.muted)}`;
}

function baseSvg(index, titleValue, subtitle, mode, accent) {
  let grid = '';
  for (let x = 78; x < W; x += 80) grid += line(x, 0, x, H, C.grid, 1, false, false);
  for (let y = 58; y < H; y += 80) grid += line(0, y, W, y, C.grid, 1, false, false);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <style>
      .ui { font-family: 'Hiragino Sans', 'Yu Gothic', 'Noto Sans CJK JP', sans-serif; }
      .mono { font-family: 'Menlo', 'DejaVu Sans Mono', monospace; }
    </style>
    <marker id="arrow" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="9" markerHeight="9" orient="auto-start-reverse">
      <path d="M 0 1 L 11 6 L 0 11 z" fill="${C.ink}"/>
    </marker>
    <filter id="shadow" x="-20%" y="-20%" width="140%" height="160%">
      <feDropShadow dx="0" dy="9" stdDeviation="14" flood-color="#17233A" flood-opacity="0.08"/>
    </filter>
  </defs>
  <rect width="${W}" height="${H}" fill="${C.bg}"/>
  <g opacity="0.55">${grid}</g>
  <rect x="48" y="46" width="1824" height="988" rx="34" fill="${C.paper}" stroke="${C.faint}" stroke-width="2" filter="url(#shadow)"/>
  ${text(88, 102, 'STACKED PR / STORY PATTERNS', 17, 700, C.muted, 'start', 'mono', 1.8)}
  ${text(1832, 102, `PLATE ${index}`, 17, 700, accent, 'end', 'mono', 1.2)}
  ${text(88, 181, titleValue, 54, 700, C.ink)}
  ${text(90, 228, subtitle, 23, 400, C.muted)}
  ${pill(1550, 158, mode, accent, C.white, 280)}
  ${text(87, 980, 'ARROW = PR SOURCE → BASE', 15, 700, C.muted, 'start', 'mono', 1)}
  ${text(1832, 980, 'JiraProjectName-123', 15, 400, C.muted, 'end', 'mono')}`;
}

function closeSvg() {
  return '</svg>';
}

function mechanism() {
  let s = baseSvg('00', 'Stacked PR の仕組み', '依存順に積み、各PRの差分を小さく保つ', 'CORE MECHANISM', C.teal);
  const main = node(115, 360, 270, 'MAIN', 'main', 'main');
  const domain = node(505, 360, 300, 'DOMAIN', 'feature/..._domain', 'work', 'PR 1');
  const api = node(925, 360, 300, 'API', 'feature/..._api', 'work', 'PR 2');
  const ui = node(1345, 360, 300, 'UI', 'feature/..._ui', 'coral', 'PR 3');
  s += main.svg + domain.svg + api.svg + ui.svg;
  s += arrowBetween(domain, main, 'PR 1', 0, C.teal);
  s += arrowBetween(api, domain, 'PR 2', 0, C.teal);
  s += arrowBetween(ui, api, 'PR 3', 0, C.coral);
  s += text(115, 310, 'BASE CHAIN', 16, 700, C.muted, 'start', 'mono', 1.4);
  s += card(115, 650, 500, '01', '差分を局所化', '各PRには、その層の変更だけを表示', C.teal);
  s += card(710, 650, 500, '02', '親が動いたらRESTACK', '直上のbaseへrebaseして差分を更新', C.amber);
  s += card(1305, 650, 340, '03', '下位からMERGE', 'PR 1 → 2 → 3', C.coral);
  s += `${rect(115, 828, 1530, 82, C.ink, 'none', 0, 20)}${text(880, 880, 'レビューは並行できる。マージ順は依存関係が決める。', 25, 700, C.white, 'middle')}`;
  return s + closeSvg();
}

function patternA() {
  let s = baseSvg('01', 'PATTERN A / Story 内で直列化', '未完成Storyを develop に入れず、依存するサブタスクを積む', 'ATOMIC + LINEAR', C.amber);
  const main = node(85, 380, 220, 'MAIN', 'main', 'main');
  const develop = node(360, 380, 250, 'DEVELOP', 'develop', 'develop');
  const story = node(665, 380, 280, 'STORY', '...-123_story', 'story');
  const domain = node(1000, 380, 250, 'DOMAIN', '...-123_domain', 'work', '1');
  const api = node(1305, 380, 220, 'API', '...-123_api', 'work', '2');
  const ui = node(1580, 380, 220, 'UI', '...-123_ui', 'coral', '3');
  s += main.svg + develop.svg + story.svg + domain.svg + api.svg + ui.svg;
  s += arrowBetween(develop, main, 'RELEASE', 0, C.green);
  s += arrowBetween(story, develop, 'STORY', 0, C.amber);
  s += arrowBetween(domain, story, 'PR 1', 0, C.teal);
  s += arrowBetween(api, domain, 'PR 2', 0, C.teal);
  s += arrowBetween(ui, api, 'PR 3', 0, C.coral);
  s += text(86, 325, 'MERGE DIRECTION', 16, 700, C.muted, 'start', 'mono', 1.4);
  s += card(90, 650, 505, '1–3', 'Subtask PR', 'domain → api → ui の順でStoryへ', C.teal);
  s += card(650, 650, 505, '04', 'Story Gate', '結合テストと受入条件を確認', C.amber);
  s += card(1210, 650, 590, '05', 'Integration', 'Story → develop、リリース時に main', C.green);
  s += `${rect(90, 828, 1710, 82, C.amberSoft, C.amber, 2, 20)}${text(945, 880, 'Story は develop へ一括投入。代わりに上位PRの RESTACK が必要。', 24, 700, C.ink, 'middle')}`;
  return s + closeSvg();
}

function patternB() {
  let s = baseSvg('02', 'PATTERN B / Story 内で並列化', '独立したサブタスクをStory統合ブランチへ集約する', 'ATOMIC + PARALLEL', C.green);
  const main = node(90, 410, 220, 'MAIN', 'main', 'main');
  const develop = node(365, 410, 250, 'DEVELOP', 'develop', 'develop');
  const story = node(710, 410, 300, 'STORY HUB', '...-123_story', 'story');
  const domain = node(1260, 280, 310, 'DOMAIN', '...-123_domain', 'work');
  const api = node(1260, 445, 310, 'API', '...-123_api', 'work');
  const ui = node(1260, 610, 310, 'UI', '...-123_ui', 'coral');
  s += main.svg + develop.svg + story.svg + domain.svg + api.svg + ui.svg;
  s += arrowBetween(develop, main, 'RELEASE', 0, C.green);
  s += arrowBetween(story, develop, 'STORY', 0, C.amber);
  const tx = story.x + story.w + 18;
  const ty = story.y + story.h / 2;
  for (const [n, label, color] of [[domain, 'PR A', C.teal], [api, 'PR B', C.teal], [ui, 'PR C', C.coral]]) {
    const sx = n.x - 16;
    const sy = n.y + n.h / 2;
    s += pathLine(`M ${sx} ${sy} H 1125 Q 1085 ${sy} 1085 ${sy > ty ? sy - 36 : sy + 36} V ${ty} H ${tx}`, color, 4, false, true);
    s += pill(1130, sy - 19, label, color, C.white, 92);
  }
  s += text(1260, 244, 'INDEPENDENT SUBTASKS', 16, 700, C.muted, 'start', 'mono', 1.3);
  s += card(90, 650, 470, '01', 'Parallel Review', '承認とCIが完了した順にStoryへ', C.teal);
  s += card(590, 650, 470, '02', 'Story Gate', 'すべて揃ったら結合テスト', C.amber);
  s += card(1090, 820, 480, '03', 'Single Delivery', 'Story単位でdevelopへ投入', C.green);
  s += `${rect(90, 820, 900, 118, C.greenSoft, C.green, 2, 20)}${multiline(125, 866, ['依存が生まれたサブタスクだけ', 'PATTERN A の直列Stackへ切り替える'], 22, 700, C.ink, 1.45)}`;
  return s + closeSvg();
}

function patternC() {
  let s = baseSvg('03', 'PATTERN C / develop へ直列投入', '途中状態を許容し、依存順にサブタスクを統合する', 'INCREMENTAL + LINEAR', C.coral);
  const main = node(100, 380, 240, 'MAIN', 'main', 'main');
  const develop = node(420, 380, 270, 'DEVELOP', 'develop', 'develop');
  const domain = node(790, 380, 280, 'DOMAIN', '...-123_domain', 'work', '1');
  const api = node(1170, 380, 250, 'API', '...-123_api', 'work', '2');
  const ui = node(1520, 380, 250, 'UI', '...-123_ui', 'coral', '3');
  s += main.svg + develop.svg + domain.svg + api.svg + ui.svg;
  s += arrowBetween(develop, main, 'RELEASE', 0, C.green);
  s += arrowBetween(domain, develop, 'PR 1', 0, C.teal);
  s += arrowBetween(api, domain, 'PR 2', 0, C.teal);
  s += arrowBetween(ui, api, 'PR 3', 0, C.coral);
  s += text(100, 325, 'MERGE DIRECTION', 16, 700, C.muted, 'start', 'mono', 1.4);
  s += card(100, 650, 480, '01', 'domain → develop', '最初の安全な途中状態', C.teal);
  s += card(620, 650, 480, '02', 'api → develop', 'RESTACK後に次の層を統合', C.teal);
  s += card(1140, 650, 630, '03', 'ui → develop', 'Story完成後、リリース時にmainへ', C.coral);
  s += `${rect(100, 828, 1670, 82, C.coralSoft, C.coral, 2, 20)}${text(935, 880, '条件：各段階でビルド可能 / feature flag / 後方互換', 24, 700, C.ink, 'middle')}`;
  return s + closeSvg();
}

function patternD() {
  let s = baseSvg('04', 'PATTERN D / develop へ並列投入', '依存しないサブタスクを通常の並列PRとして扱う', 'INCREMENTAL + PARALLEL', C.teal);
  const main = node(105, 420, 230, 'MAIN', 'main', 'main');
  const develop = node(450, 420, 300, 'DEVELOP HUB', 'develop', 'develop');
  const domain = node(1130, 270, 320, 'DOMAIN', '...-123_domain', 'work');
  const api = node(1130, 445, 320, 'API', '...-123_api', 'work');
  const ui = node(1130, 620, 320, 'UI', '...-123_ui', 'coral');
  s += main.svg + develop.svg + domain.svg + api.svg + ui.svg;
  s += arrowBetween(develop, main, 'RELEASE', 0, C.green);
  const tx = develop.x + develop.w + 18;
  const ty = develop.y + develop.h / 2;
  for (const [n, label, color] of [[domain, 'PR A', C.teal], [api, 'PR B', C.teal], [ui, 'PR C', C.coral]]) {
    const sx = n.x - 16;
    const sy = n.y + n.h / 2;
    s += pathLine(`M ${sx} ${sy} H 930 Q 890 ${sy} 890 ${sy > ty ? sy - 36 : sy + 36} V ${ty} H ${tx}`, color, 4, false, true);
    s += pill(965, sy - 19, label, color, C.white, 92);
  }
  s += `${rect(1500, 270, 270, 476, C.tealSoft, C.teal, 2, 22)}${text(1535, 325, 'MERGE RULE', 16, 700, C.teal, 'start', 'mono', 1.4)}${multiline(1535, 385, ['APPROVED', '+', 'CI GREEN', '=', 'MERGE'], 29, 700, C.ink, 1.45)}${text(1535, 695, '順序は任意', 20, 700, C.teal)}`;
  s += `${rect(105, 828, 1345, 82, C.tealSoft, C.teal, 2, 20)}${text(778, 880, '別PRの未マージ変更が必要になったら、直列Stackへ変更。', 24, 700, C.ink, 'middle')}`;
  return s + closeSvg();
}

function patternE() {
  let s = baseSvg('05', 'PATTERN E / 直列と並列の混成', '依存グラフに合わせ、一本のStackへ無理に押し込まない', 'DEPENDENCY GRAPH', C.violet);
  const main = node(75, 430, 210, 'MAIN', 'main', 'main');
  const develop = node(330, 430, 230, 'DEVELOP', 'develop', 'develop');
  const story = node(605, 430, 250, 'STORY', '...-123_story', 'story');
  const contract = node(900, 430, 270, 'CONTRACT', '...-123_contract', 'violet', '1');
  const api = node(1260, 285, 240, 'API', '...-123_api', 'work', '2');
  const batch = node(1260, 590, 240, 'BATCH', '...-123_batch', 'work', '3');
  const ui = node(1585, 285, 240, 'UI', '...-123_ui', 'coral', '4');
  s += main.svg + develop.svg + story.svg + contract.svg + api.svg + batch.svg + ui.svg;
  s += arrowBetween(develop, main, 'RELEASE', 0, C.green);
  s += arrowBetween(story, develop, 'STORY', 0, C.amber);
  s += arrowBetween(contract, story, 'PR 1', 0, C.violet);
  s += arrowBetween(ui, api, 'PR 4', 0, C.coral);
  const tx = contract.x + contract.w + 18;
  const ty = contract.y + contract.h / 2;
  for (const [n, label] of [[api, 'PR 2'], [batch, 'PR 3']]) {
    const sx = n.x - 16;
    const sy = n.y + n.h / 2;
    s += pathLine(`M ${sx} ${sy} H 1210 Q 1190 ${sy} 1190 ${sy > ty ? sy - 25 : sy + 25} V ${ty} H ${tx}`, C.teal, 4, false, true);
    s += pill(1182, sy - 19, label, C.teal, C.white, 92);
  }
  s += text(1260, 248, 'PARALLEL AFTER CONTRACT', 15, 700, C.muted, 'start', 'mono', 1.2);
  s += card(75, 740, 400, '01', 'CONTRACT', '共通契約を先に確定', C.violet);
  s += card(505, 740, 500, '02 + 03', 'API / BATCH', '契約後は並列にマージ', C.teal);
  s += card(1035, 740, 370, '04', 'UI', 'APIの後にマージ', C.coral);
  s += card(1435, 740, 390, '05', 'STORY', '最後にdevelopへ', C.amber);
  s += `${rect(75, 890, 1750, 54, C.violetSoft, 'none', 0, 18)}${text(950, 926, 'ORDER  1 → ( 2 + 3 ) → 4 → STORY → RELEASE', 18, 700, C.violet, 'middle', 'mono', 1)}`;
  return s + closeSvg();
}

function patternF() {
  let s = baseSvg('06', 'PATTERN F / Refactorを先行', '挙動を変えない整理と新機能を別PRに分離する', 'SEPARATE CONCERNS', C.teal);
  const main = node(90, 385, 220, 'MAIN', 'main', 'main');
  const develop = node(370, 385, 250, 'DEVELOP', 'develop', 'develop');
  const refactor = node(715, 385, 300, 'REFACTOR', '...-210_refactor', 'violet', '1');
  const feature = node(1110, 385, 300, 'FEATURE', '...-211_feature', 'work', '2');
  const ui = node(1505, 385, 260, 'UI', '...-211_ui', 'coral', '3');
  s += main.svg + develop.svg + refactor.svg + feature.svg + ui.svg;
  s += arrowBetween(develop, main, 'RELEASE', 0, C.green);
  s += arrowBetween(refactor, develop, 'PR 1', 0, C.violet);
  s += arrowBetween(feature, refactor, 'PR 2', 0, C.teal);
  s += arrowBetween(ui, feature, 'PR 3', 0, C.coral);
  s += card(90, 650, 520, '01', 'Behavior Preserving', 'テストで挙動不変を確認', C.violet);
  s += card(650, 650, 520, '02', 'Feature Diff', '新機能だけをレビュー', C.teal);
  s += card(1210, 650, 555, '03', 'UI Integration', '依存順にマージ', C.coral);
  s += `${rect(90, 828, 1675, 82, C.violetSoft, C.violet, 2, 20)}${text(928, 880, '利点：レビュー分離　代償：Refactor変更で上位すべてをRESTACK', 24, 700, C.ink, 'middle')}`;
  return s + closeSvg();
}

function patternG() {
  let s = baseSvg('07', 'PATTERN G / DBのExpand–Contract', '段階的な互換性をPRとリリースの両方で管理する', 'MULTI RELEASE', C.amber);
  const develop = node(70, 385, 220, 'DEVELOP', 'develop', 'develop');
  const schema = node(345, 385, 250, 'EXPAND', 'add nullable column', 'story', '1');
  const dual = node(650, 385, 250, 'DUAL WRITE', 'write old + new', 'work', '2');
  const backfill = node(955, 385, 250, 'BACKFILL', 'migrate existing data', 'violet', '3');
  const switchRead = node(1260, 385, 250, 'SWITCH READ', 'read new column', 'work', '4');
  const cleanup = node(1565, 385, 250, 'CONTRACT', 'remove old column', 'coral', '5');
  s += develop.svg + schema.svg + dual.svg + backfill.svg + switchRead.svg + cleanup.svg;
  s += arrowBetween(schema, develop, 'PR 1', 0, C.amber);
  s += arrowBetween(dual, schema, 'PR 2', 0, C.teal);
  s += arrowBetween(backfill, dual, 'PR 3', 0, C.violet);
  s += arrowBetween(switchRead, backfill, 'PR 4', 0, C.teal);
  s += arrowBetween(cleanup, switchRead, 'PR 5', 0, C.coral);
  s += card(70, 650, 520, 'R1', 'Expand + Dual Write', '後方互換のまま先行リリース', C.amber);
  s += card(650, 650, 520, 'R2', 'Backfill + Switch', '監視後に読み取り先を変更', C.violet);
  s += card(1230, 650, 585, 'R3', 'Contract', '利用確認後に旧構造を削除', C.coral);
  s += `${rect(70, 828, 1745, 82, C.coralSoft, C.coral, 2, 20)}${text(943, 880, '注意：PRのマージ順だけではDB移行の安全性を保証できない。', 25, 700, C.ink, 'middle')}`;
  return s + closeSvg();
}

function patternH() {
  let s = baseSvg('08', 'PATTERN H / 複数チームのAPI契約', '契約PRを共通baseにしてProducerとConsumerを並行開発する', 'CROSS TEAM', C.green);
  const develop = node(100, 420, 260, 'DEVELOP', 'develop', 'develop');
  const contract = node(515, 420, 320, 'API CONTRACT', '...-300_contract', 'story', '1');
  const provider = node(1110, 285, 330, 'PROVIDER', 'team-server / PR 2', 'work', '2');
  const consumer = node(1110, 585, 330, 'CONSUMER', 'team-client / PR 3', 'coral', '3');
  s += develop.svg + contract.svg + provider.svg + consumer.svg;
  s += arrowBetween(contract, develop, 'PR 1', 0, C.amber);
  const tx = contract.x + contract.w + 18;
  const ty = contract.y + contract.h / 2;
  for (const [n, label, color] of [[provider, 'PR 2', C.teal], [consumer, 'PR 3', C.coral]]) {
    const sx = n.x - 16;
    const sy = n.y + n.h / 2;
    s += pathLine(`M ${sx} ${sy} H 980 Q 930 ${sy} 930 ${sy > ty ? sy - 35 : sy + 35} V ${ty} H ${tx}`, color, 4, false, true);
    s += pill(985, sy - 19, label, color, C.white, 92);
  }
  s += `${rect(1510, 285, 270, 426, C.greenSoft, C.green, 2, 22)}${text(1545, 340, 'OWNERSHIP', 16, 700, C.green, 'start', 'mono', 1.2)}${multiline(1545, 405, ['CONTRACT', 'OWNER', 'REQUIRED'], 28, 700, C.ink, 1.5)}${text(1545, 650, '合意待ちが律速', 19, 700, C.green)}`;
  s += card(100, 750, 520, '01', 'Contract First', '型と互換性を先に合意', C.amber);
  s += card(660, 750, 780, '02 + 03', 'Parallel Implementation', '契約確定後は両チームで並行', C.teal);
  return s + closeSvg();
}

function patternI() {
  let s = baseSvg('09', 'PATTERN I / Hotfixの割り込み', 'mainの緊急修正をdevelopへ同期し、開いているStackを積み直す', 'BASE MOVED', C.coral);
  const main = node(100, 430, 230, 'MAIN', 'main', 'main');
  const develop = node(455, 430, 260, 'DEVELOP', 'develop', 'develop');
  const core = node(840, 430, 270, 'CORE', '...-401_core', 'work', '1');
  const api = node(1235, 430, 250, 'API', '...-401_api', 'work', '2');
  const ui = node(1610, 430, 220, 'UI', '...-401_ui', 'coral', '3');
  const hotfix = node(100, 260, 230, 'HOTFIX', 'hotfix/incident', 'coral', '!');
  s += main.svg + develop.svg + core.svg + api.svg + ui.svg + hotfix.svg;
  s += pathLine(`M ${hotfix.x + hotfix.w / 2} ${hotfix.y + hotfix.h + 8} V ${main.y - 16}`, C.coral, 5, false, true);
  s += pill(215, 384, 'MERGE', C.coral, C.white, 96);
  s += line(main.x + main.w + 18, main.y + main.h / 2, develop.x - 18, develop.y + develop.h / 2, C.coral, 4, true, true);
  s += pill(342, 395, 'SYNC', C.coral, C.white, 92);
  s += arrowBetween(core, develop, 'RESTACK 1', 0, C.teal);
  s += arrowBetween(api, core, 'RESTACK 2', 0, C.teal);
  s += arrowBetween(ui, api, 'RESTACK 3', 0, C.coral);
  s += card(100, 690, 520, '01', 'Hotfix → main', '緊急修正を先に確定', C.coral);
  s += card(660, 690, 520, '02', 'main → develop', '統合先へ同期', C.green);
  s += card(1220, 690, 610, '03', 'Root → Tip', '下位から上位へrestack', C.teal);
  s += `${rect(100, 848, 1730, 62, C.coralSoft, C.coral, 2, 20)}${text(965, 889, '1回のHotfixが、開いているPR数だけCIと再確認を発生させる。', 23, 700, C.ink, 'middle')}`;
  return s + closeSvg();
}

function patternJ() {
  let s = baseSvg('10', 'PATTERN J / 長すぎるStack', 'PR数が増えるほどrestackの波及と待ち時間が増える', 'AVOID > 5', C.coral);
  const develop = node(70, 385, 220, 'DEVELOP', 'develop', 'develop');
  const p1 = node(335, 385, 210, 'PR 1', 'foundation', 'work', '1');
  const p2 = node(590, 385, 210, 'PR 2', 'domain', 'work', '2');
  const p3 = node(845, 385, 210, 'PR 3', 'api', 'work', '3');
  const p4 = node(1100, 385, 210, 'PR 4', 'worker', 'violet', '4');
  const p5 = node(1355, 385, 210, 'PR 5', 'ui', 'coral', '5');
  const p6 = node(1610, 385, 210, 'PR 6', 'e2e', 'coral', '6');
  const nodes = [develop, p1, p2, p3, p4, p5, p6];
  s += nodes.map((n) => n.svg).join('');
  s += arrowBetween(p1, develop, '1', 0, C.teal);
  s += arrowBetween(p2, p1, '2', 0, C.teal);
  s += arrowBetween(p3, p2, '3', 0, C.teal);
  s += arrowBetween(p4, p3, '4', 0, C.violet);
  s += arrowBetween(p5, p4, '5', 0, C.coral);
  s += arrowBetween(p6, p5, '6', 0, C.coral);
  s += card(70, 650, 520, '01', 'Review Drift', '下位変更で上位承認が陳腐化', C.amber);
  s += card(630, 650, 520, '02', 'CI Amplification', 'restackごとに全段を再実行', C.violet);
  s += card(1190, 650, 630, '03', 'Merge Serialization', '最下位の停滞が全体を止める', C.coral);
  s += `${rect(70, 828, 1750, 82, C.ink, 'none', 0, 20)}${text(945, 880, '推奨：3PR前後で独立してマージできる境界を探す。', 25, 700, C.white, 'middle')}`;
  return s + closeSvg();
}

const plates = [
  ['00-stacked-pr-mechanism.png', mechanism()],
  ['01-pattern-a-story-linear.png', patternA()],
  ['02-pattern-b-story-parallel.png', patternB()],
  ['03-pattern-c-develop-linear.png', patternC()],
  ['04-pattern-d-develop-parallel.png', patternD()],
  ['05-pattern-e-hybrid.png', patternE()],
  ['06-pattern-f-refactor-first.png', patternF()],
  ['07-pattern-g-expand-contract.png', patternG()],
  ['08-pattern-h-cross-team-contract.png', patternH()],
  ['09-pattern-i-hotfix-interruption.png', patternI()],
  ['10-pattern-j-long-stack.png', patternJ()],
];

Promise.all(plates.map(async ([filename, svg]) => {
  const output = path.join(OUT, filename);
  await sharp(Buffer.from(svg)).png({ compressionLevel: 9, palette: false }).toFile(output);
  return output;
})).then((outputs) => {
  for (const output of outputs) process.stdout.write(`${output}\n`);
}).catch((error) => {
  console.error(error);
  process.exit(1);
});
