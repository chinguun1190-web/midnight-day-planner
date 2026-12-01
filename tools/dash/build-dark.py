"""Build token-based v3 dark overrides and sync the standalone HTML add-on."""
import json,re
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
DASH=ROOT/'tools/dash'
colors={'#fff':'card','#111':'text','#171717':'text','#333':'sub','#525252':'sub','#737373':'muted','#8a8a8a':'muted','#a3a3a3':'faint','#bdbdbd':'faint','#c9c9c9':'sub','#d4d4d4':'line2','#dedede':'line2','#e5e5e5':'line','#ededed':'line','#e9e9e9':'bg','#f0f0f0':'tile','#f4f4f4':'bg','#f5f5f5':'card2','#f7f7f7':'card2','#fafafa':'card2','#191919':'card2','#222':'tile','#242424':'tile','#262626':'line','#2d2d2d':'tile','#363636':'line2','#3b3b3b':'line2'}
def dark(source):
 source=source.replace('html.v3','html.v3.mm-dark').replace('color-scheme:light','color-scheme:dark')
 source=re.sub(r'rgba\(244,244,244,.88\)', 'var(--d-bg)', source)
 source=re.sub(r'rgba\(255,255,255,\.(88|72)\)', 'var(--d-card)', source)
 source=re.sub(r'#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b',lambda m:'var(--d-'+colors[m.group(0)] +')' if m.group(0) in colors else 'var(--mm-shadow)' if m.group(0).startswith('#000000') else m.group(0),source)
 source=re.sub(r'letter-spacing:-[^;}]+', 'letter-spacing:0',source)
 # The dark palette is defined separately, not by inverting CSS declarations.
 source=re.sub(r'html.v3.mm-dark\{[^}]*\}', '',source,count=1)
 return source
palette='''html.v3.mm-dark{--d-bg:oklch(.16 0 0);--d-card:oklch(.205 0 0);--d-card2:oklch(.23 0 0);--d-tile:oklch(.27 0 0);--d-line:oklch(.30 0 0);--d-line2:oklch(.38 0 0);--d-btn:var(--d-tile);--d-btnh:oklch(.33 0 0);--d-text:oklch(.96 0 0);--d-sub:oklch(.79 0 0);--d-muted:oklch(.68 0 0);--d-faint:oklch(.58 0 0);--d-track:var(--d-line);--d-fill:var(--d-text);--d-red:var(--d-sub);--d-amber:var(--d-muted);--mm-shadow:oklch(0 0 0 / .24);--mm-side:oklch(.99 0 0);--mm-side-text:oklch(.20 0 0);--mm-side-muted:oklch(.45 0 0);--mm-side-hover:oklch(.93 0 0);--mm-side-line:oklch(.88 0 0);color-scheme:dark}
'''
extra='''
html.v3.mm-dark body main :is(h1,h2,h3,b,strong){color:var(--d-text)!important}
html.v3.mm-dark body aside{background:var(--mm-side)!important;color:var(--mm-side-text)!important;border-color:var(--mm-side-line)!important;color-scheme:light}
html.v3.mm-dark body aside *{color:inherit}
html.v3.mm-dark body aside :is(nav,.brand){border-color:var(--mm-side-line)!important}
html.v3.mm-dark body aside :is(nav button,.setting,#mmSetBtn){color:var(--mm-side-muted)!important;background:transparent!important}
html.v3.mm-dark body aside :is(nav button:hover,nav button.active,#navPill,.setting:hover,#mmSetBtn:hover,#mmSetBtn.on){background:var(--mm-side-hover)!important;border-color:var(--mm-side-line)!important;color:var(--mm-side-text)!important}
html.v3.mm-dark body aside :is(svg,i,.navIcon){color:inherit!important}
html.v3.mm-dark body aside .brand *{color:var(--mm-side-text)!important}
html.v3.mm-dark body aside .brandName.brandName.brandName,html.v3.mm-dark body aside .brandName.brandName.brandName::first-line{color:var(--mm-side-text)!important}
html.v3.mm-dark body aside .brandName.brandName.brandName::after{color:var(--mm-side-muted)!important}
html.v3.mm-dark body aside .brandIcon.brandIcon.brandIcon{background-color:var(--mm-side-hover)!important;border:1px solid var(--mm-side-line)!important}
html.v3.mm-dark body aside #sideSearch{background:var(--mm-side-hover)!important;border-color:var(--mm-side-line)!important}
html.v3.mm-dark body aside #sideSearch span{color:var(--mm-side-text)!important}
html.v3.mm-dark body aside #sideSearch :is(input,kbd){background:transparent!important;color:var(--mm-side-text)!important;border-color:var(--mm-side-line)!important}
html.v3.mm-dark body aside nav button.active :is(svg,i){color:var(--mm-side-text)!important}
html.v3.mm-dark body .calendar .days button.today{color:var(--d-bg)!important}
html.v3.mm-dark body :is(.mmSalary,.mmLend){background:var(--d-card)!important;color:var(--d-text)!important}
html.v3.mm-dark body .incomeChart svg :is(text,line){fill:var(--d-muted);stroke:var(--d-line)}
html.v3.mm-dark body .incomeChart svg text{stroke:none!important;fill:var(--d-muted)!important}
html.v3.mm-dark body :is(.btn.pri,.toast,.ict),html.v3.mm-dark #mmSheet :is(.act,.seg button.on,.tb button.on){color:var(--d-bg)!important}
html.v3.mm-dark.mm-bg body:before{background:var(--mm-shadow)!important}
html.v3.mm-dark #mmSheet .th i{background:var(--d-bg)!important}
'''
brand_rule=re.search(r'html body aside \.brandIcon\.brandIcon\.brandIcon\{[^}]*\}',(DASH/'brand.css').read_text())
brand_css=brand_rule.group(0).replace('html body','html.v3.mm-dark body') if brand_rule else ''
main=palette+dark((DASH/'v3-main.css').read_text())+extra+brand_css
embedded=palette+dark((DASH/'v3-embedded.css').read_text())
(DASH/'dark.css').write_text(main)
html=ROOT/'public/minii-mungu.html';s=html.read_text()
for tag,id,body in [('script','mm-dash-js',(DASH/'dash.js').read_text()),('style','mm-dark-css',main),('script','mm-dark-js',(DASH/'dark.js').read_text().replace('__EMBEDDED_DARK_CSS__',json.dumps(embedded)))]:
 pattern=r'<'+tag+' id="'+id+r'">.*?</'+tag+'>'
 block='<'+tag+' id="'+id+'">'+body+'</'+tag+'>'
 if re.search(pattern,s,re.S):s=re.sub(pattern,lambda m:block,s,count=1,flags=re.S)
 else:s=s.replace('</body></html>',block+'</body></html>')
html.write_text(s)
