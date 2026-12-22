#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
npm run start:dev -w apps/mock-marketplaces &
npm run start:dev -w apps/api &
npm run dev -w apps/web &
wait
