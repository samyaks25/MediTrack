class ModalManager {
    constructor() {
        this.overlay = document.getElementById('modalOverlay');
        this.modals = document.querySelectorAll('.modal');
        this.activeModal = null;
        this.init();
    }

    init() {
        if (this.overlay) {
            this.overlay.addEventListener('click', () => this.closeAll());
        }

        this.modals.forEach(modal => {
            const closeBtn = modal.querySelector('.modal-close');
            if (closeBtn) {
                closeBtn.addEventListener('click', () => this.close(modal.id));
            }
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.activeModal) {
                this.close(this.activeModal);
            }
        });
    }

    open(modalId) {
        const modal = document.getElementById(modalId);
        if (!modal) return;

        this.closeAll();
        this.overlay.classList.add('active');
        modal.classList.add('active');
        this.activeModal = modalId;
        document.body.style.overflow = 'hidden';

        const firstInput = modal.querySelector('input:not([type="hidden"]), select, textarea');
        if (firstInput) {
            setTimeout(() => firstInput.focus(), 100);
        }
    }

    close(modalId) {
        const modal = document.getElementById(modalId);
        if (!modal) return;

        modal.classList.remove('active');
        this.activeModal = null;

        if (!document.querySelector('.modal.active')) {
            this.overlay.classList.remove('active');
            document.body.style.overflow = '';
        }
    }

    closeAll() {
        this.modals.forEach(modal => modal.classList.remove('active'));
        this.overlay.classList.remove('active');
        this.activeModal = null;
        document.body.style.overflow = '';
    }

    isOpen(modalId) {
        const modal = document.getElementById(modalId);
        return modal ? modal.classList.contains('active') : false;
    }
}

window.Modal = new ModalManager();