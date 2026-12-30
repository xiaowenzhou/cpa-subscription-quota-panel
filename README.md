# CPA subscription quota panel

This repository follows the stable releases of the [official management center](https://github.com/router-for-me/Cli-Proxy-API-Management-Center). The patch adds subscription cards to CPA's existing quota page. The backend `subscription-quota` plugin is installed separately. This repository contains the panel integration only.

## CPA configuration

Merge these fields into the existing management section. CPA 8.1.29 requires the full URL. A bare owner/repository name silently selects the official unmodified panel.

```yaml
management:
  disable-auto-update-panel: false
  panel-github-repository: https://github.com/xiaowenzhou/cpa-subscription-quota-panel
```

CPA downloads the `management.html` asset on startup and periodically. Only use a release source you trust to serve the management UI. To return to the official panel, remove the custom repository setting. To pin a known working build, disable panel updates and atomically replace the existing HTML with the verified build.

## Release checks

GitHub Actions checks the latest non-prerelease every three hours. Unchanged builds are skipped. A new build resolves the Git tag, reproduces the official asset and checks the upstream digest, applies the source patch, runs the panel test suite, lint and build, and drives a headless browser against synthetic CPA data. The build job has read-only repository access. A separate job publishes the verified assets.

If a source change breaks compatibility, the last successful release stays available. Inspect the [workflow](https://github.com/xiaowenzhou/cpa-subscription-quota-panel/actions/workflows/publish.yml), update the patch as needed and trigger it again. GitHub can suspend scheduled runs after 60 days of repository inactivity. Re-enable the workflow from Actions if that happens.

## Local build

With Bun 1.4.3 and Node.js 24, run `./panel/build.sh` for the original pinned build. To target a newer approved release, set `PANEL_REVISION` to its full commit, `PANEL_VERSION` to `vX.Y.Z+subscription-quota.N` and `PANEL_UPSTREAM_SHA256` to the upstream asset digest without the prefix. The output is `dist/management.html`. To test it, install puppeteer-core 24.2.1, set `CHROME_BIN` to a Chromium executable and run `node panel/check.cjs`.

The upstream MIT license is in `panel/LICENSE.management-center` and is included with the release.
