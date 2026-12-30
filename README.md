# CPA Subscription Quota Panel

This repository publishes a patched CLI Proxy API Management Center panel. Its scheduled workflow tracks official releases, applies the subscription quota patch, verifies the build and publishes management.html.

Configure CPA with:

    management:
      disable-auto-update-panel: false
      panel-github-repository: xiaowenzhou/cpa-subscription-quota-panel

A patch conflict stops publication and leaves the previous known-good panel release in place. The backend quota plugin remains installed in CPA independently.
