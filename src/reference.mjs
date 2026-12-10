// The reference uses the upper-tail convention of the supplied lecture notes.
export const distributions = [
 ['伯努利','$X\\in\\{0,1\\},\\;0\\le p\\le1$','$p$','$p(1-p)$','$1-p+pe^t$','独立同参数之和为二项','一次成败'],
 ['二项','$n\\in\\mathbb N,\\;p\\in[0,1]$','$np$','$np(1-p)$','$(1-p+pe^t)^n$','相同 p，自由相加试验次数','固定次数的成功数'],
 ['泊松','$\\lambda>0$','$\\lambda$','$\\lambda$','$\\exp[\\lambda(e^t-1)]$','参数相加','固定时段内的计数'],
 ['几何','$k=1,2,\\ldots,\\;0<p\\le1$','$1/p$','$(1-p)/p^2$','$pe^t/[1-(1-p)e^t]$，$(1-p)e^t<1$','同 p 的独立和为负二项','第一次成功的试验序号'],
 ['超几何','$N>1,\\;M\\le N,\\;n\\le N$','$np,\\;p=M/N$','$np(1-p)(N-n)/(N-1)$','$\\sum_k e^{tk}\\binom Mk\\binom{N-M}{n-k}/\\binom Nn$','通常不封闭','有限总体不放回抽样'],
 ['均匀','$a<b$','$(a+b)/2$','$(b-a)^2/12$','$(e^{bt}-e^{at})/[(b-a)t]$，$M(0)=1$','两个标准均匀之和为三角分布','等密度取点'],
 ['指数','$\\lambda>0$，率参数','$1/\\lambda$','$1/\\lambda^2$','$\\lambda/(\\lambda-t),\\ t<\\lambda$','同率之和为 Gamma','等待时间、无记忆性'],
 ['Gamma','$a,\\lambda>0$，形状与率','$a/\\lambda$','$a/\\lambda^2$','$(1-t/\\lambda)^{-a},\\ t<\\lambda$','同率时形状相加','多个独立等待阶段'],
 ['正态','$\\mu\\in\\mathbb R,\\ \\sigma>0$','$\\mu$','$\\sigma^2$','$\\exp(\\mu t+\\sigma^2t^2/2)$','独立和仍正态，均值与方差相加','测量误差、均值近似'],
 ['卡方','$\\nu>0$','$\\nu$','$2\\nu$','$(1-2t)^{-\\nu/2},\\ t<1/2$','自由度相加','独立标准正态平方和'],
 ['Student t','$\\nu>0$','$0\\;(\\nu>1)$','$\\nu/(\\nu-2)\\;(\\nu>2)$','零点邻域无矩母函数','通常不封闭','正态均值、总体方差未知'],
 ['F','$d_1,d_2>0$','$d_2/(d_2-2)\\;(d_2>2)$','$\\frac{2d_2^2(d_1+d_2-2)}{d_1(d_2-2)^2(d_2-4)}\\;(d_2>4)$','零点邻域无矩母函数','通常不封闭；倒数交换自由度','两个独立方差的比较']
];
export const constructions = [
 ['标准化均值','正态总体；总体方差已知。','$Z=\\frac{\\bar X-\\mu}{\\sigma/\\sqrt n}\\sim N(0,1)$'],
 ['标准正态平方和','各项相互独立。','$\\sum_{i=1}^{k}Z_i^2\\sim\\chi^2(k)$'],
 ['样本方差','正态简单随机样本，均值未知。','$\\frac{(n-1)S^2}{\\sigma^2}\\sim\\chi^2(n-1)$'],
 ['正态与卡方之比','标准正态 Z 与卡方 U 相互独立。','$\\frac{Z}{\\sqrt{U/\\nu}}\\sim t(\\nu),\\quad U\\sim\\chi^2(\\nu)$'],
 ['学生化均值','正态样本，样本均值与样本方差独立。','$\\frac{\\bar X-\\mu}{S/\\sqrt n}\\sim t(n-1)$'],
 ['两卡方之比','两项独立，先分别除以各自自由度。','$\\frac{U/d_1}{V/d_2}\\sim F(d_1,d_2),\\quad U\\sim\\chi^2(d_1),\\ V\\sim\\chi^2(d_2)$']
];
export const cases = [
 {group:'单总体',target:'均值',variance:'方差已知',name:'单总体 Z',cond:'正态简单随机样本，已知总体标准差 σ。',est:'\\bar X',par:'\\mu',se:'\\sigma/\\sqrt n',law:'N(0,1)',q:'z'},
 {group:'单总体',target:'均值',variance:'方差未知',name:'单总体 t',cond:'正态简单随机样本，以样本标准差估计总体标准差。',est:'\\bar X',par:'\\mu',se:'S/\\sqrt n',law:'t(n-1)',q:'t'},
 {group:'单总体',target:'方差',variance:'均值未知',name:'单方差 χ²',cond:'独立正态样本，以样本均值为中心计算离差平方和。',par:'\\sigma^2',sum:'(n-1)S^2',law:'\\chi^2(n-1)',q:'\\chi^2'},
 {group:'单总体',target:'方差',variance:'均值已知',name:'已知均值的 χ²',cond:'独立正态样本，以已知总体均值为中心，保留 n 个自由度。',par:'\\sigma^2',sum:'\\sum_i(X_i-\\mu)^2',law:'\\chi^2(n)',q:'\\chi^2'},
 {group:'双总体',target:'均值差',variance:'双方差已知',name:'双总体 Z',cond:'两组独立正态样本，两个总体方差已知。',est:'\\bar X-\\bar Y',par:'\\mu_1-\\mu_2',se:'\\sqrt{\\sigma_1^2/n_1+\\sigma_2^2/n_2}',law:'N(0,1)',q:'z'},
 {group:'双总体',target:'均值差',variance:'未知但相等',name:'合并方差 t',cond:'两组独立正态样本且总体方差相等。$S_p^2=[(n_1-1)S_1^2+(n_2-1)S_2^2]/(n_1+n_2-2)$。',est:'\\bar X-\\bar Y',par:'\\mu_1-\\mu_2',se:'S_p\\sqrt{1/n_1+1/n_2}',law:'t(n_1+n_2-2)',q:'t'},
 {group:'双总体',target:'均值差',variance:'未知且不假定相等',name:'Welch 近似 t',cond:'两组独立样本，按近似自由度计算。令 $a=S_1^2/n_1,\\ b=S_2^2/n_2$，$\\nu=(a+b)^2/[a^2/(n_1-1)+b^2/(n_2-1)]$。',est:'\\bar X-\\bar Y',par:'\\mu_1-\\mu_2',se:'\\sqrt{a+b}',law:'t(\\nu)',q:'t',approx:true},
 {group:'双总体',target:'均值差',variance:'配对观测',name:'配对 t',cond:'同一对内先作差 $D_i=X_i-Y_i$；各对差值独立且为正态。',est:'\\bar D',par:'\\mu_D',se:'S_D/\\sqrt n',law:'t(n-1)',q:'t'},
 {group:'双总体',target:'方差比',variance:'独立正态样本',name:'方差比 F',cond:'两组独立正态样本，分子对应第一组的自由度。',par:'\\sigma_1^2/\\sigma_2^2',sum:'S_1^2/S_2^2',law:'F(n_1-1,n_2-1)',q:'F'}
];
export function decision(c,side){
 const q=a=>c.q+'_{'+a+'}';
 const upper=q('\\alpha/2'), lower=q('1-\\alpha/2'), dir=q('\\alpha'), left=q('1-\\alpha');
 const term=c.est?'\\dfrac{'+c.est+'-\\theta_0}{'+c.se+'}':'\\dfrac{'+c.sum+'}{\\theta_0}';
 const pivot='T='+term+(c.approx?'\\;\\dot\\sim\\;':'\\sim ')+c.law;
 const adj=k=>k+'\\,('+c.se+')', div=k=>'\\frac{'+c.sum+'}{'+k+'}';
 const ci=c.est?(side==='双侧'?c.est+'\\pm '+adj(upper):side==='右侧'?'['+c.est+'-'+adj(dir)+',+\\infty)':'(-\\infty,'+c.est+'+'+adj(dir)+']'):
 (side==='双侧'?'['+div(upper)+','+div(lower)+']':side==='右侧'?'['+div(dir)+',+\\infty)':'(0,'+div(left)+']');
 const rejection= side==='双侧'?'T<'+lower+'\\quad\\text{或}\\quad T>'+upper:side==='右侧'?'T>'+dir:'T<'+left;
 return {pivot,ci,rejection};
}

