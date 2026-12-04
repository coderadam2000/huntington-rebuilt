# Setting up our own Grapevine server on Vultr

About 15 minutes of clicking, then about 5 minutes of waiting. Cost: $5 a month, plus $1 a month for backups (recommended).

## 1. Make the startup script (once)
1. Sign in at vultr.com.
2. Go to **Orchestration > Scripts > Add Startup Script**.
3. Name it `grapevine` and set the type to **Boot**.
4. Paste in the whole of `server/deploy/vultr-startup.sh` from this repo.
5. On the line that starts with `OWNER=`, replace `YOUR LAUNCHER NAME` with your name in the launcher, exactly as it appears there. That account becomes the server's owner when it moves. Then save.

## 2. Make the server
1. Click **Deploy +** and choose **Deploy New Server**.
2. Pick these options:
   - **Type:** Cloud Compute, Shared CPU
   - **Location:** Chicago or New York (closest to the school)
   - **Image:** Ubuntu 24.04 LTS x64
   - **Plan:** Regular Performance, **$5/month** (1 vCPU, 1 GB memory, 25 GB disk)
   - **Automatic Backups:** On (+$1/month). This is the only copy that survives if the server is lost.
   - **IPv4:** On (the default)
   - **Startup Script:** `grapevine`
   - **Server Hostname:** `grapevine`
3. Click **Deploy Now**.

## 3. Wait, then send back one line
1. Wait about 5 minutes after the server shows **Running**.
2. Open the server's page and click **View Console**. Sign in as `root` with the password shown on the server's page.
3. Type the following and press Enter:
   ```bash
   cat /root/grapevine-info.txt
   ```
4. Send Claude the line that starts with `GV_INFO`. It holds the server's public name and public key, but nothing secret.

Until the launcher is released with that line, nobody is sent to the new server and nothing changes for players.

## Good to know
- **Is it running?** Open `https://<host>/health` in a browser. `<host>` is the name in the GV_INFO line, ending `.sslip.io`.
- **Logs:** in the console, run `journalctl -u grapevine -f`.
- **Updating to a new release:** run `grapevine-update r95`, using the release tag Claude names.
- **Database copies:** a copy is made every night and kept for 14 days, in `/var/backups/grapevine`. Vultr's backups cover losing the whole server.
- **Secrets** stay on the server only, in `/etc/grapevine`: the server's signing key and the database password. Never paste them anywhere. If the server is rebuilt from scratch, it makes a new key, and the launcher then needs the new GV_INFO line.
- The old server keeps working for everyone who has not moved yet. Moving is one button in the launcher's Account tab, and each account moves only once.
