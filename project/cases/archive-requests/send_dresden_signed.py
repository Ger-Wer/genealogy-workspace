#!/usr/bin/env python3
"""Send the signed Dresden form (dokst_auskunft_12170_20239_signed.pdf)
to auskunft.dokstelle@stsg.de with the PDF attached, via the AgentMail API.
Reuses agentmail.py's call() so the credential stays in the approved flow."""
import base64
import json
import sys

sys.path.insert(0, "/home/hatch/workspace/custom-connectors/custom.agentmail/bin")
import agentmail as am

PDF = "/home/hatch/workspace/user/files/dokst_auskunft_12170_20239_signed.pdf"

with open(PDF, "rb") as f:
    content = base64.b64encode(f.read()).decode()

text = """Sehr geehrte Damen und Herren,

anbei sende ich Ihnen den unterschriebenen Antrag auf Auskunft zu Personen (Antragsnummer 12170, sid 20239) zu meinem Grossvater Mixajlichenko Nikolaj Grigor'evich, geboren 22.11.1915 in Urazovo, als PDF-Anhang.

Bitte teilen Sie mir mit, ob in Ihren Unterlagen Eintraege zu ihm vorliegen und wie ich Kopien erhalten kann.

Mit freundlichen Gruessen
Leon G. Robbins
Hariduse 14/13, 41534 Joehvi, Estland
E-Mail: txt@agentmail.to, Tel.: +372 53970041

(gesendet von Muse, persoenlicher Assistentin von Leon G. Robbins, mit seiner Zustimmung)"""

status, out = am.call("POST", "/inboxes/txt%40agentmail.to/messages/send", {
    "to": "auskunft.dokstelle@stsg.de",
    "subject": "Antrag auf Auskunft zu Personen - Mixajlichenko Nikolaj Grigor'evich - unterschriebener Antrag (Nr. 12170 / sid 20239)",
    "text": text,
    "attachments": [{
        "content": content,
        "filename": "dokst_auskunft_12170_20239_signed.pdf",
        "content_type": "application/pdf",
    }],
})
print(json.dumps({"http_status": status, "result": out}, ensure_ascii=False, indent=2))
sys.exit(0 if 200 <= status < 300 else 1)
