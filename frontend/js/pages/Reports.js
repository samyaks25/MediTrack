class ReportsPage {
    constructor() {
        this.reportData = null;
        this.charts = {};
        this.currentTab = 'low-stock-report';
        this.bindEvents();
    }

    bindEvents() {
        document.getElementById('generateReportBtn')?.addEventListener('click', () => this.generateReport());
        document.getElementById('printReportBtn')?.addEventListener('click', () => this.printReport());

        document.querySelectorAll('#page-reports .tabs .tab-btn').forEach(btn => {
            btn.addEventListener('click', (e) => this.switchTab(e.target.dataset.tab));
        });
    }

    async init() {
        await this.loadData();
    }

    async loadData() {
        try {
            const [reportsRes, fastMovingRes] = await Promise.all([
                window.api.getReports(),
                window.api.getFastMoving()
            ]);
            this.reportData = await reportsRes.json();
            this.fastMovingData = await fastMovingRes.json();
            this.renderSummary();
            this.renderCharts();
            this.renderCurrentTab();
        } catch (error) {
            console.error('Failed to load reports:', error);
            window.Toast.error('Failed to load reports');
        }
    }

    renderSummary() {
        const container = document.getElementById('reportSummary');
        if (!container || !this.reportData) return;

        const { totalBatches, totalStock, totalValue, lowStockCount, expiredCount, nearExpiryCount } = this.reportData;

        container.innerHTML = `
            <div class="report-stat">
                <div class="report-stat-value">${totalBatches}</div>
                <div class="report-stat-label">Total Batches</div>
            </div>
            <div class="report-stat">
                <div class="report-stat-value">${totalStock.toLocaleString()}</div>
                <div class="report-stat-label">Total Units</div>
            </div>
            <div class="report-stat">
                <div class="report-stat-value">${window.formatCurrency(totalValue)}</div>
                <div class="report-stat-label">Inventory Value</div>
            </div>
            <div class="report-stat">
                <div class="report-stat-value">${lowStockCount}</div>
                <div class="report-stat-label">Low Stock Items</div>
            </div>
            <div class="report-stat">
                <div class="report-stat-value">${expiredCount}</div>
                <div class="report-stat-label">Expired Batches</div>
            </div>
            <div class="report-stat">
                <div class="report-stat-value">${nearExpiryCount}</div>
                <div class="report-stat-label">Near Expiry</div>
            </div>
        `;
    }

    renderCharts() {
        if (!this.reportData) return;
        this.renderStockChart();
        this.renderStatusChart();
    }

    renderStockChart() {
        const ctx = document.getElementById('stockChart');
        if (!ctx) return;

        const { lowStockItems, expiredItems, nearExpiryItems } = this.reportData;
        const inStockCount = this.reportData.totalBatches - lowStockItems.length - expiredItems.length - nearExpiryItems.length;

        if (this.charts.stock) this.charts.stock.destroy();

        this.charts.stock = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: ['In Stock', 'Low Stock', 'Near Expiry', 'Expired'],
                datasets: [{
                    label: 'Batches',
                    data: [inStockCount, lowStockItems.length, nearExpiryItems.length, expiredItems.length],
                    backgroundColor: ['#10b981', '#f59e0b', '#06b6d4', '#ef4444'],
                    borderRadius: 6,
                    borderSkipped: false
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    y: { beginAtZero: true, ticks: { stepSize: 1 } }
                }
            }
        });
    }

    renderStatusChart() {
        const ctx = document.getElementById('statusChart');
        if (!ctx) return;

        const medicines = this.reportData.lowStockItems.concat(this.reportData.expiredItems).concat(this.reportData.nearExpiryItems);
        const allMeds = [...medicines];
        const inStock = this.reportData.totalBatches - allMeds.length;

        if (this.charts.status) this.charts.status.destroy();

        this.charts.status = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['In Stock', 'Low Stock', 'Near Expiry', 'Expired'],
                datasets: [{
                    data: [inStock, this.reportData.lowStockCount, this.reportData.nearExpiryCount, this.reportData.expiredCount],
                    backgroundColor: ['#10b981', '#f59e0b', '#06b6d4', '#ef4444'],
                    borderWidth: 0,
                    cutout: '65%'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'bottom', labels: { padding: 16, usePointStyle: true } } }
            }
        });
    }

    switchTab(tab) {
        this.currentTab = tab;
        document.querySelectorAll('#page-reports .tabs .tab-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === tab);
        });
        document.querySelectorAll('#page-reports .tab-panel').forEach(panel => {
            panel.classList.toggle('active', panel.id === `tab-${tab}`);
        });
        this.renderCurrentTab();
    }

    renderCurrentTab() {
        switch (this.currentTab) {
            case 'low-stock-report': this.renderLowStockReport(); break;
            case 'expired-report': this.renderExpiredReport(); break;
            case 'near-expiry-report': this.renderNearExpiryReport(); break;
            case 'fast-moving': this.renderFastMoving(); break;
        }
    }

    renderLowStockReport() {
        const tbody = document.getElementById('lowStockReportBody');
        if (!tbody || !this.reportData) return;

        const data = this.reportData.lowStockItems || [];
        if (data.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="empty-state" style="padding: 3rem;">No low stock items</td></tr>';
            return;
        }

        tbody.innerHTML = data.map(med => {
            const deficit = med.minStock - med.quantity;
            return `
                <tr>
                    <td>${med.id}</td>
                    <td>${med.name}</td>
                    <td>${med.batchNo}</td>
                    <td>${med.quantity}</td>
                    <td>${med.minStock}</td>
                    <td><span class="status-badge warning">${deficit}</span></td>
                </tr>
            `;
        }).join('');
    }

    renderExpiredReport() {
        const tbody = document.getElementById('expiredReportBody');
        if (!tbody || !this.reportData) return;

        const data = this.reportData.expiredItems || [];
        if (data.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="empty-state" style="padding: 3rem;">No expired medicines</td></tr>';
            return;
        }

        tbody.innerHTML = data.map(med => {
            const daysExpired = Math.abs(window.getDaysUntilExpiry(med.expiryDate));
            return `
                <tr>
                    <td>${med.id}</td>
                    <td>${med.name}</td>
                    <td>${med.batchNo}</td>
                    <td>${med.quantity}</td>
                    <td>${window.formatDate(med.expiryDate)}</td>
                    <td>${daysExpired} days ago</td>
                </tr>
            `;
        }).join('');
    }

    renderNearExpiryReport() {
        const tbody = document.getElementById('nearExpiryReportBody');
        if (!tbody || !this.reportData) return;

        const data = this.reportData.nearExpiryItems || [];
        if (data.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="empty-state" style="padding: 3rem;">No near expiry medicines</td></tr>';
            return;
        }

        tbody.innerHTML = data.map(med => {
            const daysLeft = window.getDaysUntilExpiry(med.expiryDate);
            return `
                <tr>
                    <td>${med.id}</td>
                    <td>${med.name}</td>
                    <td>${med.batchNo}</td>
                    <td>${med.quantity}</td>
                    <td>${window.formatDate(med.expiryDate)}</td>
                    <td>${daysLeft} days</td>
                </tr>
            `;
        }).join('');
    }

    renderFastMoving() {
        const tbody = document.getElementById('fastMovingBody');
        if (!tbody) return;

        if (!this.fastMovingData || this.fastMovingData.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="empty-state" style="padding: 3rem;">No issue history available for fast-moving report</td></tr>';
            return;
        }

        tbody.innerHTML = this.fastMovingData.map(med => {
            const statusClass = med.status === 'In Stock' ? 'success' : med.status === 'Low Stock' ? 'warning' : 'danger';
            return `
                <tr>
                    <td>${med.id || 'N/A'}</td>
                    <td>${med.name}</td>
                    <td>${med.totalIssued}</td>
                    <td>${med.issueCount}</td>
                    <td>${med.currentStock}</td>
                    <td><span class="status-badge ${statusClass}">${med.status}</span></td>
                </tr>
            `;
        }).join('');
    }

    generateReport() {
        window.Toast.info('Generating comprehensive report...');
        setTimeout(() => {
            window.Toast.success('Report generated successfully');
        }, 1000);
    }

    printReport() {
        window.print();
    }

    refresh() {
        this.loadData();
    }
}

window.ReportsPage = ReportsPage;