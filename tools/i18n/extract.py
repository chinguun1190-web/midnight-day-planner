# Collects every Mongolian UI string from public/minii-mungu.html (main app + embedded planner/trading)
# into tools/i18n/keys.json. Translations live in tools/i18n/<lang>.json keyed by the Mongolian text.
import re,json,os
ROOT=os.path.dirname(os.path.abspath(__file__))
s=open(os.path.join(ROOT,'../../public/minii-mungu.html'),encoding='utf-8').read()
# ignore our own injected add-on block (it carries its own translations)
s=re.sub(r'<script id="mm-i18n-dict".*?</script>|<script id="mm-addons">.*?</script>','',s,flags=re.S)
CY=re.compile(r'[А-Яа-яЁёӨөҮү]')
i=s.find('window.__EXT__=')+len('window.__EXT__=')
ext,end=json.JSONDecoder().raw_decode(s,i)
def strip_json(v):
    return re.sub(r'<script id="(?:offline-data|planner-seed|seed)" type="application\\?/json">.*?</script>','',v,flags=re.S)
def unesc(t): return re.sub(r'\\u([0-9a-fA-F]{4})',lambda m:chr(int(m.group(1),16)),t)
a=s.find('<script id="offline-data"');b=s.find('</script>',a)
docs={'main':unesc(s[:a]+s[b:i]+s[end:]),'planner':strip_json(ext['planner']),'trading':strip_json(ext['trading'])}
SPLIT=re.compile(r'(\$\{[^}]*\}|[0-9₮$%+−\-–—·•/|:()\[\]{}×✓✎✕→←↩＋…<>=#№@&*_~^"«»\n\t]+|\s{2,})')
keys={}
for k,v in docs.items():
    lits=re.findall(r'"((?:[^"\\\n]|\\.)*)"|\'((?:[^\'\\\n]|\\.)*)\'|`((?:[^`\\]|\\.)*)`|>([^<>{}]*[А-Яа-яӨөҮү][^<>{}]*)<',v)
    for g in lits:
        t=next((x for x in g if x),'')
        if not CY.search(t): continue
        parts=re.findall(r'>([^<>]*)<','>'+t+'<') if ('<' in t and '>' in t) else [t]
        for p in parts:
            p=p.replace('\\n',' ')
            if not CY.search(p): continue
            cands=[re.sub(r'\$\{[^}]*\}','',p).strip()] if '${' not in p else []
            cands+=[x.strip(" ,.;!?'") for x in SPLIT.split(p)]
            cands.append(p.strip())
            for c in cands:
                c=c.strip()
                if CY.search(c) and '${' not in c and len(c)<400 and not re.search(r'[;=]|\)\.|\bfunction\b|=>',c):
                    keys.setdefault(c,set()).add(k)
out=sorted(keys)
json.dump(out,open(os.path.join(ROOT,'keys.json'),'w'),ensure_ascii=False,indent=0)
print(len(out), sum(len(x) for x in out))
