const STORAGE_KEY = "guardians-farm-pay-tracker-v1";

const defaultEmployees = [
  { name: "Addie Melhorn", rate: 15 },
  { name: "Owen Melhorn", rate: 15 }
];

const seedShifts = [
  ["2026-10-03", "08:00", "16:00"],
  ["2026-10-05", "07:30", "09:30"],
  ["2026-10-06", "17:00", "19:00"],
  ["2026-10-07", "11:00", "13:50"],
  ["2026-10-08", "07:30", "11:15"],
  ["2026-10-21", "11:15", "13:30"],
  ["2026-10-22", "07:30", "11:00"]
].map(([date, startTime, endTime], index) => ({
  id: `reference-${index + 1}`,
  employee: "Addie Melhorn",
  rate: 15,
  date,
  startTime,
  endTime
}));

let state = loadState();

const employeeSelect = document.querySelector("#employee");
const payRateInput = document.querySelector("#payRate");
const dateInput = document.querySelector("#date");
const startTimeInput = document.querySelector("#startTime");
const endTimeInput = document.querySelector("#endTime");
const shiftIdInput = document.querySelector("#shiftId");
const shiftList = document.querySelector("#shiftList");
const form = document.querySelector("#shiftForm");
const submitButton = document.querySelector("#submitButton");

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved);
  } catch (error) {
    console.warn("Could not load saved shifts", error);
  }
  return { employees: defaultEmployees, shifts: seedShifts };
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function minutesBetween(startTime, endTime) {
  const [startHour, startMinute] = startTime.split(":").map(Number);
  const [endHour, endMinute] = endTime.split(":").map(Number);
  let minutes = (endHour * 60 + endMinute) - (startHour * 60 + startMinute);
  if (minutes < 0) minutes += 24 * 60;
  return minutes;
}

function formatMinutes(minutes) {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return `${hours}h ${remainder.toString().padStart(2, "0")}m`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function renderEmployees() {
  employeeSelect.innerHTML = state.employees
    .map(employee => `<option value="${escapeHtml(employee.name)}">${escapeHtml(employee.name)}</option>`)
    .join("");
  applyEmployeeRate();
}

function applyEmployeeRate() {
  const employee = state.employees.find(item => item.name === employeeSelect.value);
  if (employee) payRateInput.value = employee.rate;
}

function renderShifts() {
  if (!state.shifts.length) {
    shiftList.innerHTML = '<div class="empty-state">No shifts recorded yet.</div>';
  } else {
    shiftList.innerHTML = state.shifts
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date) || b.startTime.localeCompare(a.startTime))
      .map(shift => {
        const minutes = minutesBetween(shift.startTime, shift.endTime);
        const pay = minutes * Number(shift.rate) / 60;
        const date = new Date(`${shift.date}T12:00:00`);
        const dateLabel = date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
        return `
          <article class="shift-row">
            <div>
              <strong>${dateLabel} · ${formatMinutes(minutes)} · $${pay.toFixed(2)}</strong>
              <small>${escapeHtml(shift.employee)} · ${shift.startTime}–${shift.endTime}</small>
            </div>
            <div class="shift-actions">
              <button type="button" data-edit="${escapeHtml(shift.id)}">Edit</button>
              <button type="button" class="delete" data-delete="${escapeHtml(shift.id)}">Delete</button>
            </div>
          </article>`;
      }).join("");
  }
  updateSummary();
}

function updateSummary() {
  const minutes = state.shifts.reduce((total, shift) =>
    total + minutesBetween(shift.startTime, shift.endTime), 0);
  const pay = state.shifts.reduce((total, shift) =>
    total + minutesBetween(shift.startTime, shift.endTime) * Number(shift.rate) / 60, 0);
  document.querySelector("#totalMinutes").textContent = minutes.toLocaleString();
  document.querySelector("#totalHours").textContent = (minutes / 60).toFixed(2);
  document.querySelector("#totalPay").textContent = `$${pay.toFixed(2)}`;
}

function clearForm() {
  shiftIdInput.value = "";
  dateInput.value = new Date().toISOString().slice(0, 10);
  startTimeInput.value = "";
  endTimeInput.value = "";
  submitButton.textContent = "Add shift";
  applyEmployeeRate();
}

form.addEventListener("submit", event => {
  event.preventDefault();
  const shift = {
    id: shiftIdInput.value || (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())),
    employee: employeeSelect.value,
    rate: Number(payRateInput.value),
    date: dateInput.value,
    startTime: startTimeInput.value,
    endTime: endTimeInput.value
  };

  const existingIndex = state.shifts.findIndex(item => item.id === shift.id);
  if (existingIndex >= 0) state.shifts[existingIndex] = shift;
  else state.shifts.push(shift);

  saveState();
  clearForm();
  renderShifts();
});

employeeSelect.addEventListener("change", applyEmployeeRate);
document.querySelector("#clearFormButton").addEventListener("click", clearForm);

shiftList.addEventListener("click", event => {
  const editButton = event.target.closest("[data-edit]");
  const deleteButton = event.target.closest("[data-delete]");

  if (editButton) {
    const shift = state.shifts.find(item => item.id === editButton.dataset.edit);
    if (!shift) return;
    shiftIdInput.value = shift.id;
    employeeSelect.value = shift.employee;
    payRateInput.value = shift.rate;
    dateInput.value = shift.date;
    startTimeInput.value = shift.startTime;
    endTimeInput.value = shift.endTime;
    submitButton.textContent = "Save changes";
    document.querySelector(".card").scrollIntoView({ behavior: "smooth" });
  }

  if (deleteButton) {
    const shift = state.shifts.find(item => item.id === deleteButton.dataset.delete);
    if (!shift) return;
    if (confirm(`Delete the ${shift.date} shift?`)) {
      state.shifts = state.shifts.filter(item => item.id !== shift.id);
      saveState();
      renderShifts();
    }
  }
});

document.querySelector("#exportButton").addEventListener("click", () => {
  const rows = [["Date", "Employee", "Start", "End", "Minutes", "Pay Rate", "Pay"]];
  state.shifts.forEach(shift => {
    const minutes = minutesBetween(shift.startTime, shift.endTime);
    rows.push([
      shift.date,
      shift.employee,
      shift.startTime,
      shift.endTime,
      minutes,
      shift.rate,
      (minutes * Number(shift.rate) / 60).toFixed(2)
    ]);
  });
  const csv = rows.map(row => row.map(value => `"${String(value).replaceAll('"', '""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "guardian-farm-pay-tracker.csv";
  link.click();
  URL.revokeObjectURL(url);
});

document.querySelector("[data-action='top']").addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
document.querySelector("[data-action='add']").addEventListener("click", () => {
  document.querySelector(".card").scrollIntoView({ behavior: "smooth" });
});

document.querySelector("#todayLabel").textContent =
  new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });

renderEmployees();
clearForm();
renderShifts();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js"));
}
