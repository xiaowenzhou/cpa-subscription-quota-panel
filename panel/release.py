"""Resolve the published stable panel. Emit only validated data for GitHub Actions."""
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess

UPSTREAM = "router-for-me/Cli-Proxy-API-Management-Center"


def latest(repo):
    result = subprocess.check_output(["gh", "api", f"repos/{repo}/releases/latest"])
    return json.loads(result)


def select_release(release):
    tag = release["tag_name"]
    if release["draft"] or release["prerelease"] or not re.fullmatch(r"v[0-9]+[.][0-9]+[.][0-9]+", tag):
        raise ValueError("Expected a published stable vX.Y.Z release")
    asset, = [a for a in release["assets"] if a["name"] == "management.html"]
    digest = asset["digest"]
    if asset["state"] != "uploaded" or not re.fullmatch("sha256:[a-f0-9]{64}", digest or ""):
        raise ValueError("Missing verified release asset")
    return tag, digest.split(":")[1]


def resolve_tag(tag):
    ref = "refs/tags/" + tag
    peeled = ref + "^{}"
    lines = subprocess.check_output(
        ["git", "ls-remote", "--exit-code", f"https://github.com/{UPSTREAM}.git", ref, peeled],
        text=True,
    )
    refs = {name: value for value, name in (line.split() for line in lines.splitlines())}
    sha = refs.get(peeled, refs[ref])
    if not re.fullmatch("[a-f0-9]{40}", sha):
        raise ValueError("Unexpected Git revision")
    return sha


def main():
    tag, digest = select_release(latest(UPSTREAM))
    revision = resolve_tag(tag)
    recipe = hashlib.sha256()
    for name in ["management.patch", "build.sh", "check.cjs"]:
        recipe.update(hashlib.sha256(Path("panel", name).read_bytes()).digest())
    stamp = f"panel-{tag}-{revision[:12]}-{recipe.hexdigest()[:12]}"
    current = latest(os.environ["GITHUB_REPOSITORY"])
    publish = (current["tag_name"] != stamp or not any(
        a["name"] == "management.html" and a["state"] == "uploaded" for a in current["assets"]
    ))
    print(f"Stable panel {tag} at {revision}. Build required: {publish}")
    with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as out:
        for k, v in {"tag":tag, "revision":revision, "digest":digest, "stamp":stamp,
                     "publish":str(publish).lower()}.items():
            print(f"{k}={v}", file=out)


if __name__ == "__main__":
    main()
