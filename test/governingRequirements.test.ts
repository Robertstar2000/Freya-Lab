import test from 'node:test';
import assert from 'node:assert/strict';
import {CURRENT_REQUIREMENTS,CURRENT_MISSION_BASELINES,REQUIREMENT_GROUPS} from '../src/data/governingRequirements';
import {buildCurrentRequirementsCsv,buildCurrentRequirementsJson,buildCurrentRequirementsPdf} from '../src/utils/governingRequirementsExport';

test('current requirements have durable IDs and open evidence gates, without superseded seven-vial assay',()=>{
  const req=CURRENT_REQUIREMENTS;
  assert.equal(new Set(req.map(r=>r.id)).size,req.length);
  for(const r of req){
    assert.match(r.id,/^[MPSCQ]-\d{2}$/);
    assert.ok(REQUIREMENT_GROUPS.includes(r.group));
    assert.ok(r.source.length>15&&r.verification.length>20&&r.evidence.length>15);
  }
  const reqText=req.map(r=>r.requirement).join(' ');
  assert.doesNotMatch(reqText,/seven\s+vials|lab.on.chip|(?:radioactive|isotope)\s+detection/i);
  assert.match(reqText,/fixed scraper/);
  assert.match(req.find(r=>r.id==='P-03')!.requirement,/14 independently sealed wedge vials.*1.00 mm.*4.00 cc working volume/);
  assert.match(req.find(r=>r.id==='P-07')!.requirement,/Independently protect the no-regolith controls/);
  assert.match(req.find(r=>r.id==='P-05')!.requirement,/carbon-composite outer wall and fixed sleeve/);
  assert.match(req.find(r=>r.id==='P-05')!.evidence,/not a qualification result/);
  assert.match(req.find(r=>r.id==='S-04')!.requirement,/14 individually closing lid pods/);
  assert.match(req.find(r=>r.id==='S-02')!.requirement,/During filling.*resonance/);
  assert.match(req.find(r=>r.id==='S-03')!.requirement,/After all vials have been resealed/);
  assert.match(req.find(r=>r.id==='S-06')!.requirement,/flight computer as the master.*14 lid MEMS sensors.*14 rotor piezos.*battery and\/or supercapacitor power/);
});
test('configuration B does not inherit A probe mass or pressure-payload allocation',()=>{
  assert.equal(CURRENT_MISSION_BASELINES[0].probeDesignMassKg,2);
  assert.equal(CURRENT_MISSION_BASELINES[1].probeDesignMassKg,null);
  assert.equal(CURRENT_MISSION_BASELINES[1].probesPerCapsule*CURRENT_MISSION_BASELINES[1].capsules,14);
  assert.ok(CURRENT_REQUIREMENTS.filter(r=>r.group==='Science & assay').every(r=>r.scope==='2029 precursor'));
});
test('CSV, JSON and PDF exports draw from the same current register',async()=>{
  const payload=JSON.parse(buildCurrentRequirementsJson());
  assert.equal(payload.requirements.length,CURRENT_REQUIREMENTS.length);
  const csv=buildCurrentRequirementsCsv();
  assert.equal(csv.trimEnd().split('\r\n').length,CURRENT_REQUIREMENTS.length+1);
  for(const r of CURRENT_REQUIREMENTS)assert.ok(csv.includes('"'+r.id+'"'));
  const pdf=buildCurrentRequirementsPdf();
  assert.equal(pdf.type,'application/pdf');
  assert.match(await pdf.slice(0,12).text(),/^%PDF/);
});

test('governing mission allocations match the default delivery models without approving B payload mass',async()=>{
  const {createDefaultState}=await import('../src/physics/flightEngine');
  for(const b of CURRENT_MISSION_BASELINES){
    const m=createDefaultState(b.config).mission;
    assert.equal(m.vehicles,b.capsules);
    assert.equal(m.count,b.probesPerCapsule);
    assert.equal(m.wetKg,b.retroBurnAllocationKg);
    assert.equal(m.diameterM,b.capsuleDiameterM);
    assert.equal(m.pcmChuteM,b.carrierChuteDiameterM);
    if(b.probeDesignMassKg!==null)assert.equal(m.probeKg,b.probeDesignMassKg);
  }
});
