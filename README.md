# Train-Ticket-Booking-API
A web app where we can book ticket from different railway stations in India.

This is a small web app (Node.js + Express + SQLite) that simulates a train booking flow:
- Search trains by source/destination
- Show available classes and fares
- Check availability
- Book seats by providing passenger details
- Simulate payment and return a PNR/confirmation



Pre-requisites:
- Node.js 16+ (or compatible)
- npm

Install & run:
1. Install deps:
   npm install
2. Create and seed the database:
   npm run init-db
3. Start the server:
   npm start
4. Open the UI in your browser:
   http://localhost:3000

Project structure:
- server.js — Express server and API
- init_db.js — sets up SQLite DB (data.db) and seeds sample trains/classes
- public/ — static frontend (index.html, app.js)
- data.db — SQLite DB file (created by init_db.js)




