"""Copy the selected lecture sections into a self-contained editable reading dataset."""
import json
import filecmp
import re
import shutil
from pathlib import Path

project = Path(__file__).resolve().parents[1]
materials = project.parents[1] / "003概率统计"
groups = [
    ("第一至五章", [(1,50,166),(2,167,263),(3,264,411),(4,412,516),(5,517,602)]),
    ("第六章", [(6,38,612)]),
    ("第七至八章", [(7,51,566),(8,567,791),(7,817,877)]),
]
# Reviewed replacements use the source's own line numbering so reader anchors
# still locate the original passage. Check an identifying fragment on reimport.
stat_edits = {
    54: ("区分概念", r"- **网页复核 · 术语**　$\hat\theta(X_1,\dots,X_n)$ 是估计量。将样本观测值代入得到的数值 $\hat\theta(x_1,\dots,x_n)$ 称为估计值。矩估计和最大似然估计都使用这一区分。"),
    98: ("支撑集", r"   支撑集依赖未知参数时，先由全部观测写出参数的可行范围。例如 $U[0,\theta]$ 要求 $\theta\ge x_{(n)}$。"),
    99: ("破题铁律", r"   - 分析可行范围内的似然：检查内部驻点、边界和单调性。支撑集依赖参数这一个条件不能决定最大值的位置。"),
    100: ("开区间细节", r"   - **网页复核 · 端点是否可取**　若密度含 $\mathbf{1}_{\{0<x<\theta\}}$，可行条件为 $\theta>x_{(n)}$。$\theta^{-n}$ 在该开区间只有上确界。若题设采用包含上端点的密度，则 $\theta=x_{(n)}$ 达到最大值。"),
    249: ("开区间", r"  矩方程 $E(X)=\theta/2=\overline X$ 给出 $\hat\theta_M=2\overline X$。本小问使用闭端点密度。"),
    253: ("右边界极限", r"  在 $\theta<x_{(1)}$ 上似然随 $\theta$ 严格增加，而在 $\theta=x_{(1)}$ 处按题给密度其值为零。"),
    254: ("X_{(1)}", r"  **网页复核 · 例 8B**　按此题的严格不等号，似然上确界在 $\theta\uparrow x_{(1)}$ 时逼近，故没有达到最大值的参数。若另用 $x\ge\theta$ 时密度为正的版本，则 $\hat\theta_{\mathrm{MLE}}=X_{(1)}$。"),
    280: ("单调递增", r"当 $k>0$，在可行整数 $N\ge r+s-k$ 中，若 $N<rs/k$ 则似然递增，若 $N>rs/k$ 则递减。"),
    282: ("两个并列", r"- **网页复核 · 整数与边界**　当 $rs/k$ 为整数，检查 $rs/k$ 和 $rs/k-1$，只保留满足 $N\ge r+s-k$ 的候选。若 $k=0$ 且两次捕捞数均为正，任意有限 $N$ 下似然小于一，随 $N\to\infty$ 趋于一，无有限 MLE。"),
    376: ("反而没有", r"   - **网页复核 · 思考题（1）**　用原 MLE 的均方误差减去修正估计的均方误差，差为 $\dfrac{2\theta^2}{(n+1)(n+2)}-\dfrac{\theta^2}{n(n+2)}=\dfrac{(n-1)\theta^2}{n(n+1)(n+2)}>0$（$n\ge2$）。因此去偏后的 $\hat\theta_3$ 均方误差更小。"),
    415: ("收敛速度", r"   **网页复核 · 比较尺度**　当 $n\ge3$，MLE 的均方误差 $2/n^2$ 小于矩估计的 $1/n$。这两个阶描述均方误差；取平方根后，均方根误差依次为 $\sqrt{2}/n$ 和 $1/\sqrt n$。"),
    502: ("P10", r"   **网页复核 · 例 17**　由十个原始观测得离差平方和 $864$。使用未舍入的 $t(9)$ 和 $\chi^2(9)$ 分位点，均值区间为 $[242.99096,257.00904]$，方差区间为 $[45.41926,319.95384]$。上文保留两位小数。"),
    553: ("10.886", r"""     $$\left[\frac{s_1^2/s_2^2}{F_{0.025}(4,5)},\ \frac{s_1^2/s_2^2}{F_{0.975}(4,5)}\right]\approx[0.15743,\ 10.89129].$$
     **网页复核 · 例 20B**　方差比为 $107/92$。用未提前舍入的上尾分位点 $7.38788575$ 和 $0.10678660$ 计算；若按题给表值 $7.39$ 和 $1/9.36$ 计算，得 $[0.1574,10.8861]$。"""),
    579: ("第一类错误", r"   | **$H_0$ 为真** | 未拒绝，概率 $1-P_\theta(\text{拒绝 }H_0)$ | 第一类错误，概率 $P_\theta(\text{拒绝 }H_0)\le\alpha$ |"),
    580: ("第二类错误", r"   | **备择真值为 $\theta_1$** | 第二类错误，概率 $\beta(\theta_1)=P_{\theta_1}(\text{未拒绝 }H_0)$ | 正确拒绝，功效 $1-\beta(\theta_1)$ |"),
    581: ("重要权衡", r"   - **网页复核 · 检验水平**　$\alpha$ 控制整个原假设参数集合上的第一类错误。对同一检验、固定样本量和备择真值，缩小嵌套拒绝域会使第二类错误概率不减。"),
    587: ("接受", r"     - 若 $p>\alpha$，则没有足够证据拒绝 $H_0$。"),
    589: ("完全等价", r"   **网页复核 · 检验与区间**　将同一套双侧检验对各个候选 $\theta_0$ 反演，所有未被拒绝的参数构成对应的置信区间。采用相同统计量、分尾规则和一致的端点约定时，有"),
    624: ("反之", r"- **网页复核 ·（B）选 D**　在 $0.05$ 水平拒绝意味着 $p\le0.05$。若 $p\le0.01$，降低水平后仍拒绝；若 $0.01<p\le0.05$，则未能拒绝。反过来，在 $0.05$ 水平未拒绝意味着 $p>0.05$，因此在 $0.01$ 水平也未拒绝。"),
    625: ("答案", r"- **网页复核 ·（C）**　记 $P_0$ 为题设原假设成立时的概率。在此精确检验中，$\alpha=P_0(|T|>\lambda)$，本小题指定的置信水平为 $\beta=P_0(|T|\le\lambda)=1-\alpha$。本章功效部分用 $\beta(\theta_1)$ 表示备择真值下未拒绝的概率；计算时应先指明取哪个分布。"),
    654: ("螺丝直径", r"> **题干（A · 例 9.10，网页复核）**　螺丝直径服从正态分布，历史方差为 $64$，当前均值与方差未知。抽取 $10$ 个，测得 $\bar x=575.2,\ s^2=68.16$。在 $\alpha=0.05$ 下检验当前方差是否等于 $64$。"),
    662: ("9.5850", r"  3. $9.5850$ 落在双侧临界点 $2.7004$ 与 $19.0228$ 之间，未能拒绝 $H_0$；样本尚不足以说明方差发生变化。"),
    718: ("中心极限定理", r"在伯努利总体中令 $\hat p=k/n$。若独立样本量足够大，且 $np_0$、$n(1-p_0)$ 均足够大，则在原假设的边界 $p=p_0$ 处有以下近似分布。单侧检验也用该边界计算临界值。"),
    723: ("置信区间", r"> - **网页复核 · 区间的标准误**　常规 Wald 近似区间用 $\hat p$ 估计标准误。若选用 Wilson 得分区间，应反解得分检验的不等式，其表达式不同。"),
    788: ("均匀", r"4. **判别结论**　$4.50<11.0705$，未能拒绝 $H_0$。此次掷骰数据不足以显示各面的概率与均匀分布存在差异。"),
    857: ("取对数", r"  **网页复核 · 参数范围**　以下驻点公式适用于 $0<\sum_i x_i<nm$。若样本全为零或全为 $m$，在本题的开区间 $0<p<1$ 内没有最大似然估计。对非边界样本取对数求导："),
    872: ("无偏估计", r"   **网页复核 · 原卷第 8 题**　若要估计一般未知均值 $\mu$，只有 $T_1,T_2$ 对一切 $\mu$ 无偏。原整理卷将总体均值写作 $0$；按其字面取 $\mu=0$，三个统计量的期望均为零。$D(T_3)=2\sigma^2/3$，两种口径下题列估计均以 $T_2$ 方差最小。"),
}
chapters = {i: [] for i in range(1, 9)}
for prefix, spans in groups:
    file = next(materials.glob(prefix + "*.md"))
    lines = file.read_text().splitlines()
    for chapter, start, end in spans:
        section = None
        for n, line in enumerate(lines[start-1:end], start):
            if prefix == "第一至五章" and n == 60 and "减法公式" in line:
                line = r"   - **减法公式 · 网页复核**　$P(A-B)=P(A)-P(A\cap B)$。要进一步写成 $P(A)-P(B)$，充要条件为 $P(B-A)=0$；$B\subseteq A$ 是常见的充分条件。"
            if prefix == "第一至五章" and n == 533:
                line = "1. **林德伯格–列维（Lindeberg–Lévy）中心极限定理**："
            if prefix == "第六章" and n == 568:
                # One row label plus ten order statistics.
                line = line.replace(r"\begin{array}{rrrrrrrrrr}", r"\begin{array}{lrrrrrrrrrr}")
            if prefix == "第七至八章" and n in stat_edits:
                anchor, replacement = stat_edits[n]
                if anchor not in line:
                    raise ValueError(f"复核条目在原讲义第 {n} 行失去匹配，请检查来源版本。")
                line = replacement
            heading = re.match(r"^(#{2,4})\s+(.+)$", line)
            if heading:
                level, title = heading.groups()
                section = {"id":f"c{chapter}-l{n}", "level":len(level), "title":title,
                           "source":file.name, "line":n, "body":""}
                chapters[chapter].append(section)
            elif section and line.strip() != "---":
                line = re.sub(r"\[([^\]]+)\]\(file:[^)]+\)",r"\1",line)
                line = re.sub(r"\[!(?:WARNING|NOTE|TIP|IMPORTANT|CAUTION)\]\s*", "", line)
                line = line.replace("无限总体抽样总是不放回抽样；有限总体严格需放回抽样才是简单随机样本，但当总体容量", "简单随机样本要求独立同分布；对有限总体按个体等概率独立抽取可用有放回抽样。当总体容量")
                section["body"] += line + "\n"
for blocks in chapters.values():
    for b in blocks:
        b['body'] = b['body'].strip()
(project/'data/chapters.json').write_text(json.dumps(chapters, ensure_ascii=False, indent=2))
dest = project/'public/homework'
dest.mkdir(exist_ok=True, parents=True)
for i, pic in enumerate(sorted((materials/'第四次概统作业').rglob('*.jpg')),1):
    target = dest/f"hw4-{i}.jpg"
    if not target.exists() or not filecmp.cmp(pic, target, shallow=False):
        shutil.copyfile(pic, target)

