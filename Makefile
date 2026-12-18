.PHONY: setup dev web check
setup:
	npm ci
	npm run db:start
	npm run db:reset
dev:
	npm run dev
web:
	npm run web
check:
	npm run lint
	npm run typecheck
	npm test
	npm run test:db
