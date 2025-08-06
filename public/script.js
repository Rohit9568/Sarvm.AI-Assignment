let manualData = [];

document.getElementById('uploadForm').addEventListener('submit', function(e) {
  e.preventDefault();
  const fileInput = document.getElementById('fileInput');
  const errorDiv = document.getElementById('error');
  const tableBody = document.querySelector('#sequenceTable tbody');
  const downloadBtn = document.getElementById('downloadBtn');

  errorDiv.textContent = '';
  tableBody.innerHTML = '';
  manualData = []; // Reset manual data on new upload

  const file = fileInput.files[0];
  if (!file) {
    errorDiv.textContent = 'Please select a file.';
    return;
  }

  const formData = new FormData();
  formData.append('file', file);

  fetch('/upload', {
    method: 'POST',
    body: formData
  })
  .then(res => {
    if (!res.ok) throw new Error('Invalid CSV file format');
    return res.json();
  })
  .then(data => {
    manualData = data;
    renderManualTable();
  })
  .catch(err => {
    errorDiv.textContent = err.message;
  });
});

document.getElementById('addManualBtn').addEventListener('click', () => {
  const idInput = document.getElementById('manualBookingId');
  const seatsInput = document.getElementById('manualSeats');
  const errorDiv = document.getElementById('error');

  const bookingId = idInput.value.trim();
  const seats = seatsInput.value.trim();

  if (!bookingId || !seats) {
    errorDiv.textContent = 'Please enter both Booking ID and Seats.';
    return;
  }

  if (!/^\d+$/.test(bookingId)) {
    errorDiv.textContent = 'Booking ID must be a number.';
    return;
  }

  if (!/^([A-D]\d{1,2})(,\s*[A-D]\d{1,2})*$/i.test(seats)) {
    errorDiv.textContent = 'Seats must be comma-separated like A1,B2.';
    return;
  }

  const seatList = seats.split(',').map(s => s.trim());
  let minRow = Infinity;
  seatList.forEach(seat => {
    const match = seat.match(/[A-D](\d+)/i);
    if (match) {
      minRow = Math.min(minRow, parseInt(match[1]));
    }
  });

  manualData.push({ bookingId: parseInt(bookingId), minRow });

  manualData.sort((a, b) => {
    const rowDiff = b.minRow - a.minRow;
    if (rowDiff !== 0) return rowDiff;
    return a.bookingId - b.bookingId;
  });

  renderManualTable();
  idInput.value = '';
  seatsInput.value = '';
  errorDiv.textContent = '✔️ Entry added.';
  setTimeout(() => errorDiv.textContent = '', 2000);
});

function renderManualTable() {
  const tableBody = document.querySelector('#sequenceTable tbody');
  tableBody.innerHTML = '';

  manualData.forEach((row, idx) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${idx + 1}</td><td>${row.bookingId}</td>`;
    tableBody.appendChild(tr);
  });

  const downloadBtn = document.getElementById('downloadBtn');
  if (manualData.length === 0) {
    downloadBtn.disabled = true;
  } else {
    downloadBtn.disabled = false;
    downloadBtn.onclick = () => {
      const encoded = encodeURIComponent(JSON.stringify(
        manualData.map((r, index) => ({
          seq: index + 1,
          bookingId: r.bookingId
        }))
      ));
      window.location.href = '/download?data=' + encoded;
    };
  }
}

document.getElementById('clearBtn').addEventListener('click', () => {
  manualData = [];
  renderManualTable();
  document.getElementById('error').textContent = '✔️ Cleared all entries.';
  setTimeout(() => document.getElementById('error').textContent = '', 2000);
});
