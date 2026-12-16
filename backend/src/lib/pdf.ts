import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';
import { generateQrMatrix } from './qr';

export interface CertificatePdfInput {
  certificateNumber: string;
  studentName: string;
  studentEmail: string;
  studentCode: string;
  courseTitle: string;
  courseCode: string;
  issueDate: Date;
  headerTitle: string;
  subtitle: string;
  signerName: string;
  signerTitle: string;
  accentColor: string;
  footerText: string;
  verificationUrl: string;
  outputPath: string;
}

export async function generateCertificatePdf(input: CertificatePdfInput): Promise<void> {
  await fs.promises.mkdir(path.dirname(input.outputPath), { recursive: true });

  await new Promise<void>((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      layout: 'landscape',
      margin: 40
    });

    const stream = fs.createWriteStream(input.outputPath);
    doc.pipe(stream);

    const width = doc.page.width;
    const height = doc.page.height;
    const accent = /^#[0-9a-fA-F]{6}$/.test(input.accentColor) ? input.accentColor : '#1D4ED8';

    // Outer & inner decorative borders
    doc.rect(20, 20, width - 40, height - 40).lineWidth(4).stroke(accent);
    doc.rect(30, 30, width - 60, height - 60).lineWidth(1).stroke('#CBD5E1');

    // Top badge bar
    doc.fillColor(accent).fontSize(11).font('Helvetica-Bold').text('SMARTLMS OFFICIAL TRAINING CREDENTIAL', 0, 52, {
      align: 'center'
    });

    // Main title
    doc.fillColor('#0F172A').fontSize(26).font('Helvetica-Bold').text(input.headerTitle, 50, 80, {
      align: 'center',
      width: width - 100
    });

    doc.fillColor('#475569').fontSize(12).font('Helvetica').text(input.subtitle, 80, 125, {
      align: 'center',
      width: width - 160
    });

    // Student Full Name
    doc.fillColor('#64748B').fontSize(11).text('PRESENTED TO', 0, 175, { align: 'center' });
    doc.fillColor(accent).fontSize(30).font('Helvetica-Bold').text(input.studentName, 60, 195, {
      align: 'center',
      width: width - 120
    });

    doc
      .fillColor('#475569')
      .fontSize(11)
      .font('Helvetica')
      .text(`Student ID: ${input.studentCode}  |  ${input.studentEmail}`, 60, 238, {
        align: 'center',
        width: width - 120
      });

    // Course details
    doc.fillColor('#64748B').fontSize(11).text('FOR SUCCESSFULLY COMPLETING', 0, 272, { align: 'center' });
    doc
      .fillColor('#0F172A')
      .fontSize(20)
      .font('Helvetica-Bold')
      .text(`${input.courseTitle} (${input.courseCode})`, 60, 294, {
        align: 'center',
        width: width - 120
      });

    // Metadata left column
    const formattedDate = input.issueDate.toISOString().split('T')[0];
    doc.fillColor('#0F172A').fontSize(11).font('Helvetica-Bold').text('Certificate ID:', 65, 375);
    doc.fillColor('#334155').font('Helvetica').text(input.certificateNumber, 155, 375);

    doc.fillColor('#0F172A').font('Helvetica-Bold').text('Issue Date:', 65, 396);
    doc.fillColor('#334155').font('Helvetica').text(formattedDate, 155, 396);

    doc.fillColor('#0F172A').font('Helvetica-Bold').text('Verification:', 65, 417);
    doc.fillColor('#1D4ED8').font('Helvetica').fontSize(9).text(input.verificationUrl, 155, 418, { width: 320 });

    // Official Signature block center
    doc.moveTo(310, 480).lineTo(520, 480).lineWidth(1).stroke('#64748B');
    doc.fillColor('#0F172A').fontSize(12).font('Helvetica-Bold').text(input.signerName, 290, 488, {
      align: 'center',
      width: 250
    });
    doc.fillColor('#475569').fontSize(10).font('Helvetica').text(input.signerTitle, 290, 505, {
      align: 'center',
      width: 250
    });

    // Embedded QR Code bottom-right
    const qrMatrix = generateQrMatrix(input.verificationUrl);
    const qrDim = qrMatrix.length;
    const cellSize = Math.floor(110 / qrDim);
    const qrTotalPx = cellSize * qrDim;
    const qrX = width - 65 - qrTotalPx;
    const qrY = 365;

    doc.rect(qrX - 6, qrY - 6, qrTotalPx + 12, qrTotalPx + 12).fill('#FFFFFF').stroke('#CBD5E1');
    for (let r = 0; r < qrDim; r++) {
      for (let c = 0; c < qrDim; c++) {
        if (qrMatrix[r][c]) {
          doc.rect(qrX + c * cellSize, qrY + r * cellSize, cellSize, cellSize).fill('#0F172A');
        }
      }
    }
    doc
      .fillColor('#475569')
      .fontSize(8)
      .font('Helvetica')
      .text('Scan to verify authenticity', qrX - 15, qrY + qrTotalPx + 10, {
        width: qrTotalPx + 30,
        align: 'center'
      });

    // Footer
    doc.fillColor('#64748B').fontSize(9).text(input.footerText, 60, height - 56, {
      align: 'center',
      width: width - 120
    });

    doc.end();
    stream.on('finish', () => resolve());
    stream.on('error', (err) => reject(err));
  });
}
