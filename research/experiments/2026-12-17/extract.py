"""Read the three completely public known-answer fixtures from X-Wing -11 Appendix C."""
import json,re,sys
from pathlib import Path
body=Path(sys.argv[1]).read_text()
body=re.split(r'^Appendix C\.  Test vectors', body, flags=re.M)[1]
body=re.split(r"^Authors['’] Addresses",body, flags=re.M)[0]
cases=[]
field=None
for line in body.splitlines():
    if m:=re.fullmatch(r'(seed|sk|pk|eseed|ct|ss)(?:\s+([0-9a-f]+))?\s*',line):
        field,value=m.groups()
        if field=='seed': cases.append({})
        cases[-1][field]=value or ''
    elif field and (m:=re.fullmatch(r' +([0-9a-f]{2,})\s*',line)):
        cases[-1][field]+=m[1]
lengths={'seed':32,'sk':32,'pk':1216,'eseed':64,'ct':1120,'ss':32}
assert len(cases)==3
for case in cases:
    assert {k:len(bytes.fromhex(v)) for k,v in case.items()}==lengths
    assert case.pop('sk')==case['seed']
print(json.dumps(cases))
