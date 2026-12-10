#!/usr/bin/env bash
# Copy what is actually running on the Pi 3 into client/snapshots/<date>/ (git-ignored),
# then show how it differs from client/. Nothing in client/ is changed: fold any
# differences in by hand after reviewing them.
#
# Needs: SSH access from this machine to the Pi 3 (e.g. over Tailscale), and
# PI3_SSH=user@host in ../.env. Optional: PI3_APP_DIR (default: ~/plant-feeder).
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
env_file="$here/../.env"
if [[ -f "$env_file" ]]; then
  PI3_SSH="${PI3_SSH:-$(grep -E '^PI3_SSH=' "$env_file" | tail -n1 | cut -d= -f2-)}"
  PI3_APP_DIR="${PI3_APP_DIR:-$(grep -E '^PI3_APP_DIR=' "$env_file" | tail -n1 | cut -d= -f2- || true)}"
fi
: "${PI3_SSH:?Set PI3_SSH=user@host in smartplant/.env}"
PI3_APP_DIR="${PI3_APP_DIR:-plant-feeder}"   # relative to the Pi 3 user's home

dest="$here/snapshots/$(date +%Y-%m-%d_%H%M)"
mkdir -p "$dest/app" "$dest/system"
ssh_opts=(-o ConnectTimeout=10 -o BatchMode=yes)

echo "==> Checking the Pi 3 is reachable ($PI3_SSH)"
ssh "${ssh_opts[@]}" "$PI3_SSH" true

echo "==> Copying ~/$PI3_APP_DIR (code, templates, static, config_local.py)"
rsync -a -e "ssh ${ssh_opts[*]}" \
  --exclude '__pycache__/' --exclude '*.pyc' --exclude '.DS_Store' \
  --exclude 'static/latest.jpg' --exclude '.git/' \
  "$PI3_SSH:$PI3_APP_DIR/" "$dest/app/"

echo "==> Saving system setup (services, crontab, sudoers, other copies of the code)"
ssh "${ssh_opts[@]}" "$PI3_SSH" 'bash -s' > "$dest/system/pi3-system.txt" 2>&1 <<'REMOTE' || true
section() { printf '\n===== %s =====\n' "$1"; }
section "hostname / OS";        hostname; cat /etc/os-release 2>/dev/null | head -n 4; uname -a
section "systemd units (plant*, wifi*, portal*)"
for u in $(systemctl list-unit-files --no-legend 2>/dev/null | awk '{print $1}' | grep -Ei 'plant|wifi|portal|feeder'); do
  systemctl cat "$u" 2>/dev/null; systemctl is-enabled "$u" 2>/dev/null; systemctl is-active "$u" 2>/dev/null
done
section "user crontab";         crontab -l 2>/dev/null || echo "(none)"
section "root crontab";         sudo -n crontab -l 2>/dev/null || echo "(not readable without a password)"
section "/etc/sudoers.d";       for f in /etc/sudoers.d/*; do echo "--- $f"; sudo -n cat "$f" 2>/dev/null || echo "(not readable)"; done
section "python files under ~ (other copies of the code?)"
find ~ -maxdepth 3 -name '*.py' -not -path '*/.*' -not -path '*/__pycache__/*' 2>/dev/null
section "pip packages";         python3 -m pip list 2>/dev/null | grep -Ei 'flask|gpiozero|spidev|rpi|lgpio' || true
REMOTE

echo "==> Copying any captive-portal script(s)"
mkdir -p "$dest/captive-portal"
ssh "${ssh_opts[@]}" "$PI3_SSH" 'find ~ /opt /usr/local -maxdepth 4 -name "wifi-portal.py" 2>/dev/null' |
  while read -r f; do
    d="$(dirname "$f")"
    rsync -a -e "ssh ${ssh_opts[*]}" --exclude '__pycache__/' "$PI3_SSH:$d/" "$dest/captive-portal/$(basename "$d")/"
  done

echo
echo "==> Snapshot saved to: $dest"
echo "==> Differences between the Pi 3 and client/ (review, then merge by hand):"
diff -ru --exclude 'snapshots' --exclude '__pycache__' --exclude 'README.md' \
  --exclude 'pull-from-pi3.sh' --exclude 'config_local.example.py' \
  "$here" "$dest/app" || true
