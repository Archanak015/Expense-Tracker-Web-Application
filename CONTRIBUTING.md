# Contributing to Expense Tracker

Thank you for considering contributing to the **Expense Tracker Web Application**!

## Development Workflow

1. Fork the repository and create a feature branch from `main`:
   ```bash
   git checkout -b feat/your-feature-name
   ```
2. Install dependencies for both `server` and `client`:
   ```bash
   npm run install:all
   ```
3. Copy `.env.example` files in `server/` and `client/` to `.env` and configure local values.
4. Make your changes following the coding standards:
   - Run ESLint (`npm run lint`)
   - Ensure all unit, integration, and component tests pass (`npm test`)
   - Maintain **>= 90% test coverage**
5. Commit using [Conventional Commits](https://www.conventionalcommits.org/):
   - `feat: add budget threshold notifications`
   - `fix: resolve date range filter timezone offset`
   - `test: add integration tests for analytics endpoints`
   - `docs: update Kubernetes deployment guide`
6. Open a Pull Request using the PR template and ensure CI checks pass.

## Code Style & Architecture

- **Backend**: Follow MVC + Service layer separation (`routes -> validators -> controllers -> services -> models`).
- **Frontend**: Use TypeScript strict mode, reusable components, React Hook Form for forms, and Tailwind CSS for styling.
- **Security**: Never commit `.env` files, API keys, or database credentials.
