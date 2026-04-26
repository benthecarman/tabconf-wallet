# Deployment — wallet.nvk.gay

Static site served by `serve` on `127.0.0.1:4371`, fronted by nginx on port 80.

## Install

```bash
# 1. Code → /opt/tabconf-wallet
sudo git clone https://github.com/benthecarman/tabconf-wallet.git /opt/tabconf-wallet
sudo chown -R www-data:www-data /opt/tabconf-wallet

# 2. Build (requires Node 20+)
cd /opt/tabconf-wallet
sudo -u www-data npm ci
sudo -u www-data npm run build

# 3. systemd service
sudo cp deploy/tabconf-wallet.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now tabconf-wallet
sudo systemctl status tabconf-wallet

# 4. nginx
sudo cp deploy/wallet.nvk.gay.conf /etc/nginx/sites-available/
sudo ln -s /etc/nginx/sites-available/wallet.nvk.gay.conf /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

## Update

```bash
cd /opt/tabconf-wallet
sudo -u www-data git pull
sudo -u www-data npm ci
sudo -u www-data npm run build
sudo systemctl restart tabconf-wallet
```

## Logs

```bash
journalctl -u tabconf-wallet -f
tail -f /var/log/nginx/wallet.nvk.gay.{access,error}.log
```
