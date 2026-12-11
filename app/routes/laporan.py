from flask import Blueprint, jsonify, send_file, request
from app.database import get_connection
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.units import cm
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_CENTER, TA_LEFT
import openpyxl
from openpyxl.styles import Font, Fill, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter
import io
from datetime import datetime

laporan_bp = Blueprint('laporan', __name__)

def get_data_laporan(tgl_mulai=None, tgl_selesai=None):
    conn = get_connection()
    cursor = conn.cursor(dictionary=True)

    # Query laporan penjualan
    query = """
        SELECT 
            o.id as no_order,
            u.nama as nama_pembeli,
            o.total,
            o.status,
            o.metode_bayar,
            o.catatan,
            o.created_at
        FROM orders o
        JOIN users u ON o.user_id = u.id
        WHERE o.status != 'dibatalkan'
    """
    params = []
    if tgl_mulai and tgl_selesai:
        query += " AND DATE(o.created_at) BETWEEN %s AND %s"
        params = [tgl_mulai, tgl_selesai]

    query += " ORDER BY o.created_at DESC"
    cursor.execute(query, params)
    orders = cursor.fetchall()

    # Query menu terlaris
    cursor.execute("""
        SELECT m.nama, SUM(oi.jumlah) as total_terjual,
               SUM(oi.jumlah * oi.harga_satuan) as total_pendapatan
        FROM order_items oi
        JOIN menu m ON oi.menu_id = m.id
        JOIN orders o ON oi.order_id = o.id
        WHERE o.status != 'dibatalkan'
        GROUP BY m.id, m.nama
        ORDER BY total_terjual DESC
        LIMIT 10
    """)
    menu_terlaris = cursor.fetchall()

    # Summary
    cursor.execute("""
            SELECT
                -- Dari sewa lapak (pendapatan admin)
                COUNT(DISTINCT CASE WHEN ts.status='lunas' THEN ts.lapak_id END) as total_lapak_bayar,
                COALESCE(SUM(CASE WHEN ts.status='lunas' THEN ts.jumlah END), 0) as total_pendapatan,
                COUNT(CASE WHEN ts.status='lunas' AND ts.metode_bayar='cash' THEN 1 END) as bayar_cash,
                COUNT(CASE WHEN ts.status='lunas' AND ts.metode_bayar='qris' THEN 1 END) as bayar_qris
            FROM tagihan_sewa ts
        """)
    summary = cursor.fetchone()

    cursor.close()
    conn.close()
    return orders, menu_terlaris, summary

# GET /api/laporan/excel
@laporan_bp.route('/laporan/excel', methods=['GET'])
def export_excel():
    try:
        tgl_mulai = request.args.get('tgl_mulai')
        tgl_selesai = request.args.get('tgl_selesai')
        orders, menu_terlaris, summary = get_data_laporan(tgl_mulai, tgl_selesai)

        wb = openpyxl.Workbook()

        # Warna tema
        ungu = '667EEA'
        ungu_muda = 'EEF0FF'
        abu = 'F8F9FA'

        # ===== SHEET 1: RINGKASAN =====
        ws1 = wb.active
        ws1.title = 'Ringkasan'

        # Header judul
        ws1.merge_cells('A1:D1')
        ws1['A1'] = 'LAPORAN PENJUALAN KANTIN MAHASISWA'
        ws1['A1'].font = Font(bold=True, size=14, color='FFFFFF')
        ws1['A1'].fill = PatternFill('solid', fgColor=ungu)
        ws1['A1'].alignment = Alignment(horizontal='center', vertical='center')
        ws1.row_dimensions[1].height = 30

        ws1.merge_cells('A2:D2')
        ws1['A2'] = f"Dicetak: {datetime.now().strftime('%d %B %Y %H:%M')}"
        ws1['A2'].alignment = Alignment(horizontal='center')
        ws1['A2'].font = Font(color='888888', size=10)

        ws1.append([])

        # Summary
        headers = ['Total Order Selesai', 'Total Pendapatan', 'Bayar Cash', 'Bayar Saldo']
        values = [
            summary['total_order'] or 0,
            f"Rp {int(summary['total_pendapatan'] or 0):,}".replace(',', '.'),
            summary['bayar_cash'] or 0,
            summary['bayar_saldo'] or 0
        ]
        ws1.append(headers)
        ws1.append(values)

        for cell in ws1[4]:
            cell.font = Font(bold=True, color='FFFFFF')
            cell.fill = PatternFill('solid', fgColor=ungu)
            cell.alignment = Alignment(horizontal='center')

        for cell in ws1[5]:
            cell.font = Font(bold=True, size=12)
            cell.fill = PatternFill('solid', fgColor=ungu_muda)
            cell.alignment = Alignment(horizontal='center')

        ws1.append([])

        # Menu terlaris
        ws1.append(['NO', 'NAMA MENU', 'TOTAL TERJUAL', 'TOTAL PENDAPATAN'])
        for cell in ws1[7]:
            cell.font = Font(bold=True, color='FFFFFF')
            cell.fill = PatternFill('solid', fgColor=ungu)
            cell.alignment = Alignment(horizontal='center')

        for i, m in enumerate(menu_terlaris, 1):
            row = ws1.max_row + 1
            ws1.append([
                i, m['nama'],
                int(m['total_terjual']),
                int(m['total_pendapatan'])
            ])
            if i % 2 == 0:
                for cell in ws1[row]:
                    cell.fill = PatternFill('solid', fgColor='F0F4FF')

        # Lebar kolom
        ws1.column_dimensions['A'].width = 6
        ws1.column_dimensions['B'].width = 30
        ws1.column_dimensions['C'].width = 18
        ws1.column_dimensions['D'].width = 22

        # ===== SHEET 2: DETAIL PESANAN =====
        ws2 = wb.create_sheet('Detail Pesanan')

        headers2 = ['NO ORDER', 'NAMA PEMBELI', 'TOTAL', 'STATUS', 'METODE BAYAR', 'CATATAN', 'WAKTU']
        ws2.append(headers2)
        for cell in ws2[1]:
            cell.font = Font(bold=True, color='FFFFFF')
            cell.fill = PatternFill('solid', fgColor=ungu)
            cell.alignment = Alignment(horizontal='center')
        ws2.row_dimensions[1].height = 20

        for i, o in enumerate(orders, 1):
            waktu = str(o['created_at'])[:16] if o['created_at'] else '-'
            ws2.append([
                o['no_order'], o['nama_pembeli'],
                int(o['total']), o['status'],
                o['metode_bayar'], o['catatan'] or '-', waktu
            ])
            if i % 2 == 0:
                for cell in ws2[i+1]:
                    cell.fill = PatternFill('solid', fgColor=abu)

        ws2.column_dimensions['A'].width = 10
        ws2.column_dimensions['B'].width = 25
        ws2.column_dimensions['C'].width = 15
        ws2.column_dimensions['D'].width = 12
        ws2.column_dimensions['E'].width = 14
        ws2.column_dimensions['F'].width = 25
        ws2.column_dimensions['G'].width = 18

        # Simpan ke buffer
        buffer = io.BytesIO()
        wb.save(buffer)
        buffer.seek(0)

        nama_file = f"laporan_kantin_{datetime.now().strftime('%Y%m%d_%H%M')}.xlsx"
        return send_file(buffer,
                        mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                        as_attachment=True, download_name=nama_file)

    except Exception as e:
        return jsonify({"error": str(e)}), 500

# GET /api/laporan/lapak/<lapak_id>/pdf
@laporan_bp.route('/laporan/pdf', methods=['GET'])
def export_pdf():
    try:
        tgl_mulai = request.args.get('tgl_mulai')
        tgl_selesai = request.args.get('tgl_selesai')
        orders, menu_terlaris, summary = get_data_laporan(tgl_mulai, tgl_selesai)

        # Ambil data tambahan
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)

        # Info semua lapak
        cursor.execute("""
            SELECT l.nama_lapak, l.deskripsi, u.nama as nama_penjual,
                l.buka,
                COUNT(m.id) as total_menu,
                COALESCE(SUM(CASE WHEN o.status='selesai' THEN o.total END), 0) as total_penjualan
            FROM lapak l
            JOIN users u ON l.penjual_id = u.id
            LEFT JOIN menu m ON l.id = m.lapak_id
            LEFT JOIN orders o ON l.id = o.lapak_id
            GROUP BY l.id
            ORDER BY l.id
        """)
        info_lapak = cursor.fetchall()

        # History pembayaran sewa
        cursor.execute("""
            SELECT ts.*, l.nama_lapak, u.nama as nama_penjual
            FROM tagihan_sewa ts
            JOIN lapak l ON ts.lapak_id = l.id
            JOIN users u ON l.penjual_id = u.id
            ORDER BY ts.tahun DESC, ts.bulan DESC, ts.lapak_id
        """)
        history_sewa = cursor.fetchall()

        cursor.close()
        conn.close()

        buffer = io.BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=A4,
                                rightMargin=1.5*cm, leftMargin=1.5*cm,
                                topMargin=2*cm, bottomMargin=2*cm)

        styles = getSampleStyleSheet()
        style_title = ParagraphStyle('title', parent=styles['Title'],
                                     fontSize=16, spaceAfter=6, alignment=TA_CENTER)
        style_sub = ParagraphStyle('sub', parent=styles['Normal'],
                                   fontSize=10, spaceAfter=4, alignment=TA_CENTER,
                                   textColor=colors.grey)
        style_section = ParagraphStyle('section', parent=styles['Normal'],
                                       fontSize=12, spaceBefore=12, spaceAfter=6,
                                       fontName='Helvetica-Bold')

        content = []

        # Header
        content.append(Paragraph("LAPORAN KANTIN MAHASISWA", style_title))
        content.append(Paragraph("Admin — Ringkasan Keseluruhan", style_sub))
        tgl_cetak = datetime.now().strftime('%d %B %Y %H:%M')
        content.append(Paragraph(f"Dicetak: {tgl_cetak}", style_sub))
        content.append(Spacer(1, 0.4*cm))

        # Ringkasan sewa
        content.append(Paragraph("Ringkasan Pendapatan Sewa", style_section))
        summary_data = [
            ['Lapak Sudah Bayar', 'Total Pendapatan Sewa', 'Bayar Cash', 'Bayar QRIS'],
            [
                str(summary['total_lapak_bayar'] or 0),
                f"Rp {int(summary['total_pendapatan'] or 0):,}".replace(',', '.'),
                str(summary['bayar_cash'] or 0),
                str(summary['bayar_qris'] or 0)
            ]
        ]
        t_summary = Table(summary_data, colWidths=[4.5*cm, 4.5*cm, 4.5*cm, 4.5*cm])
        t_summary.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#1a1a1a')),
            ('TEXTCOLOR', (0,0), (-1,0), colors.white),
            ('FONTNAME', (0,0), (-1,0), 'Helvetica-Bold'),
            ('FONTSIZE', (0,0), (-1,-1), 10),
            ('ALIGN', (0,0), (-1,-1), 'CENTER'),
            ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
            ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.HexColor('#f5f5f0'), colors.white]),
            ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#e5e5e5')),
            ('TOPPADDING', (0,0), (-1,-1), 8),
            ('BOTTOMPADDING', (0,0), (-1,-1), 8),
        ]))
        content.append(t_summary)
        content.append(Spacer(1, 0.4*cm))

        # Info lapak
        content.append(Paragraph("Informasi Lapak", style_section))
        lapak_data = [['Nama Lapak', 'Penjual', 'Total Menu', 'Status', 'Total Penjualan']]
        for l in info_lapak:
            lapak_data.append([
                l['nama_lapak'],
                l['nama_penjual'],
                str(l['total_menu']),
                'Buka' if l['buka'] else 'Tutup',
                f"Rp {int(l['total_penjualan']):,}".replace(',', '.')
            ])
        t_lapak = Table(lapak_data, colWidths=[4*cm, 4*cm, 2.5*cm, 2*cm, 5.5*cm])
        t_lapak.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#f59e0b')),
            ('TEXTCOLOR', (0,0), (-1,0), colors.white),
            ('FONTNAME', (0,0), (-1,0), 'Helvetica-Bold'),
            ('FONTSIZE', (0,0), (-1,-1), 9),
            ('ALIGN', (0,0), (-1,-1), 'CENTER'),
            ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, colors.HexColor('#fafafa')]),
            ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#e5e5e5')),
            ('TOPPADDING', (0,0), (-1,-1), 6),
            ('BOTTOMPADDING', (0,0), (-1,-1), 6),
        ]))
        content.append(t_lapak)
        content.append(Spacer(1, 0.4*cm))

        # History sewa
        content.append(Paragraph("Riwayat Pembayaran Sewa Lapak", style_section))
        namaBulan = ['','Januari','Februari','Maret','April','Mei','Juni',
                     'Juli','Agustus','September','Oktober','November','Desember']
        sewa_data = [['Lapak', 'Penjual', 'Periode', 'Jumlah', 'Metode', 'Status']]
        for s in history_sewa:
            sewa_data.append([
                s['nama_lapak'],
                s['nama_penjual'],
                f"{namaBulan[s['bulan']]} {s['tahun']}",
                f"Rp {int(s['jumlah']):,}".replace(',', '.'),
                (s['metode_bayar'] or '-').upper(),
                'Lunas' if s['status'] == 'lunas' else
                'Menunggu Konfirmasi' if s['status'] == 'menunggu_konfirmasi' else 'Belum Bayar'
            ])
        t_sewa = Table(sewa_data, colWidths=[3.5*cm, 3.5*cm, 3*cm, 2.5*cm, 2*cm, 3.5*cm])
        t_sewa.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#1a1a1a')),
            ('TEXTCOLOR', (0,0), (-1,0), colors.white),
            ('FONTNAME', (0,0), (-1,0), 'Helvetica-Bold'),
            ('FONTSIZE', (0,0), (-1,-1), 8),
            ('ALIGN', (0,0), (-1,-1), 'CENTER'),
            ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, colors.HexColor('#fafafa')]),
            ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#e5e5e5')),
            ('TOPPADDING', (0,0), (-1,-1), 5),
            ('BOTTOMPADDING', (0,0), (-1,-1), 5),
        ]))
        content.append(t_sewa)
        content.append(Spacer(1, 0.4*cm))

        # Menu terlaris
        content.append(Paragraph("Menu Terlaris (Semua Lapak)", style_section))
        menu_data = [['No', 'Nama Menu', 'Total Terjual', 'Total Pendapatan']]
        for i, m in enumerate(menu_terlaris, 1):
            menu_data.append([
                str(i), m['nama'],
                str(int(m['total_terjual'])),
                f"Rp {int(m['total_pendapatan']):,}".replace(',', '.')
            ])
        t_menu = Table(menu_data, colWidths=[1*cm, 7*cm, 3.5*cm, 6.5*cm])
        t_menu.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#f59e0b')),
            ('TEXTCOLOR', (0,0), (-1,0), colors.white),
            ('FONTNAME', (0,0), (-1,0), 'Helvetica-Bold'),
            ('FONTSIZE', (0,0), (-1,-1), 9),
            ('ALIGN', (0,0), (0,-1), 'CENTER'),
            ('ALIGN', (2,0), (-1,-1), 'CENTER'),
            ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, colors.HexColor('#fafafa')]),
            ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#e5e5e5')),
            ('TOPPADDING', (0,0), (-1,-1), 6),
            ('BOTTOMPADDING', (0,0), (-1,-1), 6),
        ]))
        content.append(t_menu)

        doc.build(content)
        buffer.seek(0)

        nama_file = f"laporan_kantin_{datetime.now().strftime('%Y%m%d_%H%M')}.pdf"
        return send_file(buffer, mimetype='application/pdf',
                        as_attachment=True, download_name=nama_file)

    except Exception as e:
        return jsonify({"error": str(e)}), 500