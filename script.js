const STORAGE_KEYS = {
  TRANSACTIONS: "sba_transactions_v2",
  BUDGET: "sba_monthly_budget_v2",
  CATEGORY_LIMITS: "sba_category_limits_v2",
};

const ALL_CATEGORIES = [
  "Food & Dining",
  "Rent & Bills",
  "Transport",
  "Shopping",
  "Health",
  "Entertainment",
  "Salary / Side Income",
  "Other",
];

const EXPENSE_CATEGORIES = ALL_CATEGORIES.filter((c) => c !== "Salary / Side Income");

const DEFAULT_LIMITS = {
  "Food & Dining": 6000,
  "Rent & Bills": 12000,
  "Transport": 3000,
  "Shopping": 4000,
  "Health": 2000,
  "Entertainment": 2000,
  "Other": 1000,
};

let transactions = loadTransactions();
let monthlyBudget = loadBudget();
let categoryLimits = loadLimits();

let doughnutChart = null;
let comparisonBarChart = null;

// DOM References
const monthlyBudgetInput = document.getElementById("monthlyBudgetInput");
const saveBudgetBtn = document.getElementById("saveBudgetBtn");
const totalBudgetDisplay = document.getElementById("totalBudgetDisplay");
const totalIncomeDisplay = document.getElementById("totalIncomeDisplay");
const totalSpentDisplay = document.getElementById("totalSpentDisplay");
const remainingDisplay = document.getElementById("remainingDisplay");
const usagePercentDisplay = document.getElementById("usagePercentDisplay");

const formTitle = document.getElementById("formTitle");
const cancelEditBtn = document.getElementById("cancelEditBtn");
const transactionForm = document.getElementById("transactionForm");
const editIdInput = document.getElementById("editIdInput");
const typeInput = document.getElementById("typeInput");
const categoryInput = document.getElementById("categoryInput");
const amountInput = document.getElementById("amountInput");
const dateInput = document.getElementById("dateInput");
const noteInput = document.getElementById("noteInput");
const submitFormBtn = document.getElementById("submitFormBtn");

const insightsBox = document.getElementById("insightsBox");
const categoryLimitsGrid = document.getElementById("categoryLimitsGrid");
const saveLimitsBtn = document.getElementById("saveLimitsBtn");
const resetLimitsBtn = document.getElementById("resetLimitsBtn");

const searchNoteInput = document.getElementById("searchNoteInput");
const filterType = document.getElementById("filterType");
const filterCategory = document.getElementById("filterCategory");
const transactionsBody = document.getElementById("transactionsBody");
const exportCsvBtn = document.getElementById("exportCsvBtn");
const clearAllBtn = document.getElementById("clearAllBtn");

function loadTransactions() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEYS.TRANSACTIONS));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadBudget() {
  const saved = Number(localStorage.getItem(STORAGE_KEYS.BUDGET));
  return saved > 0 ? saved : 30000;
}

function loadLimits() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEYS.CATEGORY_LIMITS));
    return { ...DEFAULT_LIMITS, ...(parsed || {}) };
  } catch {
    return { ...DEFAULT_LIMITS };
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(transactions));
  localStorage.setItem(STORAGE_KEYS.BUDGET, String(monthlyBudget));
  localStorage.setItem(STORAGE_KEYS.CATEGORY_LIMITS, JSON.stringify(categoryLimits));
}

function formatINR(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

function escapeHTML(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getTotals() {
  const income = transactions
    .filter((t) => t.type === "income")
    .reduce((sum, t) => sum + t.amount, 0);

  const expenses = transactions
    .filter((t) => t.type === "expense")
    .reduce((sum, t) => sum + t.amount, 0);

  const byCategory = {};
  for (const t of transactions) {
    if (t.type === "expense") {
      byCategory[t.category] = (byCategory[t.category] || 0) + t.amount;
    }
  }

  return { income, expenses, byCategory };
}

function renderSummary() {
  const { income, expenses } = getTotals();
  const remaining = monthlyBudget - expenses;
  const usagePct = monthlyBudget > 0 ? Math.round((expenses / monthlyBudget) * 100) : 0;

  monthlyBudgetInput.value = monthlyBudget;
  totalBudgetDisplay.textContent = formatINR(monthlyBudget);
  totalIncomeDisplay.textContent = formatINR(income);
  totalSpentDisplay.textContent = formatINR(expenses);
  remainingDisplay.textContent = formatINR(remaining);
  remainingDisplay.className = `value ${remaining >= 0 ? "income" : "expense"}`;
  usagePercentDisplay.textContent = `${usagePct}%`;
  usagePercentDisplay.className = `value ${usagePct > 100 ? "expense" : usagePct >= 80 ? "income" : ""}`;
}

function renderCategoryLimits() {
  const { byCategory } = getTotals();

  categoryLimitsGrid.innerHTML = EXPENSE_CATEGORIES.map((cat) => {
    const spent = byCategory[cat] || 0;
    const limit = Number(categoryLimits[cat]) || 0;
    const pct = limit > 0 ? Math.round((spent / limit) * 100) : spent > 0 ? 100 : 0;

    let cardClass = "";
    let fillClass = "";
    let badgeClass = "status-ok";
    let statusText = "On Track";

    if (limit > 0 && spent > limit) {
      cardClass = "over-limit";
      fillClass = "over";
      badgeClass = "status-over";
      statusText = `Over ${formatINR(spent - limit)}`;
    } else if (limit > 0 && pct >= 80) {
      cardClass = "near-limit";
      fillClass = "warn";
      badgeClass = "status-warn";
      statusText = `${pct}% Used`;
    } else if (limit === 0 && spent > 0) {
      cardClass = "over-limit";
      fillClass = "over";
      badgeClass = "status-over";
      statusText = "Limit ₹0";
    }

    return `
      <div class="limit-card ${cardClass}">
        <div class="limit-top">
          <span class="limit-name">${escapeHTML(cat)}</span>
          <span class="limit-status ${badgeClass}">${escapeHTML(statusText)}</span>
        </div>
        <div class="limit-input-row">
          <label for="limit-${encodeURIComponent(cat)}">Monthly Limit (₹)</label>
          <input
            id="limit-${encodeURIComponent(cat)}"
            type="number"
            min="0"
            step="100"
            data-limit-category="${escapeHTML(cat)}"
            value="${limit}"
          />
        </div>
        <div class="progress-track">
          <div class="progress-fill ${fillClass}" style="width: ${Math.min(pct, 100)}%"></div>
        </div>
        <div class="limit-meta">
          <span>Spent: ${formatINR(spent)}</span>
          <span>${limit > 0 ? `${pct}% of ${formatINR(limit)}` : "No limit set"}</span>
        </div>
      </div>
    `;
  }).join("");
}

function renderInsights() {
  const { income, expenses, byCategory } = getTotals();
  const alerts = [];

  if (transactions.length === 0) {
    alerts.push({
      level: "info",
      text: "Start adding expenses and income to see budget health, category warnings, and savings insights.",
    });
  } else {
    const overallRatio = monthlyBudget > 0 ? expenses / monthlyBudget : 0;
    if (expenses > monthlyBudget) {
      alerts.push({
        level: "danger",
        text: `Overall Budget Exceeded: Spent ${formatINR(expenses)} against a ${formatINR(monthlyBudget)} budget (${formatINR(expenses - monthlyBudget)} over).`,
      });
    } else if (overallRatio >= 0.8) {
      alerts.push({
        level: "warn",
        text: `Overall Budget Warning: ${Math.round(overallRatio * 100)}% used (${formatINR(monthlyBudget - expenses)} remaining).`,
      });
    } else {
      alerts.push({
        level: "info",
        text: `Overall Budget Healthy: ${Math.round(overallRatio * 100)}% used with ${formatINR(monthlyBudget - expenses)} left.`,
      });
    }

    for (const cat of EXPENSE_CATEGORIES) {
      const spent = byCategory[cat] || 0;
      const limit = Number(categoryLimits[cat]) || 0;
      if (limit > 0 && spent > limit) {
        alerts.push({
          level: "danger",
          text: `Overspent in ${cat}: ${formatINR(spent)} spent vs ${formatINR(limit)} limit (+${formatINR(spent - limit)} over).`,
        });
      } else if (limit > 0 && spent / limit >= 0.8) {
        alerts.push({
          level: "warn",
          text: `Approaching Limit in ${cat}: ${Math.round((spent / limit) * 100)}% used (${formatINR(spent)} of ${formatINR(limit)}).`,
        });
      }
    }

    if (income > 0) {
      const net = income - expenses;
      alerts.push({
        level: net >= 0 ? "info" : "warn",
        text:
          net >= 0
            ? `Cashflow Net: Income exceeds expenses by ${formatINR(net)}.`
            : `Cashflow Deficit: Expenses exceed income by ${formatINR(Math.abs(net))}.`,
      });
    }
  }

  insightsBox.innerHTML = alerts
    .map((a) => `<div class="insight-item ${a.level}">${escapeHTML(a.text)}</div>`)
    .join("");
}

function renderCharts() {
  const { byCategory } = getTotals();
  const activeCategories = Object.keys(byCategory).filter((k) => byCategory[k] > 0);
  const activeValues = activeCategories.map((k) => byCategory[k]);

  const doughnutCtx = document.getElementById("categoryDoughnutChart").getContext("2d");
  if (doughnutChart) doughnutChart.destroy();

  doughnutChart = new Chart(doughnutCtx, {
    type: "doughnut",
    data: {
      labels: activeCategories.length ? activeCategories : ["No Expenses"],
      datasets: [
        {
          data: activeValues.length ? activeValues : [1],
          backgroundColor: activeCategories.length
            ? ["#2563eb", "#16a34a", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4", "#ec4899"]
            : ["#e2e8f0"],
          borderWidth: 1,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: "right" },
      },
    },
  });

  const barCtx = document.getElementById("limitComparisonChart").getContext("2d");
  if (comparisonBarChart) comparisonBarChart.destroy();

  comparisonBarChart = new Chart(barCtx, {
    type: "bar",
    data: {
      labels: EXPENSE_CATEGORIES,
      datasets: [
        {
          label: "Spent (₹)",
          data: EXPENSE_CATEGORIES.map((cat) => byCategory[cat] || 0),
          backgroundColor: "#ef4444",
          borderRadius: 5,
        },
        {
          label: "Limit (₹)",
          data: EXPENSE_CATEGORIES.map((cat) => Number(categoryLimits[cat]) || 0),
          backgroundColor: "#2563eb",
          borderRadius: 5,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: { beginAtZero: true },
      },
    },
  });
}

function renderTable() {
  const query = searchNoteInput.value.trim().toLowerCase();
  const typeVal = filterType.value;
  const catVal = filterCategory.value;

  const filtered = transactions.filter((t) => {
    const matchesType = typeVal === "ALL" || t.type === typeVal;
    const matchesCat = catVal === "ALL" || t.category === catVal;
    const matchesQuery =
      !query ||
      t.category.toLowerCase().includes(query) ||
      (t.note && t.note.toLowerCase().includes(query));
    return matchesType && matchesCat && matchesQuery;
  });

  if (filtered.length === 0) {
    transactionsBody.innerHTML = `<tr><td colspan="6" class="empty-state">No matching transactions found.</td></tr>`;
    return;
  }

  transactionsBody.innerHTML = filtered
    .slice()
    .reverse()
    .map(
      (t) => `
      <tr>
        <td>${escapeHTML(t.date)}</td>
        <td>${escapeHTML(t.category)}</td>
        <td>${escapeHTML(t.note || "-")}</td>
        <td><span class="badge ${escapeHTML(t.type)}">${escapeHTML(t.type)}</span></td>
        <td class="${t.type === "income" ? "income" : "expense"}">
          ${t.type === "income" ? "+" : "-"}${formatINR(t.amount)}
        </td>
        <td>
          <div class="action-btns">
            <button type="button" class="btn btn-secondary btn-sm" onclick="startEditTransaction('${escapeHTML(t.id)}')">Edit</button>
            <button type="button" class="btn btn-danger btn-sm" onclick="deleteTransaction('${escapeHTML(t.id)}')">Delete</button>
          </div>
        </td>
      </tr>
    `
    )
    .join("");
}

function resetFormMode() {
  editIdInput.value = "";
  formTitle.textContent = "Add Expense / Income";
  submitFormBtn.textContent = "Add Entry";
  cancelEditBtn.classList.add("hidden");
  amountInput.value = "";
  noteInput.value = "";
  dateInput.value = new Date().toISOString().slice(0, 10);
}

window.startEditTransaction = function (id) {
  const target = transactions.find((t) => t.id === id);
  if (!target) return;

  editIdInput.value = target.id;
  typeInput.value = target.type;
  categoryInput.value = target.category;
  amountInput.value = target.amount;
  dateInput.value = target.date;
  noteInput.value = target.note || "";

  formTitle.textContent = "Edit Transaction";
  submitFormBtn.textContent = "Save Changes";
  cancelEditBtn.classList.remove("hidden");
  amountInput.focus();
};

window.deleteTransaction = function (id) {
  transactions = transactions.filter((t) => t.id !== id);
  if (editIdInput.value === id) resetFormMode();
  saveState();
  refreshAll();
};

function exportToCSV() {
  if (transactions.length === 0) {
    alert("No transactions available to export.");
    return;
  }

  const headers = ["ID", "Date", "Type", "Category", "Note", "Amount (INR)"];
  const rows = transactions.map((t) => [
    t.id,
    t.date,
    t.type,
    `"${String(t.category).replace(/"/g, '""')}"`,
    `"${String(t.note || "").replace(/"/g, '""')}"`,
    t.amount,
  ]);

  const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = `smart-budget-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function refreshAll() {
  renderSummary();
  renderCategoryLimits();
  renderInsights();
  renderCharts();
  renderTable();
}

// Event Listeners
saveBudgetBtn.addEventListener("click", () => {
  const val = Number(monthlyBudgetInput.value);
  if (val > 0) {
    monthlyBudget = val;
    saveState();
    refreshAll();
  }
});

saveLimitsBtn.addEventListener("click", () => {
  const inputs = categoryLimitsGrid.querySelectorAll("input[data-limit-category]");
  inputs.forEach((input) => {
    const cat = input.getAttribute("data-limit-category");
    const val = Number(input.value);
    categoryLimits[cat] = val >= 0 ? val : 0;
  });
  saveState();
  refreshAll();
});

resetLimitsBtn.addEventListener("click", () => {
  categoryLimits = { ...DEFAULT_LIMITS };
  saveState();
  refreshAll();
});

cancelEditBtn.addEventListener("click", resetFormMode);

transactionForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const amount = Number(amountInput.value);
  if (!amount || amount <= 0) return;

  const entry = {
    id: editIdInput.value || (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())),
    type: typeInput.value,
    category: categoryInput.value,
    amount,
    date: dateInput.value || new Date().toISOString().slice(0, 10),
    note: noteInput.value.trim(),
  };

  if (editIdInput.value) {
    transactions = transactions.map((t) => (t.id === editIdInput.value ? entry : t));
  } else {
    transactions.push(entry);
  }

  saveState();
  refreshAll();

  if (entry.type === "expense" && EXPENSE_CATEGORIES.includes(entry.category)) {
    const { byCategory } = getTotals();
    const spent = byCategory[entry.category] || 0;
    const limit = Number(categoryLimits[entry.category]) || 0;
    if (limit > 0 && spent > limit) {
      alert(
        `Overspending Alert: ${entry.category} has reached ${formatINR(spent)}, exceeding your ${formatINR(limit)} limit by ${formatINR(spent - limit)}.`
      );
    }
  }

  resetFormMode();
});

searchNoteInput.addEventListener("input", renderTable);
filterType.addEventListener("change", renderTable);
filterCategory.addEventListener("change", renderTable);
exportCsvBtn.addEventListener("click", exportToCSV);

clearAllBtn.addEventListener("click", () => {
  if (transactions.length === 0) return;
  if (confirm("Delete all transactions permanently?")) {
    transactions = [];
    resetFormMode();
    saveState();
    refreshAll();
  }
});

// Initial Boot
dateInput.value = new Date().toISOString().slice(0, 10);
refreshAll();

// Display Logged-in User Name
const sessionData = sessionStorage.getItem("smartBudgetSession");

if (sessionData) {
    const loggedInUser = JSON.parse(sessionData);

    const nameElement = document.getElementById("dashboardName");

    if (nameElement) {
        nameElement.textContent = loggedInUser.name;
    }
}
function logoutUser() {
    sessionStorage.removeItem("smartBudgetSession");
    window.location.replace("auth.html");
}