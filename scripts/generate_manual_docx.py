import os
import re
import docx
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import qn, nsdecls

def set_cell_background(cell, fill_hex):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{fill_hex}"/>')
    tcPr.append(shd)

def set_cell_margins(cell, top=100, bottom=100, left=150, right=150):
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = OxmlElement('w:tcMar')
    for m, val in [('top', top), ('bottom', bottom), ('left', left), ('right', right)]:
        node = OxmlElement(f'w:{m}')
        node.set(qn('w:w'), str(val))
        node.set(qn('w:type'), 'dxa')
        tcMar.append(node)
    tcPr.append(tcMar)

def add_styled_paragraph(doc, text, style='Normal', space_before=0, space_after=6, line_spacing=1.15):
    p = doc.add_paragraph(style=style)
    p.paragraph_format.space_before = Pt(space_before)
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.line_spacing = line_spacing
    
    # Process bold, italic, code formatting
    parts = re.split(r'(\*\*.*?\*\*|\*.*?\*|`.*?`)', text)
    for part in parts:
        if not part:
            continue
        if part.startswith('**') and part.endswith('**'):
            run = p.add_run(part[2:-2])
            run.bold = True
        elif part.startswith('*') and part.endswith('*'):
            run = p.add_run(part[1:-1])
            run.italic = True
        elif part.startswith('`') and part.endswith('`'):
            run = p.add_run(part[1:-1])
            run.font.name = 'Consolas'
            run.font.size = Pt(9.5)
            run.font.color.rgb = RGBColor(0x99, 0x1B, 0x1B) # red/brick tone
        else:
            run = p.add_run(part)
    return p

def convert_markdown_to_docx(md_path, docx_path):
    with open(md_path, 'r', encoding='utf-8') as f:
        lines = f.readlines()

    doc = docx.Document()
    
    # Page setup - Margins 0.8 in
    for section in doc.sections:
        section.top_margin = Inches(0.8)
        section.bottom_margin = Inches(0.8)
        section.left_margin = Inches(0.8)
        section.right_margin = Inches(0.8)

    # Base font
    normal_style = doc.styles['Normal']
    normal_style.font.name = 'Segoe UI'
    normal_style.font.size = Pt(10.5)
    normal_style.font.color.rgb = RGBColor(0x22, 0x22, 0x22)

    in_table = False
    table_lines = []
    in_code_block = False
    code_lines = []

    def flush_table():
        nonlocal in_table, table_lines
        if not table_lines:
            return
        
        # Parse table rows
        rows = []
        for tl in table_lines:
            tl = tl.strip()
            if not tl or re.match(r'^\|?[\s\-:|]+\|?$', tl):
                continue
            cells = [c.strip() for c in tl.strip('|').split('|')]
            rows.append(cells)
        
        if rows:
            col_count = max(len(r) for r in rows)
            table = doc.add_table(rows=len(rows), cols=col_count)
            table.alignment = WD_TABLE_ALIGNMENT.CENTER
            table.autofit = True

            for row_idx, r in enumerate(rows):
                for col_idx in range(col_count):
                    val = r[col_idx] if col_idx < len(r) else ''
                    cell = table.cell(row_idx, col_idx)
                    cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
                    set_cell_margins(cell, top=100, bottom=100, left=140, right=140)
                    
                    p = cell.paragraphs[0]
                    p.paragraph_format.space_before = Pt(2)
                    p.paragraph_format.space_after = Pt(2)
                    
                    if row_idx == 0:
                        set_cell_background(cell, "0F2C59") # Dark Navy Blue
                        parts = re.split(r'(\*\*.*?\*\*)', val)
                        for part in parts:
                            clean = part.replace('**', '')
                            run = p.add_run(clean)
                            run.bold = True
                            run.font.name = 'Segoe UI'
                            run.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
                            run.font.size = Pt(9.5)
                    else:
                        if row_idx % 2 == 1:
                            set_cell_background(cell, "F8FAFC") # light slate
                        else:
                            set_cell_background(cell, "FFFFFF")
                        parts = re.split(r'(\*\*.*?\*\*|\*.*?\*|`.*?`)', val)
                        for part in parts:
                            if part.startswith('**') and part.endswith('**'):
                                run = p.add_run(part[2:-2])
                                run.bold = True
                            elif part.startswith('*') and part.endswith('*'):
                                run = p.add_run(part[1:-1])
                                run.italic = True
                            elif part.startswith('`') and part.endswith('`'):
                                run = p.add_run(part[1:-1])
                                run.font.name = 'Consolas'
                                run.font.size = Pt(8.5)
                                run.font.color.rgb = RGBColor(0x99, 0x1B, 0x1B)
                            else:
                                run = p.add_run(part)
                            run.font.name = 'Segoe UI'
                            run.font.size = Pt(9.0)

            # Add spacing after table
            p_spacer = doc.add_paragraph()
            p_spacer.paragraph_format.space_before = Pt(0)
            p_spacer.paragraph_format.space_after = Pt(6)

        in_table = False
        table_lines = []

    def flush_code():
        nonlocal in_code_block, code_lines
        if not code_lines:
            return
        code_text = ''.join(code_lines)
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(4)
        p.paragraph_format.space_after = Pt(6)
        run = p.add_run(code_text)
        run.font.name = 'Consolas'
        run.font.size = Pt(9.0)
        run.font.color.rgb = RGBColor(0x1E, 0x29, 0x3B)
        
        in_code_block = False
        code_lines = []

    for line in lines:
        stripped = line.strip()

        # Handle code blocks
        if stripped.startswith('```'):
            if in_code_block:
                flush_code()
            else:
                if in_table:
                    flush_table()
                in_code_block = True
                code_lines = []
            continue

        if in_code_block:
            code_lines.append(line)
            continue

        # Handle tables
        if stripped.startswith('|'):
            if not in_table:
                in_table = True
                table_lines = []
            table_lines.append(stripped)
            continue
        elif in_table:
            flush_table()

        # Handle headers
        if stripped.startswith('# '):
            p = doc.add_paragraph()
            p.paragraph_format.space_before = Pt(18)
            p.paragraph_format.space_after = Pt(8)
            run = p.add_run(stripped[2:])
            run.bold = True
            run.font.name = 'Segoe UI'
            run.font.size = Pt(20)
            run.font.color.rgb = RGBColor(0x0F, 0x2C, 0x59) # Navy
        elif stripped.startswith('## '):
            p = doc.add_paragraph()
            p.paragraph_format.space_before = Pt(14)
            p.paragraph_format.space_after = Pt(6)
            run = p.add_run(stripped[3:])
            run.bold = True
            run.font.name = 'Segoe UI'
            run.font.size = Pt(15)
            run.font.color.rgb = RGBColor(0x0F, 0x2C, 0x59)
        elif stripped.startswith('### '):
            p = doc.add_paragraph()
            p.paragraph_format.space_before = Pt(10)
            p.paragraph_format.space_after = Pt(4)
            run = p.add_run(stripped[4:])
            run.bold = True
            run.font.name = 'Segoe UI'
            run.font.size = Pt(12)
            run.font.color.rgb = RGBColor(0x33, 0x41, 0x55) # Slate 700
        elif stripped.startswith('#### '):
            p = doc.add_paragraph()
            p.paragraph_format.space_before = Pt(8)
            p.paragraph_format.space_after = Pt(3)
            run = p.add_run(stripped[5:])
            run.bold = True
            run.font.name = 'Segoe UI'
            run.font.size = Pt(11)
            run.font.color.rgb = RGBColor(0x47, 0x55, 0x69)
        elif stripped.startswith('---'):
            # Divider
            p = doc.add_paragraph()
            p.paragraph_format.space_before = Pt(6)
            p.paragraph_format.space_after = Pt(6)
            run = p.add_run('—' * 55)
            run.font.color.rgb = RGBColor(0xCB, 0xD5, 0xE1)
        elif stripped.startswith('> '):
            # Blockquote / Callout
            p = doc.add_paragraph()
            p.paragraph_format.space_before = Pt(4)
            p.paragraph_format.space_after = Pt(4)
            p.paragraph_format.left_indent = Inches(0.3)
            run = p.add_run('▍ ')
            run.bold = True
            run.font.color.rgb = RGBColor(0x0F, 0x2C, 0x59)
            add_styled_paragraph(doc, stripped[2:], space_before=0, space_after=4)
        elif stripped.startswith('- ') or stripped.startswith('* '):
            # Bullet list
            p = doc.add_paragraph(style='List Bullet')
            p.paragraph_format.space_before = Pt(1)
            p.paragraph_format.space_after = Pt(3)
            p.paragraph_format.line_spacing = 1.15
            content = stripped[2:]
            parts = re.split(r'(\*\*.*?\*\*|\*.*?\*|`.*?`)', content)
            for part in parts:
                if part.startswith('**') and part.endswith('**'):
                    r = p.add_run(part[2:-2])
                    r.bold = True
                elif part.startswith('*') and part.endswith('*'):
                    r = p.add_run(part[1:-1])
                    r.italic = True
                elif part.startswith('`') and part.endswith('`'):
                    r = p.add_run(part[1:-1])
                    r.font.name = 'Consolas'
                    r.font.size = Pt(9.0)
                    r.font.color.rgb = RGBColor(0x99, 0x1B, 0x1B)
                else:
                    p.add_run(part)
        elif re.match(r'^\d+\.\s', stripped):
            # Numbered list
            p = doc.add_paragraph(style='List Number')
            p.paragraph_format.space_before = Pt(1)
            p.paragraph_format.space_after = Pt(3)
            p.paragraph_format.line_spacing = 1.15
            content = re.sub(r'^\d+\.\s', '', stripped)
            parts = re.split(r'(\*\*.*?\*\*|\*.*?\*|`.*?`)', content)
            for part in parts:
                if part.startswith('**') and part.endswith('**'):
                    r = p.add_run(part[2:-2])
                    r.bold = True
                elif part.startswith('*') and part.endswith('*'):
                    r = p.add_run(part[1:-1])
                    r.italic = True
                elif part.startswith('`') and part.endswith('`'):
                    r = p.add_run(part[1:-1])
                    r.font.name = 'Consolas'
                    r.font.size = Pt(9.0)
                    r.font.color.rgb = RGBColor(0x99, 0x1B, 0x1B)
                else:
                    p.add_run(part)
        elif stripped:
            add_styled_paragraph(doc, stripped, space_before=2, space_after=6)

    if in_table:
        flush_table()
    if in_code_block:
        flush_code()

    doc.save(docx_path)
    print(f"Document saved successfully: {docx_path}")

if __name__ == '__main__':
    md = '/Volumes/MacData/Projects/Eurollantas/Website/importadora-euro/docs/MANUAL_DE_USUARIO_Y_ADMINISTRACION.md'
    out = '/Volumes/MacData/Projects/Eurollantas/Website/importadora-euro/docs/Manual_de_Usuario_y_Administracion_importadoraeuro.docx'
    convert_markdown_to_docx(md, out)
