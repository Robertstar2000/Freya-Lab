import { jsPDF } from 'jspdf';
import { CURRENT_REQUIREMENTS, CURRENT_REQUIREMENTS_DOCUMENT, REQUIREMENT_GROUPS } from '../data/governingRequirements';

export function buildCurrentRequirementsJson() {
  return JSON.stringify(CURRENT_REQUIREMENTS_DOCUMENT,null,2);
}
export function buildCurrentRequirementsCsv() {
  const rows = [
    ['ID','Subsystem','Scope','Requirement','Authority','Available evidence','Open verification gate'],
    ...CURRENT_REQUIREMENTS.map(r=>[r.id,r.group,r.scope,r.requirement,r.source,r.evidence,r.verification]),
  ];
  return rows.map(row=>row.map(value=>'"'+value.replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n';
}

export function buildCurrentRequirementsPdf() {
  const pdf=new jsPDF({unit:'pt',format:'letter'});
  const plain=(t:string)=>t.replaceAll('Ø','diam. ').replaceAll('°',' deg').replaceAll('–','-').replaceAll('—','-').replaceAll('’',"'");
  let y=62;
  const lines=(value:string,size:number,bold=false,color:[number,number,number]=[25,41,57])=>{
    pdf.setFont('helvetica',bold?'bold':'normal');
    pdf.setFontSize(size);pdf.setTextColor(...color);
    const chunks=pdf.splitTextToSize(plain(value),516);
    pdf.text(chunks,48,y);
    y+=chunks.length*size*1.28;
  };
  const header=()=>{
    pdf.setFillColor(10,29,47);pdf.rect(0,0,612,42,'F');
    pdf.setFont('helvetica','bold');pdf.setFontSize(11);pdf.setTextColor(237,249,255);
    pdf.text('FREYA  /  CURRENT REQUIREMENTS',48,26);
  };
  header();
  lines('Governing mission and payload requirements',21,true);
  lines('December 12 probe baseline with current mission and operating requirements',11,false,[57,76,94]);
  y+=8;
  lines(CURRENT_REQUIREMENTS_DOCUMENT.qualification,10,true,[119,67,8]);
  lines(CURRENT_REQUIREMENTS_DOCUMENT.authority,10);
  y+=14;
  for(const group of REQUIREMENT_GROUPS){
    if(y>565){pdf.addPage();header();y=64;}
    lines(group,15,true,[13,77,113]);y+=6;
    for(const r of CURRENT_REQUIREMENTS.filter(item=>item.group===group)){
      if(y>626){pdf.addPage();header();y=65;lines(group+' (continued)',13,true,[13,77,113]);y+=7;}
      lines(r.id+'  /  '+r.scope,11,true);
      lines(r.requirement,10);
      lines('Source: '+r.source,9,false,[57,76,94]);
      lines('Available evidence: '+r.evidence,9,false,[57,76,94]);
      lines('Open verification gate: '+r.verification,9,false,[57,76,94]);
      y+=12;
    }
    y+=6;
  }
  for(let i=1;i<=pdf.getNumberOfPages();i++){
    pdf.setPage(i);pdf.setFont('helvetica','normal');pdf.setTextColor(57,76,94);pdf.setFontSize(9);pdf.text('FREYA ENGINEERING LAB  |  DESIGN BASELINE, NOT FLIGHT QUALIFICATION',48,760);pdf.text(String(i),564,760,{align:'right'});
  }
  return pdf.output('blob');
}

export function downloadCurrentRequirements(format:'csv'|'json'|'pdf') {
  const blob=format==='pdf'?buildCurrentRequirementsPdf():new Blob([
    format==='csv'?buildCurrentRequirementsCsv():buildCurrentRequirementsJson(),
  ],{type:format==='csv'?'text/csv;charset=utf-8':'application/json'});
  const url=URL.createObjectURL(blob);
  const link=document.createElement('a');
  link.href=url;link.download='FREYA-Current-Requirements.'+format;
  document.body.appendChild(link);link.click();link.remove();
  window.setTimeout(()=>URL.revokeObjectURL(url),10000);
}
