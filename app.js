document.getElementById('searchBtn').addEventListener('click', searchTrains);

async function searchTrains() {
  const from = document.getElementById('from').value;
  const to = document.getElementById('to').value;
  const date = document.getElementById('date').value;
  const resEl = document.getElementById('searchResult');
  resEl.innerHTML = 'Searching...';
  try {
    const r = await fetch(`/api/trains?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&date=${encodeURIComponent(date)}`);
    const data = await r.json();
    if (!r.ok) throw new Error(data.error || 'search_failed');
    if (!data.trains || data.trains.length === 0) {
      resEl.innerHTML = '<p>No trains found.</p>';
      return;
    }
    resEl.innerHTML = '';
    data.trains.forEach(t => {
      const tDiv = document.createElement('div');
      tDiv.className = 'train';
      tDiv.innerHTML = `<strong>${t.number} - ${t.name}</strong><br> ${t.src} → ${t.dst} &nbsp; (${t.departure} - ${t.arrival})`;
      t.classes.forEach(c => {
        const cDiv = document.createElement('div');
        cDiv.className = 'class';
        cDiv.innerHTML = `<b>${c.class_name}</b> - Rs ${c.fare} - Seats: ${c.seats_available}
          <br><label>Seats to book: <input type="number" min="1" max="${c.seats_available}" value="1" style="width:60px" id="seats_${c.id}"></label>
          <button data-train='${JSON.stringify(t)}' data-class='${JSON.stringify(c)}' class="selectClassBtn">Select</button>`;
        tDiv.appendChild(cDiv);
      });
      resEl.appendChild(tDiv);
    });

    document.querySelectorAll('.selectClassBtn').forEach(btn => {
      btn.addEventListener('click', (ev) => {
        const train = JSON.parse(ev.currentTarget.getAttribute('data-train'));
        const cls = JSON.parse(ev.currentTarget.getAttribute('data-class'));
        openBooking(train, cls);
      });
    });

  } catch (err) {
    resEl.innerHTML = `<p class="error">Error: ${err.message}</p>`;
  }
}

let selectedTrain = null;
let selectedClass = null;
let seatsToBook = 1;

function openBooking(train, cls) {
  selectedTrain = train;
  selectedClass = cls;
  seatsToBook = 1;
  document.getElementById('bookingSection').style.display = 'block';
  const sel = document.getElementById('selectedTrain');
  sel.innerHTML = `<strong>${train.number} - ${train.name}</strong><br>${train.src} → ${train.dst}<br>
    Class: ${cls.class_name} | Fare: Rs ${cls.fare} | Available: ${cls.seats_available}
    <br>Seats to book: <input id="bookSeats" type="number" min="1" max="${cls.seats_available}" value="1" style="width:70px">`;
  document.getElementById('bookingMessage').innerHTML = '';
  document.getElementById('passengers').innerHTML = '';
  addPassenger(); 

  document.getElementById('addPassenger').onclick = addPassenger;
  document.getElementById('proceedBook').onclick = proceedBooking;
}

function addPassenger() {
  const idx = document.querySelectorAll('#passengers .pax').length + 1;
  const div = document.createElement('div');
  div.className = 'pax';
  div.innerHTML = `Passenger ${idx}: <input placeholder="Name" class="pname"> Age: <input class="page" style="width:60px"> Gender:
    <select class="pgender"><option>Male</option><option>Female</option><option>Other</option></select>
    <button class="removePax">Remove</button>`;
  document.getElementById('passengers').appendChild(div);
  div.querySelector('.removePax').onclick = () => div.remove();
}

async function proceedBooking() {
  const seatsEl = document.getElementById('bookSeats');
  const seats = Number(seatsEl.value || 1);
  const paxEls = Array.from(document.querySelectorAll('#passengers .pax'));
  if (paxEls.length !== seats) {
    if (!confirm(`Passengers entered (${paxEls.length}) does not match seats (${seats}). Continue?`)) return;
  }
  const passengers = paxEls.map(p => ({
    name: p.querySelector('.pname').value || 'Unknown',
    age: Number(p.querySelector('.page').value || 0),
    gender: p.querySelector('.pgender').value
  }));


  const checkRes = await fetch('/api/check-availability', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ train_id: selectedTrain.id, class_id: selectedClass.id, seats })
  });
  const checkJson = await checkRes.json();
  if (!checkRes.ok || !checkJson.available) {
    document.getElementById('bookingMessage').innerHTML = `<div class="error">Not enough seats: ${checkJson.seats_available || 0}</div>`;
    return;
  }

  
  document.getElementById('bookingMessage').innerHTML = 'Processing payment (simulated)...';

  
  const bookRes = await fetch('/api/book', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      train_id: selectedTrain.id,
      class_id: selectedClass.id,
      passengers,
      payment_method: 'mock'
    })
  });
  const bookJson = await bookRes.json();
  if (!bookRes.ok) {
    document.getElementById('bookingMessage').innerHTML = `<div class="error">Booking failed: ${bookJson.error || 'unknown'}</div>`;
    return;
  }
  document.getElementById('bookingMessage').innerHTML = `<div class="success">Booking confirmed! PNR: ${bookJson.booking.pnr} | Total: Rs ${bookJson.booking.total_fare}</div>`;
  
}