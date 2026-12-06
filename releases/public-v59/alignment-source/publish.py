"""Version A R05 documentation closure. Does not infer physical verification."""
from pathlib import Path
import re,json,hashlib,zipfile,tarfile,io,zlib
from html import escape as e
import fitz
from reportlab.platypus import SimpleDocTemplate,Paragraph,Spacer,PageBreak
from reportlab.lib.styles import getSampleStyleSheet,ParagraphStyle
from reportlab.lib.colors import HexColor
R=Path(__file__).resolve().parents[1]; L=R/'dist/lab'; B=L/'r08'; REF=B/'reference'; A=B/'precursor-arch1'; C=B/'precursor-carousel-r05'
d=json.loads(Path(__file__).with_name('decisions.json').read_text())
base='https://freya-mars-mission-lab.tallman-equi-9130.chatgpt.site/lab/'
s=json.loads((A/'baseline.json').read_text())
def w(p,x):
 p.unlink(missing_ok=True)
 p.write_bytes(x) if isinstance(x,bytes) else p.write_text(x)
def out(p,x):w(p,json.dumps(x,indent=2,ensure_ascii=False)+'\n')
def sub(p,replacements):
 t=p.read_text()
 for k,v in replacements.items():t=t.replace(k,v)
 w(p,t)
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
s['requirements']=[r for r in s['requirements'] if r[0] not in {r[0] for r in d['requirements']}]+[[r[0],r[1]] for r in d['requirements']]
s['evidence_and_acceptance']={r[0]:{'verification':r[2],'trade':r[3],'issue':r[4]} for r in d['requirements']}
s['open']=['R05 installed station placement documented; independent worst-case tolerance and moving-clearance checks remain open','Loaded drive, journal, retention, lids, cable and dust interfaces','Sterile-control handling, pressure/acoustic validation and representative Mars environmental limits','Power, contamination control, and mission return qualification']
s['mockup'].update(scope='Historical R03 only; not the released R05 layout')
s['authoritative_crosswalk']='../reference/FREYA_A_R05_Crosswalk.json'
out(A/'baseline.json',s)
legacy=json.loads((A/'fit-evidence.json').read_text())
if 'legacy_R03' in legacy:legacy=legacy['legacy_R03']
out(A/'fit-evidence.json',{'revision':'R05','current_local_check':'../precursor-carousel-r05/carousel-fit.json','current_installed_check':'../probe-installed-fit.json','legacy_R03':legacy,'scope':'Current local geometry only; the legacy two-tier PASS below has no applicability to R05.'})
p=B/'probe-installed-fit.json'; q=json.loads(p.read_text());q['internal_check']='precursor-carousel-r05/carousel-fit.json'
q['released_geometry']='geometry/r05-assembly-scenes.json';q['carrier_step']='precursor-carousel-r05/R05-carrier-assembly-STEP.zip'
q['legacy_interface_placements']=q.get('legacy_interface_placements',q['installed_stations'])
q['scope']='Released R05: three dry STEP occurrences use these published station datums. Historical fixture overlap numbers are context, not a new R05 clearance or motion test.'
for k,v in q['installed_stations'].items():
 v.pop('overlap_mm3',None)
 v['status']='R05 released occurrence placement; loaded fit, independent installed tolerance and ejection not verified'
out(p,q)
# The current simulator and evidence-review page use the same five explicit synthetic gates.
fit={'dry_CAD':'Released R05 inputs', 'scope':'No physical qualification'}
cross={**d,'baseline':{'probe_count':3,'cells_per_probe':10,'positions_per_mission':30,'fill_cc_per_vial':4,'probe_length_mm':298,'allocation_mm':300,'lower_diameter_mm':65,'upper_diameter_mm':100,'nominal_capacity_cc':4.288372},'current_requirements':s['requirements']}
out(REF/'FREYA_A_R05_Crosswalk.json',cross)
# PDF evidence exports: current A first, legacy appendices explicitly marked on every page.
def pdf(title,rows,scope):
 v=io.BytesIO(); st=getSampleStyleSheet(); st.add(ParagraphStyle(name='bodyR05',fontSize=10,leading=14,textColor=HexColor('#203b52'),spaceAfter=9))
 f=[Paragraph(e(title),st['Title']),Paragraph(e(scope),st['bodyR05'])]
 for title,parts in rows:
  f.append(Paragraph(e(title),st['Heading3']))
  for t in parts:f.append(Paragraph(e(t),st['bodyR05']))
 link=lambda label,url:Paragraph(f'<a color="#116280" href="{e(base+url)}">{e(label)}</a>',st['bodyR05'])
 f.extend([Spacer(1,6),link('Version A requirements and current CAD','?view=requirements#arch1-requirements'),link('Current evidence and open issues','?view=mission#source-audit')])
 def page(c,doc):c.setFont('Helvetica',8);c.setFillColor(HexColor('#3a566c'));c.drawString(45,25,'FREYA-A-ALIGN-R05   |   06 DEC 2026   |   CONCEPT ONLY');c.drawRightString(565,25,str(doc.page))
 SimpleDocTemplate(v,leftMargin=43,rightMargin=43,topMargin=40,bottomMargin=43,title=title).build(f,onFirstPage=page,onLaterPages=page)
 return v.getvalue()
legacy_req=[(a,[b]) for a,b in d['superseded']]
required=[(a,[b]+(['Acceptance: '+s['evidence_and_acceptance'][a]['verification'],'Trade: '+s['evidence_and_acceptance'][a]['trade']+'  |  Open issue: '+s['evidence_and_acceptance'][a]['issue']] if a in s['evidence_and_acceptance'] else [])) for a,b in s['requirements']]
req=pdf('FREYA Version A • Current precursor requirements',required+legacy_req,d['scope'])
trade_rows=[(i+' | '+t,[r,'Requirements: '+a,'Evidence: '+b]) for i,t,r,a,b in d['trades']]
tr=pdf('FREYA Version A • R05 trade decisions',trade_rows,d['scope'])
issue_pdf=pdf('FREYA Version A • Open R05 evidence',[(i+' | '+t,[x,'Trade: '+tr0+' | Requirement: '+r]) for i,t,x,tr0,r in d['open']]+[('Still open',d['verification'])],d['scope'])
w(REF/'FREYA_A_R05_Requirements.pdf',req);w(REF/'FREYA_A_R05_Trades.pdf',tr);w(REF/'FREYA_A_R05_Open_Evidence.pdf',issue_pdf)
def annotate(p,raw,kind):
 old=fitz.open(p); new=fitz.open(stream=raw,filetype='pdf')
 # Retain non-superseded vehicle/reference context and prior trace history.
 n=new.page_count;new.insert_pdf(old,links=True)
 for page in list(new)[n:]:
  w0=page.rect.width; page.draw_rect(fitz.Rect(0,0,w0,18),color=None,fill=(.9,.93,.97),overlay=True)
  page.insert_text((16,12),'LEGACY APPENDIX  |  '+kind+'  |  USE R05 FRONT SECTION FOR CURRENT VERSION A',fontsize=7.5,color=(.17,.29,.41))
 raw2=new.tobytes(garbage=3,deflate=True);old.close();new.close();w(p,raw2)
for n in ('FREYA_Requirements_Aligned.pdf','FREYA-SRS-Config-A-R08-Requirements.pdf'):annotate(REF/n,req,'SUPERSEDED A SCIENCE CLAUSES DO NOT APPLY')
annotate(L/'probe-master/FREYA_Probe_Science_Requirements.pdf',req,'PRIOR SCIENCE ANNEX; VERSION B RECORD RETAINED')
for n in ('FREYA_Trade_Studies_Aligned.pdf','FREYA_Eight_Critical_Trades.pdf','FREYA_R08_Trade_Studies_with_Archives.pdf','FREYA_Compatibility_Trade_Studies.pdf'):annotate(REF/n,tr,'EARLIER A RECOMMENDATIONS ARE NOT CURRENT')
annotate(REF/'FREYA_Reference_Audit.pdf',issue_pdf,'EARLIER EVIDENCE BY REVISION')
# Update active trade JSON, modules and their retained unrelated entries.
trip={r[0]:r for r in d['trades']}
def jsread(p):return json.loads(p.read_text().strip().removeprefix('export default ').rstrip(';'))
def jsout(p,v):w(p,'export default '+json.dumps(v,ensure_ascii=False,separators=(',',':'))+';\n')
cov=REF/'FREYA_Compatibility_Trade_Coverage.json'; tc=json.loads(cov.read_text())
for v in tc['new_studies']:
 if v['id'] not in trip:continue
 _,t,r,a,b=trip[v['id']];v.update(title=t,recommendation=r,comparison='R05 closure trace: '+a+' / '+b)
 if v['id']=='SCR-T13':v['options']=[['Dry R05 mechanism','Check nominal gear, journal, clearance and label identity.'],['Representative inert integration','Independently check loaded movement, closure, failure response and separate control handling.']]
 if v['id']=='SCR-T16':v['options']=[['Current R05 mesh and STEP','Reimport, confirm station transforms and reconcile the current released checksums.'],['Physical qualification','Keep manufacturing tolerances and worst-case motion open until independently verified.']]
tc['as_of']=d['as_of'];tc['notice']='Current A R05 recommendations apply where traced. Earlier options are context; open evidence does not constitute qualification.'
out(cov,tc)
crit=REF/'FREYA_Critical_Trade_Studies.json';v=json.loads(crit.read_text())
def upd_crit(v):
 x=next(z for z in v['studies'] if z['rank']==7)
 _,title,rec,a,b=trip['Critical 7']
 x.update(title=title,options=[['Complete paired return','All four paired comparisons and both valid controls per returned probe.'],['Bounded partial return','Preserve usable records after attrition; do not replace invalid controls or count missing data as a valid negative.']],recommendation=rec,trace=[a],related=['TR-08','SCR-T22'],compare='Current A ten-cell assignment, method uncertainty, valid controls and a separately approved minimum return.')
 return v
out(crit,upd_crit(v))
p=L/'priority-trades-data.mjs';jsout(p,upd_crit(jsread(p)))
def up_align(v):
 for key in ('requirements','trades'):
  for a in v[key]:
   if not isinstance(a,list):continue
   if a[0]=='AL-09':a[1:3]=['A · Ten-cell pressure experiment','A-ARCH1-10–13 govern control identity, paired readout and evidence gates. Optical-first A is superseded.']
   if a[0]=='AL-06':a[1:4]=['A · R05 installed probe and service side','Retain 298 mm nominal installed length inside the 300 mm packaging allocation, Ø65 lower and Ø100 upper. R05 retains the centered auger, fixed electronics half, passive cover, exposed chute and antenna pair. Use the ten-vial bottom-drive arrangement and two coaxial bushings.','R05 nominal CAD and the installed three-station STEP are available. Independently verify tolerances, loaded rotation, lid travel and carrier release.']
   if a[0]=='AL-07':a[1:4]=['A · R05 physical controls and sample identity','Use C01 sterile control, C02 native blank and C03–C10 eight paired cells. Keep the independent control out of the shared acquisition intent and preserve distinct run/cell records. For B refer to its separate baseline.','Test contaminated, missing and invalid controls separately in representative evidence. No physical isolation or analytical performance is established.']
   if a[0]=='AL-08':a[1:4]=['Applicability · Earlier chip transfer interfaces','Prior chip-transfer plumbing does not define Version A. For current A use the direct ten-cell pressure readout, individual lifted sealing tops and separate pressure and acoustic allocations. Retained B interface studies are not altered.','Current A validation follows A-ARCH1-03, 07, 11–14. Do not infer chemistry, environment or containment from any prior transfer study.']
   if a[0]=='AL-09':a[3]='Agree pressure/acoustic acceptance and representative control evidence under A-ARCH1-12–13; synthetic pressure is not a life verdict.'
   if a[0]=='TR-01':a[2]='Use A to demonstrate dry delivery and one ten-cell paired pressure experiment. Keep follow-on research and hardware separate.'
   if a[0]=='TR-05':a[2]='Keep the populated R05 fixed side, passive removable cover, independent sealing-top actuator, chute and antennas; do not inherit earlier fixed sealing plates.'
   if a[0]=='TR-06':a[1:4]=['Ten indexed positions and physically independent control','Use one ten-vial rotor with an independently handled sterile control, a native blank and four matched L/D pairs.','Compare full return against a bounded partial mission and assess isolation, identity, repeatability and loaded indexing; no prior virtual T6/T7 scheme applies to A.']
   if a[0]=='TR-07':a[1:4]=['R05 environmental preservation and evidence','Evaluate representative Mars conditions and preserve a traceable environmental history; no assumed hold time or working chemistry.','The dry simulation supplies no physical performance, sample preservation or environmental closure. See A-ARCH1-13.']
   if a[0]=='TR-08':a[1:4]=[trip['TR-08'][1],trip['TR-08'][2],'Compare valid two-control paired observations and incomplete runs; scope, detection limits and interpretability still require testing.']
 return v
p=L/'alignment-data.mjs';jsout(p,up_align(jsread(p)))
p=REF/'FREYA_Alignment.json';out(p,up_align(json.loads(p.read_text())))
# Replace the affected live coverage cards using the same recommendation records.
p=L/'compatibility-trade-content-a2c28d83aa.mjs';v=p.read_text()
m=re.search(r'box\.innerHTML=(".*?");parent\.append',v)
if not m:raise RuntimeError('coverage module shape changed')
h=json.loads(m[1])
for x in tc['new_studies']:
 if x['id'] not in trip:continue
 key=x['id'].lower()
 ptn=r'(<article\b[^>]*\bid="'+key+r'"[^>]*>).*?(</article>)'
 _,title,rec,a,b=trip[x['id']]
 new=f'<p>R05 · OPEN DECISION</p><h3>{e(title)}</h3><p>{e(rec)}</p><p>Requirements: {e(a)} · Open issues: {e(b)}</p><p><a href="?view=requirements#arch1-requirements">Current requirements</a> · <a href="?view=mission#source-audit">Evidence register</a></p>'
 h,n=re.subn(ptn,lambda y:y[1]+new+y[2],h,flags=re.S)
 assert n==1,(key,n)
h=h.replace('10 open source-audit findings','12 open source-audit findings')
w(p,v[:m.start(1)]+json.dumps(h,ensure_ascii=False)+v[m.end(1):])
# Live mission review, and explicit historical status on legacy simulation results.
sub(L/'master-review-planetary-433a19c102.mjs',{
 'Separate A optical and B isotope observables, controls and preservation':'A: ten-cell pressure comparison with independent controls, preserved identity and acceptance limits still open',
 '300 mm CAD length, Ø65 lower body, Ø100 maximum shoulder':'298 mm nominal CAD length; 300 mm packaging allocation; Ø65 lower body, Ø100 maximum shoulder',
 "'Probe length (mm)',300":"'Probe packaging allocation (mm; released CAD is 298)',300",
 'Close PS-01 to PS-08: preserve samples at local Mars ambient conditions, select A/B assay scope separately, and verify control identity, recovery, detection limits, contamination and reporting.':'Use A-ARCH1-10–13 for matched cell identity, two separately identified controls, measurement validity, environmental evidence and reporting. Physical verification remains open.',
 'Define depth, access, soil volume, seal and contamination controls.':'R05 centerline auger and ten 4 cc vials are modeled. Verify sample context, handoff, dust control, motion and sealing.'})
js=L/'assets/index-planetary-protection-94a0970795.js'
sub(js,{
 'Read the current trade report (PDF)':'Read the R05 trade update and marked appendix (PDF)',
 'Download consolidated requirements (earlier science annex)':'Download current R05 requirements and marked legacy appendix',
 'Assessments use the current requirements specification and fixed A/B configuration defaults. Hardware acceptance remains open.':'Historical RS-010 screening only. These numerics are not an R05 assessment; current acceptance is tracked in the Version A R05 crosswalk.',
 'Legacy model checks':'Historical model checks (not R05)'})
# Add links and scope to the current requirements UI, not to Version B.
p=A/'view.mjs';s0=p.read_text();old="${nav('Download baseline and requirements (JSON)',file('baseline.json'))}"
new=old+" · ${nav('Current R05 requirements PDF',file('../reference/FREYA_A_R05_Requirements.pdf'))} · ${nav('Requirement–trade–issue crosswalk',file('../reference/FREYA_A_R05_Crosswalk.json'))} · ${nav('R05 trade decisions PDF',file('../reference/FREYA_A_R05_Trades.pdf'))}"
if new not in s0:assert old in s0;s0=s0.replace(old,new)
s0=s0.replace('on one 4 cc carousel','on one carousel, at 4 cc nominal fill per vial')
w(p,s0)
# Open review evidence: do not turn CAD or synthetic replay into physical closure.
p=B/'reference-audit/audit.json';v=json.loads(p.read_text())
o={x['id']:x for x in v['issues']}
o['SCR-E05'].update(text='R05 checksums and named STEP placements are published. Independent whole-assembly exchange, topology and worst-case installation are not accepted.',lab_evidence='Current source trace: ../drawing-parity/source-trace.json')
o['SCR-E13'].update(text='Current A has ten positions per probe, one sterile control, one native blank and four L/D pairs. The synthetic gate exercise does not validate performance, independence, control suitability or detection limits.',trade=['Critical 7','SCR-T22','SCR-T23'],requirement=['A-ARCH1-10','A-ARCH1-12','A-ARCH1-13'])
for x in v['closed']:
 if x['id']=='SCR-E12':x.update(title='Historical centerline integration, superseded for R05',evidence='The older stationary-plate closure applies only to its historical five-vial geometry. Its 0.95 mm gap and flex routing do not verify the R05 moving lids, drive or bushings.',successor='SCR-E14 / SCR-E15')
for ident,title,test,trade,r in d['open']:
 o[ident]={'id':ident,'title':title,'status':'High · verification gap','text':test,'existing':[13,14],'refs':[5,21,22,23],'link':'EA-04' if ident=='SCR-E14' else 'EA-05','closure_evidence':test,'lab_evidence':'Current R05 check: ../precursor-carousel-r05/carousel-fit.json','trade':[trade],'requirement':[r],'state':'open'}
v['issues']=list(o.values());v['as_of']=d['as_of'];out(p,v)
sub(L/'reference-audit-planetary-695fa3d1ff.mjs',{'const tradeByFinding={':'const tradeByFinding={"SCR-E14":[["SCR-T13","?view=flight&flight=trades#scr-t13"]],"SCR-E15":[["SCR-T16","?view=flight&flight=trades#scr-t16"]],'})
# Active CAD coverage: retain untouched vehicle occurrences and replace obsolete nested probe records.
scene=json.loads((B/'geometry/r05-assembly-scenes.json').read_text())
p=B/'drawings/part-coverage.json'; index=json.loads(p.read_text()); parts=index['parts']
old_probe=set(index['assemblies']['probe']['shown'])
bundle=C/'FREYA-A-R05-carousel-CAD.tar.xz'
dest=C/'parts';dest.mkdir(exist_ok=True)
names=[]
old_unchanged={
 'R05-ref-Head':'PH01','R05-ref-Parachute':'PS01','R05-ref-Antenna1':'PS03','R05-ref-Antenna2':'PS04','R05-ref-Center-auger':'PR10','R05-ref-Inlet-collar':'PR11','R05-ref-Auger-drive':'PR12'
}
with tarfile.open(bundle) as z:
 files=set(z.getnames())
 for i,row in enumerate(scene['groups']['probe']['assembly'],1):
  n=Path(row['mesh']).stem; names.append(n)
  f={'stl':'geometry/'+row['mesh']}
  if n in old_unchanged:
   f.update({k:v for k,v in parts[old_unchanged[n]]['files'].items() if k in ('pdf','dxf','step','preview')})
  for ext in ('pdf','dxf','step'):
   m=n+'.'+ext
   if m not in files:continue
   raw=z.extractfile(m).read()
   if ext=='pdf':
    w(dest/m,raw);f[ext]='precursor-carousel-r05/parts/'+m
   else:
    mem=io.BytesIO()
    with zipfile.ZipFile(mem,'w',zipfile.ZIP_DEFLATED,compresslevel=8) as zz:zz.writestr(m,raw)
    w(dest/(m+'.zip'),mem.getvalue());f[ext]='precursor-carousel-r05/parts/'+m+'.zip'
  desc=n.removeprefix('R05-').removeprefix('ref-').replace('-',' ')
  notes='Released R05 dry CAD; no fabrication or qualification claim.' if n in old_unchanged or 'step' in f else 'Integrated witness/envelope: shape and installed placement trace to R05 assembly STEP; no separate fabrication drawing or qualification.'
  parts[n]={'title':desc[0].upper()+desc[1:],'sheet':f'R05-P{i:02}','kind':'Current R05 component','note':notes,'files':f,'children':[]}
index['assemblies']['probe'].update(title='Version A R05 probe exchange and component register',shown=names,other=[])
for g in ('carrier','master'):
 group=index['assemblies'][g]
 def placeholder(k):return bool(re.search(r'(D00.*probe|probe.*envelope)',k,re.I)) or parts.get(k,{}).get('assembly')=='probe'
 group['shown']=[k for k in group['shown'] if not placeholder(k)]
 group['other']=[k for k in group['other'] if not placeholder(k)]
 for k,st in scene['stations'].items():
  key='R05-Station-'+k
  f={'pdf':'drawings/probe_assembly.pdf','dxf':'drawings/probe_assembly_DXF.zip','step':'precursor-carousel-r05/R05-probe-assembly-STEP.zip','book':'drawings/probe_components.pdf'}
  parts[key]={'title':'Installed R05 probe station '+k,'sheet':'R05-S'+k,'kind':'Dry assembly occurrence','note':'Station [X, Y, Z, azimuth] = '+str([round(i,4) for i in st['station']])+' mm / degrees; independent dynamic and tolerance evidence open.','files':f,'children':names,'assembly':'probe'}
  group['shown'].append(key)
out(p,index)
p=B/'drawing-parity/source-trace.json';par=json.loads(p.read_text())
par['revision']='A-DXFTRACE-R05'
par['basis']='Current placed meshes, OpenSCAD/Python scene and matched assembly exports. Old per-component rows remain legacy references unless explicitly R05.'
par['scene']={'path':'geometry/r05-assembly-scenes.json','sha256':sha(B/'geometry/r05-assembly-scenes.json')}
for g in scene['groups']:
 sc=f'geometry/{g}.scad'; impl='geometry/geometry_r08.scad'
 pdf0=f'drawings/{g}_assembly.pdf'
 dx=f'drawings/{g}_assembly_DXF.zip' if g in ('probe','carrier','master') else f'drawings/{g}_assembly.dxf'
 rec={'source':sc,'source_sha256':sha(B/sc),'implementation':impl,'implementation_sha256':sha(B/impl),
      'modes':{m:[{'mesh':'geometry/'+a['mesh'],'sha256':sha(B/'geometry'/a['mesh']),
                 'translate_xyz_mm':a['move'],'rotate_xyz_deg':[0,0,a['angle']]} for a in rows] for m,rows in scene['groups'][g].items()},
      'pdf':pdf0,'pdf_sha256':sha(B/pdf0),'dxf':dx,'dxf_sha256':sha(B/dx),
      'classification':'Current R05 scene and projection' if g in ('master','carrier','probe') else 'Current labeled scene; earlier DXF projection of retained unchanged components. No new geometry.'}
 if g in ('probe','carrier'):
  f=f'precursor-carousel-r05/R05-{g}-assembly-STEP.zip';rec['step']=f;rec['step_sha256']=sha(B/f)
 par['assemblies'][g]=rec
for n in names:
 x=parts[n]
 par['components'][n]={'scope':'Current R05 component or dry witness; see part register for applicable files',
    'files':{k:{'path':v,'sha256':sha(B/v)} for k,v in x['files'].items()}}
for k,v in list(par['downloads'].items()):
 if (B/k).is_file():par['downloads'][k]=sha(B/k)
 elif k.endswith('_assembly.dxf'):
  f=k.replace('_assembly.dxf','_assembly_DXF.zip')
  if (B/f).exists():par['downloads'][f]=sha(B/f)
  par['downloads'].pop(k,None)
out(p,par)
p=B/'drawing-parity/index.html'; s1=p.read_text()
s1=re.sub(r'<p data-r05-status.*?</p>', '', s1,flags=re.S)
msg='<p style="padding:1rem;background:#e7f5ff"><strong>Current R05 trace:</strong> <a href="source-trace.json">Open current hashes and instance transforms</a>. The narrative below describes the earlier audit; it is not the current R05 evidence. <a href="../../?view=scad&amp;cad=probe#arch1-cad">Current probe CAD</a>.</p>'
s1=re.sub(r'<body[^>]*>',lambda m:m[0]+msg,s1,count=1);w(p,s1)
p=L/'cad_coverage.mjs';sub(p,{"if (k==='step' && p.files[k].endsWith('.zip')) label+=' (ZIP)';":"if ((k==='step'||k==='dxf') && p.files[k].endsWith('.zip')) label+=' (ZIP)';"})
# Update bulk downloads without presenting the new probe as an assembly STL.
p=B/'bulk-cad.json';v=json.loads(p.read_text());v['version']='A-R05-CONTROLLED'
def bulkadd(f,group):
 b=(B/f).read_bytes(); row=[f,len(b),zlib.crc32(b)]
 n=next((i for i,x in enumerate(v['files']) if x[0]==f),len(v['files']))
 if n==len(v['files']):v['files'].append(row)
 else:v['files'][n]=row
 for g in group:
  if n not in v['groups'][g]:v['groups'][g].append(n)
for f in sorted(dest.iterdir()):
 bulkadd(str(f.relative_to(B)),['all','sheets'] if f.name.endswith(('.pdf','.dxf.zip')) else ['all'])
for n in names:
 f=parts[n]['files']['stl']
 bulkadd(f,['all','stl'])
out(p,v)
# Share one synthetic gate contract with the linked review evidence and Science Sim.
w(A/'gates.mjs',Path(__file__).with_name('gates.mjs').read_bytes())
p=A/'player.mjs'
sub(p,{
 "import {story} from './story.mjs';":"import {story} from './story.mjs';\nimport {cases,assessPair} from './gates.mjs';",
 '<label>Common drift (Pa)>':'<label>Common drift (Pa)>',
 '<label>Common drift (Pa)<input':'<label>Synthetic evidence case<select data-gate>${Object.entries(cases).map(([k,v])=>`<option value="${k}">${v.name}</option>`).join(\'\')}</select></label>\n  <label>Common drift (Pa)<input',
 '<th scope="col">D − blank</th>':'<th scope="col">D − blank</th><th scope="col">Evidence status</th>',
 '<p>Values are Pa per normalized run.':"""<p><a href="${url('../reference-audit/evidence.html#r05-decision')}">R05 evidence gates and synthetic replay</a>. Values are Pa per normalized run.""",
 'const rates=compare(rows);':'const rates=compare(rows); const gate=q(\'gate\').value;',
 "${['difference','lVsSterile','dVsSterile','lVsBlank','dVsBlank'].map(k=>`<td>${fmt(r[k])}</td>`).join('')}</tr>":"${['difference','lVsSterile','dVsSterile','lVsBlank','dVsBlank'].map(k=>`<td>${assessPair(r.pair,gate,elapsed).usable?fmt(r[k]):'—'}</td>`).join('')}<td>${assessPair(r.pair,gate,elapsed).reason}</td></tr>",
 "q('probe').onchange=paint;q('scenario').onchange=paint;":"q('probe').onchange=paint;q('scenario').onchange=paint;q('gate').onchange=paint;",
 "stroke=\"${color[i]}\"": "stroke=\"${color[c.plotColor]}\"",
 "style=\"color:${color[i]}\"": "style=\"color:${color[c.plotColor]}\"",
 "const plotRows=[rows[0],rows[1],rows[2],rows[3]];":"const blocked={sterile:[0],blank:[1],sensor:[3],identity:[0,1,2,3],dropout:[0,1,2,3]}[gate]||[];\n    const plotRows=[rows[0],rows[1],rows[2],rows[3]].map((r,i)=>({...r,plotColor:i})).filter((r,i)=>!blocked.includes(i));"
})
p=B/'reference-audit/evidence.html';ss=p.read_text()
if 'id="r05-decision"' not in ss:
 insert='''<section id="r05-decision"><h2>R05 decision gates · synthetic replay</h2><p>Each returned observation keeps the probe and cell identity, sterile control and native blank as separate roles, and channel status. Select a case below to exercise the exact same synthetic gate as the Version A Science Sim. No physical performance or valid non-detection is established.</p><label>Case <select id="r05-case"></select></label><p role="status" id="r05-out"></p><p><a href="../../?view=science&amp;probe-config=A#arch1-simulator">Run the current Version A simulator</a></p><script type="module">import {cases,assessPair} from '../precursor-arch1/gates.mjs';let s=document.querySelector('#r05-case'),o=document.querySelector('#r05-out');for(const [k,v] of Object.entries(cases))s.add(new Option(v.name,k));function show(){o.textContent=[1,2,3,4].map(i=>'Pair '+i+': '+assessPair(i,s.value).reason).join(' | ')}s.onchange=show;show();</script></section>'''
 w(p,ss.replace('</body>',insert+'</body>'))
p=B/'reference-audit/index.html';h=p.read_text()
if 'id="r05-current-audit"' not in h:
 current=json.loads((B/'reference-audit/audit.json').read_text())
 rows=''.join(f'<li><strong>{e(x["id"])} · {e(x["title"])}</strong><p>{e(x["closure_evidence"])}</p></li>' for x in current['issues'])
 msg='<section id="r05-current-audit"><h2>Current Version A open evidence · R05</h2><p>Current audit dated December 6, 2026. No CAD or synthetic-only check closes physical evidence. The earlier appendix below is historical.</p><ul>'+rows+'</ul><p><a href="audit.json">Current issue JSON</a> · <a href="../reference/FREYA_A_R05_Open_Evidence.pdf">Current Version A open-evidence PDF</a></p></section>'
 h=re.sub(r'(<body\b[^>]*>)',lambda m:m[0]+msg,h,count=1);h=h.replace('The two seal plates each have a 0.95 mm nominal axial gap to the rotor.','The older 0.95 mm seal-plate gap was historical and does not apply to R05.')
 w(p,h)
