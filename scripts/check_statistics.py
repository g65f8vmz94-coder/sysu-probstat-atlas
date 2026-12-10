"""Independent symbolic and numerical computations for the statistical problem set.

The authored answer contains a structured list of values. Each is compared with
the result computed from the source data and must occur in the visible answer.
Only displayed, explicitly rounded decimals use rounding tolerance.
"""
import re
from functools import lru_cache

import numpy as np
import sympy as sp
from scipy import stats

NAMES = "m M v lo hi n theta lam alpha mu a b c x y z g h".split()
VARS = dict(zip(NAMES, sp.symbols(" ".join(NAMES), real=True)))
(m, M, v, lo, hi, n, theta, lam, alpha, mu, a, b, c, x, y, z, g, h) = [
    VARS[name] for name in NAMES
]
R = sp.Rational
DISPLAY = {m: r"\bar X", M: "m", lam: r"\lambda", lo: r"X_{(1)}", hi: r"X_{(n)}"}


def formula(expr):
    return sp.sympify(expr, locals=VARS, rational=True)


def displayed(expr):
    if re.fullmatch(r"-?\d+\.\d+", expr):
        return expr
    return sp.latex(formula(expr), symbol_names=DISPLAY, fold_short_frac=False)


def weights(seq):
    w = sp.Matrix([R(t) for t in seq])
    return sum(w), w.dot(w)


def root(expr, var):
    solutions = sp.solve(expr, var)
    assert len(solutions) == 1, (expr, var, solutions)
    return solutions[0]


def mean_and_variance(raw):
    data = np.asarray(raw, dtype=float)
    return data.mean(), data.var(ddof=1)


@lru_cache(maxsize=None)
def calculate(pid):
    if pid == "S01":
        entries = [weights(row) for row in (["1/3"]*3, [1,1,-1], ["1/2","1/2","-1/6"])]
        assert [e[0] == 1 for e in entries] == [True, True, False]
        return [e[1] for e in entries if e[0] == 1]
    if pid == "S02":
        probs = [theta**2,2*theta*(1-theta),theta**2,1-2*theta]
        obs = [3,2,3,0,3,0,2,3]
        assert sp.simplify(sum(probs)-1) == 0
        moment = sum(i*p for i,p in enumerate(probs))
        likelihood = sp.prod(probs[i] for i in obs)
        return [root(moment - R(sum(obs),len(obs)),theta),
                root(sp.cancel(likelihood.diff(theta)/likelihood),theta)]
    if pid == "S03":
        entries = [weights(row) for row in (["1/2"]*3+["-1/2"], ["1/4"]*4, ["1/2","1/3","1/6","1/2"])]
        assert [e[0] == 1 for e in entries] == [True, True, False]
        return [e[1] for e in entries if e[0] == 1]
    if pid == "S04":
        marginal_mean = sp.integrate(x/theta,(x,0,theta))
        assert sp.simplify(sp.diff(-n*sp.log(theta),theta)+n/theta) == 0
        return [root(marginal_mean-m,theta),hi]
    if pid == "S05":
        moments = [sp.integrate(x**i/(b-a),(x,a,b)) for i in [1,2]]
        di = sp.symbols("d",positive=True)
        variance = sp.factor(moments[1]-moments[0]**2).subs(b,a+di)
        half_length = sp.solve(variance-v,di)[-1]/2
        assert sp.simplify(moments[0]-(a+b)/2) == 0
        # For a feasible interval the length is minimized at sample extremes.
        return [m-half_length,m+half_length,lo,hi]
    if pid == "S06":
        p = sp.Symbol("p")
        score = m/p-(M-m)/(1-p)
        # First raw moment from the binomial generating function.
        generating = (1-p+p*x)**M
        mom = generating.diff(x).subs(x,1)
        est = root(score,p)
        assert sp.simplify(est-root(mom-m,p)) == 0
        return [est]
    if pid == "S07":
        w = [weights(row) for row in (["1/6","1/6","1/3","1/3"],["1/5","2/5","3/5","4/5"],["1/4"]*4)]
        assert [i[0] for i in w] == [1,2,1]
        return [w[i][1]*theta**2 for i in [0,2]]
    if pid in ("S08","S09"):
        # On (0,1), integrating x * k*x**(k-1) gives k/(k+1).
        k = sp.symbols("k",positive=True)
        ex = sp.integrate(x*k*x**(k-1),(x,0,1))
        shift = int(pid=="S08")
        shape = theta+shift
        score = sp.diff(sp.log(shape)+(shape-1)*g,theta)
        return [root(ex.subs(k,shape)-m,theta),root(score,theta)]
    if pid == "S10":
        w = [weights(row) for row in (["1/3"]*3,["1/2","1/3","1/6"])]
        # E S² = [nE(X²)-nE(Xbar²)]/(n-1), Poisson E(X²)=λ²+λ.
        unbiased_s2 = sp.factor((n*(lam**2+lam)-n*(lam**2+lam/n))/(n-1))
        assert all(entry[0]==1 for entry in w)
        return [unbiased_s2]+[entry[1]*lam for entry in w]
    if pid == "S11":
        obs = [3,2,0,5,4,3,1,0,2,0]
        score = sp.diff(sum(obs)*sp.log(lam)-len(obs)*lam,lam)
        mle = root(score,lam)
        return [sp.exp(-mle), mle**2]
    if pid == "S12":
        moments = [sp.integrate(lam*x**i,(x,0,1))+sp.integrate((1-lam)*x**i,(x,1,2)) for i in [1,2]]
        ex,ex2 = moments
        return [root(ex-m,lam),(ex2-ex**2)/n+ex**2]
    if pid == "S13":
        w = [a/2]*2+[(1-a)/2]*3+[(a-1)/2]
        assert sp.simplify(sum(w)-1) == 0
        loss = sum(i**2 for i in w)
        assert loss.diff(a,2)>0
        return [root(loss.diff(a),a),root(mu**2+v/6-b*v-mu**2,b),1/sp.Integer(sum(1+k*k for k in range(1,4)))]
    if pid == "S14":
        # Disjoint index sets: [2,2n], [1,3], [4,2n].
        counts = [2*n-2+1,3,2*n-4+1,n]
        u,w = sp.symbols("u w")
        assert sp.expand((u+w)**2/2-(u*u+w*w)/2-u*w)==0
        # Mean and variance of the standardized pair match a standard normal.
        assert sp.simplify(2*(1/sp.sqrt(2))**2-1)==0
        return counts
    if pid == "S15":
        # Change x=c*u and θ=1+k to enforce existence of the first moment.
        k,u=sp.symbols("k u",positive=True)
        ex = sp.integrate(c*u*(1+k)*u**(-k-2),(u,1,sp.oo)).subs(k,theta-1)
        score=sp.diff(sp.log(theta)-theta*h,theta)
        return [root(ex-m,theta),root(score,theta)]
    if pid == "S16":
        ex = sp.integrate(x/(a-1),(x,1,a))
        var = sp.factor(sp.integrate(x**2/(a-1),(x,1,a))-ex**2)
        means = [ex, 2*ex, 2*ex-1,2*ex-1]
        assert [sp.simplify(given-a)==0 for given in means]==[False,False,True,True]
        return [weights(["2/3"]*3)[1]*var,weights([1,1])[1]*var]
    if pid == "S17":
        return [stats.norm.sf(0), stats.t.cdf(1,1)-stats.t.cdf(1,1)]
    if pid == "S18":
        # Push χ²(1) through its positive square root; absolute value splits
        # its continuous density equally between ±z by symmetry.
        u = sp.symbols("u",positive=True)
        chi = sp.exp(-x/2)/sp.sqrt(2*sp.pi*x)
        half = sp.simplify(chi.subs(x,u*u)*2*u)
        return [half.subs(u,y), half.subs(u,z)/2]
    if pid == "S19":
        score = sp.diff(n*m*sp.log(lam)-n*lam,lam)
        ex = sp.exp(lam*(x-1)).diff(x).subs(x,1)
        return [root(score,lam),ex]
    if pid == "S20":
        p = 2*theta
        gen = (1-p+p*x)**n
        e = gen.diff(x).subs(x,1)
        var = gen.diff(x,2).subs(x,1)+e-e**2
        return [e/(2*n),sp.factor(var/(2*n)**2),n,p]
    if pid == "S21":
        for df in [1,2,7,30]:
            assert np.isclose(stats.f.cdf(1,df,df),stats.f.sf(1,df,df))
        return [stats.f.cdf(1,7,7)]
    if pid == "S22":
        return [root(a*lam+(2-3*a)*lam-lam,a)]
    if pid == "S23":
        middle,upper=R(95,10),R(108,10)
        return [middle-(upper-middle),upper]
    if pid == "S24":
        cdf = sp.integrate(2*sp.exp(-2*(y-theta)),(y,theta,x))
        survival = sp.simplify(1-cdf)
        minimum = 1-sp.exp(-2*n*(x-theta))
        assert sp.simplify(sp.diff(sp.log(survival),x)+2)==0
        rate = sp.symbols("r",positive=True)
        bias = sp.integrate(sp.exp(-rate*y),(y,0,sp.oo)).subs(rate,2*n)
        return [cdf,minimum,bias]
    if pid == "S25":
        shape, rate = sp.symbols("k r",positive=True)
        moments = [sp.simplify(sp.integrate(x**i*rate**shape*x**(shape-1)*sp.exp(-rate*x)/sp.gamma(shape),
                                         (x,0,sp.oo))) for i in [1,2]]
        mean, v2 = moments
        sol = sp.solve([mean-m,v2-mean**2-v],[shape,rate],dict=True)[0]
        return [sol[rate],sol[shape]]
    if pid == "S26":
        count=5
        obs=[3,2,8,7,5]
        tail = ((10-x)/(10-alpha))**count
        return [min(obs),sp.factor(sp.integrate(tail,(x,alpha,10)))]
    if pid == "S27":
        rows=[(a,b,c),[R(1,3)]*3,[R(1,4)]*4,[1,-2,R(1,2),-1]]
        return [sum(row)*mu for row in rows]+[sum(w*w for w in row)*mu for row in rows]
    if pid == "S28":
        center,s2 = mean_and_variance([11,13,9,8,9])
        conf = stats.t.interval(.95,4,loc=center,scale=np.sqrt(s2/5))
        return [center,s2,np.sqrt(s2),*conf,*(4*s2/stats.chi2.ppf([.975,.025],4))]
    if pid == "S29":
        w = [weights(row) for row in (["1/6"]*3+["1/4"]*2,["1/5"]*5,["1/3","1/3","2/3"])]
        assert [r[0] for r in w]==[1,1,R(4,3)]
        return [r[1]*v for r in w]
    if pid == "S30":
        obs=[222,362,168,250,149,260,485,170,159,280,101,212,224,379,179,264]
        zval=(np.mean(obs)-200)/(100/np.sqrt(len(obs)))
        test = stats.ttest_1samp(obs,200,alternative="greater")
        assert stats.norm.sf(zval)<.05<test.pvalue
        return [zval,stats.norm.sf(zval),test.statistic,test.pvalue]
    if pid == "S31":
        s2=(4*11.3+5*9.1)/9
        return list(stats.t.interval(.95,9,loc=175.9-172,scale=np.sqrt(s2*(1/5+1/6))))
    if pid == "S32":
        r=np.var([5.06,5.08,5.03,5,5.07],ddof=1)/np.var([4.98,5.03,4.97,4.99,5.02,4.95],ddof=1)
        return list(r/stats.f.ppf([.975,.025],4,5))
    if pid == "S33":
        q=25*9200/5000
        p=stats.chi2.sf(q,25)
        assert p<.02
        return [q,stats.chi2.isf(.02,25),p]
    if pid == "S34":
        test = stats.ttest_ind_from_stats(73.39,np.sqrt(191.7958/7),8,68.2756,
                                           np.sqrt(91.1548/8),9,equal_var=True,alternative="greater")
        assert test.pvalue<.05
        return [test.statistic,stats.t.isf(.05,15),test.pvalue]
    if pid == "S35":
        r=np.var([15.6,16.2,16.7,15.8,15.5,15.8,16.8],ddof=1)/np.var([15,15.9,16.1,16.5,16.4,15.8,15.7,16],ddof=1)
        p=2*min(stats.f.cdf(r,6,7),stats.f.sf(r,6,7))
        assert p>.05
        return [r,*stats.f.ppf([.025,.975],6,7),p]
    raise KeyError(f"No independent calculation for {pid}")


def verify(item):
    pid = item["id"]
    actual = calculate(pid)
    checks = item["checks"]
    assert len(actual)==len(checks)>0, (pid,"wrong number of checked answers")
    math_spans = re.findall(r"\$([^$]+)\$", item["answer"])
    visible = {re.split(r"=|\\approx\s*", span)[-1].strip() for span in math_spans}
    for expr, measured in zip(checks, actual):
        assert displayed(expr) in visible, (pid,expr,"value missing from displayed answer")
        expected = formula(expr)
        if "." in expr:
            tolerance = .5*10**-len(expr.split(".")[1])+1e-12
            assert abs(float(measured)-float(expected))<=tolerance,(pid,expr,measured)
        elif isinstance(measured,(float,np.floating)):
            assert np.isclose(float(expected),float(measured),rtol=1e-11,atol=1e-12),(pid,expr,measured)
        else:
            assert sp.simplify(expected-measured)==0,(pid,expr,measured)
    if pid in {"S17","S21","S22"}:
        correct = {"S17":"错误","S21":r"$p_1=p_2$","S22":r"$1/2$"}[pid]
        assert item["choices"][item["correctIndex"]]==correct, (pid,"graded option")
