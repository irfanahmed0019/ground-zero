Netlify deploy (drag and drop):
1) Open Netlify -> Add new site -> Deploy manually.
2) Drag /home/temp/code.zip (or the /home/temp/code folder).
3) Netlify will host index.html from this folder root.

Run in LAN mode locally:
1) cd /home/temp/code
2) ./start-lan.sh
3) Open on this machine: http://localhost:3000
4) Open from other devices on same Wi-Fi: http://<your-computer-lan-ip>:3000

Notes:
- LAN server code is in /home/temp/code/lan-server
- Built frontend for LAN server is in /home/temp/code/dist
- Root index.html/assets are kept for Netlify drag-and-drop convenience.
