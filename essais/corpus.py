# Fichiers témoins des essais d'import, produits ici pour ne dépendre d'aucun document tiers.
import struct, sys, zlib, pathlib
d = pathlib.Path(sys.argv[1]); d.mkdir(parents=True, exist_ok=True)

def pdf(n):
    o = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Count %d /Kids [%s] >>' % (n, ' '.join('%d 0 R' % (4 + 2 * i) for i in range(n))), '<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman >>']
    for i in range(n):
        t = 'BT /F1 40 Tf 80 700 Td (Page %d) Tj /F1 12 Tf ' % (i + 1) + ''.join('0 -20 Td (Ligne %d de la page, texte de remplissage pour l\'essai.) Tj ' % k for k in range(1, 30)) .replace("l'essai", 'essai') + 'ET 0.2 0.4 0.6 rg 80 60 %d 20 re f' % (10 + 2 * i)
        o += ['<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents %d 0 R >>' % (5 + 2 * i), '<< /Length %d >>\nstream\n%s\nendstream' % (len(t), t)]
    b, pos = b'%PDF-1.4\n', []
    for i, x in enumerate(o): pos.append(len(b)); b += ('%d 0 obj\n%s\nendobj\n' % (i + 1, x)).encode('latin-1')
    x = len(b); b += ('xref\n0 %d\n0000000000 65535 f \n' % (len(o) + 1)).encode() + b''.join(b'%010d 00000 n \n' % p for p in pos) + ('trailer << /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF' % (len(o) + 1, x)).encode(); return b

def png(l, h):
    c = lambda t, x: struct.pack('>I', len(x)) + t + x + struct.pack('>I', zlib.crc32(t + x)); r = b''.join(b'\0' + b''.join(bytes((x * 255 // l, y * 255 // h, 120)) for x in range(l)) for y in range(h))
    return b'\x89PNG\r\n\x1a\n' + c(b'IHDR', struct.pack('>IIBBBBB', l, h, 8, 2, 0, 0, 0)) + c(b'IDAT', zlib.compress(r)) + c(b'IEND', b'')

(d / 'deux-cents.pdf').write_bytes(pdf(200)); (d / 'carte.png').write_bytes(png(320, 200)); (d / 'abime.pdf').write_bytes(b'%PDF-1.4\nrien')
(d / 'roman.md').write_text('# Première partie\n\n## La gare\n\nIl *attendait* le train.[^1]\n\n* * *\n\nLe quai était vide.\n\n## Le départ\n\nElle **partit** sans un mot.\n\n# Seconde partie\n\n## Le retour\n\nTout avait changé.\n\n[^1]: Le train de *nuit*.\n', encoding='utf-8')
(d / 'ancien.txt').write_bytes('Une vieille note, « tapée » en été : œuvre inachevée.\r\nSeconde ligne.\r\n'.encode('cp1252'))
# Portrait d'essai : une photo de 2 000 sur 1 500 points, sans transparence, et un faux PNG.
(d / 'portrait.png').write_bytes(png(2000, 1500)); (d / 'faux.png').write_bytes(b'<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>')
