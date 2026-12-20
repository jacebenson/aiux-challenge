# aiux-challenge

Playable Web Component recreations of the ServiceNow **AIUX Game Challenge** (kicked off by Nathan Firth), structured as standard Lux (`src/lux/`) Lit 3 widgets & pages so they can be previewed locally and deployed to any ServiceNow PDI via [`jsn-aiux`](https://github.com/jacebenson/jsn-aiux) (`--target uipage` or `--target spwidget`).

## Quick Start

```bash
# Preview locally with jsn-aiux dev
jsn-aiux dev . --port 4000

# Deploy to a PDI as a direct UI Page
jsn-aiux deploy . --target uipage

# Deploy to a PDI as a public Service Portal widget + page
jsn-aiux deploy . --target spwidget --public
```
