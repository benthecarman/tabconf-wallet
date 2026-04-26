# Deployment — wallet.nvk.gay

Static site served by `serve` on `127.0.0.1:4371`, fronted by nginx on port 80.

The systemd unit is set up for the project living at `~ben/projects/tabconf-wallet` and running as user `ben`. Adjust paths/user in `tabconf-wallet.service` and `wallet.nvk.gay.conf` if you deploy elsewhere.

## Install

```bash
# 1. Build (requires Node 20+) — assuming you cloned to ~/projects/tabconf-wallet
cd ~/projects/tabconf-wallet
npm ci
npm run build

# 2. systemd service
sudo cp deploy/tabconf-wallet.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now tabconf-wallet
systemctl status tabconf-wallet

# 3. nginx
sudo cp deploy/wallet.nvk.gay.conf /etc/nginx/sites-available/
sudo ln -s /etc/nginx/sites-available/wallet.nvk.gay.conf /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

## Update

```bash
cd ~/projects/tabconf-wallet
git pull
npm ci
npm run build
sudo systemctl restart tabconf-wallet
```

## Logs

```bash
journalctl -u tabconf-wallet -f
sudo tail -f /var/log/nginx/wallet.nvk.gay.{access,error}.log
```
