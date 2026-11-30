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

def set_cell_margins(cell, top=80, bottom=80, left=100, right=100):
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = OxmlElement('w:tcMar')
    for m, val in [('top', top), ('bottom', bottom), ('left', left), ('right', right)]:
        node = OxmlElement(f'w:{m}')
        node.set(qn('w:w'), str(val))
        node.set(qn('w:type'), 'dxa')
        tcMar.append(node)
    tcPr.append(tcMar)

def set_cell_border(cell, **kwargs):
    """
    kwargs can be top, bottom, left, right.
    val: 'single', 'none', etc.
    color: hex string e.g. 'CBD5E1'
    sz: border width in 1/8 pt (e.g. '4' = 0.5 pt)
    """
    tcPr = cell._tc.get_or_add_tcPr()
    tcBorders = parse_xml(f'<w:tcBorders {nsdecls("w")}/>')
    for edge in ('top', 'left', 'bottom', 'right'):
        edge_data = kwargs.get(edge)
        if edge_data:
            b_val = edge_data.get('val', 'single')
            b_color = edge_data.get('color', 'CBD5E1')
            b_sz = edge_data.get('sz', '4')
            node = parse_xml(f'<w:{edge} {nsdecls("w")} w:val="{b_val}" w:sz="{b_sz}" w:space="0" w:color="{b_color}"/>')
            tcBorders.append(node)
        else:
            node = parse_xml(f'<w:{edge} {nsdecls("w")} w:val="none"/>')
            tcBorders.append(node)
    tcPr.append(tcBorders)

def add_styled_paragraph(doc, text, style='Normal', space_before=0, space_after=5, line_spacing=1.15):
    p = doc.add_paragraph(style=style)
    p.paragraph_format.space_before = Pt(space_before)
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.line_spacing = line_spacing
    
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
            run.font.size = Pt(9.0)
            run.font.color.rgb = RGBColor(0x99, 0x1B, 0x1B)
        else:
            run = p.add_run(part)
        run.font.name = 'Segoe UI'
    return p

def convert_markdown_to_docx(md_path, docx_path):
    with open(md_path, 'r', encoding='utf-8') as f:
        lines = f.readlines()

    doc = docx.Document()
    
    # Page setup - Margins 0.75 in
    for section in doc.sections:
        section.top_margin = Inches(0.75)
        section.bottom_margin = Inches(0.75)
        section.left_margin = Inches(0.75)
        section.right_margin = Inches(0.75)

    # Base font
    normal_style = doc.styles['Normal']
    normal_style.font.name = 'Segoe UI'
    normal_style.font.size = Pt(9.5)
    normal_style.font.color.rgb = RGBColor(0x1F, 0x29, 0x37)

    in_table = False
    table_lines = []
    in_code_block = False
    code_lines = []

    def flush_table():
        nonlocal in_table, table_lines
        if not table_lines:
            return
        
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
            table.autofit = False

            # Check if this table is the Gantt chart
            header_text = ' '.join(rows[0]).upper()
            is_gantt_table = ('SEM 1' in header_text or 'S1' in header_text) and 'SEM 8' in header_text

            # Column widths definition
            if is_gantt_table:
                col_widths = [Inches(2.35), Inches(0.50), Inches(0.45)] + [Inches(0.46)] * 8
            elif col_count == 4:
                col_widths = [Inches(0.60), Inches(3.60), Inches(0.90), Inches(1.60)]
            elif col_count == 6:
                col_widths = [Inches(1.80), Inches(2.20), Inches(0.65), Inches(1.10), Inches(1.10), Inches(1.10)]
            else:
                col_widths = [Inches(7.0 / col_count)] * col_count

            for row_idx, r in enumerate(rows):
                is_milestone_row = is_gantt_table and any('HITO' in cell.upper() for cell in r)
                mod_in_row = r[1] if len(r) > 1 else ''
                is_testing_row = any('TESTING' in str(c).upper() or 'HOMOLOGACIÓN' in str(c).upper() for c in r)
                
                for col_idx in range(col_count):
                    val = r[col_idx] if col_idx < len(r) else ''
                    cell = table.cell(row_idx, col_idx)
                    cell.width = col_widths[col_idx] if col_idx < len(col_widths) else Inches(0.5)
                    cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
                    
                    p = cell.paragraphs[0]
                    p.paragraph_format.space_before = Pt(2)
                    p.paragraph_format.space_after = Pt(2)

                    # Margins
                    if is_gantt_table and col_idx >= 3:
                        set_cell_margins(cell, top=60, bottom=60, left=40, right=40)
                    else:
                        set_cell_margins(cell, top=70, bottom=70, left=90, right=90)
                    
                    # Align right for numbers/costs
                    is_numeric_col = col_idx in (2, 3, 4, 5) or 'MXN' in val or ' h' in val or '$' in val
                    if is_numeric_col and row_idx > 0 and not is_gantt_table:
                        p.alignment = WD_ALIGN_PARAGRAPH.RIGHT

                    if is_gantt_table and col_idx >= 1:
                        p.alignment = WD_ALIGN_PARAGRAPH.CENTER

                    # HEADER ROW
                    if row_idx == 0:
                        set_cell_background(cell, "0F2C59") # Dark Navy Blue
                        clean = val.replace('**', '')
                        run = p.add_run(clean)
                        run.bold = True
                        run.font.name = 'Segoe UI'
                        run.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
                        run.font.size = Pt(8.5 if is_gantt_table else 9.0)
                        if is_gantt_table and col_idx >= 1:
                            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
                        elif is_numeric_col:
                            p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
                        set_cell_border(cell, 
                                        top={'val': 'single', 'color': '0F2C59', 'sz': '6'},
                                        bottom={'val': 'single', 'color': '0284C7', 'sz': '12'},
                                        left={'val': 'none'}, right={'val': 'none'})
                    else:
                        # GANTT TABLE SPECIAL STYLING
                        if is_gantt_table:
                            if col_idx >= 3 and ('█' in val or '■' in val):
                                # Determine bar color
                                if 'M1' in mod_in_row and not is_testing_row:
                                    bar_color = "0284C7" # Sky Blue 600
                                elif is_testing_row:
                                    bar_color = "0D9488" # Teal 600
                                else:
                                    bar_color = "2563EB" # Royal Blue 600
                                set_cell_background(cell, bar_color)
                                run = p.add_run(" ")
                                run.font.size = Pt(6.0)
                                set_cell_border(cell, 
                                                top={'val': 'single', 'color': 'FFFFFF', 'sz': '4'},
                                                bottom={'val': 'single', 'color': 'FFFFFF', 'sz': '4'},
                                                left={'val': 'single', 'color': 'FFFFFF', 'sz': '4'},
                                                right={'val': 'single', 'color': 'FFFFFF', 'sz': '4'})
                            elif col_idx >= 3 and ('★' in val):
                                set_cell_background(cell, "F59E0B") # Amber Gold
                                run = p.add_run("★")
                                run.bold = True
                                run.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
                                run.font.size = Pt(8.5)
                                set_cell_border(cell, 
                                                top={'val': 'single', 'color': 'D97706', 'sz': '6'},
                                                bottom={'val': 'single', 'color': 'D97706', 'sz': '6'},
                                                left={'val': 'single', 'color': 'D97706', 'sz': '6'},
                                                right={'val': 'single', 'color': 'D97706', 'sz': '6'})
                            elif is_milestone_row:
                                set_cell_background(cell, "FEF3C7") # Warm light amber
                                parts = re.split(r'(\*\*.*?\*\*)', val)
                                for part in parts:
                                    clean = part.replace('**', '')
                                    run = p.add_run(clean)
                                    run.bold = True
                                    run.font.color.rgb = RGBColor(0x92, 0x40, 0x0E)
                                    run.font.size = Pt(8.5)
                                set_cell_border(cell, 
                                                top={'val': 'single', 'color': 'F59E0B', 'sz': '6'},
                                                bottom={'val': 'single', 'color': 'F59E0B', 'sz': '6'})
                            else:
                                if row_idx % 2 == 1:
                                    set_cell_background(cell, "F8FAFC")
                                else:
                                    set_cell_background(cell, "FFFFFF")
                                
                                # Grid borders for Gantt timeline
                                if col_idx >= 3:
                                    set_cell_border(cell, 
                                                    top={'val': 'single', 'color': 'E2E8F0', 'sz': '2'},
                                                    bottom={'val': 'single', 'color': 'E2E8F0', 'sz': '2'},
                                                    left={'val': 'single', 'color': 'E2E8F0', 'sz': '2'},
                                                    right={'val': 'single', 'color': 'E2E8F0', 'sz': '2'})
                                else:
                                    set_cell_border(cell, 
                                                    top={'val': 'single', 'color': 'E2E8F0', 'sz': '2'},
                                                    bottom={'val': 'single', 'color': 'E2E8F0', 'sz': '2'})

                                parts = re.split(r'(\*\*.*?\*\*|\*.*?\*|`.*?`)', val)
                                for part in parts:
                                    if part.startswith('**') and part.endswith('**'):
                                        run = p.add_run(part[2:-2])
                                        run.bold = True
                                    else:
                                        run = p.add_run(part)
                                    run.font.name = 'Segoe UI'
                                    run.font.size = Pt(8.0 if col_idx >= 3 else 8.5)
                        else:
                            # STANDARD TABLES (PRICING, PAYMENT OPTIONS, DELIVERABLES)
                            if "TOTAL" in val.upper() or "SUB" in val.upper():
                                set_cell_background(cell, "E2E8F0") # Accent Slate
                                set_cell_border(cell, 
                                                top={'val': 'single', 'color': '0F2C59', 'sz': '6'},
                                                bottom={'val': 'single', 'color': '0F2C59', 'sz': '8'})
                            elif "OPCIÓN" in val.upper() or "OPCION" in val.upper():
                                set_cell_background(cell, "EFF6FF") # Light Blue Tint
                                set_cell_border(cell, 
                                                top={'val': 'single', 'color': 'BFDBFE', 'sz': '4'},
                                                bottom={'val': 'single', 'color': 'BFDBFE', 'sz': '4'})
                            elif row_idx % 2 == 1:
                                set_cell_background(cell, "F8FAFC")
                                set_cell_border(cell, 
                                                top={'val': 'single', 'color': 'E2E8F0', 'sz': '2'},
                                                bottom={'val': 'single', 'color': 'E2E8F0', 'sz': '2'})
                            else:
                                set_cell_background(cell, "FFFFFF")
                                set_cell_border(cell, 
                                                top={'val': 'single', 'color': 'E2E8F0', 'sz': '2'},
                                                bottom={'val': 'single', 'color': 'E2E8F0', 'sz': '2'})
                                
                            parts = re.split(r'(\*\*.*?\*\*|\*.*?\*|`.*?`)', val)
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
                                    run.font.size = Pt(8.5)
                                    run.font.color.rgb = RGBColor(0x99, 0x1B, 0x1B)
                                else:
                                    run = p.add_run(part)
                                run.font.name = 'Segoe UI'
                                run.font.size = Pt(8.5 if col_count >= 5 else 9.0)

            # Spacing after table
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
        run.font.size = Pt(8.5)
        run.font.color.rgb = RGBColor(0x1E, 0x29, 0x3B)
        in_code_block = False
        code_lines = []

    for line in lines:
        stripped = line.strip()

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

        if stripped.startswith('|'):
            if not in_table:
                in_table = True
                table_lines = []
            table_lines.append(stripped)
            continue
        elif in_table:
            flush_table()

        if stripped.startswith('# '):
            p = doc.add_paragraph()
            p.paragraph_format.space_before = Pt(18)
            p.paragraph_format.space_after = Pt(6)
            run = p.add_run(stripped[2:])
            run.bold = True
            run.font.name = 'Segoe UI'
            run.font.size = Pt(19)
            run.font.color.rgb = RGBColor(0x0F, 0x2C, 0x59)
        elif stripped.startswith('## '):
            p = doc.add_paragraph()
            p.paragraph_format.space_before = Pt(14)
            p.paragraph_format.space_after = Pt(5)
            run = p.add_run(stripped[3:])
            run.bold = True
            run.font.name = 'Segoe UI'
            run.font.size = Pt(13.5)
            run.font.color.rgb = RGBColor(0x0F, 0x2C, 0x59)
        elif stripped.startswith('### '):
            p = doc.add_paragraph()
            p.paragraph_format.space_before = Pt(10)
            p.paragraph_format.space_after = Pt(4)
            run = p.add_run(stripped[4:])
            run.bold = True
            run.font.name = 'Segoe UI'
            run.font.size = Pt(11)
            run.font.color.rgb = RGBColor(0x1E, 0x3A, 0x8A)
        elif stripped.startswith('#### '):
            p = doc.add_paragraph()
            p.paragraph_format.space_before = Pt(8)
            p.paragraph_format.space_after = Pt(3)
            run = p.add_run(stripped[5:])
            run.bold = True
            run.font.name = 'Segoe UI'
            run.font.size = Pt(10)
            run.font.color.rgb = RGBColor(0x33, 0x41, 0x55)
        elif stripped.startswith('---'):
            p = doc.add_paragraph()
            p.paragraph_format.space_before = Pt(4)
            p.paragraph_format.space_after = Pt(6)
            run = p.add_run('—' * 60)
            run.font.color.rgb = RGBColor(0xCB, 0xD5, 0xE1)
        elif stripped.startswith('> '):
            # Callout block
            table = doc.add_table(rows=1, cols=1)
            table.alignment = WD_TABLE_ALIGNMENT.CENTER
            table.autofit = True
            cell = table.cell(0, 0)
            set_cell_background(cell, "F0F9FF")
            set_cell_margins(cell, top=100, bottom=100, left=140, right=140)
            set_cell_border(cell, left={'val': 'single', 'color': '0284C7', 'sz': '24'})
            p = cell.paragraphs[0]
            p.paragraph_format.space_before = Pt(2)
            p.paragraph_format.space_after = Pt(2)
            
            clean_text = stripped[2:].replace('**', '')
            run = p.add_run("ℹ️  " + clean_text)
            run.font.name = 'Segoe UI'
            run.font.size = Pt(9.0)
            run.font.color.rgb = RGBColor(0x03, 0x69, 0xA1)
            
            p_spacer = doc.add_paragraph()
            p_spacer.paragraph_format.space_before = Pt(0)
            p_spacer.paragraph_format.space_after = Pt(4)
        elif stripped.startswith('- ') or stripped.startswith('* '):
            p = doc.add_paragraph(style='List Bullet')
            p.paragraph_format.space_before = Pt(1)
            p.paragraph_format.space_after = Pt(3)
            p.paragraph_format.line_spacing = 1.15
            content = stripped[2:]
            parts = re.split(r'(\*\*.*?\*\*|\*.*?\*|`.*?`)', content)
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
                    run.font.size = Pt(8.5)
                    run.font.color.rgb = RGBColor(0x99, 0x1B, 0x1B)
                else:
                    run = p.add_run(part)
                run.font.name = 'Segoe UI'
                run.font.size = Pt(9.0)
        elif re.match(r'^\s*[\*\-]\s+', line):
            indent_count = len(line) - len(line.lstrip())
            p = doc.add_paragraph(style='List Bullet 2' if indent_count >= 4 else 'List Bullet')
            p.paragraph_format.space_before = Pt(1)
            p.paragraph_format.space_after = Pt(2)
            p.paragraph_format.left_indent = Inches(0.25 * (indent_count // 2))
            content = re.sub(r'^\s*[\*\-]\s+', '', line).strip()
            parts = re.split(r'(\*\*.*?\*\*|\*.*?\*|`.*?`)', content)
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
                    run.font.size = Pt(8.5)
                    run.font.color.rgb = RGBColor(0x99, 0x1B, 0x1B)
                else:
                    run = p.add_run(part)
                run.font.name = 'Segoe UI'
                run.font.size = Pt(9.0)
        elif stripped:
            add_styled_paragraph(doc, stripped, space_before=2, space_after=5)

    if in_table:
        flush_table()
    if in_code_block:
        flush_code()

    os.makedirs(os.path.dirname(docx_path), exist_ok=True)
    doc.save(docx_path)
    print(f"Document saved successfully: {docx_path}")

if __name__ == '__main__':
    md_file = '/Volumes/MacData/Projects/Eurollantas/Website/importadora-euro/documentacion/06_COTIZACION_FACTURACION_CFDI_Y_MODULO_B2B.md'
    docx_file = '/Volumes/MacData/Projects/Eurollantas/Website/importadora-euro/documentacion/06_Cotizacion_Facturacion_CFDI_y_Modulo_B2B_importadoraeuro.docx'
    convert_markdown_to_docx(md_file, docx_file)
