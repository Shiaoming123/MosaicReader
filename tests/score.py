import sys, statistics
from pathlib import Path
def distance(left,right):
    costs=list(range(len(right)+1))
    for i,a in enumerate(left,1):
        row=[i]
        for j,b in enumerate(right,1):
            row.append(min(row[-1]+1,costs[j]+1,costs[j-1]+(a!=b)))
        costs=row
    return costs[-1]
def rows(path):
    return [line.split('\t') for line in Path(path).read_text(encoding='utf-8-sig').splitlines()]
actual={r[0]:r for r in rows(sys.argv[1])}
for group in ['hold','independent']:
    exact=reject=errors=total=0
    times=[]
    cases=rows(group+'.tsv')
    for key,text,*args in cases:
        _,result,ms,*_=actual[key]
        exact+=text==result
        reject+=not result
        errors+=distance(text,result)
        total+=len(text)
        times.append(int(ms))
    print(group,exact,len(cases),reject,errors,total,round(errors/total*100,2),statistics.median(times))
