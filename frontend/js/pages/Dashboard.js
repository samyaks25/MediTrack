class DashboardPage {
    constructor() {
        this.statsGrid = document.getElementById('statsGrid');
        this.activityList = document.getElementById('activityList');
        this.alertsList = document.getElementById('alertsList');
    }

    async init() {
        await this.loadData();
    }

    async loadData() {
        try {
            const [medicinesRes, alertsRes, activitiesRes] = await Promise.all([
                window.api.getMedicines(),
                window.api.getAlerts(),
                window.api.getActivities()
            ]);

            const medicines = await medicinesRes.json();
            const alerts = await alertsRes.json();
            const activities = await activitiesRes.json();

            this.renderStats(medicines, alerts);
            this.renderActivity(activities);
            this.renderAlerts(medicines, alerts);
        } catch (error) {
            console.error('Failed to load dashboard data:', error);
            window.Toast.error('Failed to load dashboard data');
        }
    }

    renderStats(medicines, alerts) {
        const totalBatches = medicines.length;
        const totalStock = medicines.reduce((sum, m) => sum + m.quantity, 0);
        const lowStockCount = alerts.lowStock || 0;
        const criticalStockCount = alerts.criticalStock || 0;
        const expiredCount = alerts.expired || 0;
        const nearExpiryCount = alerts.nearExpiry || 0;

        const stats = [
            { label: 'Total Batches', value: totalBatches, icon: this.getIcon('box'), type: 'primary' },
            { label: 'Total Stock', value: totalStock.toLocaleString(), icon: this.getIcon('package'), type: 'success' },
            { label: 'Low Stock', value: lowStockCount, icon: this.getIcon('alert-triangle'), type: 'warning' },
            { label: 'Critical Stock', value: criticalStockCount, icon: this.getIcon('alert-circle'), type: 'danger' },
            { label: 'Expired', value: expiredCount, icon: this.getIcon('calendar-x'), type: 'danger' },
            { label: 'Near Expiry', value: nearExpiryCount, icon: this.getIcon('clock'), type: 'info' }
        ];

        this.statsGrid.innerHTML = stats.map(stat => `
            <div class="stat-card">
                <div class="stat-icon ${stat.type}">
                    ${stat.icon}
                </div>
                <div class="stat-content">
                    <div class="stat-value">${stat.value}</div>
                    <div class="stat-label">${stat.label}</div>
                </div>
            </div>
        `).join('');
    }

    renderActivity(activities) {
        if (!activities || activities.length === 0) {
            this.activityList.innerHTML = '<div class="empty-state" style="padding: 2rem;">No recent activity</div>';
            return;
        }

        const activityIcons = {
            added: this.getIcon('plus-circle', 'added'),
            updated: this.getIcon('edit', 'updated'),
            issued: this.getIcon('truck', 'issued'),
            deleted: this.getIcon('trash', 'deleted'),
            expired: this.getIcon('calendar-x', 'expired')
        };

        const activityLabels = {
            added: 'Added stock',
            updated: 'Updated record',
            issued: 'Issued medicine',
            deleted: 'Deleted record',
            expired: 'Medicine expired'
        };

        this.activityList.innerHTML = activities.slice(0, 10).map(activity => `
            <div class="activity-item">
                <div class="activity-icon ${activity.type}">
                    ${activityIcons[activity.type] || activityIcons.updated}
                </div>
                <div class="activity-content">
                    <div class="activity-title">${activityLabels[activity.type] || activity.type}: ${activity.medicine}</div>
                    <div class="activity-meta">Batch: ${activity.batch} ${activity.qty ? `• Qty: ${activity.qty}` : ''}</div>
                </div>
                <div class="activity-time">${window.formatDate(activity.time)}</div>
            </div>
        `).join('');
    }

    renderAlerts(medicines, alerts) {
        const alertItems = [];

        if (alerts.criticalStock > 0) {
            alertItems.push({
                type: 'danger',
                title: 'Critical Stock Alert',
                message: `${alerts.criticalStock} medicine(s) are completely out of stock. Immediate reorder required.`,
                icon: this.getIcon('alert-circle')
            });
        }

        if (alerts.expired > 0) {
            alertItems.push({
                type: 'danger',
                title: 'Expired Medicines',
                message: `${alerts.expired} medicine batch(es) have expired and should be removed from inventory.`,
                icon: this.getIcon('calendar-x')
            });
        }

        if (alerts.nearExpiry > 0) {
            alertItems.push({
                type: 'warning',
                title: 'Near Expiry Warning',
                message: `${alerts.nearExpiry} medicine batch(es) expiring within 30 days. Plan FEFO issuance.`,
                icon: this.getIcon('clock')
            });
        }

        if (alerts.lowStock > 0) {
            alertItems.push({
                type: 'warning',
                title: 'Low Stock Alert',
                message: `${alerts.lowStock} medicine(s) below minimum stock level. Consider reordering.`,
                icon: this.getIcon('alert-triangle')
            });
        }

        if (alertItems.length === 0) {
            this.alertsList.innerHTML = `
                <div class="alert-item info">
                    <svg class="alert-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <circle cx="12" cy="12" r="10"></circle>
                        <line x1="12" y1="16" x2="12" y2="12"></line>
                        <line x1="12" y1="8" x2="12.01" y2="8"></line>
                    </svg>
                    <div class="alert-content">
                        <div class="alert-title">All Clear</div>
                        <div class="alert-message">No alerts or warnings at this time.</div>
                    </div>
                </div>
            `;
            return;
        }

        this.alertsList.innerHTML = alertItems.map(alert => `
            <div class="alert-item ${alert.type}">
                <svg class="alert-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${alert.icon}</svg>
                <div class="alert-content">
                    <div class="alert-title">${alert.title}</div>
                    <div class="alert-message">${alert.message}</div>
                </div>
            </div>
        `).join('');
    }

    getIcon(name, type = '') {
        const icons = {
            box: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>',
            package: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 7L9 18 4 13"></path><path d="M20 13L3 13 7 17"></path></svg>',
            'alert-triangle': '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>',
            'alert-circle': '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>',
            'calendar-x': '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line><line x1="9" y1="9" x2="15" y2="15"></line><line x1="15" y1="9" x2="9" y2="15"></line></svg>',
            clock: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>',
            'plus-circle': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="16"></line><line x1="8" y1="12" x2="16" y2="12"></line></svg>',
            edit: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>',
            truck: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"></path><circle cx="7" cy="17" r="2"></circle><circle cx="17" cy="17" r="2"></circle></svg>',
            trash: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>'
        };
        return icons[name] || icons.box;
    }

    refresh() {
        this.loadData();
    }
}

window.DashboardPage = DashboardPage;