import { Injectable } from '@angular/core';

@Injectable({
    providedIn: 'root'
})
export class ExcelExportService {
    /**
     * Dynamically imports 'xlsx' and exports an array of objects as a downloadable .xlsx file.
     * @param data Array of flat objects to export
     * @param fileName File name for the download (without extension, e.g. "Reporte_Facturacion_2026")
     * @param sheetName Name of the sheet inside the workbook (e.g. "Facturas")
     */
    async exportToExcel(data: any[], fileName: string, sheetName: string = 'Datos'): Promise<void> {
        if (!data || data.length === 0) {
            console.warn('[ExcelExportService] No data provided to export.');
            return;
        }

        try {
            const XLSX = await import('xlsx');
            const worksheet = XLSX.utils.json_to_sheet(data);

            // Auto-fit column widths
            const colWidths = Object.keys(data[0] || {}).map(key => {
                const maxLen = Math.max(
                    key.length,
                    ...data.map(row => String(row[key] ?? '').length)
                );
                return { wch: Math.min(Math.max(maxLen + 3, 10), 50) };
            });
            worksheet['!cols'] = colWidths;

            const workbook = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);

            const sanitizedFileName = fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`;
            XLSX.writeFile(workbook, sanitizedFileName);
        } catch (error) {
            console.error('[ExcelExportService] Error exporting to Excel:', error);
            throw error;
        }
    }
}
