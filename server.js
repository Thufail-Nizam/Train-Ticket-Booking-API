const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const bodyParser = require('body-parser');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

const db = new sqlite3.Database('./data.db', (err) => {
  if (err) {
    console.error("Couldn't open DB (run npm run init-db first):", err.message);
    process.exit(1);
  }
});


function dbAll(sql, params = []) {
  return new Promise((res, rej) => db.all(sql, params, (err, rows) => (err ? rej(err) : res(rows))));
}
function dbGet(sql, params = []) {
  return new Promise((res, rej) => db.get(sql, params, (err, row) => (err ? rej(err) : res(row))));
}
function dbRun(sql, params = []) {
  return new Promise((res, rej) => db.run(sql, params, function (err) {
    if (err) rej(err); else res(this);
  }));
}


app.get('/api/trains', async (req, res) => {
  try {
    const { from, to, date } = req.query;
    if (!from || !to) return res.status(400).json({ error: "'from' and 'to' query params required" });

    const trains = await dbAll(`SELECT * FROM trains WHERE LOWER(src)=LOWER(?) AND LOWER(dst)=LOWER(?)`, [from, to]);
    const out = [];
    for (const t of trains) {
      const classes = await dbAll(`SELECT id, class_name, fare, seats_available FROM train_classes WHERE train_id=?`, [t.id]);
      out.push({ ...t, classes });
    }
    res.json({ trains: out, date: date || null });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'server_error' });
  }
});


app.post('/api/check-availability', async (req, res) => {
  try {
    const { train_id, class_id, seats } = req.body;
    if (!train_id || !class_id || !seats) return res.status(400).json({ error: 'train_id, class_id, seats required' });

    const cls = await dbGet(`SELECT seats_available, fare FROM train_classes WHERE id=? AND train_id=?`, [class_id, train_id]);
    if (!cls) return res.status(404).json({ available: false, message: 'class or train not found' });

    res.json({
      available: cls.seats_available >= seats,
      seats_available: cls.seats_available,
      fare_per_seat: cls.fare,
      total_fare: cls.fare * seats
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'server_error' });
  }
});


app.post('/api/book', async (req, res) => {
  try {
    const { train_id, class_id, passengers, payment_method } = req.body;
    if (!train_id || !class_id || !Array.isArray(passengers) || passengers.length === 0) {
      return res.status(400).json({ error: 'train_id, class_id and passengers (non-empty array) required' });
    }
    const seatsNeeded = passengers.length;
    const cls = await dbGet(`SELECT id, class_name, fare, seats_available FROM train_classes WHERE id=? AND train_id=?`, [class_id, train_id]);
    if (!cls) return res.status(404).json({ error: 'class or train not found' });
    if (cls.seats_available < seatsNeeded) return res.status(400).json({ error: 'not_enough_seats', seats_available: cls.seats_available });

   
    const paymentResult = { success: true, transaction_id: uuidv4() };
    if (!paymentResult.success) return res.status(402).json({ error: 'payment_failed' });

  
    await new Promise((resolve, reject) => {
      db.serialize(async () => {
        try {
          db.run("BEGIN TRANSACTION");
          const current = await dbGet(`SELECT seats_available FROM train_classes WHERE id=? FOR UPDATE`, [class_id]).catch(e => null);
          
          if (!current || current.seats_available < seatsNeeded) {
            db.run("ROLLBACK");
            return reject(new Error('concurrent: not enough seats'));
          }
          await dbRun(`UPDATE train_classes SET seats_available = seats_available - ? WHERE id = ?`, [seatsNeeded, class_id]);
          const pnr = Math.random().toString(36).substring(2, 12).toUpperCase();
          const totalFare = cls.fare * seatsNeeded;
          const now = new Date().toISOString();
          const insert = await dbRun(
            `INSERT INTO bookings (pnr, train_id, class_name, passengers_json, total_fare, status, booked_at)
             VALUES (?,?,?,?,?,?,?)`,
            [pnr, train_id, cls.class_name, JSON.stringify(passengers), totalFare, 'CONFIRMED', now]
          );
          db.run("COMMIT");
          resolve({ bookingId: insert.lastID, pnr, totalFare });
        } catch (e) {
          db.run("ROLLBACK");
          reject(e);
        }
      });
    }).then(result => {
      res.json({
        success: true,
        booking: {
          id: result.bookingId,
          pnr: result.pnr,
          total_fare: result.totalFare,
          passengers_count: seatsNeeded
        },
        payment: paymentResult
      });
    }).catch(err => {
      console.error(err);
      res.status(500).json({ error: 'booking_failed', detail: err.message });
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'server_error' });
  }
});


app.get('/api/booking/:pnr', async (req, res) => {
  try {
    const { pnr } = req.params;
    const b = await dbGet(`SELECT b.*, t.number as train_number, t.name as train_name FROM bookings b LEFT JOIN trains t ON b.train_id = t.id WHERE pnr = ?`, [pnr]);
    if (!b) return res.status(404).json({ error: 'not_found' });
    b.passengers = JSON.parse(b.passengers_json);
    delete b.passengers_json;
    res.json({ booking: b });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'server_error' });
  }
});


app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});