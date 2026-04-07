import './style.css';
import Chart from 'chart.js/auto';
import { db } from './firebase.js';
import { collection, onSnapshot, doc, setDoc } from 'firebase/firestore';

// --- STATE MANAGEMENT ---
let transactions = [];

function saveTransactions(newTx) {
  const txRef = doc(db, 'finance_transactions', newTx.id);
  setDoc(txRef, newTx).catch(err => console.error("Error saving to Firebase:", err));
}

const colRef = collection(db, 'finance_transactions');
onSnapshot(colRef, (snapshot) => {
  transactions = [];
  snapshot.forEach((docSnap) => {
    transactions.push(docSnap.data());
  });
  // Tự động làm mới giao diện khi có thay đổi dữ liệu
  const activeNav = document.querySelector('.nav-item.active');
  if (activeNav) {
    navigateTo(activeNav.dataset.target);
  }
});

function calculateSummary() {
  const income = transactions.filter(t => t.type === 'income').reduce((acc, t) => acc + t.amount, 0);
  const expense = transactions.filter(t => t.type === 'expense').reduce((acc, t) => acc + t.amount, 0);
  const total = income - expense;
  return { income, expense, total };
}

// FORMATTING UTILS
const formatCurrency = (amount) => {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
};

const formatDate = (dateString) => {
  const options = { day: '2-digit', month: '2-digit', year: 'numeric' };
  return new Date(dateString).toLocaleDateString('vi-VN', options);
};

// CATEGORIES CONFIG
const categories = {
  expense: [
    { id: 'food', name: 'Ăn uống', icon: 'bx-restaurant' },
    { id: 'transport', name: 'Di chuyển', icon: 'bx-bus' },
    { id: 'shopping', name: 'Mua sắm', icon: 'bx-shopping-bag' },
    { id: 'bills', name: 'Hóa đơn', icon: 'bx-receipt' },
    { id: 'entertainment', name: 'Giải trí', icon: 'bx-movie-play' },
    { id: 'other_expense', name: 'Khác (Chi)', icon: 'bx-dots-horizontal-rounded' }
  ],
  income: [
    { id: 'salary', name: 'Lương', icon: 'bx-money' },
    { id: 'investment', name: 'Đầu tư', icon: 'bx-line-chart' },
    { id: 'gift', name: 'Được tặng', icon: 'bx-gift' },
    { id: 'other_income', name: 'Khác (Thu)', icon: 'bx-dots-horizontal-rounded' }
  ]
};

const getCategoryDetails = (type, categoryId) => {
  return categories[type]?.find(c => c.id === categoryId) || 
    { name: 'Unknown', icon: 'bx-help-circle' };
};

// --- GLOBAL VARIABLES & DOM ELEMENTS ---
let currentChart = null;
const viewContainer = document.getElementById('view-container');
const pageTitle = document.getElementById('page-title');
const pageSubtitle = document.getElementById('page-subtitle');
const navItems = document.querySelectorAll('.nav-item');

// Modal Elements
const modal = document.getElementById('transaction-modal');
const addBtn = document.getElementById('add-transaction-btn');
const closeBtn = document.getElementById('close-modal');
const form = document.getElementById('transaction-form');
const typeRadios = document.getElementsByName('type');
const categorySelect = document.getElementById('category');
const dateInput = document.getElementById('date');

// --- INITIALIZATION ---
document.addEventListener('DOMContentLoaded', () => {
  // Set default date to today
  dateInput.valueAsDate = new Date();
  
  // Render default view
  navigateTo('dashboard');
  
  // Setup event listeners
  setupEventListeners();
  updateCategoryDropdown('expense'); // default
});

// --- ROUTING / VIEWS ---
function navigateTo(target) {
  // Update Navigation Active State
  navItems.forEach(nav => {
    nav.classList.remove('active');
    if (nav.dataset.target === target) {
      nav.classList.add('active');
    }
  });

  viewContainer.classList.remove('fade-in');
  // Trigger reflow
  void viewContainer.offsetWidth;
  
  if (target === 'dashboard') {
    pageTitle.textContent = "Tổng quan";
    pageSubtitle.textContent = "Kiểm soát dòng tiền của bạn hôm nay";
    renderDashboard();
  } else if (target === 'transactions') {
    pageTitle.textContent = "Giao dịch";
    pageSubtitle.textContent = "Lịch sử chi tiêu và thu nhập";
    renderTransactionsView();
  } else if (target === 'budget') {
    pageTitle.textContent = "Ngân sách";
    pageSubtitle.textContent = "Quản lý mục tiêu tài chính";
    renderBudgetView();
  }
  
  viewContainer.classList.add('fade-in');
}

// --- RENDER DASHBOARD ---
function renderDashboard() {
  const summary = calculateSummary();
  const recentTransactions = transactions.slice().sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 5);
  
  viewContainer.innerHTML = `
    <div class="dashboard-grid">
      <div class="summary-card glass-effect">
        <div class="summary-icon total">
          <i class='bx bx-wallet'></i>
        </div>
        <div class="summary-info">
          <h3>Tổng số dư</h3>
          <p>${formatCurrency(summary.total)}</p>
        </div>
      </div>
      <div class="summary-card glass-effect">
        <div class="summary-icon income">
          <i class='bx bx-trending-up'></i>
        </div>
        <div class="summary-info">
          <h3>Tổng thu nhập</h3>
          <p>${formatCurrency(summary.income)}</p>
        </div>
      </div>
      <div class="summary-card glass-effect">
        <div class="summary-icon expense">
          <i class='bx bx-trending-down'></i>
        </div>
        <div class="summary-info">
          <h3>Tổng chi tiêu</h3>
          <p>${formatCurrency(summary.expense)}</p>
        </div>
      </div>
    </div>

    <div class="charts-row">
      <div class="chart-card glass-effect">
        <div class="card-header">
          <h3 class="card-title">Thống kê chi tiêu</h3>
        </div>
        <canvas id="expenseChart" height="250"></canvas>
      </div>

      <div class="recent-card glass-effect">
        <div class="card-header">
          <h3 class="card-title">Giao dịch gần đây</h3>
        </div>
        <div class="transaction-list">
          ${recentTransactions.length > 0 ? recentTransactions.map(createTransactionElement).join('') : '<div class="empty-state"><i class="bx bx-receipt"></i><p>Chưa có giao dịch nào</p></div>'}
        </div>
      </div>
    </div>
  `;

  // Render chart after DOM updates
  setTimeout(renderChart, 50);
}

// --- RENDER TRANSACTIONS VIEW ---
function renderTransactionsView() {
  const sortedTransactions = transactions.slice().sort((a, b) => new Date(b.date) - new Date(a.date));
  
  viewContainer.innerHTML = `
    <div class="full-width-card glass-effect">
      <div class="card-header" style="margin: 24px; margin-bottom: 0;">
        <h3 class="card-title">Tất cả giao dịch</h3>
      </div>
      <div class="transaction-list" style="padding: 24px;">
        ${sortedTransactions.length > 0 ? sortedTransactions.map(createTransactionElement).join('') : '<div class="empty-state"><i class="bx bx-receipt"></i><p>Chưa có thông tin giao dịch</p></div>'}
      </div>
    </div>
  `;
}

// --- RENDER BUDGET VIEW (Mock) ---
function renderBudgetView() {
  viewContainer.innerHTML = `
    <div class="full-width-card glass-effect" style="padding: 40px; text-align: center;">
      <i class='bx bx-time' style="font-size: 64px; color: var(--primary); margin-bottom: 20px;"></i>
      <h2>Tính năng Ngân sách đang phát triển</h2>
      <p style="color: var(--text-muted); margin-top: 10px;">Tính năng thiết lập ngân sách và cảnh báo chi tiêu sẽ ra mắt trong phiên bản sắp tới.</p>
    </div>
  `;
}

// --- HELPERS ---
function createTransactionElement(tx) {
  const isIncome = tx.type === 'income';
  const amountClass = isIncome ? 'income' : 'expense';
  const prefix = isIncome ? '+' : '-';
  const categoryStr = getCategoryDetails(tx.type, tx.category);

  return `
    <div class="transaction-item">
      <div class="tx-left">
        <div class="tx-icon" style="background: ${isIncome ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)'}; color: ${isIncome ? 'var(--success)' : 'var(--danger)'}">
          <i class='bx ${categoryStr.icon}'></i>
        </div>
        <div class="tx-info">
          <h4>${categoryStr.name}</h4>
          <p>${formatDate(tx.date)} ${tx.note ? '- ' + tx.note : ''}</p>
        </div>
      </div>
      <div class="tx-amount ${amountClass}">
        ${prefix}${formatCurrency(tx.amount)}
      </div>
    </div>
  `;
}

function renderChart() {
  const ctx = document.getElementById('expenseChart');
  if (!ctx) return;

  // Group expenses by category
  const expenses = transactions.filter(t => t.type === 'expense');
  const grouped = expenses.reduce((acc, current) => {
    acc[current.category] = (acc[current.category] || 0) + current.amount;
    return acc;
  }, {});

  const labels = Object.keys(grouped).map(k => getCategoryDetails('expense', k).name);
  const data = Object.values(grouped);

  if (currentChart) {
    currentChart.destroy();
  }

  if (data.length === 0) {
    // Show empty chart state
    currentChart = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: ['Trống'],
        datasets: [{ data: [1], backgroundColor: ['rgba(255, 255, 255, 0.05)'], borderWidth: 0 }]
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
    });
    return;
  }

  currentChart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: labels,
      datasets: [{
        data: data,
        backgroundColor: [
          '#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6', '#a855f7'
        ],
        borderWidth: 0,
        hoverOffset: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'right',
          labels: { color: '#f8fafc', padding: 20, font: { family: 'Outfit' } }
        }
      },
      cutout: '75%'
    }
  });
}

function updateCategoryDropdown(type) {
  const options = categories[type] || [];
  categorySelect.innerHTML = options.map(opt => `<option value="${opt.id}">${opt.name}</option>`).join('');
}


// --- EVENT LISTENERS ---
function setupEventListeners() {
  // Navigation
  navItems.forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      navigateTo(item.dataset.target);
    });
  });

  // Modal interactions
  addBtn.addEventListener('click', () => {
    modal.classList.add('show');
    // Reset form briefly but keep date
    const d = dateInput.value;
    form.reset();
    dateInput.value = d;
    updateCategoryDropdown('expense');
  });

  closeBtn.addEventListener('click', () => {
    modal.classList.remove('show');
  });

  window.addEventListener('click', (e) => {
    if (e.target === modal) {
      modal.classList.remove('show');
    }
  });

  // Type change (Income/Expense) updates categories
  typeRadios.forEach(radio => {
    radio.addEventListener('change', (e) => {
      updateCategoryDropdown(e.target.value);
    });
  });

  // Form Submit
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    
    // Create new transaction
    const selectedType = document.querySelector('input[name="type"]:checked').value;
    const amountVal = parseFloat(document.getElementById('amount').value);
    const categoryVal = categorySelect.value;
    const dateVal = dateInput.value;
    const noteVal = document.getElementById('note').value;

    const newTx = {
      id: Date.now().toString(),
      type: selectedType,
      amount: amountVal,
      category: categoryVal,
      date: dateVal,
      note: noteVal,
      timestamp: new Date().toISOString()
    };

    saveTransactions(newTx);
    
    // Close modal and refresh current view
    modal.classList.remove('show');
    
    // Refresh UI based on active tab
    const activeTarget = document.querySelector('.nav-item.active').dataset.target;
    navigateTo(activeTarget);
  });
}
