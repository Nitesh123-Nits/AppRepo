"""Rebuilds the small sample files the tests use.   python3 tests/fixtures/make.py tests/fixtures   (needs python-docx, openpyxl, reportlab, Pillow)"""
import io,os,sys
from docx import Document
from docx.shared import Pt, Inches
from docx.enum.text import WD_BREAK
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from openpyxl import Workbook
from openpyxl.styles import Font
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from reportlab.platypus import *
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib import colors
from PIL import Image, ImageDraw, ImageFont
out=sys.argv[1]
im=Image.new('RGB',(240,90),'#93c9ec'); d=ImageDraw.Draw(im); d.rectangle((20,20,100,70),fill='#b3261e'); im.save(f'{out}/pic.png')
D=Document()
def fld(p,code):
    for t in ('begin',None,'end'):
        r=p.add_run()
        if t: e=OxmlElement('w:fldChar'); e.set(qn('w:fldCharType'),t)
        else: e=OxmlElement('w:instrText'); e.text=code
        r._r.append(e)
s=D.sections[0]; s.header.paragraphs[0].text='Quarterly report'; p=s.footer.paragraphs[0]; p.add_run('Page '); fld(p,'PAGE'); p.add_run(' of '); fld(p,'NUMPAGES')
D.add_heading('Service review',1); p=D.add_paragraph('The platform handled '); p.add_run('4.2 million').bold=True; p.add_run(' orders. '); p.add_run('Latency fell').italic=True; p.add_run(' after the cache change, and the team closed every open incident before the end of the quarter.')
D.add_heading('Findings',2)
for t in ('Queue lag is under control','Retries need a cap'): D.add_paragraph(t,style='List Bullet')
for t in ('Add a dead letter topic','Alert on consumer lag','Review pool sizes'): D.add_paragraph(t,style='List Number')
t=D.add_table(rows=1,cols=3); t.style='Table Grid'
for c,x in zip(t.rows[0].cells,('Service','Errors','Owner')): c.text=x; c.paragraphs[0].runs[0].bold=True
for r in (('Orders','12','Asha'),('Payments','3','Ravi'),('Search','48','Meera')):
    for c,x in zip(t.add_row().cells,r): c.text=x
D.add_picture(f'{out}/pic.png',width=Inches(2.5))
for i in range(28): D.add_paragraph(f'Paragraph {i+1}. '+'The consumer commits its offset only after the database transaction succeeds, so a crash replays the message instead of losing it. '*2)
D.save(f'{out}/report.docx')
W=Workbook(); w=W.active; w.title='Sales'; w.append(['City','Units','Revenue','Share'])
for r in (('Mumbai',1200,1534500.5,.42),('Pune',800,920000,.25),('Silchar',310,410250.75,.11)): w.append(r)
for c in w[1]: c.font=Font(bold=True)
for r in w.iter_rows(min_row=2): r[2].number_format='#,##0.00'; r[3].number_format='0%'
w2=W.create_sheet('Dates'); import datetime; w2.append(['When','Event']); w2.append([datetime.date(2026,12,30),'Release']); W.save(f'{out}/sales.xlsx')
S=getSampleStyleSheet(); doc=SimpleDocTemplate(f'{out}/invoice.pdf',pagesize=A4)
foot=lambda c,d:(c.setFont('Helvetica',8),c.drawCentredString(297,22,f'Acme Traders, page {d.page}'))
el=[Paragraph('Invoice 2041',S['Title']),Paragraph('Delivered to the Navi Mumbai office on 12 December. Payment is due within thirty days of the date on this invoice, by bank transfer to the account printed on the last page.',S['BodyText']),Spacer(1,12)]
T=Table([['Item','Qty','Rate','Amount'],['Keyboard','4','1,250.00','5,000.00'],['Monitor arm','2','3,400.00','6,800.00'],['Cable','10','199.00','1,990.00']],colWidths=[180,60,80,90]); T.setStyle(TableStyle([('GRID',(0,0),(-1,-1),.6,colors.grey),('FONTNAME',(0,0),(-1,0),'Helvetica-Bold'),('ALIGN',(1,1),(-1,-1),'RIGHT')])); el+=[T,Spacer(1,14),Paragraph('Terms',S['Heading2'])]
el+=[ListFlowable([Paragraph(x,S['BodyText']) for x in ('Goods stay ours until paid for.','Returns within seven days.','Late payment adds two percent a month.')],bulletType='1')]
el+=[Paragraph(('The warranty covers parts and labour for one year from delivery and does not cover damage from liquids or power surges. '*7),S['BodyText']) for _ in range(9)]
doc.build(el,onFirstPage=foot,onLaterPages=foot)
c=canvas.Canvas(f'{out}/form.pdf',pagesize=A4); c.setFont('Helvetica',12); c.drawString(60,760,'Name'); c.acroForm.textfield(name='full_name',x=140,y=750,width=220,height=22); c.drawString(60,720,'Agree'); c.acroForm.checkbox(name='agree',x=140,y=715,size=18); c.showPage(); c.save()
f=ImageFont.truetype('/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf',46); im=Image.new('RGB',(1240,1754),'#e9e4d8'); d=ImageDraw.Draw(im)
for i,l in enumerate(('Scanned letter','','Dear customer, your parcel left our','warehouse on Monday morning and should','reach you within three working days.','Reference number 77321')): d.text((120,160+i*75),l,font=f,fill='#222')
g=Image.linear_gradient('L').resize(im.size); im=Image.composite(im,Image.new('RGB',im.size,'#777'),g.point(lambda v:255-v//2)); im.save(f'{out}/scan.jpg',quality=80)
c=canvas.Canvas(f'{out}/scan.pdf',pagesize=A4); c.drawImage(f'{out}/scan.jpg',0,0,595,842); c.save()
