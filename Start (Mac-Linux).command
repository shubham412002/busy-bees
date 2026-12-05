#!/bin/bash
cd "$(dirname "$0")"
set -e
command -v node >/dev/null || { echo "Please install Node.js 22.22.3+ or 24.15+ from https://nodejs.org"; exit 1; }
[ -f .env ] || cp .env.example .env
[ -d node_modules/express ] || { echo "Installing server packages..."; npm install; }
[ -d client/node_modules/@angular/cli ] || { echo "Installing Angular packages..."; npm --prefix client install; }
[ -f client/dist/web/server/server.mjs ] || { echo "Building the website and admin portal..."; npm run build; }
[ -f client/dist/admin/browser/index.html ] || { echo "Building the website and admin portal..."; npm run build; }
echo; echo "Website: http://localhost:4000   Admin: http://localhost:4000/admin/"
( sleep 2; (command -v open >/dev/null && open http://localhost:4000/) || xdg-open http://localhost:4000/ ) >/dev/null 2>&1 &
npm start
