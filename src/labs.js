import jStatPackage from 'jstat';
import katex from 'katex';
import './labs.css';

const stats = jStatPackage.jStat || jStatPackage;
const normal = stats.normal;
const ink = '#13664c', orange = '#ad522b', muted = '#728077';
const math = tex => katex.renderToString(tex, { throwOnError: true, strict: 'error', displayMode: true });
const equation = tex => `<div class="lab-equation">${math(tex)}</div>`;
const fmt = (x, digits = 4) => new Intl.NumberFormat('en-US', {
  maximumFractionDigits: digits, useGrouping: false
}).format(Math.abs(x) < 1e-13 ? 0 : x);
const prob = x => x > 0 && x < .0001 ? x.toExponential(2) : fmt(x);
const pct = x => `${fmt(100 * x, 1)}%`;
const r = String.raw;

function range(key, title, min, max, step, value) {
  return `<label class="lab-field"><span>${title}<output for="pslab-${key}">${fmt(value)}</output></span>
    <input type="range" id="pslab-${key}" data-field="${key}" min="${min}" max="${max}" step="${step}" value="${value}"></label>`;
}
function select(key, title, options, value) {
  return `<label class="lab-field"><span>${title}</span><select data-field="${key}">${options.map(
    ([id, name]) => `<option value="${id}" ${String(id) === String(value) ? 'selected' : ''}>${name}</option>`).join('')}</select></label>`;
}
function toggle(key, title, value) {
  return `<label class="lab-switch"><input data-field="${key}" type="checkbox" ${value ? 'checked' : ''}>${title}</label>`;
}
function legend(items) {
  return `<div class="lab-legend">${items.map(([style, title]) => `<span><i class="${style}" aria-hidden="true"></i>${title}</span>`).join('')}</div>`;
}
function figure(title, items, svg, note) {
  return `<figure class="lab-chartbox"><figcaption><strong>${title}</strong>${legend(items)}</figcaption>${svg}<p class="lab-note">${note}</p></figure>`;
}
function metrics(items) {
  return `<dl class="lab-readout">${items.map(([name, value]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`).join('')}</dl>`;
}
function labView(graphics, task, tex, steps) {
  const derivation = equation(tex) + steps.map(s => s.startsWith('<div class="lab-equation"') ? s : `<p>${s}</p>`).join('');
  return {graphics, task, derivation};
}
function evenly(lo, hi, count) {
  return Array.from({ length: count + 1 }, (_, i) => lo + (hi - lo) * i / count);
}
function niceTicks(lo, hi, count) {
  const dx = (hi - lo) / count;
  const power = 10 ** Math.floor(Math.log10(dx));
  const base = dx / power;
  const step = (base <= 1.45 ? 1 : base <= 2.8 ? 2 : base <= 6.2 ? 5 : 10) * power;
  const first = Math.ceil((lo - step * 1e-8) / step);
  return Array.from({ length: Math.max(0, Math.floor((hi + step * 1e-8) / step) - first + 1) }, (_, i) => (first + i) * step);
}

/** All screen geometry is derived from the data domain, including shaded critical regions. */
function plot(width, title, xDomain, yMax, xLabel, yLabel, ticks) {
  const w = Math.min(1040, Math.max(200, Math.floor(width)));
  const h = w < 410 ? 222 : 264;
  const left = w < 410 ? 35 : 46, right = w - 14, top = 30, bottom = h - 40;
  const [lo, hi] = xDomain;
  const X = x => left + (x - lo) * (right - left) / (hi - lo);
  const Y = y => bottom - y * (bottom - top) / yMax;
  const coords = (x, y) => `${X(x).toFixed(2)},${Y(y).toFixed(2)}`;
  const path = (points, color, dash = '', size = 2.5) => `<path d="${points.map(([x, y], i) => (i ? 'L' : 'M') + coords(x, y)).join(' ')}" fill="none" stroke="${color}" stroke-linejoin="round" stroke-linecap="round" stroke-width="${size}" ${dash ? `stroke-dasharray="${dash}"` : ''}/>`;
  const line = (f, a, b, color, dash = '', count = 220) => path(evenly(a, b, count).map(x => [x, f(x)]), color, dash);
  const area = (f, a, b, color) => b <= a ? '' : `<path d="M${coords(a, 0)} ${evenly(a, b, 180).map(x => 'L' + coords(x, f(x))).join(' ')} L${coords(b, 0)} Z" fill="${color}"/>`;
  const marker = (x, color, dash = '4 4') => path([[x, 0], [x, yMax]], color, dash, 1.5);
  const dot = (x, y, color, radius = 3) => `<circle cx="${X(x)}" cy="${Y(y)}" r="${radius}" fill="${color}"/>`;
  const svg = body => {
    const xs = ticks || niceTicks(lo, hi, w < 410 ? 4 : 6);
    const ys = niceTicks(0, yMax, 4);
    const tickLabel = x => fmt(x, Math.abs(x) < .1 ? 3 : 2);
    return `<svg data-chart role="img" aria-label="${title}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
      <title>${title}</title><text x="${left}" y="15">${yLabel}</text>
      ${ys.map(y => `<line x1="${left}" x2="${right}" y1="${Y(y)}" y2="${Y(y)}" stroke="#d8e0d6" stroke-dasharray="2 4"/><text x="${left - 5}" y="${Y(y) + 4}" text-anchor="end">${tickLabel(y)}</text>`).join('')}
      ${body}
      <path d="M${left} ${top} V${bottom} H${right}" fill="none" stroke="#9baa9f" stroke-width="1"/>
      ${xs.map(x => `<path d="M${X(x)},${bottom}v4" stroke="#9baa9f"/><text x="${X(x)}" y="${bottom + 17}" text-anchor="middle">${tickLabel(x)}</text>`).join('')}
      <text x="${right}" y="${h - 3}" text-anchor="end">${xLabel}</text></svg>`;
  };
  return { X, Y, path, line, area, marker, dot, svg, coords };
}

const families = [['binomial', '二项分布'], ['poisson', '泊松分布'], ['exponential', '指数分布'], ['normal', '正态分布']];
const isDiscrete = s => s.family === 'binomial' || s.family === 'poisson';
function shapeControls(s) {
  const params = {
    binomial: () => range('n', '试验次数 n', 2, 60, 1, s.n) + range('p', '成功概率 p', .05, .95, .01, s.p),
    poisson: () => range('lambda', '平均次数 λ', .5, 30, .5, s.lambda),
    exponential: () => range('rate', '速率 λ', .25, 3, .05, s.rate),
    normal: () => range('mean', '均值 μ', -4, 4, .1, s.mean) + range('sigma', '标准差 σ', .5, 2.5, .1, s.sigma)
  };
  return select('family', '分布', families, s.family) + params[s.family]() +
    select('mode', '纵轴', [['density', isDiscrete(s) ? '点概率 PMF' : '概率密度 PDF'], ['cdf', '累积概率 CDF']], s.mode) +
    (isDiscrete(s) ? toggle('approx', '叠加正态近似', s.approx) : '');
}
function shapeView(s, width) {
  const bin = s.family === 'binomial', discrete = isDiscrete(s), cdf = s.mode === 'cdf';
  const exp = s.family === 'exponential';
  const mean = bin ? s.n * s.p : discrete ? s.lambda : exp ? 1 / s.rate : s.mean;
  const variance = bin ? mean * (1 - s.p) : discrete ? s.lambda : exp ? mean ** 2 : s.sigma ** 2;
  const sd = Math.sqrt(variance);
  const exact = discrete ? null : exp
    ? x => cdf ? -Math.expm1(-s.rate * x) : s.rate * Math.exp(-s.rate * x)
    : x => normal[cdf ? 'cdf' : 'pdf'](x, mean, sd);
  const title = families.find(([id]) => id === s.family)[1];
  let chart, note, tex, steps;
  if (discrete) {
    const max = bin ? s.n : Math.ceil(mean + 5 * sd + 1);
    const pmf = Array.from({ length: max + 1 }, (_, k) => bin ? stats.binomial.pdf(k, s.n, s.p) : stats.poisson.pdf(k, mean));
    let sum = 0;
    const values = pmf.map(mass => { sum += mass; return cdf ? Math.min(sum, 1) : mass; });
    const G = x => normal.cdf(x, mean, sd);
    const approx = x => cdf ? G(x + .5) : G(x + .5) - G(x - .5);
    const lo = -.8, hi = max + .8;
    const top = cdf ? 1.04 : Math.max(...values, ...(s.approx ? pmf.map((_, k) => approx(k)) : [])) * 1.18;
    const ticks = niceTicks(0, max, width < 410 ? 4 : 6).filter(Number.isInteger);
    const g = plot(width, title, [lo, hi], top, '取值 k', cdf ? '累积概率' : '点概率', ticks);
    let primary = '';
    if (cdf) {
      const pts = [[lo, 0]], knots = [];
      values.forEach((val, k) => { pts.push([k, k ? values[k - 1] : 0], [k, val]); knots.push(g.dot(k, val, ink, 1.8)); });
      pts.push([hi, values.at(-1)]);
      primary = g.path(pts, ink) + knots.join('');
    } else {
      const bar = Math.min(15, (g.X(1) - g.X(0)) * .58);
      primary = values.map((v, k) => `<rect x="${g.X(k) - bar / 2}" y="${g.Y(v)}" width="${bar}" height="${Math.max(0, g.Y(0) - g.Y(v))}" fill="${ink}"/>`).join('');
    }
    const overlay = s.approx ? g.path(values.map((_, k) => [k, approx(k)]), orange, '6 4') : '';
    chart = g.svg(primary + overlay);
    note = cdf ? '在整数处向上跳，跳幅等于该点概率。' : '每根柱的高度等于取到该整数的概率。';
    if (!bin) note += ` 图窗显示到 k = ${max}，更大取值仍有正概率。`;
    if (s.approx) note += ' 虚线连接逐个整数的连续性修正近似值。';
    tex = bin ? r`P(X=k)=\binom{n}{k}p^k(1-p)^{n-k}` : r`P(X=k)=e^{-\lambda}\frac{\lambda^k}{k!}`;
    steps = [
      bin ? 'n 次独立伯努利试验，每次成功概率固定为 p；可能成功 0 至 n 次。' : 'λ 是固定区间内的平均计数，取值为非负整数。作为泊松过程计数时，假设速率恒定且不交区间的增量独立。',
      '累积概率把所有不大于 k 的点概率相加。正态近似匹配原分布的均值与方差，将整数 k 对应到 k−0.5 和 k+0.5 之间。',
      equation(r`P(X=k)\approx \Phi\!\left(\frac{k+0.5-\mu}{\sigma}\right)-\Phi\!\left(\frac{k-0.5-\mu}{\sigma}\right)`),
      equation(r`P(X\le k)\approx \Phi\!\left(\frac{k+0.5-\mu}{\sigma}\right)`),
      bin ? '同时检查 np 与 n(1−p)。两者越大，分布通常越接近对称；靠近尾部时应优先计算精确概率。' : 'λ 小时分布右偏明显；增大 λ 后，标准化的泊松计数趋于标准正态。'
    ];
  } else {
    const lo = exp ? 0 : -12, hi = exp ? Math.max(4, 6 / s.rate) : 12;
    const yMax = cdf ? 1.04 : exact(exp ? 0 : mean) * 1.2;
    const g = plot(width, title, [lo, hi], yMax, '取值 x', cdf ? '累积概率' : '概率密度');
    chart = g.svg((cdf ? '' : g.area(exact, lo, hi, '#dcece1')) + g.line(exact, lo, hi, ink));
    note = cdf ? '在横轴 x 处读出曲线高度，即落在 x 左侧的概率。' : '曲线下区间面积给出概率。单点处的高度表示密度。';
    tex = exp ? r`f(x)=\lambda e^{-\lambda x},\quad F(x)=1-e^{-\lambda x}\quad(x\ge 0)` : r`f(x)=\frac{1}{\sqrt{2\pi}\sigma}\exp\!\left[-\frac{(x-\mu)^2}{2\sigma^2}\right]`;
    steps = exp ? ['以 λ 表示速率，平均等待时间为 1/λ。负数处密度和累积概率均为零。增大速率会把更多概率集中到较短的等待时间。'] : ['参数 σ 是标准差，方差为 σ²。均值控制中心，标准差控制离散程度。标准化后，累积概率为 Φ((x−μ)/σ)。'];
  }
  const items = [['', title]];
  if (discrete && s.approx) items.push(['orange', '连续性修正近似']);
  const task = bin ? '固定试验次数，把成功概率向 0.5 移动，观察柱形左右两侧的变化。' : discrete ? '增大平均次数 λ，观察偏斜的柱形与正态近似之间的距离。' : exp ? '提高速率 λ，观察等待时间的期望和分布形态。' : '先只改均值，再只改标准差，比较曲线中心和宽度。';
  return labView(figure(cdf ? '累积分布函数' : discrete ? '概率质量函数' : '概率密度函数', items, chart, note) +
    metrics([['均值 E(X)', fmt(mean)], ['方差 Var(X)', fmt(variance)], ['标准差', fmt(sd)]]),
    task, tex, steps);
}

const samplingFamilies = [['chi', 'χ² 分布'], ['t', 'Student t 分布'], ['f', 'F 分布']];
const alphaChoices = [[.10, '0.10'], [.05, '0.05'], [.025, '0.025'], [.01, '0.01']];
function samplingControls(s) {
  return select('distribution', '抽样分布', samplingFamilies, s.distribution) +
    range('df', s.distribution === 'f' ? '分子自由度 ν₁' : '自由度 ν', 2, 60, 1, s.df) +
    (s.distribution === 'f' ? range('df2', '分母自由度 ν₂', 4, 60, 1, s.df2) : '') +
    select('tail', '拒绝域', [['both', '双侧 · 等尾'], ['right', '单侧 · 右尾'], ['left', '单侧 · 左尾']], s.tail) +
    select('alpha', '显著性水平 α', alphaChoices, s.alpha) + toggle('normal', '对照标准正态密度', s.normal);
}
function samplingView(s, width) {
  const isT = s.distribution === 't', isF = s.distribution === 'f';
  const model = isT ? stats.studentt : isF ? stats.centralF : stats.chisquare;
  const nu = isF ? [s.df, s.df2] : [s.df];
  const pdf = x => model.pdf(x, ...nu);
  const quantile = p => model.inv(p, ...nu);
  const leftProb = s.tail === 'right' ? 0 : s.alpha / (s.tail === 'both' ? 2 : 1);
  const rightProb = s.tail === 'left' ? 0 : s.alpha / (s.tail === 'both' ? 2 : 1);
  const left = leftProb ? quantile(leftProb) : null;
  const right = rightProb ? quantile(1 - rightProb) : null;
  // Keep the view fixed when only α or the rejection direction changes.
  const hi = isT ? Math.max(4.1, quantile(.997)) : Math.max(s.normal ? 3.6 : 0, quantile(.997));
  const lo = isT ? -hi : s.normal ? -3.6 : 0;
  const mode = isT ? 0 : isF ? (s.df - 2) * s.df2 / (s.df * (s.df2 + 2)) : s.df - 2;
  const yMax = 1.16 * Math.max(pdf(mode), s.normal ? normal.pdf(0, 0, 1) : 0);
  const title = samplingFamilies.find(([id]) => id === s.distribution)[1];
  const g = plot(width, title + '的临界值与拒绝域', [lo, hi], yMax, '统计量 x', '概率密度');
  const minSupport = isT ? lo : 0;
  let drawing = '';
  if (left !== null) drawing += g.area(pdf, minSupport, left, '#efc7a9') + g.marker(left, orange);
  if (right !== null) drawing += g.area(pdf, right, hi, '#efc7a9') + g.marker(right, orange);
  if (s.normal) drawing += g.line(x => normal.pdf(x, 0, 1), lo, hi, muted, '2 5');
  drawing += g.line(pdf, minSupport, hi, ink, '', 450);
  const legendItems = [['', title], ['fill', '拒绝域']];
  if (s.normal) legendItems.push(['muted', '标准正态']);
  const limitText = [
    left !== null ? `x ≤ ${fmt(left)}` : '',
    right !== null ? `x ≥ ${fmt(right)}` : ''
  ].filter(Boolean).join(' 或 ');
  const readouts = [['拒绝域总概率', pct(s.alpha)]];
  if (left !== null) readouts.push([`左侧分位点 · ${pct(leftProb)}`, fmt(left)]);
  if (right !== null) readouts.push([`右侧分位点 · ${pct(1 - rightProb)}`, fmt(right)]);
  const tex = isT ? r`T=\frac{Z}{\sqrt{U/\nu}}\sim t(\nu)` : isF ?
    r`F=\frac{U/\nu_1}{V/\nu_2}\sim F(\nu_1,\nu_2)` : r`U=\sum_{i=1}^{\nu}Z_i^2\sim\chi^2(\nu)`;
  const conditions = isT ? 'Z 服从标准正态，U 服从自由度为 ν 的卡方分布，且二者独立。增大 ν，t 密度逐渐接近标准正态。' :
    isF ? 'U、V 是相互独立的卡方变量，自由度分别为 ν₁、ν₂。分子、分母分别除以自己的自由度后取比。' :
    'Z₁ 至 Zν 为相互独立的标准正态变量。它们的平方和始终非负。';
  return labView(figure('临界值与拒绝域', legendItems, g.svg(drawing), `拒绝条件为 ${limitText}。阴影随尾部延伸至分布边界，绘图区显示有限横轴。`) + metrics(readouts),
    `当前检验将 ${pct(leftProb)} 的概率分在左尾，${pct(rightProb)} 分在右尾。试着保持 α 不变，切换单双侧检验。`,
      tex, [conditions, '这里的 qₚ 按左侧累积概率定义，P(X ≤ qₚ) = p。使用上侧分位数表时，右侧尾面积为 1−p。', ...(s.normal ? ['灰色点线给出同一横轴上的 N(0,1) 密度，拒绝域始终使用当前抽样分布计算。'] : [])]);
}

// A reproducible stream of uniforms strictly between zero and one.
function uniformStream(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (((t ^ (t >>> 14)) >>> 0) + .5) / 4294967296;
  };
}
function simulateIntervals(s) {
  const draw = uniformStream(s.seed);
  return Array.from({ length: 50 }, () => {
    const sample = Array.from({ length: s.n }, () => s.theta * draw());
    const max = Math.max(...sample), moment = 2 * sample.reduce((a, b) => a + b, 0) / s.n;
    const upper = max / s.alpha ** (1 / s.n);
    return { sample, max, moment, upper, covered: max <= s.theta && s.theta <= upper };
  });
}
function estimateControls(s) {
  return range('n', '每组样本量 n', 3, 50, 1, s.n) +
    range('theta', '总体上界 θ', 1, 10, .5, s.theta) +
    select('alpha', '置信水平 1−α', [[.10, '90%'], [.05, '95%'], [.01, '99%']], s.alpha) +
    range('shown', '观察至第几组', 1, 50, 1, s.shown) +
    '<button class="lab-sim-btn" type="button" data-action="resample">重新抽取 50 组</button>';
}
function estimateView(s, width) {
  const groups = simulateIntervals(s), current = groups[s.shown - 1];
  const { max, moment, sample } = current;
  const upperTheta = Math.max(1.65 * s.theta, max * 1.6, moment * 1.2);
  const g = plot(width, '给定当前样本的相对似然与两种估计值', [0, upperTheta], 1.1, '候选上界 θ', '相对似然');
  const likelihood = theta => (max / theta) ** s.n;
  const body = g.line(() => 0, 0, max, ink) + g.line(likelihood, max, upperTheta, ink) +
    g.marker(moment, orange) + g.marker(max, ink, '2 4') +
    `<circle cx="${g.X(max)}" cy="${g.Y(0)}" r="3.2" fill="#fffef9" stroke="${ink}" stroke-width="1.5"/>` +
    g.dot(max, 1, ink, 3.5);
  const scaleMax = Math.max(s.theta * 1.1, ...groups.map(v => v.upper)) * 1.04;
  const ci = plot(width, '50组抽样中置信区间与总体真值的比较', [.25, 50.75], scaleMax, '抽样组号', '总体上界 θ', [1, 10, 20, 30, 40, 50]);
  const visible = groups.slice(0, s.shown), covered = visible.filter(row => row.covered).length;
  let intervals = ci.path([[.25, s.theta], [50.75, s.theta]], muted, '2 4', 1.6);
  visible.forEach((v, i) => {
    const color = v.covered ? ink : orange;
    const half = Math.min(3, (ci.X(2) - ci.X(1)) * .34), x = ci.X(i + 1);
    intervals += ci.path([[i + 1, v.max], [i + 1, v.upper]], color, v.covered ? '' : '2 2', i === s.shown - 1 ? 2.8 : 1.6);
    intervals += [v.max, v.upper].map(y => `<line x1="${x - half}" x2="${x + half}" y1="${ci.Y(y)}" y2="${ci.Y(y)}" stroke="${color}" stroke-width="1.4"/>`).join('');
  });
  return labView(figure(`第 ${s.shown} 组 · 相对似然`, [['', '相对似然'], ['orange', '矩估计']], g.svg(body),
    `实心点标出最大似然位置 M = ${fmt(max)}。取候选上界小于 M 时，样本中至少一项超出它的支持范围。`) +
    metrics([['矩估计 2x̄', fmt(moment)], ['最大似然估计 M', fmt(max)], ['样本量 n', s.n]]) +
    figure('重复抽样的置信区间', [['', '覆盖'], ['orange', '未覆盖'], ['muted', '真值 θ']], ci.svg(intervals),
      `${s.shown} 组中有 ${covered} 组覆盖 θ = ${fmt(s.theta)}，当前覆盖率 ${pct(covered / s.shown)}；名义置信水平 ${pct(1 - s.alpha)}。`),
    `每组从均匀总体 U[0, θ] 独立抽取 ${s.n} 个数。拖动观察组号可以逐组复看；当前随机种子为 ${s.seed}。`,
      r`\hat\theta_{\mathrm{MM}}=2\bar X,\qquad \hat\theta_{\mathrm{ML}}=M=\max_i X_i`,
      ['总体均值为 θ/2，用样本均值替换便得到矩估计。以闭区间支持定义密度：当候选 θ ≥ M 时，似然为 θ⁻ⁿ，随 θ 增大而减小；最大值在 M 处取得。纵轴以 L(M) 为单位。',
        equation(r`P_\theta(M\le m)=(m/\theta)^n,\quad 0\le m\le\theta`),
        '由于 M 总在真值下方，置信区间漏掉真值只会发生在它的上端点过小时。利用最大值的精确分布，可得下式。',
        equation(r`P_\theta\left(M\le\theta\le M\alpha^{-1/n}\right)=1-\alpha`),
        '固定总体及区间构造规则后重新抽样，各组区间围绕同一个真值变化。提高置信水平会抬高所有上端点。',
        `本组样本（显示到三位小数）<span class="lab-samples">${sample.map(x => fmt(x, 3)).join('，')}</span>。`]);
}

function powerControls(s) {
  return range('delta', '均值差 μ₁−μ₀', .05, 2, .05, s.delta) +
    range('n', '样本量 n', 4, 100, 1, s.n) +
    range('alpha', '显著性水平 α', .005, .2, .005, s.alpha);
}
function standardLower(z) {
  if (z >= -5) return normal.cdf(z, 0, 1);
  // Laplace's continued fraction for the Mills ratio avoids 1 - erf cancellation in the tail.
  const a = -z;
  let tail = 0;
  for (let k = 36; k >= 1; --k) tail = k / (a + tail);
  return Math.exp(-a * a / 2) / (Math.sqrt(2 * Math.PI) * (a + tail));
}
function powerView(s, width) {
  const se = 1 / Math.sqrt(s.n), cutoff = se * normal.inv(1 - s.alpha, 0, 1);
  const beta = standardLower((cutoff - s.delta) / se);
  const power = standardLower((s.delta - cutoff) / se);
  const lo = -1.75, hi = 3.75;
  const nullPDF = x => normal.pdf(x, 0, se), altPDF = x => normal.pdf(x, s.delta, se);
  const g = plot(width, '右侧检验的第一类错误与第二类错误', [lo, hi], nullPDF(0) * 1.18, '样本均值 x̄', '概率密度');
  const body = g.area(altPDF, lo, cutoff, '#f1c7a5') + g.area(nullPDF, cutoff, hi, '#a2d4bb') +
    g.line(nullPDF, lo, hi, ink, '', 340) + g.line(altPDF, lo, hi, orange, '6 4', 340) +
    g.marker(cutoff, '#40564a', '3 3');
  const powerDisplay = power === 1 && beta > 0 ? '≈ 1' : prob(power);
  return labView(figure('两种均值下的抽样分布', [['', 'H₀ · 均值 0'], ['orange', `H₁ · 均值 ${fmt(s.delta)}`]], g.svg(body),
    `虚竖线为临界均值 ${fmt(cutoff)}。线右的绿色面积为 α，线左的橙色面积为 β。横轴刻度保持固定。`) +
    metrics([['第一类错误 α', prob(s.alpha)], ['第二类错误 β', prob(beta)], ['检验功效 1−β', powerDisplay], ['均值标准误', fmt(se)]]),
    '已知总体标准差为 1，样本独立且来自正态总体。保持显著性水平和均值差不变，增大样本量，观察两个抽样分布的重叠如何改变。',
      r`c=\mu_0+z_{1-\alpha}\frac{\sigma}{\sqrt n},\qquad \text{reject }H_0\ \Longleftrightarrow\ \bar X\ge c`,
      ['H₀ 设 μ₀ = 0，备择方向为 μ > 0。滑杆选定一个具体 μ₁ 来计算该备择值处的功效。以 H₀ 的分布确定临界值 c，使右尾面积等于 α。',
        equation(r`\beta(\mu_1)=P_{\mu_1}(\bar X<c)=\Phi\!\left(\frac{c-\mu_1}{\sigma/\sqrt n}\right)`),
        'H₁ 成立时，仍落在临界值左边意味着漏掉真实的均值升高。临界值右侧在 H₁ 曲线下的面积则为检验功效。']);
}

const labs = {
  1: { state: { family: 'binomial', mode: 'density', n: 16, p: .35, lambda: 6, rate: 1, mean: 0, sigma: 1, approx: true }, controls: shapeControls, view: shapeView },
  2: { state: { distribution: 't', df: 8, df2: 16, tail: 'both', alpha: .05, normal: true }, controls: samplingControls, view: samplingView },
  3: { state: { theta: 5, n: 10, shown: 50, alpha: .05, seed: 24012 }, controls: estimateControls, view: estimateView },
  4: { state: { delta: .55, n: 16, alpha: .05 }, controls: powerControls, view: powerView }
};

export function mountLab(container, id) {
  const lab = labs[id];
  if (!lab) throw new RangeError('未知的实验编号');
  const state = { ...lab.state };
  const root = document.createElement('section');
  root.className = 'ps-lab';
  root.dataset.probLab = id;
  root.innerHTML = `<div class="lab-grid"><div class="lab-stage"><div class="lab-graphics"></div>
    <div class="lab-reading"><p class="lab-task"></p><div class="fold-group">
      <details class="fold-row" data-explanation><summary class="fold-summary"><span class="fold-label">展开推导与适用条件</span></summary>
        <div class="fold-panel"><div class="fold-body"></div></div></details>
    </div></div></div><div class="lab-controls" role="group" aria-label="实验参数"></div></div>`;
  container.replaceChildren(root);
  const stage = root.querySelector('.lab-stage'), controls = root.querySelector('.lab-controls');
  const graphics = stage.querySelector('.lab-graphics'), task = stage.querySelector('.lab-task');
  const body = stage.querySelector('.fold-body');
  let lastWidth, previousDerivation;
  function renderControls() {
    controls.innerHTML = '<h3>实验参数</h3>' + lab.controls(state);
  }
  function draw() {
    const innerPadding = window.matchMedia('(max-width: 740px)').matches ? 12 : 46;
    lastWidth = stage.clientWidth;
    const view = lab.view(state, lastWidth - innerPadding);
    graphics.innerHTML = view.graphics;
    task.textContent = view.task;
    if (view.derivation !== previousDerivation) {
      body.innerHTML = view.derivation;
      previousDerivation = view.derivation;
    }
  }
  controls.addEventListener('input', event => {
    const el = event.target;
    const key = el.dataset.field;
    if (!(key in state)) return;
    if (el.type === 'checkbox') state[key] = el.checked;
    else state[key] = typeof state[key] === 'number' ? Number(el.value) : el.value;
    if (el.type === 'range') el.closest('label').querySelector('output').value = fmt(state[key]);
    if (key === 'family' || key === 'distribution') {
      renderControls();
      controls.querySelector(`[data-field="${key}"]`).focus({ preventScroll: true });
    }
    draw();
  });
  controls.addEventListener('click', event => {
    if (!event.target.closest('[data-action="resample"]')) return;
    state.seed = (state.seed + 1) >>> 0;
    draw();
  });
  renderControls();
  draw();
  const observer = new ResizeObserver(() => {
    if (!root.isConnected) observer.disconnect();
    else if (lastWidth !== stage.clientWidth) draw();
  });
  observer.observe(stage);
  return () => observer.disconnect();
}
