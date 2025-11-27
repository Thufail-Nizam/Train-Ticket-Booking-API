const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./data.db');

db.serialize(() => {
  
  db.run("DROP TABLE IF EXISTS train_classes");
  db.run("DROP TABLE IF EXISTS trains");
  db.run("DROP TABLE IF EXISTS bookings");


  db.run(`
    CREATE TABLE trains (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      number TEXT,
      name TEXT,
      src TEXT,
      dst TEXT,
      departure TEXT,
      arrival TEXT
    )
  `);

 
  db.run(`
    CREATE TABLE train_classes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      train_id INTEGER,
      class_name TEXT,
      fare INTEGER,
      seats_available INTEGER,
      FOREIGN KEY(train_id) REFERENCES trains(id)
    )
  `);

  
  db.run(`
    CREATE TABLE bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pnr TEXT,
      train_id INTEGER,
      class_name TEXT,
      passengers_json TEXT,
      total_fare INTEGER,
      status TEXT,
      booked_at TEXT,
      FOREIGN KEY(train_id) REFERENCES trains(id)
    )
  `);

  
  const insertTrain = db.prepare(`INSERT INTO trains (number, name, src, dst, departure, arrival) VALUES (?,?,?,?,?,?)`);
  insertTrain.run("12345", "Express One", "Mumbai", "Pune", "09:00", "12:00");
  insertTrain.run("54321", "Coastal Express", "Mumbai", "Goa", "18:00", "06:00");
  insertTrain.finalize();

  
  const insertClass = db.prepare(`INSERT INTO train_classes (train_id, class_name, fare, seats_available) VALUES (?,?,?,?)`);
  
  insertClass.run(1, "Sleeper", 300, 50);
  insertClass.run(1, "AC 3Tier", 900, 20);
  
  insertClass.run(2, "Sleeper", 800, 40);
  insertClass.run(2, "AC 2Tier", 2000, 10);
  insertClass.finalize();

  console.log("Database initialized and seeded: data.db");
});

db.close();