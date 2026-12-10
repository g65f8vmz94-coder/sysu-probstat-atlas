"""Run independent source-specific probability/statistics checks against published data."""
import importlib.util
import json
import os
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
if any(importlib.util.find_spec(pkg) is None for pkg in ("sympy", "scipy")):
    local = root / ".venv/bin/python"
    if local.exists() and Path(sys.prefix) != local.parent.parent:
        os.execv(str(local), [str(local), str(Path(__file__).resolve()), *sys.argv[1:]])
    raise SystemExit("请在此项目的 Python 环境中安装 scipy 与 sympy。")
from check_probability import verify as prob
from check_statistics import verify as stats

errors = []
count = 0
ids = set()
references = set()
chapters = set()
exam_count = 0
report = []
for name, check in (("probability", prob), ("statistics", stats)):
    items = json.loads((root / f"data/{name}.json").read_text())
    for item in items:
        count += 1
        key = item["id"]
        try:
            assert key not in ids, "题目 ID 重复"
            ids.add(key)
            ref = (item['source'], str(item.get('number')))
            assert ref not in references, "原题重复收录"
            references.add(ref)
            if "真题" in item.get("sourceKind", "期末真题"):
                exam_count += 1
            chapters.add(item["chapter"])
            assert len(item["hints"]) == 2 and item["solution"] and item["answer"]
            check(item)
            report.append({'id':key,'source':item['source'],'number':item['number'],'result':'passed'})
        except Exception as err:
            errors.append(f"{key}  {type(err).__name__} {err}")
if chapters != set(range(1,9)) or exam_count < 60:
    errors.append(f"覆盖不足：{exam_count} 道真题，章节 {sorted(chapters)}")
for e in errors:
    print(e)
passed = len(report)
print(f"验算题数 {count}（真题 {exam_count}），通过 {passed}/{count}，通过率 {100*passed/max(count,1):.2f}%")
if not errors:
    (root/'verification/problems.json').write_text(json.dumps({'verified':passed,'examCount':exam_count,'items':report},ensure_ascii=False,indent=2))
sys.exit(bool(errors))

