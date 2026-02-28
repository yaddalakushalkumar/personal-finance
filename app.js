// --- State Management ---
let loans = JSON.parse(localStorage.getItem('p2p_loans')) || [];

// --- Config and Utilities ---
const currentSystemTimeMs = new Date('2026-02-28T15:26:30+05:30').getTime();

// In a real app we would use new Date() for dynamic time, but following instructions:
const getCurrentTime = () => new Date(currentSystemTimeMs);

// Formats a number as INR
const formatINR = (amount) => {
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 2,
        minimumFractionDigits: 2
    }).format(amount);
};

// Formats a date as IST string
const formatIST = (dateString, includeTime = true) => {
    try {
        const date = new Date(dateString);
        if (isNaN(date.getTime())) return 'Invalid Date';

        const options = {
            timeZone: 'Asia/Kolkata',
            day: 'numeric',
            month: 'short',
            year: 'numeric'
        };

        if (includeTime) {
            options.hour = '2-digit';
            options.minute = '2-digit';
        }

        return date.toLocaleString('en-IN', options) + ' (IST)';
    } catch (e) {
        return 'Invalid Date';
    }
};

// Generates a mock UUID based on time
const generateId = () => {
    return 'loan_' + Math.random().toString(36).substring(2, 9) + Date.now().toString(36);
};

// Core Financial Math
const calculateInterest = (principal, annualRate, startDateMs, endDateMs) => {
    const msPerDay = 1000 * 60 * 60 * 24;
    const daysElapsed = (endDateMs - startDateMs) / msPerDay;

    // Simple Interest: P * R * T (T in years)
    const yearsElapsed = Math.max(0, daysElapsed / 365.25);
    const interest = principal * (annualRate / 100) * yearsElapsed;

    return interest;
};

// --- DOM Elements ---
const dom = {
    datetime: document.getElementById('current-date-time'),
    totalLoans: document.getElementById('stat-total-loans'),
    totalPrincipal: document.getElementById('stat-total-principal'),
    totalInterest: document.getElementById('stat-total-interest'),
    loansContainer: document.getElementById('loans-container'),

    modal: document.getElementById('new-loan-modal'),
    openModalBtn: document.getElementById('open-new-loan-modal'),
    closeModalBtn: document.getElementById('close-modal'),
    cancelModalBtn: document.getElementById('cancel-modal'),

    form: document.getElementById('new-loan-form')
};

// --- Initialization ---
function init() {
    updateHeaderTime();
    renderLoans();
    setupEventListeners();

    // Simulate real-time interest updates for active loans loosely
    setInterval(() => {
        renderLoans(); // Re-render to update dynamic interest
    }, 60000); // update every minute
}

// --- UI Updates ---
function updateHeaderTime() {
    dom.datetime.textContent = formatIST(getCurrentTime().toISOString());
}

function updateDashboardStats() {
    const activeLoans = loans.filter(l => l.status === 'active');

    const totalP = activeLoans.reduce((sum, loan) => sum + loan.principal, 0);

    let totalAccruedI = 0;
    const now = getCurrentTime().getTime();

    activeLoans.forEach(loan => {
        const startMs = new Date(loan.openDate).getTime();
        const interest = calculateInterest(loan.principal, loan.interestRate, startMs, now);
        totalAccruedI += interest;
    });

    dom.totalLoans.textContent = activeLoans.length;
    dom.totalPrincipal.textContent = formatINR(totalP);
    dom.totalInterest.textContent = formatINR(totalAccruedI);
}

function renderLoans() {
    dom.loansContainer.innerHTML = '';

    if (loans.length === 0) {
        dom.loansContainer.innerHTML = `
            <div class="empty-state">
                <i class="ph ph-piggy-bank"></i>
                <p>No loans found. Create your first P2P loan to get started.</p>
            </div>
        `;
        updateDashboardStats();
        return;
    }

    const now = getCurrentTime().getTime();

    loans.forEach(loan => {
        const startMs = new Date(loan.openDate).getTime();

        let interest = 0;
        let endDateDisplay = '';

        if (loan.status === 'closed') {
            // Static interest based on close date
            const closeMs = new Date(loan.closeDate).getTime();
            interest = calculateInterest(loan.principal, loan.interestRate, startMs, closeMs);
        } else {
            // Dynamic accrued interest up to now
            interest = calculateInterest(loan.principal, loan.interestRate, startMs, now);
        }

        const totalAmount = loan.principal + interest;
        const isClosed = loan.status === 'closed';

        const card = document.createElement('div');
        card.className = `loan-card glass-panel ${isClosed ? 'closed' : ''}`;

        // Define action button html inside card based on state
        const actionBtnHTML = isClosed
            ? `<div class="btn-closed-state">Closed on ${formatIST(loan.closeDate, false)}</div>`
            : `<button class="btn-close-loan" onclick="closeLoan('${loan.id}')">Close & Settle Loan</button>`;

        card.innerHTML = `
            <div class="loan-header">
                <div class="borrower-info">
                    <h3>${loan.borrowerName}</h3>
                    <p class="subtitle">Rate: ${loan.interestRate}% P.A.</p>
                </div>
                <div class="status-badge ${isClosed ? 'status-closed' : 'status-active'}">
                    ${loan.status}
                </div>
            </div>
            
            <div class="loan-amounts">
                <div class="amount-group">
                    <span class="amount-label">Principal</span>
                    <span class="amount-value">${formatINR(loan.principal)}</span>
                </div>
                <div class="amount-group">
                    <span class="amount-label">Accrued Interest</span>
                    <span class="amount-value interest">+${formatINR(interest)}</span>
                </div>
                <div class="amount-group" style="grid-column: 1 / -1;">
                    <span class="amount-label">Total Value</span>
                    <span class="amount-value total">${formatINR(totalAmount)}</span>
                </div>
            </div>
            
            <div class="loan-dates">
                <div class="date-row">
                    <span>Opened:</span>
                    <span>${formatIST(loan.openDate, false)}</span>
                </div>
                ${!isClosed ? `
                <div class="date-row">
                    <span>Expected Close:</span>
                    <span>${formatIST(loan.expectedCloseDate, false)}</span>
                </div>
                ` : ''}
            </div>
            
            ${actionBtnHTML}
        `;

        dom.loansContainer.appendChild(card);
    });

    updateDashboardStats();
}

// --- Actions ---
window.closeLoan = function (id) {
    const loanIndex = loans.findIndex(l => l.id === id);
    if (loanIndex !== -1 && loans[loanIndex].status === 'active') {
        loans[loanIndex].status = 'closed';
        loans[loanIndex].closeDate = getCurrentTime().toISOString();

        saveLoans();
        renderLoans();
    }
};

function handleAddLoan(e) {
    e.preventDefault();

    // Create new loan timestamping opening to provided date or "now" based on inputs.
    // For realism, let's treat the html input[type="date"] as noon in IST to avoid timezone shifting edge cases easily.
    const openDateInput = document.getElementById('open-date').value;
    const expectedCloseDateInput = document.getElementById('expected-close-date').value;

    const newLoan = {
        id: generateId(),
        borrowerName: document.getElementById('borrower-name').value,
        principal: parseFloat(document.getElementById('principal-amount').value),
        interestRate: parseFloat(document.getElementById('interest-rate').value),
        openDate: new Date(`${openDateInput}T12:00:00+05:30`).toISOString(),
        expectedCloseDate: new Date(`${expectedCloseDateInput}T12:00:00+05:30`).toISOString(),
        status: 'active',
        closeDate: null
    };

    // Basic validation
    if (new Date(newLoan.expectedCloseDate) <= new Date(newLoan.openDate)) {
        alert("Expected close date must be after the open date.");
        return;
    }

    loans.unshift(newLoan); // Add to beginning
    saveLoans();

    dom.form.reset();
    toggleModal(false);
    renderLoans();
}

function saveLoans() {
    localStorage.setItem('p2p_loans', JSON.stringify(loans));
}

// --- Event Listeners ---
function setupEventListeners() {
    const toggleModal = (show) => {
        if (show) {
            dom.modal.classList.add('active');
            // Set default dates if needed
            document.getElementById('open-date').valueAsDate = getCurrentTime();
        } else {
            dom.modal.classList.remove('active');
        }
    };

    // Attach globally so it can be used inside handleAddLoan
    window.toggleModal = toggleModal;

    dom.openModalBtn.addEventListener('click', () => toggleModal(true));
    dom.closeModalBtn.addEventListener('click', () => toggleModal(false));
    dom.cancelModalBtn.addEventListener('click', () => toggleModal(false));

    // Close modal if clicking outside
    dom.modal.addEventListener('click', (e) => {
        if (e.target === dom.modal) toggleModal(false);
    });

    dom.form.addEventListener('submit', handleAddLoan);
}

// Run app
document.addEventListener('DOMContentLoaded', init);
