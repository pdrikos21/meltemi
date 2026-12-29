# Meltemi

Flight booking system that never sells the same seat twice,
even when two API instances compete for the last one.

Status: work in progress.

## Run it locally

You need Java 21, Node.js and Docker Desktop.

1. Settings: copy `.env.example` to `.env` and choose a password for the first administrator
2. Database: `docker compose up -d --wait`
3. API: `cd backend`, then `.\mvnw.cmd spring-boot:run`
4. Web app: `cd frontend`, then `npm install` and `npm run dev`

Web app: http://localhost:5173
System status: http://localhost:8090/api/v1/status

With `MELTEMI_DEMO=true`, every start adds the sample flights that are missing for the next two weeks.
