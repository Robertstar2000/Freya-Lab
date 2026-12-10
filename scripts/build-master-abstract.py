"""Render the canonical FREYA web abstract as a two-page site download (ReportLab)."""
import json
from pathlib import Path
from xml.sax.saxutils import escape

from reportlab.lib.colors import HexColor
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import PageBreak, Paragraph, SimpleDocTemplate, Spacer

root = Path(__file__).resolve().parent.parent
data = json.loads((root / 'src/data/masterAbstract.json').read_text())
out = root / 'public/assets/master-pitch/FREYA_Extended_Scientific_Abstract.pdf'
ink, slate, blue = map(HexColor, ['#10243b', '#33485e', '#075985'])
def style(name, font, size, line, *, color=ink, after=8):
    return ParagraphStyle(name, fontName=font, fontSize=size, leading=line,
                          textColor=color, spaceAfter=after, alignment=TA_LEFT)
label = style('Label', 'Helvetica-Bold', 9, 12, color=blue, after=10)
title = style('Title', 'Helvetica-Bold', 24, 27, after=14)
section = style('Section', 'Helvetica-Bold', 15, 18, after=8)
body = style('Body', 'Helvetica', 10.5, 15, color=slate, after=9)
citation = style('Citation', 'Helvetica', 9.5, 13, color=blue, after=5)

def plain(text):
    return text.replace('–','-').replace('—','-').replace('’',"'")

def paragraph(text, style_):
    return Paragraph(escape(plain(text)), style_)

def draw_footer(canvas, document):
    canvas.setStrokeColor(HexColor('#cad8e3'))
    canvas.line(48, 42, 564, 42)
    canvas.setFont('Helvetica', 8)
    canvas.setFillColor(slate)
    canvas.drawString(48, 28, 'FREYA ENGINEERING LAB  |  CONCEPT STUDY, NOT FLIGHT VALIDATION')
    canvas.drawRightString(564, 28, str(document.page))

def append_section(story, record):
    story.append(paragraph(record['title'], section))
    story.extend(paragraph(text, body) for text in record['paragraphs'])

doc = SimpleDocTemplate(str(out), pagesize=letter, topMargin=46, bottomMargin=54,
                        leftMargin=48, rightMargin=48, title=plain(data['title']),
                        author='FREYA Engineering Lab')
story = [paragraph(data['subtitle'], label), paragraph(data['title'], title),
         paragraph(data['lead'], body), Spacer(1, 6)]
append_section(story, data['sections'][0])
append_section(story, data['sections'][1])
story.extend([PageBreak(), paragraph('FREYA  |  EXTENDED SCIENTIFIC ABSTRACT', label),
              Spacer(1, 8)])
append_section(story, data['sections'][2])
story.extend([Spacer(1, 10), paragraph('Sources', section)])
for item in data['references']:
    story.append(Paragraph(f'<link href="{escape(item["url"])}">{escape(plain(item["label"]))}</link>', citation))
doc.build(story, onFirstPage=draw_footer, onLaterPages=draw_footer)
