# Backing API

A NestJS application with TypeORM and PostgreSQL.

## Installation

```bash
npm install
```

## Environment Variables

Copy `.env.example` to `.env` and configure your database connection:

```bash
cp .env.example .env
```

Update the `.env` file with your PostgreSQL credentials.

## Running the app

```bash
# development
npm run start:dev

# production mode
npm run start:prod
```

## Database Setup

Make sure PostgreSQL is running and create a database:

```sql
CREATE DATABASE backing_db;
```

The application will automatically synchronize the database schema in development mode.

## Test

```bash
# unit tests
npm run test

# e2e tests
npm run test:e2e

# test coverage
npm run test:cov
```
