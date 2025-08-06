const express = require('express');
const multer = require('multer');
const csv = require('csv-parser');
const fs = require('fs');
const path = require('path');
const { Parser } = require('json2csv');

const app = express();
const PORT = 3000;

app.use(express.static('public'));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

const upload = multer({ dest: 'uploads/' });

// Extract minimum row number from seat list
function getMinSeatRow(seats) {
  let minRow = Infinity;
  const regex = /^[A-D](\d{1,2})$/i;
  for (let seat of seats) {
    const match = seat.match(regex);
    if (match) {
      const row = parseInt(match[1]);
      if (!isNaN(row)) minRow = Math.min(minRow, row);
    }
  }
  return minRow;
}

// ========== CSV Upload Route ==========
app.post('/upload', upload.single('file'), (req, res) => {
  const results = [];

  fs.createReadStream(req.file.path)
    .pipe(csv())
    .on('data', (data) => {
      try {
        const bookingId = parseInt(data['Booking_ID']);
        const seatsRaw = data['Seats'];
        if (!bookingId || !seatsRaw || typeof seatsRaw !== 'string') throw new Error("Missing/invalid data");

        const seats = seatsRaw.split(',').map(s => s.trim().toUpperCase());
        const minRow = getMinSeatRow(seats);
        if (!isFinite(minRow)) throw new Error("No valid seat rows found");

        results.push({ bookingId, seats, minRow });
      } catch (err) {
        console.warn('❗ Invalid row skipped:', data);
      }
    })
    .on('end', () => {
      fs.unlinkSync(req.file.path); // Delete temp file

      // ✅ Allow max 2 entries per Booking ID
      const bookingCount = {};
      const filtered = [];
      for (const entry of results) {
        const id = entry.bookingId;
        bookingCount[id] = (bookingCount[id] || 0);
        if (bookingCount[id] < 2) {
          bookingCount[id]++;
          filtered.push(entry);
        }
      }

      filtered.sort((a, b) => {
        const rowDiff = b.minRow - a.minRow;
        return rowDiff !== 0 ? rowDiff : a.bookingId - b.bookingId;
      });

      const final = filtered.map((r, index) => ({
        seq: index + 1,
        bookingId: r.bookingId,
        minRow: r.minRow
      }));

      res.json(final);
    });
});

// ========== Manual Entry Route ==========
app.post('/manual', (req, res) => {
  try {
    const { Booking_ID, Seats, existingEntries = [] } = req.body;

    if (!Booking_ID || !Seats) throw new Error('Missing fields');

    const bookingId = parseInt(Booking_ID);
    const seats = Seats.split(',').map(s => s.trim().toUpperCase());
    const minRow = getMinSeatRow(seats);
    if (!isFinite(minRow)) throw new Error('No valid seat format');

    // ✅ Count how many times Booking ID already exists
    const count = existingEntries.filter(entry => parseInt(entry.bookingId) === bookingId).length;
    if (count >= 1) {
      return res.status(400).json({ error: `Booking ID ${bookingId} already exists once.` });
    }

    // ✅ Return minRow for frontend sorting
    res.json({ bookingId, minRow });
  } catch (err) {
    console.error("❌ Manual Entry Error:", err.message);
    res.status(400).json({ error: 'Invalid manual input' });
  }
});

// ========== CSV Download Route ==========
app.get('/download', (req, res) => {
  try {
    const data = JSON.parse(req.query.data);
    const parser = new Parser();
    const csvData = parser.parse(data);
    res.header('Content-Type', 'text/csv');
    res.attachment('boarding_sequence.csv');
    res.send(csvData);
  } catch (err) {
    res.status(400).json({ error: 'Invalid data for download' });
  }
});

app.listen(PORT, () => {
  console.log(`✅ Server running at http://localhost:${PORT}`);
});
