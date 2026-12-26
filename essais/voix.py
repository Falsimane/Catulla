#!/usr/bin/env python3
"""Faux service de parole pour les essais : il répond comme speech-dispatcher et note ce qu'on lui dit, sans un son.
usage : voix.py PRISE JOURNAL. Une phrase dure 0,12 s ; une phrase où paraît « longue » attend qu'on la fasse taire."""
import os, socket, sys, threading
prise, journal = sys.argv[1:3]
verrou = threading.Lock()
def noter(x):
    with verrou, open(journal, "a", encoding="utf-8") as f: f.write(x + "\n")
def servir(s):
    r = s.makefile("r", encoding="utf-8", newline="\r\n"); m = threading.Lock(); etat = {"n": 0, "fin": None}
    def dire(x):
        try:
            with m: s.sendall(x.replace("\n", "\r\n").encode())
        except OSError: pass
    def finir(n):
        if etat["n"] == n and etat["fin"]: etat["fin"] = None; dire(f"702-{n}\n702-1\n702 END\n")
    texte = None
    for l in r:
        l = l.rstrip("\r\n")
        if texte is not None:
            if l != ".": texte.append(l[1:] if l.startswith("..") else l); continue
            t = " ".join(texte); texte = None; etat["n"] += 1; n = etat["n"]; noter("DIT " + t)
            dire(f"225-{n}\n225 OK MESSAGE QUEUED\n701-{n}\n701-1\n701 BEGIN\n")
            etat["fin"] = threading.Timer(60 if "longue" in t else .12, finir, [n]); etat["fin"].daemon = True; etat["fin"].start()
            continue
        if l == "SPEAK": texte = []; dire("230 OK RECEIVING DATA\n")
        elif l == "CANCEL SELF":
            noter("TAIRE"); f, etat["fin"] = etat["fin"], None
            if f: f.cancel()
            dire(f"210 OK CANCELED\n" + (f"703-{etat['n']}\n703-1\n703 CANCELED\n" if f else ""))
        elif l == "LIST SYNTHESIS_VOICES": dire("249-Denise\tfr\tnone\n249-Paul\tfr-FR\tnone\n249-Ann\ten\tnone\n249 OK VOICE LIST SENT\n")
        else: noter(l); dire("208 OK\n")
if os.path.exists(prise): os.unlink(prise)
u = socket.socket(socket.AF_UNIX); u.bind(prise); u.listen()
while True: threading.Thread(target=servir, args=(u.accept()[0],), daemon=True).start()
