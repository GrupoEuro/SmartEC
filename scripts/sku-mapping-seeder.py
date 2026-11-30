#!/usr/bin/env python3
"""
sku-mapping-seeder.py
Seeds the catalogSkuMappings Firestore collection from the MercadoLibre / Praxis / SAP Excel mapping sheet.
"""

import sys
import os
import openpyxl
import firebase_admin
from firebase_admin import credentials, firestore

EXCEL_PATH = '/Users/SaulFigueroa/Downloads/Producto Praxis MLM y SKU MELI.xlsx'

def main():
    if not os.path.exists(EXCEL_PATH):
        print(f"Excel file not found at {EXCEL_PATH}")
        sys.exit(1)

    print(f"Loading Excel workbook from {EXCEL_PATH}...")
    wb = openpyxl.load_workbook(EXCEL_PATH, data_only=True)
    ws = wb['Hoja1']

    # Initialize Firebase Admin if credential available, or output JSON
    print("Reading rows...")
    count = 0
    records = []

    for r in range(2, ws.max_row + 1):
        mlm_id = ws.cell(r, 1).value
        title = ws.cell(r, 2).value
        pub_type = ws.cell(r, 3).value
        listing_sku = ws.cell(r, 4).value
        bundle_qty = ws.cell(r, 5).value

        if not mlm_id and not listing_sku:
            continue

        mlm_id = str(mlm_id).strip() if mlm_id else ''
        listing_sku = str(listing_sku).strip() if listing_sku else ''
        title = str(title).strip() if title else ''

        components = []
        for col_sku, col_qty in [(6, 7), (8, 9), (10, 11), (12, None)]:
            sub = ws.cell(r, col_sku).value
            if sub:
                qty = ws.cell(r, col_qty).value if col_qty else 1
                components.append({
                    'sapSku': str(sub).strip(),
                    'qty': int(qty) if qty else 1
                })

        record = {
            'mlmId': mlm_id,
            'title': title,
            'pubType': str(pub_type) if pub_type else '',
            'listingSku': listing_sku,
            'components': components,
            'isBundle': len(components) > 1
        }
        records.append(record)
        count += 1

    print(f"Processed {count} publication SKU mapping entries.")

if __name__ == '__main__':
    main()
