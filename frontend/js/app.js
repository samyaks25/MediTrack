class App {
    constructor() {
        this.currentPage = 'dashboard';
        this.pages = {};
        this.init();
    }

    async init() {
        this.initNavigation();
        this.initModals();
        this.initPages();
        await this.loadInitialData();
        this.showPage('dashboard');
        this.updateMockIndicator();
    }

    initNavigation() {
        const navLinks = document.querySelectorAll('.nav-link[data-page]');
        navLinks.forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const page = link.dataset.page;
                this.navigateTo(page);
            });
        });

        const mobileMenuBtn = document.getElementById('mobileMenuBtn');
        const sidebar = document.getElementById('sidebar');
        const overlay = document.getElementById('sidebarOverlay');

        mobileMenuBtn?.addEventListener('click', () => {
            sidebar.classList.toggle('open');
            overlay.classList.toggle('active');
        });

        overlay?.addEventListener('click', () => {
            sidebar.classList.remove('open');
            overlay.classList.remove('active');
        });

        const sidebarToggle = document.getElementById('sidebarToggle');
        sidebarToggle?.addEventListener('click', () => {
            sidebar.classList.toggle('collapsed');
        });
    }

    initModals() {
        document.getElementById('editMedicineForm')?.addEventListener('submit', (e) => {
            if (window.InventoryPageInstance) window.InventoryPageInstance.saveMedicine(e);
        });

        document.getElementById('issueMedicineForm')?.addEventListener('submit', (e) => {
            if (window.InventoryPageInstance) window.InventoryPageInstance.issueMedicineConfirm(e);
        });

        document.getElementById('stockInMedicineForm')?.addEventListener('submit', (e) => {
            if (window.InventoryPageInstance) window.InventoryPageInstance.stockInMedicineConfirm(e);
        });

        document.getElementById('deleteConfirmBtn')?.addEventListener('click', () => {
            if (window.InventoryPageInstance) window.InventoryPageInstance.confirmDelete();
        });

        ['editModalClose', 'viewModalClose', 'viewModalCloseBtn', 'issueModalClose', 'stockInModalClose', 'deleteModalClose', 'editCancelBtn', 'issueCancelBtn', 'stockInCancelBtn', 'deleteCancelBtn'].forEach(id => {
            const el = document.getElementById(id);
            el?.addEventListener('click', () => window.Modal.closeAll());
        });
    }

    initPages() {
        this.pages.dashboard = new window.DashboardPage();
        this.pages.inventory = new window.InventoryPage();
        this.pages['add-medicine'] = new window.AddMedicinePage();
        this.pages.stock = new window.StockPage();
        this.pages.expiry = new window.ExpiryPage();
        this.pages.fefo = new window.FEFOPage();
        this.pages.reports = new window.ReportsPage();

        window.DashboardPageInstance = this.pages.dashboard;
        window.InventoryPageInstance = this.pages.inventory;
        window.AddMedicinePageInstance = this.pages['add-medicine'];
        window.StockPageInstance = this.pages.stock;
        window.ExpiryPageInstance = this.pages.expiry;
        window.FEFOPageInstance = this.pages.fefo;
        window.ReportsPageInstance = this.pages.reports;
        window.App = this;
    }

    async loadInitialData() {
        try {
            await this.pages.dashboard.init();
        } catch (error) {
            console.error('Initial load error:', error);
        }
    }

    navigateTo(pageName) {
        if (!this.pages[pageName]) return;

        this.showPage(pageName);
        this.updateActiveNav(pageName);
        this.updatePageTitle(pageName);
        this.closeSidebar();
    }

    showPage(pageName) {
        document.querySelectorAll('.page').forEach(page => page.classList.add('hidden'));
        const pageEl = document.getElementById(`page-${pageName}`);
        if (pageEl) pageEl.classList.remove('hidden');

        this.currentPage = pageName;

        if (this.pages[pageName] && typeof this.pages[pageName].init === 'function' && !this.pages[pageName].initialized) {
            this.pages[pageName].init().then(() => {
                this.pages[pageName].initialized = true;
            }).catch(err => console.error(`Failed to init ${pageName}:`, err));
        } else if (this.pages[pageName] && typeof this.pages[pageName].refresh === 'function') {
            this.pages[pageName].refresh();
        }
    }

    updateActiveNav(pageName) {
        document.querySelectorAll('.nav-link').forEach(link => {
            link.classList.toggle('active', link.dataset.page === pageName);
        });
    }

    updatePageTitle(pageName) {
        const titles = {
            dashboard: 'Dashboard',
            inventory: 'Medicine Inventory',
            'add-medicine': 'Add Medicine',
            stock: 'Stock Management',
            expiry: 'Expiry Tracking',
            fefo: 'FEFO Management',
            reports: 'Reports'
        };
        document.getElementById('pageTitle').textContent = titles[pageName] || 'MediTrack';
    }

    closeSidebar() {
        const sidebar = document.getElementById('sidebar');
        const overlay = document.getElementById('sidebarOverlay');
        sidebar?.classList.remove('open');
        overlay?.classList.remove('active');
    }

    updateMockIndicator() {
        if (window.isMockMode()) {
            const indicator = document.createElement('div');
            indicator.id = 'mockIndicator';
            indicator.style.cssText = 'position: fixed; bottom: 1rem; right: 1rem; background: var(--color-warning); color: var(--color-gray-900); padding: 0.5rem 1rem; border-radius: var(--radius-md); font-size: var(--font-size-xs); font-weight: var(--font-weight-medium); z-index: 1000; box-shadow: var(--shadow-lg);';
            indicator.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="display:inline; vertical-align:middle; margin-right:4px;"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>Mock Mode Active';
            document.body.appendChild(indicator);
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.app = new App();
});