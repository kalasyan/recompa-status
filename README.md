# Recompa status

Status page for [Recompa](https://recompa.app): shows whether the website, catalog, downloads, updates and reports are working, and warns when LaLiga's court-ordered blocks of Cloudflare IPs are active in Spain.

It is hosted on GitHub Pages on purpose, outside Cloudflare, so it still loads when Recompa's Cloudflare IPs are blocked.

- `index.html`, `app.js`, `style.css`: the page. It reads `status.json` and also tests from the visitor's browser whether Recompa's hosts are reachable ("Your connection" column). Add `?demo=ok|liga|down` to the URL to preview each state.
- `status.json`: written by the checker. Only committed when something changes, plus a heartbeat every 6 hours.
- `checker/check.py`: runs every 5 minutes (Python 3, standard library only). LaLiga block data comes from [hayahora.futbol](https://hayahora.futbol).

## Running the checker

```sh
git clone https://github.com/kalasyan/recompa-status ~/recompa-status
cat > ~/.config/recompa-status.env <<'EOF'
STATUS_TOKEN=github_pat_...   # fine-grained, Contents read/write on this repo only
EOF
chmod 600 ~/.config/recompa-status.env
mkdir -p ~/.config/systemd/user
cp ~/recompa-status/checker/systemd/* ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now recompa-status.timer
```

Test without committing: `DRY_RUN=1 python3 checker/check.py`.
