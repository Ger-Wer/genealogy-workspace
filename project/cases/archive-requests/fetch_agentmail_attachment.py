"""Fetch one AgentMail attachment by message_id + attachment_id."""
import json
import sys
import urllib.parse

sys.path.insert(0, "/home/hatch/workspace/custom-connectors/custom.agentmail/bin")
import importlib.util
spec = importlib.util.spec_from_file_location(
    "agentmail", "/home/hatch/workspace/custom-connectors/custom.agentmail/bin/agentmail.py")
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)

inbox, mid, aid = sys.argv[1], sys.argv[2], sys.argv[3]
path = ("/inboxes/" + urllib.parse.quote(inbox, safe="") + "/messages/"
        + urllib.parse.quote(mid, safe="") + "/attachments/"
        + urllib.parse.quote(aid, safe=""))
status, out = mod.call("GET", path)
print(json.dumps({"http_status": status, "result": out}, ensure_ascii=False, indent=2)[:3000])
