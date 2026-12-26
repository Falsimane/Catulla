#!/usr/bin/env python3
"""Écrit un projet à la manière de Scrivener 3 : contenu original, aucun fichier du logiciel. usage : scriv.py CHEMIN.scriv [NOMBRE_DE_SCÈNES]"""
import os, sys, uuid
D = sys.argv[1]; N = int(sys.argv[2]) if len(sys.argv) > 2 else 6
def u(n): return str(uuid.UUID(int=0x0B0000000000400080000000 << 32 | n)).upper()
def w(c, o):
    p = os.path.join(D, c); os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'wb') as f: f.write(o if isinstance(o, bytes) else o.encode())
def rtf(t): return '{\\rtf1\\ansi\\ansicpg1252\\uc1 ' + ''.join(c if ord(c) < 128 else f'\\u{ord(c)}?' for c in t) + '}'
def data(n, f, o): w(f'Files/Data/{u(n)}/{f}', o)
PNG = bytes.fromhex('89504e470d0a1a0a0000000d4948445200000001000000010806000000' '1f15c4890000000d49444154789c6360f8cf500f00038601800' 'a5cdd2a0000000049454e44ae426082')
def item(n, genre, titre, dedans='', meta=''): return f'<BinderItem UUID="{u(n)}" Type="{genre}" Created="2021-03-15 11:06:57 +0100" Modified="2021-03-16 09:00:00 +0100"><Title>{titre}</Title><MetaData><IncludeInCompile>Yes</IncludeInCompile>{meta}</MetaData>{dedans}</BinderItem>'
scenes = [item(100 + i, 'Text', ['La gare', 'Le quai', 'La lettre', 'Le phare', 'La marée', 'Le départ'][i % 6] + ('' if i < 6 else f' {i + 1}'), '<Keywords><KeywordID>7</KeywordID></Keywords>' if i == 0 else '',
    f'<LabelID>{2 + i % 2}</LabelID><StatusID>{1 + i % 2}</StatusID><CustomMetaData><MetaDataItem><FieldID>lieu</FieldID><Value>{["Brest", "Ouessant"][i % 2]}</Value></MetaDataItem><MetaDataItem><FieldID>vu</FieldID><Value>{["Yes", "No"][i % 2]}</Value></MetaDataItem><MetaDataItem><FieldID>arc</FieldID><Value>{i % 2}</Value></MetaDataItem><MetaDataItem><FieldID>jour</FieldID><Value>1923-05-0{1 + i % 9} 00:00:00 +0000</Value></MetaDataItem></CustomMetaData>') for i in range(N)]
chap = ''.join(item(20 + c, 'Folder', f'Chapitre {c + 1}', '<Children>' + ''.join(scenes[c * 3:c * 3 + 3]) + '</Children>') for c in range((N + 2) // 3))
w('Marée.scrivx', f'''<?xml version="1.0" encoding="UTF-8"?>
<ScrivenerProject Template="No" Version="2.0" Creator="ESSAI" Author="A. Nonyme"><Binder>
{item(1, 'DraftFolder', 'Marée', '<Children>' + chap + '</Children>')}
{item(2, 'Folder', 'Personnages', '<Children>' + item(3, 'Text', 'Paul') + '</Children>')}
{item(4, 'ResearchFolder', 'Documentation', '<Children>' + item(5, 'Image', 'Carte', '', '<FileExtension>png</FileExtension>') + item(6, 'WebArchive', 'Page', '', '<FileExtension>webarchive</FileExtension>') + '</Children>')}
{item(9, 'TrashFolder', 'Corbeille')}</Binder>
<Collections><Collection Type="Arbitrary" ID="C1" Color="0.0 0.5 1.0"><Title>Lecture de Paul</Title><BinderUUIDs><BinderUUID>{u(102)}</BinderUUID><BinderUUID>{u(100)}</BinderUUID></BinderUUIDs></Collection><Collection Type="SavedSearch" ID="C2"><Title>À revoir</Title><SearchSettings/></Collection></Collections>
<LabelSettings><Title>Label</Title><Labels><Label ID="-1">No Label</Label><Label ID="2" Color="1.0 0.5 0.0">Paul</Label><Label ID="3" Color="0.2 0.5 0.8">Marthe</Label></Labels></LabelSettings>
<StatusSettings><Title>Status</Title><StatusItems><Status ID="-1">No Status</Status><Status ID="1">À revoir</Status><Status ID="2">Relu</Status></StatusItems></StatusSettings>
<Keywords><Keyword ID="7"><Title>mer</Title><Color>0.0 0.0 1.0</Color></Keyword></Keywords>
<CustomMetaDataSettings><MetaDataField ID="lieu" Type="Text"><Title>Lieu</Title></MetaDataField><MetaDataField ID="vu" Type="Checkbox"><Title>Vérifié</Title></MetaDataField><MetaDataField ID="arc" Type="List"><Title>Arc</Title><ListOptions><Option ID="0">Paix</Option><Option ID="1">Guerre</Option></ListOptions></MetaDataField><MetaDataField ID="jour" Type="Date"><Title>Jour de l’histoire</Title></MetaDataField></CustomMetaDataSettings>
<ProjectTargets><DraftTarget Type="Words" Deadline="2027-06-30 00:00:00 +0000">80000</DraftTarget></ProjectTargets></ScrivenerProject>''')
for i in range(N):
    data(100 + i, 'content.rtf', rtf('Paul posa sa valise sur le quai. La mer montait sans bruit, et le phare tournait déjà.\\par ' * (3 if N < 50 else 40))); data(100 + i, 'synopsis.txt', f'Scène {i + 1}.')
data(100, 'content.rtf', rtf('Le train {\\field{\\*\\fldinst{HYPERLINK "scrivcmt://CC-1"}}{\\fldrslt entra en \\b gare\\b0 }} et {\\field{\\*\\fldinst{HYPERLINK "scrivcmt://FF-1"}}{\\fldrslt siffla}}.\\par Voir {\\field{\\*\\fldinst{HYPERLINK "scrivlnk://' + u(3) + '"}}{\\fldrslt Paul}} ou {\\field{\\*\\fldinst{HYPERLINK "scrivlnk://DEAD"}}{\\fldrslt rien}}.\\par {\\pict\\pngblip ' + PNG.hex() + '}\\par'))
data(100, 'content.comments', '<?xml version="1.0" encoding="UTF-8"?><Comments><Comment ID="CC-1" Color="1 1 0"><![CDATA[' + rtf('Quelle gare ?') + ']]></Comment><Comment ID="FF-1" Footnote="Yes"><![CDATA[' + rtf('Deux fois.') + ']]></Comment></Comments>')
data(100, 'notes.rtf', rtf('Penser au quai.')); data(3, 'content.rtf', rtf('Paul, quarante ans.')); data(5, 'content.png', PNG); data(6, 'content.webarchive', b'xx')
w(f'Snapshots/{u(100)}.snapshots/index.xml', '<SnapshotIndexes><Snapshot Date="2021-03-15 11:06:57 +0100"><Title>Premier jet</Title></Snapshot><Snapshot Date="2019-01-01 00:00:00 +0000"><Title>Envolé</Title></Snapshot></SnapshotIndexes>'); w(f'Snapshots/{u(100)}.snapshots/2021-03-15-11-06-57-+0100.rtf', rtf('Le train arriva.'))
w('Settings/compile.xml', '<Compile/>'); w('Files/version.txt', '23')
