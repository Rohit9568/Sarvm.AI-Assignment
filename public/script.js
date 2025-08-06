let manualData = [];

document.getElementById('uploadForm').addEventListener('submit', function (e) {
  e.preventDefault();
  const fileInput = document.getElementById('fileInput');
  const errorDiv = document.getElementById('error');
  const tableBody = document.querySelector('#sequenceTable tbody');
  const downloadBtn = document.getElementById('downloadBtn');

  errorDiv.textContent = '';
  tableBody.innerHTML = '';
  manualData = [];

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
    errorDiv.textContent = '❗ Please enter both Booking ID and Seats.';
    return;
  }

  if (!/^\d+$/.test(bookingId)) {
    errorDiv.textContent = '❗ Booking ID must be a number.';
    return;
  }

  if (!/^([A-D]\d{1,2})(,\s*[A-D]\d{1,2})*$/i.test(seats)) {
    errorDiv.textContent = '❗ Seats must be comma-separated like A1,B2.';
    return;
  }

  fetch('/manual', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      Booking_ID: bookingId,
      Seats: seats,
      existingEntries: manualData
    })
  })
    .then(res => {
      if (!res.ok) {
        return res.json().then(err => {
          throw new Error(err.error || 'Server error');
        });
      }
      return res.json();
    })
    .then(newEntry => {
      manualData.push({
        bookingId: newEntry.bookingId,
        minRow: newEntry.minRow
      });

      manualData.sort((a, b) => b.minRow - a.minRow || a.bookingId - b.bookingId);
      renderManualTable();

      idInput.value = '';
      seatsInput.value = '';
      errorDiv.textContent = '✔️ Entry added.';
      setTimeout(() => errorDiv.textContent = '', 2000);
    })
    .catch(err => {
      errorDiv.textContent = `❗ ${err.message}`;
    });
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
  downloadBtn.disabled = manualData.length === 0;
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

document.getElementById('clearBtn').addEventListener('click', () => {
  manualData = [];
  renderManualTable();
  document.getElementById('error').textContent = '✔️ Cleared all entries.';
  setTimeout(() => document.getElementById('error').textContent = '', 2000);
});
