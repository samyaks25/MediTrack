class DataTable {
    constructor(containerId, options = {}) {
        this.container = document.getElementById(containerId);
        this.tbody = this.container?.querySelector('tbody');
        this.pagination = document.getElementById(options.paginationId);
        this.searchInput = document.getElementById(options.searchId);
        this.sortSelect = document.getElementById(options.sortId);

        this.data = [];
        this.filteredData = [];
        this.currentPage = 1;
        this.pageSize = options.pageSize || 10;
        this.sortConfig = { key: null, direction: 'asc' };
        this.searchTerm = '';
        this.renderRow = options.renderRow || this.defaultRenderRow;
        this.emptyMessage = options.emptyMessage || 'No records found';

        this.init();
    }

    init() {
        if (this.searchInput) {
            this.searchInput.addEventListener('input', (e) => {
                this.searchTerm = e.target.value.toLowerCase();
                this.currentPage = 1;
                this.filterAndRender();
            });
        }

        if (this.sortSelect) {
            this.sortSelect.addEventListener('change', (e) => {
                const [key, direction] = e.target.value.split('-');
                this.sortConfig = { key, direction };
                this.filterAndRender();
            });
        }
    }

    setData(data) {
        this.data = data || [];
        this.filterAndRender();
    }

    filterAndRender() {
        this.filteredData = this.data.filter(item => {
            if (!this.searchTerm) return true;
            return Object.values(item).some(val =>
                String(val).toLowerCase().includes(this.searchTerm)
            );
        });

        if (this.sortConfig.key) {
            this.filteredData.sort((a, b) => {
                const aVal = a[this.sortConfig.key];
                const bVal = b[this.sortConfig.key];
                if (aVal < bVal) return this.sortConfig.direction === 'asc' ? -1 : 1;
                if (aVal > bVal) return this.sortConfig.direction === 'asc' ? 1 : -1;
                return 0;
            });
        }

        this.render();
    }

    render() {
        if (!this.tbody) return;

        const start = (this.currentPage - 1) * this.pageSize;
        const end = start + this.pageSize;
        const pageData = this.filteredData.slice(start, end);

        if (pageData.length === 0) {
            const colCount = this.container.querySelector('thead tr')?.children.length || 1;
            this.tbody.innerHTML = `<tr><td colspan="${colCount}" class="empty-state" style="padding: 3rem; text-align: center; color: var(--text-muted);">${this.emptyMessage}</td></tr>`;
        } else {
            this.tbody.innerHTML = pageData.map((item, idx) => this.renderRow(item, start + idx + 1)).join('');
        }

        this.renderPagination();
    }

    renderPagination() {
        if (!this.pagination) return;

        const totalPages = Math.ceil(this.filteredData.length / this.pageSize);
        if (totalPages <= 1) {
            this.pagination.innerHTML = '';
            return;
        }

        let html = '';
        html += `<button class="pagination-btn" data-page="1" ${this.currentPage === 1 ? 'disabled' : ''}>&laquo; First</button>`;
        html += `<button class="pagination-btn" data-page="${this.currentPage - 1}" ${this.currentPage === 1 ? 'disabled' : ''}>&lsaquo; Prev</button>`;

        const maxVisible = 5;
        let startPage = Math.max(1, this.currentPage - Math.floor(maxVisible / 2));
        let endPage = Math.min(totalPages, startPage + maxVisible - 1);

        if (endPage - startPage + 1 < maxVisible) {
            startPage = Math.max(1, endPage - maxVisible + 1);
        }

        for (let i = startPage; i <= endPage; i++) {
            html += `<button class="pagination-btn ${i === this.currentPage ? 'active' : ''}" data-page="${i}">${i}</button>`;
        }

        html += `<button class="pagination-btn" data-page="${this.currentPage + 1}" ${this.currentPage === totalPages ? 'disabled' : ''}>Next &rsaquo;</button>`;
        html += `<button class="pagination-btn" data-page="${totalPages}" ${this.currentPage === totalPages ? 'disabled' : ''}>Last &raquo;</button>`;
        html += `<span class="pagination-info">Page ${this.currentPage} of ${totalPages} (${this.filteredData.length} items)</span>`;

        this.pagination.innerHTML = html;

        this.pagination.querySelectorAll('.pagination-btn[data-page]').forEach(btn => {
            btn.addEventListener('click', () => {
                const page = parseInt(btn.dataset.page);
                if (page >= 1 && page <= totalPages && page !== this.currentPage) {
                    this.currentPage = page;
                    this.render();
                }
            });
        });
    }

    defaultRenderRow(item, index) {
        return `<tr><td colspan="100%">Row ${index}</td></tr>`;
    }

    refresh() {
        this.filterAndRender();
    }

    getPageData() {
        const start = (this.currentPage - 1) * this.pageSize;
        const end = start + this.pageSize;
        return this.filteredData.slice(start, end);
    }

    getAllFilteredData() {
        return this.filteredData;
    }

    getAllData() {
        return this.data;
    }
}

window.DataTable = DataTable;