"""Independent exact and numerical checks for the probability exam questions."""

from itertools import product
import math
import re

import sympy as s
from scipy import stats

# Each answer includes its supported domain and the exact position of each checked result.
ANSWER_FORMAT = {
    'P01': '条件概率为 $@0@$，全概率为 $@1@$。',
    'P02': '当 $y>0$ 时，$f_Y(y)=@0@$，其余处可取零。$\\rho_{X,Y}=@1@$，故二者不相关。',
    'P03': '按 $(-1,-1),(-1,1),(1,-1),(1,1)$ 顺序，概率为 $@0@,\\ @1@,\\ @2@,\\ @3@$。$X,Y$ 不独立。',
    'P04': '$c=@0@$。在 $x,y>0$ 时，$f_{X\\mid Y}(x\\mid y)=@1@$，$f_{Y\\mid X}(y\\mid x)=@2@$。相应变量在支持外时密度为零。$z>0$ 时 $f_Z(z)=@3@$，其余处为零。',
    'P05': '$P(|S|>20)\\le @0@$。正态近似的阈值为 $10\\Phi^{-1}(0.95)\\approx @1@$。',
    'P06': '按所问顺序分别为 $@0@,\\ @1@,\\ @2@,\\ @3@,\\ @4@,\\ @5@,\\ @6@$。',
    'P07': '$k=@0@$。$|x|\\le1$ 时 $f_X(x)=@1@$，其余处为零。此范围内若 $|y|\\le1$，则 $f_{Y\\mid X}(y\\mid x)=@2@$，否则为零。$X,Y$ 不独立。',
    'P08': '切比雪夫保证所需 $n\\ge @0@$。按中心极限定理近似，$n\\ge @1@$。',
    'P09': '$\\Omega=\\{(1,2),(1,4),(3,2),(3,4)\\}$。$X=3,5,7$ 的概率依次为 $@0@,\\ @1@,\\ @2@$。以 $3,5,7$ 分成从左到右的四段，$F_X$ 的值为 $0,\\ @0@,\\ @3@,\\ 1$，各跳点归入右段。',
    'P10': '通过的概率为 $@0@$。已通过者为一级的概率为 $@1@$。',
    'P11': '当 $y>0$ 时 $f_Y(y)=@0@$。其余处可取零。',
    'P12': '下界为 $@0@$。中心极限定理给 $2\\Phi(2)-1\\approx @1@$。',
    'P13': '$C=@0@$。$|x|\\le1$ 时 $f_X(x)=@1@$。$0\\le y\\le1$ 时 $f_Y(y)=@2@$。两边缘在各自区间外为零。$\\rho=@3@$，$X,Y$ 不独立。',
    'P14': '先手获胜概率为 $@0@$。平均投掷次数为 $@1@$。',
    'P15': '系统正常概率为 $@0@$，系统正常时开关在 A 的概率为 $@1@$。',
    'P16': '当 $0<y<1$ 时 $f_Y(y)=@0@$，其余处可取零。',
    'P17': '利用整数性所得下界为 $@0@$。连续性修正的正态近似为 $2\\Phi(19/6)-1\\approx @1@$。',
    'P18': '$C=@0@$。各自在 $(0,1)$ 内有 $f_X(x)=@1@$，$f_Y(y)=@2@$，$f_Z(z)=@3@$，支持外均为零。$\\operatorname{Cov}(X,Y)=@4@$，故不独立。',
    'P19': 'O 型概率为 $@0@$。独立配对时夫妻均为 A 型的概率为 $@1@$。已知 Rh 阴性时为 B 型的概率为 $@2@$。',
    'P20': '曾有事故的概率为 $@0@$。已知曾有事故时为女驾驶员的概率为 $@1@$。',
    'P21': '依次为 $@0@,\\ @1@,\\ @2@,\\ @3@$。',
    'P22': '$C=@0@$。$F_X(x)$ 在 $x<-1$、$-1\\le x<1$、$x\\ge1$ 三段依次为 $0,\\ @1@,\\ 1$。$1<y<2$ 时 $f_Y(y)=@2@$，其余处可取零。',
    'P23': '两行联合概率（$X$ 依次取 $0,1,2$）为 $(@0@,@1@,@2@)$、$(@3@,@4@,@5@)$。$X$ 各有 $@6@$，$Y$ 各有 $@7@$。给定 $Y=2$ 时，概率为 $(@8@,@9@,@10@)$。$\\rho=@11@$，两者不独立。',
    'P24': '正品概率为 $@0@$。已知正品时甲厂的后验概率为 $@1@$。',
    'P25': '$P(X=0)=@0@$，$P(X=1)=@1@$。$F_X(x)$ 在 $x<0$、$0\\le x<1$、$x\\ge1$ 上分别为 $0,\\ @0@,\\ 1$。',
    'P26': '$f_Y(y)=@0@,\\quad y\\in\\mathbb R$。',
    'P27': '$C=@0@$。边缘密度在各自的 $[-1,1]$ 上为 $f_X(x)=@1@$、$f_Y(y)=@2@$，$f_{X\\mid Y}(x\\mid0)=@3@$（$|x|\\le1$）。上述密度支持外为零。$\\rho=@4@$，两者不独立。',
    'P28': '在 $0,1,4,9$ 处的概率依次为 $@0@,\\ @1@,\\ @2@,\\ @3@$。$EY=@4@$，$DY=@5@$。',
    'P29': '$F_Y$ 在 $y\\le0,\\ 0<y\\le4,\\ 4<y\\le9,\\ y>9$ 四段为 $0,\\ @0@,\\ @1@,\\ 1$。两内段的密度为 $@2@,\\ @3@$，其余处可取零。',
    'P30': '$X$ 三个概率为 $@0@,@1@,@2@$，$Y$ 四个概率均为 $@3@$。二者不独立。$Z=-3,-1,0,2,3$ 对应概率为 $@4@,@5@,@6@,@7@,@8@$。条件分布依次为 $@9@,@10@,@11@,@12@$。',
    'P31': '$z>0$ 时 $F_Z(z)=@0@$，$f_Z(z)=@1@$。$z\\le0$ 时分布函数与密度均可取零。',
    'P32': '所求 $D(X+Y), EU, DU, EV$ 依次为 $@0@,\\ @1@,\\ @2@,\\ @3@$。',
    'P33': '零点质量为 $@0@$，正半轴的连续部分密度为 $@1@$，负半轴概率为零。$P(\\text{绿灯}\\mid X<10)=@2@$。',
    'P34': '$F_Z(z)$ 在 $z<-1,\\ -1\\le z<1,\\ z\\ge1$ 三段依次为 $@0@,\\ @1@,\\ @2@$。',
    'P35': '下界为 $@0@$。中心极限定理给 $2\\Phi(1.5)-1\\approx @1@$。',
    'P36': '$U\\sim N(0,@0@)$，$V\\sim N(0,@1@)$，$\\operatorname{Cov}(U,V)=@2@$，故相互独立。',
    'P37': '正确。对任意 $B$，联合概率与边缘乘积之差为 $@0@$。',
    'P38': '错误。此例 $P(B)=@0@$、$P(A\\mid B)=@1@$，而 $A\\cap B\\ne\\varnothing$。',
    'P39': '错误。此反例有 $G(0)=@0@$，$G(0+)=@1@$。',
    'P40': '阳性概率为 $@0@$。已知阳性时带菌的概率为 $@1@$。',
    'P41': '当 $0<y<1$ 时 $f_Y(y)=@0@$。当 $1\\le y<2$ 时 $f_Y(y)=@1@$。其余处可取零。',
    'P42': r'近似概率为 $1-\Phi(1/3)\approx @0@$。',
    'P43': '一个儿子未患病的概率为 $@0@$。已知两个儿子均未患病时，女王携带基因的概率为 $@1@$。',
}

Q = s.Rational
x, y, z, p, t = s.symbols('x y z p t', real=True)
sigma, lambda_A, lambda_B = s.symbols('sigma lambda_A lambda_B', positive=True)
SYMBOLS = {str(var): var for var in (x, y, z, p, t, sigma, lambda_A, lambda_B)}


def integrate(expr, var, low, high):
    return s.integrate(expr, (var, low, high))


def normalize(expr, *bounds):
    """Recover the unknown scale from the unscaled joint or marginal density."""
    return 1 / s.integrate(expr, *bounds)


def expectation(table, f):
    return sum(mass * f(*outcome) for outcome, mass in table.items())


def mixture(weights, probabilities, target):
    joint = [w * prob for w, prob in zip(weights, probabilities)]
    return [sum(joint), joint[target] / sum(joint)]


def quadrature(table, f):
    mean = expectation(table, f)
    variance = expectation(table, lambda *row: (f(*row) - mean)**2)
    return mean, variance


def normal_mass(zscore):
    return stats.norm.cdf(zscore) - stats.norm.cdf(-zscore)


def calc_P01():
    masses = [s.binomial(2, i) * p**i * (1-p)**(2-i) for i in range(3)]
    partial = [integrate(Q(1, i+1), x, 0, 1) for i in range(3)]
    return [partial[-1], sum(a*b for a,b in zip(masses, partial))]


def calc_P02():
    # Integrate/differentiate the Gaussian CDF on the two square-root branches.
    density = s.exp(-x**2/4) / (2*s.sqrt(s.pi))
    positive_y = s.Symbol('v', positive=True)
    cdf = integrate(density, x, -s.sqrt(positive_y), s.sqrt(positive_y))
    covariance = integrate(x**3*density, x, -s.oo, s.oo)
    assert integrate(x*density, x, -s.oo, s.oo) == 0
    return [s.diff(cdf, positive_y).subs(positive_y, y), covariance]


def calc_P03():
    masses = [integrate(s.exp(-z), z, low,high) for low,high in [(0,1),(1,2),(2,s.oo)]]
    assert (masses[0]*masses[2]).is_positive  # Impossible (-1,1) has positive marginal product.
    return [masses[0], 0, masses[1], masses[2]]


def calc_P04():
    base = (x+y)*s.exp(-x-y)
    c = normalize(base,(y,0,s.oo),(x,0,s.oo))
    f = c*base
    mx, my = integrate(f,y,0,s.oo), integrate(f,x,0,s.oo)
    sum_density = integrate(f.subs(y,z-x),x,0,z)
    assert s.simplify(integrate(sum_density,z,0,s.oo)-1) == 0
    return [c, f/my, f/mx, sum_density]


def calc_P05():
    var = 1200*integrate(x**2,x,-Q(1,2),Q(1,2))
    return [var/20**2, math.sqrt(var)*stats.norm.ppf(.95)]


def calc_P06():
    table = {triple:Q(1,27) for triple in product((1,2,3),repeat=3)}
    single = lambda i,j,k:i
    total = lambda i,j,k:i+j+k
    multiplied = lambda i,j,k:i*j*k
    ex,vx = quadrature(table,single)
    eu,vu = quadrature(table,total)
    ev = expectation(table,multiplied)
    cov = expectation(table,lambda i,j,k:(i+j+k-eu)*(i*j*k-ev))
    return [ex,expectation(table,lambda i,j,k:i**2),vx,eu,vu,ev,cov]


def calc_P07():
    base = x**2+y**2
    c = normalize(base,(x,-1,1),(y,-1,1))
    fx = integrate(c*base,y,-1,1)
    fy = integrate(c*base,x,-1,1)
    assert (c*base-fx*fy).subs({x:0,y:0}) != 0  # Continuous on a neighborhood.
    return [c,fx,c*base/fx]


def calc_P08():
    var, eps, alpha = Q(1,25),Q(1,10),Q(1,20)
    n_min = s.ceiling(var/(alpha*eps**2))
    n_clt = math.ceil(float(var/eps**2)*stats.norm.isf(float(alpha)/2)**2)
    return [n_min,n_clt]


def calc_P09():
    sums = [a+b for a,b in product((1,3),(2,4))]
    mass = [Q(sums.count(k),len(sums)) for k in sorted(set(sums))]
    return mass+[sum(mass[:2])]


def calc_P10():
    return mixture([Q(n,20) for n in (4,8,6,2)],[Q(i,10) for i in (9,7,5,2)],0)


def calc_P11():
    cdf = s.atan(x)/s.pi+Q(1,2)
    return [s.diff(cdf.subs(x,y)-cdf.subs(x,-y),y)]


def calc_P12():
    sem = Q(1,5)/s.sqrt(100)
    threshold = Q(4,100)
    return [1-(sem/threshold)**2, normal_mass(float(threshold/sem))]


def calc_P13():
    c = normalize(y,(x,y-1,1-y),(y,0,1))
    f = c*y
    fx,fy=integrate(f,y,0,1-s.Abs(x)),integrate(f,x,y-1,1-y)
    ex = s.integrate(x*f,(x,y-1,1-y),(y,0,1))
    exy = s.integrate(x*y*f,(x,y-1,1-y),(y,0,1))
    assert ex == exy == 0
    assert (fx*fy).subs({x:Q(3,4),y:Q(3,4)})>0  # A point outside the support, and a neighborhood.
    return [c,fx,fy,exy]


def calc_P14():
    k = s.Symbol('k',integer=True,nonnegative=True)
    fail=Q(5,6)
    return [s.summation((1-fail)*fail**(2*k),(k,0,s.oo)),
            s.summation((k+1)*(1-fail)*fail**k,(k,0,s.oo))]


def calc_P15():
    states = list(product((0,1),repeat=2))
    parallel = Q(sum(any(pair) for pair in states),len(states))
    series = Q(sum(all(pair) for pair in states),len(states))
    return mixture([Q(4,5),Q(1,5)],[parallel,series],0)


def calc_P16():
    cdf = integrate(Q(1,2),x,-s.sqrt(y),s.sqrt(y))
    return [s.diff(cdf,y)]


def calc_P17():
    mean,var = stats.binom.stats(100,.1,moments='mv')
    sd = math.sqrt(var)
    lower = 1-s.Rational(str(var))/(20-int(mean))**2
    area = stats.norm.cdf((19.5-mean)/sd)-stats.norm.cdf((0.5-mean)/sd)
    return [lower,area]


def calc_P18():
    limits = ((y,0,1-x),(x,0,1))
    c = normalize(x,*limits)
    f = c*x
    moment = lambda expr:s.integrate(f*expr,*limits)
    cov = moment(x*y)-moment(x)*moment(y)
    assert cov != 0
    return [c,integrate(f,y,0,1-x),integrate(f,x,0,1-y),integrate(f,x,0,z),cov]


def calc_P19():
    data = s.Matrix([[34,9,4,38],[6,2,1,6]])/100
    return [sum(data[:,3]),sum(data[:,0])**2,data[1,1]/sum(data[1,:])]


def calc_P20():
    return mixture([Q(7,10),Q(3,10)],[Q(2,100),Q(1,100)],1)


def calc_P21():
    moment = lambda expr:integrate(expr/5,t,0,5)
    mean,var=moment(t),moment(t**2)-moment(t)**2
    u=2*t-1
    return [mean,var,moment(u),moment(u**2)-moment(u)**2]


def calc_P22():
    c = normalize(x**2,(x,-1,1))
    fx = integrate(c*t**2,t,-1,x)
    fy = s.diff(integrate(c*t**2,t,1-y,y-1),y)
    return [c,fx,fy]


def calc_P23():
    a, b, c = s.symbols('a b c')
    top = [Q(1,4),a,b]
    bottom = [Q(1,12),Q(1,3),c]
    params=s.solve([sum(top)-Q(1,2),sum(bottom)-Q(1,2),a+bottom[1]-Q(1,3)],(a,b,c))
    rows=s.Matrix([top,bottom]).subs(params)
    table={(i,2*j):rows[j,i] for i in range(3) for j in range(2)}
    ex=expectation(table,lambda i,j:i)
    ey=expectation(table,lambda i,j:j)
    cov=expectation(table,lambda i,j:(i-ex)*(j-ey))
    assert sum(rows[:,1])*sum(rows[0,:]) != rows[0,1]
    assert len(set(sum(rows[:,i]) for i in range(3)))==1 and sum(rows[0,:])==sum(rows[1,:])
    return [*rows,sum(rows[:,0]),sum(rows[0,:]),*[v/sum(bottom).subs(params) for v in rows[1,:]],cov]


def calc_P24():
    faults=[Q(1,10),Q(1,20),Q(3,10)]
    return mixture([Q(5,10),Q(4,10),Q(1,10)],[1-rate for rate in faults],0)


def calc_P25():
    return [s.binomial(1,k)*s.binomial(4,2-k)/s.binomial(5,2) for k in (0,1)]


def calc_P26():
    cdf=Q(1,2)+s.atan(x)/s.pi
    return [s.diff(1-cdf.subs(x,(1-y)**3), y)]


def calc_P27():
    # Integrating |x| horizontally on [-a,a] gives a².
    a=s.Symbol('a',positive=True)
    horizontal=2*integrate(x,x,0,a)
    unscaled=horizontal.subs(a,s.sqrt(1-y**2))
    c=normalize(unscaled,(y,-1,1))
    fx=integrate(c*s.Abs(x),y,-s.sqrt(1-x**2),s.sqrt(1-x**2))
    fy=c*unscaled
    # EX = EXY = 0 by oddness in x. Demonstrate on each horizontal slice.
    for factor in (1,y):
        assert s.simplify(integrate(factor*x*(-x),x,-a,0)+integrate(factor*x*x,x,0,a))==0
    assert (fx*fy).subs({x:Q(9,10),y:Q(9,10)})>0
    return [c,fx,fy,c*s.Abs(x)/fy.subs(y,0),0]


def calc_P28():
    xx = [-2,-1,0,1,3]
    prob = [Q(i,10) for i in [1,2,3,2,2]]
    pmf={}
    for val,mass in zip(xx,prob):
        key=(val-1)**2
        pmf[key]=pmf.get(key,0)+mass
    first=sum(val*mass for val,mass in pmf.items())
    return [*[pmf[k] for k in [0,1,4,9]],first,sum((val-first)**2*mass for val,mass in pmf.items())]


def calc_P29():
    a=integrate(Q(1,5),x,-s.sqrt(y),s.sqrt(y))
    b=integrate(Q(1,5),x,-s.sqrt(y),2)
    density1,density2=s.diff(a,y),s.diff(b,y)
    assert integrate(density1,y,0,4)+integrate(density2,y,4,9)==1
    return [a,b,density1,density2]


def calc_P30():
    m=s.Matrix([[1,1,0,2],[0,2,1,0],[2,0,2,1]])/12
    rows=[sum(m[i,:]) for i in range(3)]
    cols=[sum(m[:,i]) for i in range(4)]
    mass={}
    for i,j in product(range(3),range(4)):
        k=(i-1)*j
        mass[k]=mass.get(k,0)+m[i,j]
    assert len(set(cols))==1 and m[1,0]!=rows[1]*cols[0]
    return [*rows,cols[0],*[mass[k] for k in [-3,-1,0,2,3]],*[v/rows[2] for v in m[2,:]]]


def calc_P31():
    cdf=integrate(lambda_A*s.exp(-lambda_A*x),x,0,z)*integrate(lambda_B*s.exp(-lambda_B*y),y,0,z)
    return [cdf,s.diff(cdf,z)]


def calc_P32():
    cov=Q(-1,5)*s.sqrt(9*36)
    c=s.Matrix([[9,cov],[cov,36]])
    means=s.Matrix([2,4])
    scale=s.Matrix([2,-5])
    return [sum(c),scale.dot(means)-3,(scale.T*c*scale)[0],s.trace(c)+means.dot(means)]


def calc_P33():
    green,red=Q(1,5),Q(4,5)
    rate=Q(1,10)
    positive_density=red*rate*s.exp(-rate*x)
    return [green,positive_density,green/(green+integrate(positive_density,x,0,10))]


def calc_P34():
    neg=integrate(s.exp(-x**2/2)/s.sqrt(2*s.pi),x,-s.oo,0)
    mixed=2*neg*(1-neg)
    return [0,mixed,mixed+neg**2+(1-neg)**2]


def calc_P35():
    mean=90000*Q(1,5)
    var=mean*(1-Q(1,5))
    half=18180-mean
    return [1-var/half**2,normal_mass(float(half/s.sqrt(var)))]


def calc_P36():
    cov=s.Matrix([[1,-Q(1,2)],[-Q(1,2),1]])*sigma**2
    transform=s.Matrix([[1,1],[1,-1]])
    result=transform*cov*transform.T
    return [result[0,0],result[1,1],result[0,1]]


def calc_P37():
    b = s.Symbol('prob_B',nonnegative=True)
    # The decomposition B = (A ∩ B) ∪ (Aᶜ ∩ B) has a null second component.
    intersection=b-0
    return [s.simplify(intersection-1*b)]


def calc_P38():
    pb=integrate(s.Integer(1),x,0,1)
    intersection=integrate(s.Integer(1),x,Q(1,2),Q(1,2))
    assert s.FiniteSet(Q(1,2)).intersect(s.Interval(0,1)) != s.EmptySet
    return [pb,intersection/pb]


def calc_P39():
    # Use the exact limits on either side of the atom at zero.
    cdf=s.Piecewise((0,x<0),(1,True))
    g=1-cdf.subs(x,-x)
    h=s.Symbol('h',positive=True)
    return [g.subs(x,0),s.limit(g.subs(x,h),h,0,dir='+')]


def calc_P40():
    return mixture([Q(1,10),Q(9,10)],[Q(95,100),Q(20,100)],0)


def calc_P41():
    low=integrate(Q(1,3),x,-y,y)
    high=integrate(Q(1,3),x,-1,y)
    return [s.diff(low,y),s.diff(high,y)]


def calc_P42():
    return [stats.norm.sf(120-100, loc=0, scale=math.sqrt(100*6**2))]


def calc_P43():
    weights = [Q(1,2),Q(1,2)]
    healthy = [Q(1,2),s.Integer(1)]
    one = mixture(weights, healthy, 0)[0]
    both, posterior = mixture(weights, [v**2 for v in healthy], 0)
    assert both != one**2
    return [one, posterior]


def verify(item):
    """Check every displayed final value against the independent model of the original exam item."""
    key = item['id']
    actual = globals()['calc_'+key]()
    recorded = [s.sympify(raw,locals=SYMBOLS) for raw in item['checks']]
    if len(actual)!=len(recorded):
        raise AssertionError(f'{key}: answer length')
    for index,(expected, derived) in enumerate(zip(recorded,actual)):
        if isinstance(expected,s.Float):
            passed=math.isclose(float(derived),float(expected),abs_tol=5e-8,rel_tol=0)
        else:
            passed=s.simplify(expected-derived)==0
        if not passed:
            raise AssertionError(f'{key}.{index+1}: {expected} != {derived}')

    def substitute(match):
        expr=recorded[int(match[1])]
        return str(expr).rstrip('0') if isinstance(expr,s.Float) else s.latex(expr,fold_frac_powers=False)

    visible=re.sub(r'@(\d+)@',substitute,ANSWER_FORMAT[key])
    if visible != item['answer']:
        raise AssertionError(f'{key}: displayed answer differs from checked result')
    if 'numeric' in item:
        target = item['numeric']
        if len(actual) != 1 or not math.isclose(float(actual[0]), target['value'], abs_tol=5e-8):
            raise AssertionError(f'{key}: numeric grading and computed result differ')
    if key in ('P37','P38','P39'):
        if item['choices'][item['correctIndex']] != ('正确' if key=='P37' else '错误'):
            raise AssertionError(f'{key}: incorrect grading option')
